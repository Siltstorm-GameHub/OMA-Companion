import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { contentAdmin, fail } from "@/lib/content/guard";
import { normalizeHashtags, channelsOf, instagramTextProblem, openPlaceholders } from "@/lib/content/plan";
import { pauseEnd } from "@/lib/content/autopilot";
import { getAutopilot } from "@/lib/content/autopilot-run";
import { blockedPeople, dropUnusedImages, nextEpisode, postSlides } from "@/lib/content/service";
import { CAPTION_MAX, cleanChannels, HASHTAGS_MAX, sanitizeSlides, TITLE_MAX } from "@/lib/content/types";
import type { SeriesId } from "@/lib/content/series";
import { fromDatetimeLocalBerlin } from "@/lib/time";

type Params = { params: Promise<{ id: string }> };

const IG_RESET = { igState: null, igAttempts: 0, igContainer: null, igError: null };
const SENDING = "Der Beitrag geht gerade an Instagram. Versuche es in ein paar Minuten noch einmal.";

/**
 * Beitrag ändern. Inhalt (title, slides, caption, hashtags, peopleIds), Planung (scheduledAt als Berliner Ortszeit, assigneeId),
 * Freigabe (approved), Kanäle (channels, done: { channel, on, planned }, publishedUrl) und Instagram (instagram, retryInstagram). Geänderter Inhalt hebt die Freigabe auf.
 * Wer an einem Beitrag des Autopiloten etwas ändert, macht ihn zu einem eigenen.
 */
