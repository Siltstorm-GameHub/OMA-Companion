/**
 * Steam-Bewertungen für die GameSwipe-Karten — nur serverseitig.
 *
 * Steam beantwortet appreviews von Server-IPs gelegentlich mit einer HTML-Seite statt JSON (Sperre bzw.
 * Drosselung). Deshalb:
 * - Antwort wird geprüft (HTML → klarer Fehler), bei Fehlschlag ein zweiter Versuch mit anderen Parametern
 * - jede erfolgreiche Abfrage landet in SteamReviewCache; scheitert Steam, zeigt die Karte den gespeicherten Wert
 * - die Crons (Entdecken-Pool, Spieleliste) füllen den Vorrat nach und nach auf, damit er schon da ist
 */

import { prisma } from "@/lib/prisma";
import { parseSteamReviews, type CardReviews } from "./card-extras-parse";

const HEADERS = {
  "User-Agent": "OMA-Companion/1.0",
  Accept: "application/json",
  "Accept-Language": "de-DE,de;q=0.9,en;q=0.8",
};
const TIMEOUT_MS = 6000;
/** Gespeicherte Bewertung gilt so lange als aktuell (danach füllen die Crons neu auf) */
const FRESH_MS = 7 * 86_400_000;

/** Steam-JSON laden; HTML-Antworten (Sperrseite, Fehlerseite) werfen einen verständlichen Fehler. */
export async function fetchSteamJson(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  if (!res.ok) throw new Error(`Steam ${res.status}`);
  const text = await res.text();
  if (/^\s*</.test(text)) throw new Error(`Steam lieferte HTML statt JSON (${res.status}, ${res.headers.get("content-type") ?? "?"})`);
  return JSON.parse(text);
}

const reviewUrls = (appId: number) => [
  `https://store.steampowered.com/appreviews/${appId}?json=1&language=all&purchase_type=all&num_per_page=0&filter=summary`,
  `https://store.steampowered.com/appreviews/${appId}?json=1&filter=all&language=all&review_type=all&purchase_type=all&num_per_page=0&cursor=*`,
];

/** Live bei Steam (zwei Versuche). null = zu wenige Reviews; wirft, wenn Steam beide Male ablehnt. */
export async function fetchSteamReviews(appId: number): Promise<CardReviews | null> {
  let last: unknown;
  for (const [i, url] of reviewUrls(appId).entries()) {
    if (i > 0) await new Promise(r => setTimeout(r, 400));
    try {
      return parseSteamReviews(await fetchSteamJson(url));
    } catch (err) {
      last = err;
    }
  }
  throw last;
}

/** Speichern; null (zu wenige Reviews) als Nullzeile, damit die Crons die App nicht jedes Mal neu abfragen */
export async function storeSteamReviews(appId: number, r: CardReviews | null): Promise<void> {
  const data = r ? { score: r.score, positivePercent: r.positivePercent, total: r.total } : { score: 0, positivePercent: 0, total: 0 };
  await prisma.steamReviewCache.upsert({ where: { steamAppId: appId }, create: { steamAppId: appId, ...data }, update: data });
}

/** Gespeicherte Bewertung (egal wie alt — besser als keine) */
export async function storedSteamReviews(appId: number): Promise<CardReviews | null> {
  const row = await prisma.steamReviewCache.findUnique({ where: { steamAppId: appId } });
  return row ? toReviews(row) : null;
}

export function toReviews(row: { score: number; positivePercent: number; total: number }): CardReviews | null {
  return parseSteamReviews({
    query_summary: {
      review_score: row.score,
      total_reviews: row.total,
      total_positive: Math.round((row.positivePercent / 100) * row.total),
    },
  });
}

/**
 * Vorrat auffüllen (Crons): Apps ohne bzw. mit veralteter Bewertung nacheinander abfragen, mit kurzer Pause.
 * Nach drei Fehlschlägen in Folge oder nach `budgetMs` Schluss — der Rest kommt beim nächsten Lauf (Cron-Zeitlimit).
 */
export async function fillSteamReviews(appIds: number[], limit = 15, budgetMs = 15_000): Promise<{ fetched: number; failed: number }> {
  const until = Date.now() + budgetMs;
  const ids = [...new Set(appIds)];
  if (ids.length === 0) return { fetched: 0, failed: 0 };
  const fresh = await prisma.steamReviewCache.findMany({
    where: { steamAppId: { in: ids }, fetchedAt: { gte: new Date(Date.now() - FRESH_MS) } },
    select: { steamAppId: true },
  });
  const have = new Set(fresh.map(f => f.steamAppId));
  const todo = ids.filter(id => !have.has(id)).slice(0, limit);
  let fetched = 0, failed = 0, inRow = 0;
  for (const id of todo) {
    if (Date.now() > until) break;
    try {
      await storeSteamReviews(id, await fetchSteamReviews(id));
      fetched++;
      inRow = 0;
    } catch (err) {
      failed++;
      if (++inRow >= 3) {
        console.error("[games] Steam-Bewertungen: Steam lehnt ab, Abbruch", err);
        break;
      }
    }
    await new Promise(r => setTimeout(r, 300));
  }
  return { fetched, failed };
}
