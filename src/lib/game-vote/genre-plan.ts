/**
 * Genre-Plan der Spielwahl — reine Regeln (client-sicher), siehe genre-plan.test.ts.
 *
 * Für Reihen, deren Spiel je Termin per Abstimmung gewählt wird, legt man bei der Einrichtung fest, aus welchen
 * Spielgenres die Spiele eines Termins kommen dürfen (Schlüssel: Termin-Tag in Berlin, YYYY-MM-DD). Ohne Eintrag
 * sind alle Genres erlaubt.
 *
 * Wanderpokal des Termins: von Hand gewählt (pokal) oder — führen die erlaubten Genres zu genau einem Pokal —
 * schon damit fest. Sonst entscheidet das Siegerspiel (Spielgenres ∩ erlaubte Genres); geht das nicht eindeutig,
 * wählen Verwalter den Pokal bei der Regel-Freigabe.
 */

import type { EventGenre } from "@prisma/client";
import { GENRES } from "@/lib/app-icons";
import { cleanPlayGenres, playGenresOf, type PlayGenre } from "@/lib/games/play-genres";
import { eventGenreOptions, suggestEventGenre } from "@/lib/games/event-genre";

export interface GenrePlanEntry { genres: PlayGenre[]; pokal: EventGenre | null }
export type GenrePlan = Record<string, GenrePlanEntry>;

const EVENT_GENRE_KEYS = new Set<string>(GENRES.map(g => g.value));
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Termin-Tag in Berlin (Schlüssel des Plans) */
export function planDayKey(date: Date | string): string {
  return new Date(date).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
}

function cleanEntry(raw: unknown): GenrePlanEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { genres?: unknown; pokal?: unknown };
  const genres = cleanPlayGenres(r.genres);
  const pokal = typeof r.pokal === "string" && EVENT_GENRE_KEYS.has(r.pokal) ? r.pokal as EventGenre : null;
  return genres.length > 0 || pokal ? { genres, pokal } : null;
}

export function sanitizeGenrePlan(input: unknown): GenrePlan {
  const out: GenrePlan = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) return out;
  for (const [day, raw] of Object.entries(input as Record<string, unknown>)) {
    if (!DAY.test(day)) continue;
    const e = cleanEntry(raw);
    if (e) out[day] = e;
  }
  return out;
}

export function parseGenrePlan(json: string | null | undefined): GenrePlan {
  if (!json) return {};
  try { return sanitizeGenrePlan(JSON.parse(json)); } catch { return {}; }
}

/** Eintrag eines Termins (leer = alle Genres, Pokal offen) */
export function planEntryFor(plan: GenrePlan, startAt: Date | string): GenrePlanEntry {
  return plan[planDayKey(startAt)] ?? { genres: [], pokal: null };
}

/** Steht der Pokal schon vor der Wahl fest? (von Hand oder eindeutig aus den erlaubten Genres) */
export function fixedPokal(entry: GenrePlanEntry): EventGenre | null {
  if (entry.pokal) return entry.pokal;
  // Nur, wenn JEDES erlaubte Genre einen Pokal hat und alle zum selben führen (z. B. Brett- + Kartenspiel).
  // Sonst (z. B. Shooter + Action/Adventure) entscheidet das Siegerspiel.
  if (entry.genres.length === 0 || eventGenreOptions(entry.genres).length !== entry.genres.length) return null;
  return suggestEventGenre(entry.genres);
}

/** Darf das Spiel bei diesen erlaubten Genres zur Wahl stehen? (leer = alle) */
export function fitsGenres(game: { genres: readonly string[]; playGenresManual?: readonly string[] | null }, allowed: readonly string[]): boolean {
  if (allowed.length === 0) return true;
  return playGenresOf(game).some(g => allowed.includes(g));
}

/** Pokal aus dem Siegerspiel: nur seine Spielgenres, die erlaubt sind; eindeutig oder null */
export function pokalFromWinner(game: { genres: readonly string[]; playGenresManual?: readonly string[] | null }, allowed: readonly string[]): EventGenre | null {
  const own = playGenresOf(game);
  const relevant = allowed.length > 0 ? own.filter(g => allowed.includes(g)) : own;
  return suggestEventGenre(relevant);
}