export async function PATCH(req: Request, { params }: Params) {
  const user = await contentAdmin();
  if (!user) return fail("Keine Berechtigung", 403);
  const post = await prisma.contentPost.findUnique({ where: { id: (await params).id } });
  if (!post) return fail("Beitrag nicht gefunden", 404);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return fail("Nichts zu ändern");
  if (post.igState === "laeuft") return fail(SENDING, 409);
  if (typeof body.updatedAt === "string" && body.updatedAt !== post.updatedAt.toISOString()) {
    return fail("Jemand anderes hat den Beitrag inzwischen geändert. Lade die Seite neu.", 409);
  }

  const data: Prisma.ContentPostUncheckedUpdateInput = {};
  if (typeof body.title === "string") data.title = body.title.trim().slice(0, TITLE_MAX) || post.title;
  if (typeof body.caption === "string") data.caption = body.caption.slice(0, CAPTION_MAX);
  if (typeof body.hashtags === "string") data.hashtags = normalizeHashtags(body.hashtags.slice(0, HASHTAGS_MAX));
  const before = postSlides(post);
  const slides = Array.isArray(body.slides) ? sanitizeSlides(post.series as SeriesId, body.slides) : null;
  if (slides) {
    if (slides.length === 0) return fail("Der Beitrag braucht mindestens eine Folie");
    data.slidesJson = JSON.stringify(slides);
  }
  let peopleIds = post.peopleIds;
  if (Array.isArray(body.peopleIds)) {
    const ids = [...new Set(body.peopleIds.filter((x): x is string => typeof x === "string"))].slice(0, 50);
    peopleIds = (await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true } })).map(u => u.id).sort();
    data.peopleIds = peopleIds;
  }
  const contentChanged = (data.title !== undefined && data.title !== post.title) || (data.caption !== undefined && data.caption !== post.caption)
    || (data.hashtags !== undefined && data.hashtags !== post.hashtags) || (slides !== null && JSON.stringify(slides) !== JSON.stringify(before))
    || (data.peopleIds !== undefined && peopleIds.join() !== [...post.peopleIds].sort().join());
  if (contentChanged && post.publishedAt) return fail("Der Beitrag ist schon gepostet. Nimm „Ist gepostet“ auf allen Kanälen zurück, um ihn zu ändern.", 409);
  if (contentChanged) { data.approvedAt = null; data.approvedById = null; data.auto = false; }

  if (body.scheduledAt === null || body.scheduledAt === "") data.scheduledAt = null;
  else if (typeof body.scheduledAt === "string") {
    let at: Date;
    try { at = fromDatetimeLocalBerlin(body.scheduledAt); } catch { return fail("Ungültiger Termin"); }
    if (Number.isNaN(at.getTime())) return fail("Ungültiger Termin");
    data.scheduledAt = at;
  }
  if (data.scheduledAt !== undefined && (data.scheduledAt as Date | null)?.getTime() !== post.scheduledAt?.getTime()) {
    data.remindedAt = null;
    data.auto = false;
    if (post.igState === "fehler") Object.assign(data, IG_RESET);
  }
  if (typeof body.assigneeId === "string") {
    const who = await prisma.user.findFirst({ where: { id: body.assigneeId, role: "admin", deletedAt: null }, select: { id: true } });
    if (!who) return fail("Nur Admins können posten");
    data.assigneeId = who.id;
  }

  if (typeof body.instagram === "boolean" && body.instagram !== post.instagram) data.instagram = body.instagram;
  let channels = channelsOf(post);
  if (body.channels !== undefined) {
    channels = cleanChannels(body.channels);
    if (!channels.length) return fail("Wähle mindestens einen Kanal");
    data.channels = channels;
  }
  if (data.instagram === true && !channels.includes("instagram")) return fail("Instagram ist für diesen Beitrag nicht ausgewählt.");
  if (!channels.includes("instagram") && post.instagram) data.instagram = false;
  if (body.retryInstagram === true) {
    if (post.igState !== "fehler" || !post.approvedAt || post.doneOn.includes("instagram")) return fail("Hier gibt es nichts zu wiederholen.", 409);
    if (pauseEnd(await getAutopilot(), new Date())) return fail("Während der Pause postet die App nichts. Beende sie unter „Autopilot“ oder poste selbst.", 409);
    Object.assign(data, IG_RESET, { instagram: true, scheduledAt: new Date() });
  }

  if (body.approved === false) { data.approvedAt = null; data.approvedById = null; data.auto = false; }
  const done = body.done as { channel?: unknown; on?: unknown; planned?: unknown } | undefined;
  const channel = done ? cleanChannels([done.channel])[0] : undefined;
  if (done && (!channel || typeof done.on !== "boolean")) return fail("Kanal nicht gefunden");
  if (body.approved === true || done?.on === true) {
    const blocked = (await blockedPeople([{ id: post.id, peopleIds }])).get(post.id)!;
    if (blocked.length) return fail(`Es fehlt die Einwilligung von ${blocked.join(", ")}.`, 409);
  }
  if (body.approved === true) {
    if (openPlaceholders(slides ?? before)) return fail("Im Beitrag stehen noch Fragezeichen als Platzhalter. Trag dort etwas ein.", 409);
    const problem = (body.instagram ?? post.instagram) ? instagramTextProblem((data.caption as string | undefined) ?? post.caption, (data.hashtags as string | undefined) ?? post.hashtags) : null;
    if (problem) return fail(problem, 409);
    data.approvedAt = new Date();
    data.approvedById = user.id;
    if (post.episode === null) data.episode = await nextEpisode(post.series);
  }
  if (channel) {
    // Früher pauschal abgehakt: gilt für alle Kanäle des Beitrags
    const before = post.publishedAt && !post.doneOn.length ? channels : cleanChannels(post.doneOn);
    const now = done!.on ? cleanChannels([...before, channel]) : before.filter(c => c !== channel);
    if (done!.on && (!post.approvedAt || contentChanged)) return fail("Der Beitrag ist noch nicht freigegeben.", 409);
    data.doneOn = now;
    // In der App des Kanals vorgeplant: Der Beitrag erscheint dort erst zum Termin
    const later = done!.planned === true && post.scheduledAt && post.scheduledAt > new Date() ? post.scheduledAt : new Date();
    data.publishedAt = now.length ? post.publishedAt ?? later : null;
    if (!now.length) data.publishedUrl = null;
    if (done!.on && !channels.includes(channel)) data.channels = cleanChannels([...channels, channel]);
  }
  if (typeof body.publishedUrl === "string") {
    const url = body.publishedUrl.trim();
    if (url && !/^https:\/\/\S{4,500}$/.test(url)) return fail("Der Link muss mit https:// anfangen");
    data.publishedUrl = url || null;
  }
  if (Object.keys(data).length === 0) return fail("Nichts zu ändern");

  // Mit der gelesenen Fassung abgleichen: So geht keine gleichzeitige Änderung verloren
  const saved = await prisma.contentPost.updateMany({ where: { id: post.id, updatedAt: post.updatedAt }, data });
  if (!saved.count) return fail("Jemand anderes hat den Beitrag gerade geändert. Lade die Seite neu.", 409);
  if (slides) await dropUnusedImages(before, slides);
  const after = await prisma.contentPost.findUniqueOrThrow({ where: { id: post.id }, select: { updatedAt: true, approvedAt: true, publishedAt: true, episode: true, hashtags: true, title: true, instagram: true, channels: true } });
  return NextResponse.json(after);
}

export async function DELETE(_req: Request, { params }: Params) {
  if (!(await contentAdmin())) return fail("Keine Berechtigung", 403);
  const post = await prisma.contentPost.findUnique({ where: { id: (await params).id } });
  if (!post) return fail("Beitrag nicht gefunden", 404);
  // Mit Bedingung löschen, damit ein gerade beginnender Versand nicht ins Leere läuft
  const gone = await prisma.contentPost.deleteMany({ where: { id: post.id, OR: [{ igState: null }, { igState: { not: "laeuft" } }] } });
  if (!gone.count) return fail(SENDING, 409);
  // Sonst plant der Autopilot dasselbe Thema gleich wieder ein
  if (post.auto && post.sourceKey) await prisma.contentIdeaChoice.upsert({ where: { key: post.sourceKey }, create: { key: post.sourceKey }, update: { until: null } });
  await dropUnusedImages(postSlides(post), []);
  return NextResponse.json({ ok: true });
}
