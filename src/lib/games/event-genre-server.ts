/**
 * Event-Genre (Wanderpokal) aus der Spieleliste vorschlagen (nur Server): Spielname → Eintrag in /spiele →
 * dessen Spielgenres → EventGenre (Zuordnung in ./event-genre.ts). Die Formulare wählen den Vorschlag vor;
 * die APIs füllen ihn nur, wenn niemand ein Genre ausgewählt hat.
 */

import type { EventGenre } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { findGameSlug } from "./service";
import { eventGenreForGame, eventGenreOptions } from "./event-genre";
import { playGenresOf, type PlayGenre } from "./play-genres";

export async function eventGenreForGameName(name: string | null | undefined): Promise<EventGenre | null> {
  const n = typeof name === "string" ? name.trim() : "";
  if (!n) return null;
  const slug = await findGameSlug(n, null);
  if (!slug) return null;
  const game = await prisma.game.findUnique({ where: { slug }, select: { genres: true, playGenresManual: true } });
  return game ? eventGenreForGame(game) : null;
}

export interface GameGenreInfo {
  /** Spiel steht in der Spieleliste */
  listed: boolean;
  playGenres: PlayGenre[];
  /** Event-Genres, die zu den Spielgenres passen */
  options: EventGenre[];
  /** Vorschlag (eindeutig) oder null */
  genre: EventGenre | null;
}

export async function gameGenreInfo(name: string | null | undefined): Promise<GameGenreInfo> {
  const none: GameGenreInfo = { listed: false, playGenres: [], options: [], genre: null };
  const n = typeof name === "string" ? name.trim() : "";
  if (!n) return none;
  const slug = await findGameSlug(n, null);
  if (!slug) return none;
  const game = await prisma.game.findUnique({ where: { slug }, select: { genres: true, playGenresManual: true } });
  if (!game) return none;
  const playGenres = playGenresOf(game);
  return { listed: true, playGenres, options: eventGenreOptions(playGenres), genre: eventGenreForGame(game) };
}
