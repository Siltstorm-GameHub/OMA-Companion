import { del, put } from "@vercel/blob";
import type { ContentPost } from "@prisma/client";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { resolveStoreId } from "@/lib/blob-store";
import { notifyUsers } from "@/lib/notify-dispatch";
import { igPermalink, igPrepare, igPublish, igStatus, InstagramError, type IgAccess, type IgImage } from "./instagram";
import { igAccess } from "./instagram-account";
import { openPlaceholders, postCaptions } from "./plan";
import { adminIds, blockedPeople, getContentSettings, postSlides } from "./service";
import { renderContentSlide } from "./slide-image";
import { slideText } from "./types";
import type { SeriesId } from "./series";

/**
 * Freigegebene Beiträge zum Termin auf Instagram veröffentlichen. Oberste Regel: nie doppelt posten. Ein Beitrag wird vor dem
 * Senden belegt; ist nach einem Abbruch unklar, ob er draußen ist, wird nicht wiederholt, sondern ein Admin gefragt.
 */
const HOUR = 3_600_000;
/** Älter Verpasstes (z. B. nach einem Ausfall) geht nicht mehr von selbst raus */
const MAX_LATE_MS = 6 * HOUR;
const STUCK_MS = 12 * 60_000;
const MAX_ATTEMPTS = 3;
const MAX_PER_RUN = 2;

export interface PublishDeps {
  access: () => Promise<IgAccess | null>;
  images: (post: ContentPost) => Promise<{ images: IgImage[]; cleanup: () => Promise<void> }>;
  prepare: typeof igPrepare; publish: typeof igPublish; status: typeof igStatus; permalink: typeof igPermalink;
  notify: (post: ContentPost, title: string, body: string) => Promise<void>;
}

/** Folien als JPEG öffentlich ablegen: Instagram holt sich die Bilder selbst ab. Danach werden sie gelöscht. */
async function hostImages(post: ContentPost): Promise<{ images: IgImage[]; cleanup: () => Promise<void> }> {
  const settings = await getContentSettings(), slides = postSlides(post), storeId = resolveStoreId(), opts = storeId ? { storeId } : {};
  if (!slides.length) throw new InstagramError("Der Beitrag hat keine lesbaren Folien.", true);
  const images: IgImage[] = [];
  const cleanup = async () => { if (images.length) await del(images.map(i => i.url), opts).catch(err => console.warn("[redaktion] Instagram-Bilder nicht gelöscht:", err)); };
  try {
    for (let index = 0; index < slides.length; index++) {
      const png = await (await renderContentSlide({ series: post.series as SeriesId, slides, index, format: "post", episode: post.episode, settings })).arrayBuffer();
      const jpg = await sharp(Buffer.from(png)).flatten({ background: "#000" }).toColourspace("srgb").jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toBuffer();
      const blob = await put(`content-publish/${randomUUID()}.jpg`, jpg, { access: "public", contentType: "image/jpeg", addRandomSuffix: false, ...opts });
      images.push({ url: blob.url, alt: slideText([slides[index]]).replace(/\s*\n\s*/g, ". ").slice(0, 1000) });
    }
  } catch (err) { await cleanup(); throw err; }
  return { images, cleanup };
}

const liveDeps: PublishDeps = {
  access: () => igAccess(), images: hostImages, prepare: igPrepare, publish: igPublish, status: igStatus, permalink: igPermalink,
  notify: async (post, title, body) => {
    const admins = await adminIds(), who = post.assigneeId ?? post.createdById;
    await notifyUsers(admins.includes(who) ? [who] : admins, "admin", { title, body, url: `/admin/redaktion/${post.id}/posten` });
  },
};

const DONE = "Auf Instagram gepostet";
const doneText = (p: ContentPost) => `„${p.title}“ ist auf Instagram. Für TikTok und YouTube liegen Bilder und Text bereit.`;

