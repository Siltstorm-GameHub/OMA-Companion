import { prisma } from "./prisma";
import { getCurrentSteamSales, getRecentSteamReleases, type SteamFeedItem } from "./steam-feed";
import { getXboxFeed, type XboxFeedItem } from "./xbox-feed";

/** Büro-Werkzeug "Spieletipp": Angebote und Neuheiten von Steam und Xbox, Spiele der Community zuerst. */
export interface GameTips {
  steamSales: SteamFeedItem[];
  steamReleases: SteamFeedItem[];
  /** Xbox: reduzierte Spiele aus dem Game-Pass-Umfeld, neu im Game Pass, bald nicht mehr im Game Pass. */
  xboxDeals: XboxFeedItem[];
  gamePassNew: XboxFeedItem[];
  gamePassLeaving: XboxFeedItem[];
}

/** Spiele, die in der Community zuletzt tatsächlich gespielt wurden (Event.game der letzten 120 Tage). */
async function getCommunityPlayedGameNames(): Promise<string[]> {
  const since = new Date(Date.now() - 120 * 86_400_000);
  const rows = await prisma.event.findMany({
    where: { game: { not: null }, startAt: { gte: since } },
    select: { game: true },
    distinct: ["game"],
    take: 50,
  });
  return rows.map(r => (r.game ?? "").toLowerCase().trim()).filter(g => g.length >= 3);
}

/**
 * Sortiert Steam-Items so, dass in der Community gespielte Spiele nach vorne
 * rutschen (Teilstring-Abgleich auf den Namen) — ohne die übrigen Treffer
 * komplett zu verdrängen: Steams eigene Reihenfolge bleibt innerhalb beider
 * Gruppen erhalten, danach wird auf `limit` gekappt.
 */
function prioritizeByCommunityGames<T extends { name: string }>(items: T[], communityGames: string[], limit: number): T[] {
  if (communityGames.length === 0) return items.slice(0, limit);
  const matches: T[] = [];
  const rest: T[] = [];
  for (const item of items) {
    const nameLower = item.name.toLowerCase();
    const isMatch = communityGames.some(g => nameLower.includes(g) || g.includes(nameLower));
    (isMatch ? matches : rest).push(item);
  }
  return [...matches, ...rest].slice(0, limit);
}

export async function getGameTips(): Promise<GameTips> {
  const [sales, releases, played, xbox] = await Promise.all([
    getCurrentSteamSales(15), getRecentSteamReleases(10), getCommunityPlayedGameNames(), getXboxFeed(),
  ]);
  return {
    steamSales: prioritizeByCommunityGames(sales, played, 10),
    // Weniger Neuheiten als Angebote: die Liste rutscht sonst schnell in Nischentitel ohne Community-Bezug ab.
    steamReleases: prioritizeByCommunityGames(releases, played, 5),
    xboxDeals: prioritizeByCommunityGames(xbox.deals, played, 10),
    gamePassNew: prioritizeByCommunityGames(xbox.gamePassNew, played, 10),
    gamePassLeaving: prioritizeByCommunityGames(xbox.gamePassLeaving, played, 10),
  };
}
