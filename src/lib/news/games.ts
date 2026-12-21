import { prisma } from "@/lib/prisma";
import { cachedInMemory } from "@/lib/memory-cache";
import { getDiscoverItems } from "@/lib/games/discover";
import { gameNameKey } from "@/lib/games/slug";
import { GAME_SUBSCRIPTIONS, type GameSubscription } from "@/lib/games/options";
import type { DiscoverItem } from "@/lib/games/deck-plan";
import type { GameNewsItem, NewsItem } from "./types";

/**
 * Games-News — nur aus kostenlosen Quellen ohne API-Key:
 *  1. Gratis-Spiele (Epic, Steam) aus dem Entdecken-Feed
 *  2. Updates: offizielle Steam-Meldungen (ISteamNews/GetNewsForApp, ohne Key)
 *  3. Neu im Abo, demnächst erscheinend, Steam-Trends, große Rabatte
 *
 * "Eure" Spiele = bei Events der letzten 90 Tage gespielt ODER in GameSwipe als "Am Start" bzw.
 * "Würde ich holen" markiert. Diese Spiele gehen überall vor und tragen ein Badge
 * ("Spielt ihr" / "3 von euch wollen es").
 *
 * OMA Rewind friert die Meldungen beim Erscheinen ein (NewsIssue.gamesJson); Dein Replay
 * (personalGameNews) holt sie für die eigenen Spiele frisch, mit Zwischenspeicher je Spiel.
 * Grenze: Patch-Meldungen gibt es nur für Steam-Spiele — für Konsolen-Spiele ohne Steam bleiben
 * Angebote, Abos und Erscheinungstermine.
 */

const STEAM_NEWS_URL = "https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/";
const MAX_UPDATE_GAMES = 8;
const UPDATE_MAX_AGE_DAYS = 35;
const SALE_MIN_PERCENT = 50;
/** Persönlich (Replay): schon ab diesem Rabatt erwähnenswert */
const PERSONAL_SALE_MIN_PERCENT = 30;
const DAY = 86_400_000;

interface SteamNewsItem { title?: string; url?: string; date?: number; feedname?: string }
interface Announcement { title: string; url: string; date: number }

const fmtDay = (iso: string) => new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", timeZone: "Europe/Berlin" }).format(new Date(iso));

/** Neueste offizielle Ankündigung eines Steam-Spiels (6 Stunden zwischengespeichert). */
function latestAnnouncement(appId: number): Promise<Announcement | null> {
  return cachedInMemory(`news:steam:${appId}`, 6 * 3600_000, async () => {
    try {
      const res = await fetch(`${STEAM_NEWS_URL}?appid=${appId}&count=8&maxlength=1&format=json`, { signal: AbortSignal.timeout(6000), cache: "no-store" });
      if (!res.ok) return null;
      const json = (await res.json()) as { appnews?: { newsitems?: SteamNewsItem[] } };
      // Nur Ankündigungen der Entwickler (Steam-Community-Ankündigungen), keine Presseartikel
      const item = (json.appnews?.newsitems ?? [])
        .filter(n => n.feedname === "steam_community_announcements" && n.title && n.date)
        .sort((a, b) => (b.date ?? 0) - (a.date ?? 0))[0];
      return item ? { title: item.title!.trim().slice(0, 120), url: item.url ?? `https://store.steampowered.com/news/app/${appId}`, date: item.date! * 1000 } : null;
    } catch {
      return null;
    }
  });
}

const gameSelect = { id: true, name: true, nameKey: true, steamAppId: true, coverUrl: true, discountPercent: true } as const;
type GameRow = { id: string; name: string; nameKey: string; steamAppId: number | null; coverUrl: string | null; discountPercent: number };
type CommunityGame = GameRow & { plays: number; interest: number };

/** Interesse aus GameSwipe: Spiel → Zahl der Mitglieder mit "Am Start"/"Würde ich holen". */
async function swipeInterest() {
  const [reactions, steamWishes] = await Promise.all([
    prisma.gameReaction.groupBy({ by: ["gameId"], where: { status: { in: ["in", "wish"] } }, _count: { _all: true } }),
    prisma.steamSwipe.groupBy({ by: ["steamAppId"], where: { status: "wish" }, _count: { _all: true } }),
  ]);
  return {
    byGameId: new Map(reactions.map(r => [r.gameId, r._count._all])),
    byAppId: new Map(steamWishes.map(r => [r.steamAppId, r._count._all])),
  };
}