export async function publishDue(now = new Date(), deps: PublishDeps = liveDeps): Promise<{ posted: number; failed: number }> {
  let posted = 0, failed = 0;
  const finish = async (p: ContentPost, url: string | null) => {
    await prisma.contentPost.update({ where: { id: p.id }, data: { igState: "fertig", igError: null, publishedAt: p.publishedAt ?? new Date(), publishedUrl: p.publishedUrl ?? url } });
    posted++;
    await deps.notify(p, DONE, doneText(p));
  };
  const giveUp = async (p: ContentPost, message: string, unclear: boolean) => {
    await prisma.contentPost.update({ where: { id: p.id }, data: { igState: "fehler", igError: unclear ? `${message} Es ist unklar, ob der Beitrag trotzdem erschienen ist. Sieh erst auf Instagram nach.` : message } });
    failed++;
    await deps.notify(p, "Instagram hat nicht geklappt", unclear ? `„${p.title}“: Sieh auf Instagram nach, ob der Beitrag erschienen ist.` : `„${p.title}“ ist nicht erschienen. ${message} Du kannst es noch einmal versuchen oder selbst posten.`);
  };

  const stuck = await prisma.contentPost.findMany({ where: { igState: "laeuft", igStartedAt: { lt: new Date(now.getTime() - STUCK_MS) } }, take: MAX_PER_RUN });
  const access = await deps.access();
  for (const p of stuck) {
    // Der letzte Lauf brach ab. Ohne vorbereiteten Beitrag kann nichts erschienen sein, sonst entscheidet der Status.
    if (!p.igContainer) { await prisma.contentPost.updateMany({ where: { id: p.id, igState: "laeuft" }, data: { igState: null } }); continue; }
    const status = access ? await deps.status(access, p.igContainer).catch(() => "") : "";
    if (status === "PUBLISHED") await finish(p, null); else await giveUp(p, "Der Versand wurde unterbrochen.", true);
  }
  if (!access) return { posted, failed };

  const due = await prisma.contentPost.findMany({
    where: { instagram: true, approvedAt: { not: null }, publishedAt: null, igState: null, scheduledAt: { lte: now, gte: new Date(now.getTime() - MAX_LATE_MS) } }, orderBy: { scheduledAt: "asc" }, take: MAX_PER_RUN,
  });
  for (const found of due) {
    // Belegen, solange der Beitrag noch genau so freigegeben ist, wie er gelesen wurde: Zwei Läufe posten nicht doppelt, eine Änderung stoppt ihn
    const claimed = await prisma.contentPost.updateMany({
      where: { id: found.id, updatedAt: found.updatedAt, approvedAt: { not: null }, publishedAt: null, igState: null }, data: { igState: "laeuft", igStartedAt: new Date(), igAttempts: { increment: 1 }, igContainer: null, igError: null },
    });
    if (!claimed.count) continue;
    const p = await prisma.contentPost.findUniqueOrThrow({ where: { id: found.id } });
    let cleanup = async () => {};
    try {
      const blocked = (await blockedPeople([p])).get(p.id)!;
      if (blocked.length) throw new InstagramError(`Es fehlt die Einwilligung von ${blocked.join(", ")}.`, true);
      if (openPlaceholders(postSlides(p))) throw new InstagramError("Im Beitrag stehen noch Fragezeichen als Platzhalter.", true);
      const settings = await getContentSettings();
      const hosted = await deps.images(p);
      cleanup = hosted.cleanup;
      const container = await deps.prepare(access, hosted.images, postCaptions(p, settings.link).find(c => c.key === "instagram")!.text);
      await prisma.contentPost.update({ where: { id: p.id }, data: { igContainer: container } });
      const { mediaId } = await deps.publish(access, container);
      await finish(p, mediaId ? await deps.permalink(access, mediaId) : null);
    } catch (err) {
      console.error("[redaktion] Instagram:", err instanceof Error ? err.message : err);
      const e = err instanceof InstagramError ? err : null;
      const fresh = await prisma.contentPost.findUniqueOrThrow({ where: { id: p.id } });
      if (fresh.igState === "fertig") continue; // erschienen, nur die Meldung danach schlug fehl
      const unclear = e ? !e.sicher : !!fresh.igContainer;
      if (!unclear && (e ? e.wiederholen : true) && p.igAttempts < MAX_ATTEMPTS) await prisma.contentPost.update({ where: { id: p.id }, data: { igState: null, igError: e?.message ?? "Unbekannter Fehler" } });
      else await giveUp(p, e?.message ?? "Beim Vorbereiten ging etwas schief.", unclear);
    } finally { await cleanup(); }
  }
  return { posted, failed };
}
