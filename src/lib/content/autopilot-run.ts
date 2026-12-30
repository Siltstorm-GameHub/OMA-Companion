import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { DiscoverItem } from "@/lib/games/deck-plan";
import { getDiscoverItems } from "@/lib/games/discover";
import { notifyUsers } from "@/lib/notify-dispatch";
import { formatBerlinTime } from "@/lib/time";
import { berlinDay, LOW_WEEKS, parseAutopilot, planAutopilot, stockLeft, resolveStock, type AutopilotSettings, type StockEntry, type StockItem } from "./autopilot";
import { OUTRO, withKeys } from "./series";
import { adminIds, getSeriesLooks, nextEpisode } from "./service";
import { applyLooks } from "./styles";
import { freeGames, gameKey } from "./suggestions";
import { seriesById } from "./types";

/** Datenzugriff des Autopiloten: Einstellungen, Vorrat, Planen, Vorschau am Tag davor. */
const KEY = "content_autopilot";
const DAY = 86_400_000;

export async function getAutopilot(): Promise<AutopilotSettings> {
  return parseAutopilot((await prisma.botConfig.findUnique({ where: { key: KEY } }))?.value);
}
export async function saveAutopilot(s: AutopilotSettings): Promise<void> {
  const value = JSON.stringify(s);
  await prisma.botConfig.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}

/** Noch nicht angekündigte automatische Beiträge wegnehmen, damit sie mit neuen Einstellungen oder gar nicht mehr geplant werden */
export async function clearAutoPosts(where: Prisma.ContentPostWhereInput = {}): Promise<number> {
  return (await prisma.contentPost.deleteMany({ where: { ...where, auto: true, publishedAt: null, igState: null } })).count;
}

export async function loadStock(now = new Date()): Promise<{ entries: StockEntry[]; approved: StockItem[]; used: Set<string> }> {
  const [rows, posts, choices, looks] = await Promise.all([
    prisma.contentStock.findMany(), prisma.contentPost.findMany({ where: { sourceKey: { not: null } }, select: { sourceKey: true } }), prisma.contentIdeaChoice.findMany(), getSeriesLooks(),
  ]);
  const entries = resolveStock(rows, looks);
  return { entries, approved: entries.filter(e => e.state === "frei").map(e => e.item), used: new Set([...posts.map(p => p.sourceKey!), ...choices.filter(c => !c.until || c.until > now).map(c => c.key)]) };
}

