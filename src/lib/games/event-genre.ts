/**
 * Spielgenres → Event-Genre (EventGenre-Enum, bestimmt den Wanderpokal). Client-sicher.
 *
 * Ein Event zählt für genau einen Wanderpokal; ausgesucht wird er beim Anlegen des Events bzw. der Reihe.
 * Aus den Spielgenres (play-genres.ts) kommt nur ein Vorschlag: Passen sie zu genau einem Pokal, ist dessen
 * Genre vorausgewählt. Action/Adventure und RPG haben kein Event-Genre — dann (oder bei mehreren Pokalen)
 * entscheidet, wer das Event anlegt.
 */

import type { EventGenre } from "@prisma/client";
import { wanderpokalForGenre } from "@/lib/wanderpocal";
import { playGenresOf, type PlayGenre } from "./play-genres";

/** Spielgenres, die es auch als Event-Genre gibt (gleiche Schlüssel) */
const EVENT_GENRES: readonly string[] = ["arcade", "beat_em_up", "sport", "racing", "shooter", "community", "strategy", "card_game", "board_game"];

/** Event-Genres, die zu den Spielgenres passen (Reihenfolge wie die Spielgenres) */
export function eventGenreOptions(playGenres: readonly PlayGenre[]): EventGenre[] {
  return playGenres.filter(g => EVENT_GENRES.includes(g)) as EventGenre[];
}

/** Vorschlag: das passende Event-Genre, wenn alle Optionen zum selben Wanderpokal führen — sonst null */
export function suggestEventGenre(playGenres: readonly PlayGenre[]): EventGenre | null {
  const options = eventGenreOptions(playGenres);
  if (options.length === 0) return null;
  const pokale = new Set(options.map(g => wanderpokalForGenre(g)?.key ?? g));
  return pokale.size === 1 ? options[0] : null;
}

/** Vorschlag für ein Spiel aus der Spieleliste (Spielgenres von Hand oder abgeleitet) */
export function eventGenreForGame(game: { genres: readonly string[]; playGenresManual?: readonly string[] | null }): EventGenre | null {
  return suggestEventGenre(playGenresOf(game));
}
