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
  EMPTY_EXTRAS, MAX_SCREENSHOTS, PAGE_SCREENSHOTS, parseIgdbScreenshots, parseSteamRelease, parseSteamScreenshots, parseTimeToBeat,
  type CardExtras, type CardReviews, type CardScreenshot, type CardTimeToBeat,
} from "./card-extras-parse";
import { fetchIgdbCardRaw, findIgdbIdBySteamId, igdbConfigured } from "./igdb";
import { fetchSteamJson as steamJson, fetchSteamReviews, storeSteamReviews, storedSteamReviews } from "./steam-reviews";

const DAY = 86_400;

interface SteamDetails { screenshots: CardScreenshot[]; release: string | null }
const NO_DETAILS: SteamDetails = { screenshots: [], release: null };

const steamDetails = unstable_cache(async (appId: number): Promise<SteamDetails> => {
  const json = await steamJson(`https://store.steampowered.com/api/appdetails?appids=${appId}&l=german&cc=DE`) as
    Record<string, { success?: boolean; data?: { screenshots?: unknown; release_date?: unknown } }>;
  const data = json?.[String(appId)]?.data;
  return { screenshots: parseSteamScreenshots(data?.screenshots, PAGE_SCREENSHOTS), release: parseSteamRelease(data?.release_date) };
}, ["games-card-extras-steam-details-v1"], { revalidate: DAY });

// Erfolgreiche Abfragen landen zusätzlich im Vorrat (steam-reviews.ts) — für Zeiten, in denen Steam ablehnt
const steamReviews = unstable_cache(async (appId: number): Promise<CardReviews | null> => {
  const r = await fetchSteamReviews(appId);
  await storeSteamReviews(appId, r).catch(err => console.error("[games] Steam-Bewertung speichern", err));
  return r;
}, ["games-card-extras-steam-reviews"], { revalidate: DAY });

/** Live-Bewertung; lehnt Steam ab, die gespeicherte */
async function reviewsOf(appId: number): Promise<CardReviews | null> {
  try {
    return await steamReviews(appId);
  } catch (err) {
    const stored = await storedSteamReviews(appId).catch(() => null);
    if (!stored) console.error("[games] Karten-Infos (Bewertung)", err);
    return stored;
  }
}

const igdbIdOfSteam = unstable_cache(
  async (appId: number): Promise<number | null> => findIgdbIdBySteamId(appId),
  ["games-card-extras-igdb-id"], { revalidate: 7 * DAY },
);

const igdbExtras = unstable_cache(async (igdbId: number): Promise<{ screenshots: CardScreenshot[]; timeToBeat: CardTimeToBeat | null; players: CardExtras["players"] }> => {
  const raw = await fetchIgdbCardRaw(igdbId);
  return { screenshots: parseIgdbScreenshots(raw.screenshots, PAGE_SCREENSHOTS), timeToBeat: parseTimeToBeat(raw.timeToBeat), players: raw.players };
}, ["games-card-extras-igdb-v3"], { revalidate: DAY });

/** Fehler einer Quelle protokollieren und mit `fallback` weitermachen */
async function safe<T>(label: string, p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch (err) {
    console.error(`[games] Karten-Infos (${label})`, err);
    return fallback;
  }
}

const igdbIdFor = (ids: { steamAppId: number | null; igdbId: number | null }): Promise<number | null> => {
  if (ids.igdbId) return Promise.resolve(ids.igdbId);
  return ids.steamAppId && igdbConfigured() ? safe("IGDB-ID", igdbIdOfSteam(ids.steamAppId), null) : Promise.resolve(null);
};

/** Bilder aus dem Spiel für die Spieleseite: von Steam, sonst von IGDB (derselbe Tages-Cache wie die Karten) */
export async function getPageScreenshots(ids: { steamAppId: number | null; igdbId: number | null }): Promise<CardScreenshot[]> {
  const steam = ids.steamAppId ? (await safe("Screenshots", steamDetails(ids.steamAppId), NO_DETAILS)).screenshots : [];
  if (steam.length > 0) return steam;
  const igdbId = await igdbIdFor(ids);
  return igdbId ? (await safe("IGDB", igdbExtras(igdbId), null))?.screenshots ?? [] : [];
}

/**
 * Zusatzinfos zu einer Karte. Steam liefert Screenshots, Erscheinungsdatum und Bewertung, IGDB die Spieldauer
 * (und Screenshots, wenn es das Spiel nicht auf Steam gibt).
 */
export async function getCardExtras(ids: { steamAppId: number | null; igdbId: number | null }): Promise<CardExtras> {
  const { steamAppId } = ids;
  if (!steamAppId && !ids.igdbId) return EMPTY_EXTRAS;

  const igdbP = igdbIdFor(ids).then(id => (id ? safe("IGDB", igdbExtras(id), null) : null));

  const [steam, reviews, igdb] = await Promise.all([
    steamAppId ? safe("Screenshots", steamDetails(steamAppId), NO_DETAILS) : Promise.resolve(NO_DETAILS),
    steamAppId ? reviewsOf(steamAppId) : Promise.resolve(null),
    igdbP,
  ]);

  return {
    screenshots: (steam.screenshots.length > 0 ? steam.screenshots : igdb?.screenshots ?? []).slice(0, MAX_SCREENSHOTS),
    reviews,
    timeToBeat: igdb?.timeToBeat ?? null,
    players: igdb?.players ?? null,
    release: steam.release,
  };
}