/** Spiele der Community: bei Events gespielt (90 Tage) oder in GameSwipe gewünscht, sortiert nach Relevanz. */
async function communityGames(now: Date): Promise<CommunityGame[]> {
  const since = new Date(now.getTime() - 90 * DAY);
  const [events, interest] = await Promise.all([
    prisma.event.findMany({ where: { hidden: false, startAt: { gte: since, lt: now }, game: { not: null } }, select: { game: true } }),
    swipeInterest(),
  ]);
  const counts = new Map<string, number>();
  for (const e of events) if (e.game) counts.set(e.game, (counts.get(e.game) ?? 0) + 1);
  const names = [...counts.keys()];
  const keys = names.map(gameNameKey).filter(Boolean);
  const interestedIds = [...interest.byGameId.entries()].filter(([, n]) => n >= 2).map(([id]) => id);
  const rows = await prisma.game.findMany({
    where: { OR: [
      ...(names.length > 0 ? [{ nameKey: { in: keys } }, { aliases: { hasSome: names } }] : []),
      { id: { in: interestedIds } },
      { steamAppId: { in: [...interest.byAppId.keys()] } },
    ] },
    select: gameSelect,
  });
  return rows
    .map(r => ({
      ...r,
      plays: names.filter(n => gameNameKey(n) === r.nameKey || n === r.name).reduce((s, n) => s + (counts.get(n) ?? 0), 0),
      interest: Math.max(interest.byGameId.get(r.id) ?? 0, r.steamAppId ? interest.byAppId.get(r.steamAppId) ?? 0 : 0),
    }))
    .sort((a, b) => b.plays * 3 + b.interest - (a.plays * 3 + a.interest));
}

async function steamUpdates(games: CommunityGame[], now: Date): Promise<GameNewsItem[]> {
  const minDate = now.getTime() - UPDATE_MAX_AGE_DAYS * DAY;
  const withSteam = games.filter((g): g is CommunityGame & { steamAppId: number } => g.steamAppId !== null).slice(0, MAX_UPDATE_GAMES);
  const results = await Promise.all(withSteam.map(async g => {
    const a = await latestAnnouncement(g.steamAppId);
    if (!a || a.date < minDate) return null;
    return {
      kind: "update", name: g.name, title: a.title, image: g.coverUrl, url: a.url, source: "Steam",
      community: g.plays > 0, interest: g.interest,
    } satisfies GameNewsItem;
  }));
  return results.filter((x): x is NonNullable<typeof x> => x !== null);
}

function discoverSubtitle(i: DiscoverItem, kind: GameNewsItem["kind"]): string {
  return kind === "free" ? (i.freeUntil ? `Gratis bis ${fmtDay(i.freeUntil)}` : "Gerade gratis")
    : kind === "subscription" ? `Neu im ${i.subscriptions.map(s => GAME_SUBSCRIPTIONS[s as GameSubscription] ?? s).join(", ") || "Abo"}`
    : kind === "upcoming" ? (i.releaseDate ? `Erscheint am ${fmtDay(i.releaseDate)}` : "Erscheint bald")
    : "Gerade angesagt auf Steam";
}

export async function collectGameNews(now = new Date()): Promise<GameNewsItem[]> {
  const [games, discover] = await Promise.all([
    communityGames(now).catch(err => { console.error("[news] Community-Spiele", err); return [] as CommunityGame[]; }),
    getDiscoverItems().catch(err => { console.error("[news] Entdecken-Feed", err); return [] as DiscoverItem[]; }),
  ]);
  const byKey = new Map(games.map(g => [g.nameKey, g]));
  const byApp = new Map(games.filter(g => g.steamAppId).map(g => [g.steamAppId!, g]));
  const match = (i: DiscoverItem) => (i.steamAppId ? byApp.get(i.steamAppId) : undefined) ?? byKey.get(gameNameKey(i.name));
  const relevance = (i: DiscoverItem) => { const g = match(i); return g ? g.plays * 3 + g.interest : 0; };
  const fromDiscover = (i: DiscoverItem, kind: GameNewsItem["kind"]): GameNewsItem => {
    const g = match(i);
    const store = i.store === "epic" ? "Epic Games Store" : "Steam";
    const subtitle = discoverSubtitle(i, kind);
    return {
      kind, name: i.name, title: subtitle, subtitle, image: i.coverUrl, url: i.storeUrl,
      source: kind === "subscription" ? "Abo-Katalog" : store, community: (g?.plays ?? 0) > 0, interest: g?.interest ?? 0,
      ...(kind === "free" ? { freeUntil: i.freeUntil } : {}),
    };
  };
  const byRelevance = (a: DiscoverItem, b: DiscoverItem) => relevance(b) - relevance(a);

  const updates = await steamUpdates(games, now);
  const free = discover.filter(i => i.source === "free").sort(byRelevance).slice(0, 3).map(i => fromDiscover(i, "free"));
  const subscription = discover.filter(i => i.source === "subscription").sort(byRelevance).slice(0, 2).map(i => fromDiscover(i, "subscription"));
  const horizon = now.getTime() + 45 * DAY;
  const upcoming = discover
    .filter(i => (i.source === "upcoming" || i.source === "steam_soon") && i.releaseDate && new Date(i.releaseDate).getTime() <= horizon)
    .sort(byRelevance).slice(0, 2).map(i => fromDiscover(i, "upcoming"));
  const trends = discover.filter(i => i.source === "steam_top").sort(byRelevance).slice(0, 3).map(i => fromDiscover(i, "trend"));
  const sales: GameNewsItem[] = games
    .filter(g => g.steamAppId && g.discountPercent >= SALE_MIN_PERCENT && (g.plays > 0 || g.interest >= 2))
    .slice(0, 2)
    .map(g => ({
      kind: "sale", name: g.name, title: `−${g.discountPercent} % auf Steam`, subtitle: `−${g.discountPercent} % auf Steam`,
      image: g.coverUrl, url: `https://store.steampowered.com/app/${g.steamAppId}/`, source: "Steam", community: g.plays > 0, interest: g.interest,
    }));

  return [...free, ...updates, ...sales, ...subscription, ...upcoming, ...trends];
}

