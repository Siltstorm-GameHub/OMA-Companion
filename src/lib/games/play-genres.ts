/**
 * Spielgenres — die Einteilung der Spiele (Katalog und GameSwipe) nach den Event-Genres der Community,
 * erweitert um Action/Adventure und RPG. Client-sicher, kein Prisma.
 *
 * Die Spielgenres werden aus den feinen Genres (GAME_GENRES, kommen von Steam/IGDB) abgeleitet; Mods und
 * Admins können sie je Spiel von Hand setzen (Game.playGenresManual — nicht leer = gilt statt der Ableitung).
 * Ein Spiel kann mehrere Spielgenres haben. Spiele ohne passendes feines Genre bleiben ohne Spielgenre.
 *
 * Schlüssel, die es auch als Event-Genre gibt (EventGenre-Enum), sind identisch — so lässt sich der
 * Wanderpokal direkt ableiten. Action/Adventure und RPG haben kein Event-Genre.
 */

import type { GameGenre } from "./options";

export const PLAY_GENRES = {
  action_adventure: "Action/Adventure",
  rpg:              "RPG",
  strategy:         "Simulation/Strategie",
  shooter:          "Shooter",
  beat_em_up:       "Beat-em-Up",
  racing:           "Racing",
  sport:            "Sport",
  card_game:        "Kartenspiel",
  board_game:       "Brettspiel",
  community:        "Community",
  arcade:           "Arcade",
} as const;

export type PlayGenre = keyof typeof PLAY_GENRES;

export const PLAY_GENRE_KEYS = Object.keys(PLAY_GENRES) as PlayGenre[];

/** Feines Genre → Spielgenre */
export const GENRE_TO_PLAY: Record<GameGenre, PlayGenre> = {
  action:     "action_adventure",
  adventure:  "action_adventure",
  rpg:        "rpg",
  survival:   "rpg",
  mmo:        "rpg",
  sandbox:    "rpg",
  strategy:   "strategy",
  simulation: "strategy",
  shooter:    "shooter",
  fighting:   "beat_em_up",
  racing:     "racing",
  sport:      "sport",
  card_game:  "card_game",
  board_game: "board_game",
  party:      "community",
  puzzle:     "arcade",
  casual:     "arcade",
};

export function isPlayGenre(v: unknown): v is PlayGenre {
  return typeof v === "string" && v in PLAY_GENRES;
}

/** Gültige, eindeutige Spielgenres in fester Reihenfolge */
export function cleanPlayGenres(input: unknown): PlayGenre[] {
  const set = new Set(Array.isArray(input) ? input.filter(isPlayGenre) : []);
  return PLAY_GENRE_KEYS.filter(k => set.has(k));
}

/** Aus den feinen Genres abgeleitet (Reihenfolge wie PLAY_GENRES) */
export function derivePlayGenres(genres: readonly string[]): PlayGenre[] {
  return cleanPlayGenres(genres.map(g => GENRE_TO_PLAY[g as GameGenre]));
}

/** Spielgenres eines Spiels: von Hand gesetzt (Mods) oder abgeleitet */
export function playGenresOf(game: { genres: readonly string[]; playGenresManual?: readonly string[] | null }): PlayGenre[] {
  const manual = cleanPlayGenres(game.playGenresManual ?? []);
  return manual.length > 0 ? manual : derivePlayGenres(game.genres);
}

export function playGenreLabel(g: string): string {
  return PLAY_GENRES[g as PlayGenre] ?? g;
}
