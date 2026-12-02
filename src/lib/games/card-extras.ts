/**
 * Zusatzinfos für die Vorderseite der GameSwipe-Karten laden (nur serverseitig — Steam erlaubt keine
 * Browser-Aufrufe, IGDB braucht die Twitch-Zugangsdaten). Auswertung: card-extras-parse.ts.
 *
 * Jede Quelle ist einzeln einen Tag gecacht (unstable_cache). Fällt eine Quelle aus, wirft ihr
 * Lader — dann wird nichts gecacht und die Karte zeigt die übrigen Infos; beim nächsten Abruf wird
 * es erneut versucht.
 */

import { unstable_cache } from "next/cache";
import {
  EMPTY_EXTRAS, parseDeckStatus, parseIgdbScreenshots, parseSteamReviews, parseSteamScreenshots, parseTimeToBeat,
  type CardExtras, type CardReviews, type CardScreenshot, type CardTimeToBeat, type DeckStatus,
} from "./card-extras-parse";
import { fetchIgdbCardRaw, findIgdbIdBySteamId, igdbConfigured } from "./igdb";

const UA = { "User-Agent": "OMA-Companion/1.0" };
const DAY = 86_400;
const TIMEOUT_MS = 6000;

async function steamJson(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  if (!res.ok) throw new Error(`Steam ${res.status}`);
  return res.json();
}

const steamScreenshots = unstable_cache(async (appId: number): Promise<CardScreenshot[]> => {
  const json = await steamJson(`https://store.steampowered.com/api/appdetails?appids=${appId}&l=german&cc=DE`) as
    Record<string, { success?: boolean; data?: { screenshots?: unknown } }>;
  return parseSteamScreenshots(json?.[String(appId)]?.data?.screenshots);
}, ["games-card-extras-steam-screenshots"], { revalidate: DAY });

const steamReviews = unstable_cache(async (appId: number): Promise<CardReviews | null> => {
  const json = await steamJson(
    `https://store.steampowered.com/appreviews/${appId}?json=1&language=all&purchase_type=all&num_per_page=0&filter=summary`,
  );
  return parseSteamReviews(json);
}, ["games-card-extras-steam-reviews"], { revalidate: DAY });

const steamDeck = unstable_cache(async (appId: number): Promise<DeckStatus | null> => {
  const json = await steamJson(`https://store.steampowered.com/saleaction/ajaxgetdeckappcompatibilityreport?nAppID=${appId}`);
  return parseDeckStatus(json);
}, ["games-card-extras-steam-deck"], { revalidate: DAY });

const igdbIdOfSteam = unstable_cache(
  async (appId: number): Promise<number | null> => findIgdbIdBySteamId(appId),
  ["games-card-extras-igdb-id"], { revalidate: 7 * DAY },
);

const igdbExtras = unstable_cache(async (igdbId: number): Promise<{ screenshots: CardScreenshot[]; timeToBeat: CardTimeToBeat | null }> => {
  const raw = await fetchIgdbCardRaw(igdbId);
  return { screenshots: parseIgdbScreenshots(raw.screenshots), timeToBeat: parseTimeToBeat(raw.timeToBeat) };
}, ["games-card-extras-igdb"], { revalidate: DAY });

/** Fehler einer Quelle protokollieren und mit `fallback` weitermachen */
async function safe<T>(label: string, p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch (err) {
    console.error(`[games] Karten-Infos (${label})`, err);
    return fallback;
  }
}

/**
 * Zusatzinfos zu einer Karte. Steam liefert Screenshots, Bewertung und Deck-Status, IGDB die Spieldauer
 * (und Screenshots, wenn es das Spiel nicht auf Steam gibt).
 */
export async function getCardExtras(ids: { steamAppId: number | null; igdbId: number | null }): Promise<CardExtras> {
  const { steamAppId } = ids;
  if (!steamAppId && !ids.igdbId) return EMPTY_EXTRAS;

  const igdbIdP = ids.igdbId
    ? Promise.resolve(ids.igdbId)
    : steamAppId && igdbConfigured() ? safe("IGDB-ID", igdbIdOfSteam(steamAppId), null) : Promise.resolve(null);
  const igdbP = igdbIdP.then(id => (id ? safe("IGDB", igdbExtras(id), null) : null));

  const [screens, reviews, deck, igdb] = await Promise.all([
    steamAppId ? safe("Screenshots", steamScreenshots(steamAppId), []) : Promise.resolve([] as CardScreenshot[]),
    steamAppId ? safe("Bewertung", steamReviews(steamAppId), null) : Promise.resolve(null),
    steamAppId ? safe("Steam Deck", steamDeck(steamAppId), null) : Promise.resolve(null),
    igdbP,
  ]);

  return {
    screenshots: screens.length > 0 ? screens : igdb?.screenshots ?? [],
    reviews,
    deck,
    timeToBeat: igdb?.timeToBeat ?? null,
  };
}