export async function runAutopilot(now = new Date(), loadGames: () => Promise<DiscoverItem[]> = getDiscoverItems): Promise<{ created: number; removed: number }> {
  const settings = await getAutopilot();
  if (!settings.on || !settings.byId) return { created: 0, removed: 0 };
  const byId = settings.byId;
  const [posts, stock, choices, items, looks] = await Promise.all([
    prisma.contentPost.findMany({ select: { id: true, series: true, sourceKey: true, scheduledAt: true, publishedAt: true, auto: true, previewedAt: true } }),
    loadStock(now), prisma.contentIdeaChoice.findMany({ where: { OR: [{ until: null }, { until: { gt: now } }] } }),
    settings.games ? loadGames().catch(err => { console.error("[redaktion] Autopilot: Gratis-Spiele", err); return [] as DiscoverItem[]; }) : [], getSeriesLooks(),
  ]);
  // Ein Spiel, das schon einmal dran war, kommt nicht in anderer Zusammenstellung wieder
  const shown = new Set([...posts.flatMap(p => p.sourceKey ?? []), ...choices.map(c => c.key)].filter(k => k.startsWith("gratis:")).flatMap(k => k.slice(7).split("+")));
  const games = items.filter(i => i.freeUntil && !shown.has(gameKey(i)));
  const { create, remove } = planAutopilot({
    now, settings, posts, approved: stock.approved, used: new Set(choices.map(c => c.key)),
    free: at => { const s = freeGames(games, at)[0]; return s ? { sourceKey: s.key, series: s.series, title: s.title, slides: applyLooks(s.series, s.slides.filter(x => x.layout !== OUTRO.id), looks), caption: s.caption, hashtags: s.hashtags } : null; },
  });
  const removed = remove.length ? await clearAutoPosts({ id: { in: remove }, previewedAt: null }) : 0;
  let created = 0;
  for (const c of create) {
    try {
      await prisma.contentPost.create({ data: {
        series: c.series, title: c.title, slidesJson: JSON.stringify(withKeys(c.slides)), caption: c.caption, hashtags: c.hashtags, sourceKey: c.sourceKey,
        scheduledAt: c.at, approvedAt: now, approvedById: byId, createdById: byId, assigneeId: byId, auto: true, instagram: true, channels: ["instagram"], // sonst bliebe dreimal pro Woche Handarbeit offen
      } });
      created++;
    } catch (err) {
      // Ein gleichzeitiger Lauf war schneller
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002")) throw err;
    }
  }
  // Währenddessen ausgeschaltet: nichts stehen lassen
  if (created && !(await getAutopilot()).on) return { created: 0, removed: removed + (await clearAutoPosts()) };
  const left = stockLeft(stock.approved, new Set([...stock.used, ...create.map(c => c.sourceKey)]));
  if (left < LOW_WEEKS * settings.days.length && (!settings.lowAt || now.getTime() - Date.parse(settings.lowAt) > 14 * DAY)) {
    // Nur wenn inzwischen niemand etwas umgestellt hat
    const row = await prisma.botConfig.findUnique({ where: { key: KEY } });
    const same = row && JSON.stringify(parseAutopilot(row.value)) === JSON.stringify(settings);
    const noted = same ? await prisma.botConfig.updateMany({ where: { key: KEY, value: row.value }, data: { value: JSON.stringify({ ...settings, lowAt: now.toISOString() }) } }) : { count: 0 };
    if (noted.count) await notifyUsers(await receivers(byId), "admin", { title: "Social Media: Vorrat wird knapp", body: `Es sind noch ${left} freigegebene Themen übrig. Gib neue frei, damit weiter regelmäßig etwas erscheint.`, url: "/admin/redaktion/vorrat" });
  }
  return { created, removed };
}

async function receivers(id: string): Promise<string[]> {
  const admins = await adminIds();
  return admins.includes(id) ? [id] : admins;
}

/** Einen Tag vorher: Folgennummer vergeben und Vorschau schicken, solange noch Zeit zum Stoppen ist */
export async function sendPreviews(now = new Date()): Promise<{ previews: number }> {
  const due = await prisma.contentPost.findMany({ where: { auto: true, approvedAt: { not: null }, publishedAt: null, previewedAt: null, scheduledAt: { gt: now, lte: new Date(now.getTime() + DAY) } }, orderBy: { scheduledAt: "asc" } });
  let previews = 0;
  for (const p of due) {
    const claimed = await prisma.contentPost.updateMany({ where: { id: p.id, previewedAt: null, updatedAt: p.updatedAt }, data: { previewedAt: now, ...(p.episode === null ? { episode: await nextEpisode(p.series) } : {}) } });
    if (!claimed.count) continue;
    await notifyUsers(await receivers(p.assigneeId ?? p.createdById), "admin", {
      title: "Nächster automatischer Beitrag", body: `„${p.title}“ (${seriesById(p.series)?.name ?? p.series}) ist für ${berlinDay(p.scheduledAt!) === berlinDay(now) ? "heute" : "morgen"}, ${formatBerlinTime(p.scheduledAt!, { hour: "2-digit", minute: "2-digit" })} Uhr geplant. Du kannst ihn noch ansehen, ändern oder stoppen.`, url: `/admin/redaktion/${p.id}`,
    });
    previews++;
  }
  return { previews };
}