/**
 * Dein Replay — Neues zu den eigenen Spielen (GameSwipe "Am Start"/"Würde ich holen"):
 * gratis, erscheint bald, neu im Abo, im Angebot, frisches Update (letzte 8 Tage). Höchstens 3.
 */
export async function personalGameNews(userId: string, now: Date): Promise<NewsItem[]> {
  const [reactions, steamWishes, discover] = await Promise.all([
    prisma.gameReaction.findMany({ where: { userId, status: { in: ["in", "wish"] } }, select: { status: true, game: { select: gameSelect } } }),
    prisma.steamSwipe.findMany({ where: { userId, status: "wish" }, select: { steamAppId: true } }),
    getDiscoverItems().catch(() => [] as DiscoverItem[]),
  ]);
  if (reactions.length === 0 && steamWishes.length === 0) return [];
  const mine = reactions.map(r => r.game);
  const keys = new Set(mine.map(g => g.nameKey));
  const apps = new Set([...mine.map(g => g.steamAppId).filter((x): x is number => x !== null), ...steamWishes.map(w => w.steamAppId)]);
  const isMine = (i: DiscoverItem) => (i.steamAppId !== null && apps.has(i.steamAppId)) || keys.has(gameNameKey(i.name));
  const seen = new Set<string>();
  const out: NewsItem[] = [];
  const add = (name: string, item: NewsItem) => { const k = gameNameKey(name); if (seen.has(k)) return; seen.add(k); out.push(item); };

  const soon = now.getTime() + 14 * DAY;
  for (const i of discover.filter(isMine)) {
    const kind: GameNewsItem["kind"] | null =
      i.source === "free" ? "free"
      : i.source === "subscription" ? "subscription"
      : (i.source === "upcoming" || i.source === "steam_soon") && i.releaseDate && new Date(i.releaseDate).getTime() <= soon ? "upcoming"
      : null;
    if (kind) add(i.name, { title: i.name, subtitle: discoverSubtitle(i, kind), image: i.coverUrl, href: i.storeUrl ?? undefined, badge: kind === "free" ? "Gratis" : undefined });
  }
  for (const g of mine.filter(g => g.steamAppId && g.discountPercent >= PERSONAL_SALE_MIN_PERCENT)) {
    add(g.name, { title: g.name, subtitle: `−${g.discountPercent} % auf Steam`, image: g.coverUrl, href: `https://store.steampowered.com/app/${g.steamAppId}/`, badge: "Angebot" });
  }
  // Updates nur zu Spielen, die man selbst spielt ("Am Start"), höchstens 4 Abrufe (zwischengespeichert)
  const playing = reactions.filter(r => r.status === "in" && r.game.steamAppId).map(r => r.game).slice(0, 4);
  const news = await Promise.all(playing.map(async g => ({ g, a: await latestAnnouncement(g.steamAppId!) })));
  for (const { g, a } of news) {
    if (a && a.date >= now.getTime() - 8 * DAY) add(g.name, { title: a.title, subtitle: `${g.name} · Steam`, image: g.coverUrl, href: a.url, badge: "Update" });
  }
  return out.slice(0, 3);
}

export function parseGamesJson(json: string | null | undefined): GameNewsItem[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter(x => x && typeof x.name === "string" && typeof x.kind === "string") : [];
  } catch {
    return [];
  }
}
