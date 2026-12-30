import { del } from "@vercel/blob";
import type { ContentPost } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { resolveStoreId } from "@/lib/blob-store";
import { notifyUsers } from "@/lib/notify-dispatch";
import { isStoryImageUrl } from "@/lib/stories/looks";
import { formatBerlinDateTime } from "@/lib/time";
import type { PlanPost } from "./plan";
import { LOOKS_KEY, parseLooks, type SeriesLooks } from "./styles";
import { cleanChannels, DEFAULT_SETTINGS, HANDLE_KEY, parseSlides, slideImages, type ContentSettings, type ContentSlide } from "./types";

/** Datenzugriff der Social-Media-Redaktion. Rechte (nur Admins) prüfen die Aufrufer. */

export async function getContentSettings(): Promise<ContentSettings> {
  const row = await prisma.botConfig.findUnique({ where: { key: HANDLE_KEY } }).catch(() => null);
  try {
    const v = JSON.parse(row?.value ?? "{}") as Partial<ContentSettings>;
    return { handle: v.handle || DEFAULT_SETTINGS.handle, link: v.link || DEFAULT_SETTINGS.link, channels: cleanChannels(v.channels).length ? cleanChannels(v.channels) : DEFAULT_SETTINGS.channels };
  } catch { return DEFAULT_SETTINGS; }
}

/** Gewähltes Design je Serie, nur wo es vom Original abweicht */
export const getSeriesLooks = async (): Promise<SeriesLooks> => parseLooks((await prisma.botConfig.findUnique({ where: { key: LOOKS_KEY } }))?.value);

export const adminIds = async () => (await prisma.user.findMany({ where: { role: "admin", deletedAt: null }, select: { id: true } })).map(a => a.id);

export interface MemberOption { id: string; name: string; consent: boolean }
export async function contentMembers(): Promise<{ options: MemberOption[]; names: { id: string; names: string[] }[] }> {
  const rows = await prisma.user.findMany({
    where: { deletedAt: null }, select: { id: true, name: true, username: true, twitchLogin: true, officialMediaConsentAt: true }, orderBy: { name: "asc" },
  });
  return {
    options: rows.map(u => ({ id: u.id, name: u.name ?? u.username ?? "Mitglied", consent: !!u.officialMediaConsentAt })),
    names: rows.map(u => ({ id: u.id, names: [u.name, u.username, u.twitchLogin].filter((n): n is string => !!n) })),
  };
}

/** Je Beitrag die Namen der gezeigten Mitglieder ohne Einwilligung (auch zurückgezogen oder Konto gelöscht) */
export async function blockedPeople(posts: { id: string; peopleIds: string[] }[]): Promise<Map<string, string[]>> {
  const ids = [...new Set(posts.flatMap(p => p.peopleIds))];
  const users = ids.length ? await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, username: true, deletedAt: true, officialMediaConsentAt: true } }) : [];
  const byId = new Map(users.map(u => [u.id, u]));
  return new Map(posts.map(p => [p.id, p.peopleIds.flatMap(id => {
    const u = byId.get(id);
    if (u?.officialMediaConsentAt && !u.deletedAt) return [];
    return [!u || u.deletedAt ? "einem gelöschten Mitglied" : u.name ?? u.username ?? "einem Mitglied"];
  })]));
}

export async function planPosts(): Promise<(PlanPost & { episode: number | null; assigneeId: string | null; auto: boolean; channels: string[]; doneOn: string[]; first: ContentSlide | null; count: number })[]> {
  const rows = await prisma.contentPost.findMany({
    select: { id: true, series: true, title: true, episode: true, scheduledAt: true, approvedAt: true, publishedAt: true, peopleIds: true, assigneeId: true, auto: true, igState: true, channels: true, doneOn: true, slidesJson: true, instagram: true }, orderBy: { updatedAt: "desc" },
  });
  const blocked = await blockedPeople(rows);
  return rows.map(({ peopleIds: _p, slidesJson, ...r }) => { void _p; const slides = parseSlides(r.series, slidesJson); return { ...r, blocked: blocked.get(r.id) ?? [], first: slides[0] ?? null, count: slides.length }; });
}

/** Nächste Folgennummer einer Serie */
export async function nextEpisode(series: string): Promise<number> {
  const top = await prisma.contentPost.aggregate({ where: { series }, _max: { episode: true } });
  return (top._max.episode ?? 0) + 1;
}

export const postSlides = (p: Pick<ContentPost, "series" | "slidesJson">): ContentSlide[] => parseSlides(p.series, p.slidesJson);

/** Hochgeladene Bilder löschen, die kein Beitrag mehr benutzt (Fehlschlag ist unkritisch) */
export async function dropUnusedImages(before: ContentSlide[], after: ContentSlide[]): Promise<void> {
  const kept = new Set(slideImages(after));
  const candidates = [...new Set(slideImages(before))].filter(u => isStoryImageUrl(u) && !kept.has(u));
  const unused: string[] = [];
  for (const u of candidates) if (!(await prisma.contentPost.count({ where: { slidesJson: { contains: u } } }))) unused.push(u);
  if (!unused.length) return;
  const storeId = resolveStoreId();
  await del(unused, storeId ? { storeId } : undefined).catch(err => console.warn("[redaktion] Bild nicht gelöscht:", err));
}

/** Erinnerungen gehen im Takt des Crons (alle 10 Minuten) raus, höchstens so viel vor dem Termin */
const LEAD_MS = 10 * 60_000;

/** Freigegebene Beiträge, deren Termin da ist: einmal die zuständige Person erinnern. */
export async function sendDueReminders(now = new Date(), instagramOn = false, paused = false): Promise<{ sent: number }> {
  const due = await prisma.contentPost.findMany({
    where: { approvedAt: { not: null }, publishedAt: null, remindedAt: null, scheduledAt: { lte: new Date(now.getTime() + LEAD_MS), gte: new Date(now.getTime() - 86_400_000) },
      // Was die App selbst postet, braucht keine Erinnerung; nach einem Fehlschlag gibt es dafür eine eigene Meldung
      ...(instagramOn ? { instagram: false } : { igState: null }) },
  });
  if (!due.length) return { sent: 0 };
  const [blocked, admins] = await Promise.all([blockedPeople(due), adminIds()]);
  let sent = 0;
  for (const p of due) {
    // Erst markieren, dann schicken: zwei gleichzeitige Läufe erinnern so nicht doppelt
    const claimed = await prisma.contentPost.updateMany({ where: { id: p.id, remindedAt: null }, data: { remindedAt: now } });
    if (!claimed.count) continue;
    const who = p.assigneeId ?? p.createdById;
    const stop = blocked.get(p.id) ?? [];
    await notifyUsers(admins.includes(who) ? [who] : admins, "admin", {
      title: stop.length ? "Beitrag bitte nicht posten" : paused ? "Beitrag während der Pause" : "Zeit zum Posten",
      body: stop.length ? `„${p.title}“: Es fehlt die Einwilligung von ${stop.join(", ")}.` : paused ? `„${p.title}“ war für jetzt geplant. Wegen der Pause postet die App nichts von selbst.` : `„${p.title}“ ist für ${formatBerlinDateTime(p.scheduledAt!, { dateStyle: "short", timeStyle: "short" })} geplant. Bilder und Text liegen bereit.`,
      url: `/admin/redaktion/${p.id}/posten`,
    });
    sent++;
  }
  return { sent };
}
