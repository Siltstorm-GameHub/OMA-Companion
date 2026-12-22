/**
 * Genres einmalig um die von IGDB ergänzen — nur serverseitig.
 *
 * Steam kennt nur grobe Genres (kein Shooter, Survival, Puzzle, Party, Kartenspiel …), viele Spiele haben dort
 * nur "Indie". IGDB weiß meist mehr. Ergänzt (nie entfernt) werden die Genres von Pool-Karten (GameSwipe) und
 * Spielen der Spieleliste; daraus leiten sich die Spielgenres ab (play-genres.ts). Jedes Spiel wird höchstens
 * einmal nachgeschlagen (genresCheckedAt). Die Abfragen sind gebündelt (ein paar IGDB-Aufrufe je 200 Spiele).
 */

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseFieldSources } from "./draft";
import { igdbConfigured, igdbGenresByIds, igdbGenresBySteamIds } from "./igdb";
import { GAME_GENRES, type GameGenre } from "./options";

const ORDER = Object.keys(GAME_GENRES);

/** Vereinigt bisherige und neue Genres in fester Reihenfolge; null = nichts Neues (rein, siehe Tests) */
export function addGenres(current: readonly string[], extra: readonly GameGenre[]): string[] | null {
  const set = new Set(current);
  const added = extra.filter(g => !set.has(g));
  if (added.length === 0) return null;
  return [...current, ...added].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
}

/** Pool-Karten: Genres von IGDB ergänzen. */
export async function refinePoolGenres(limit = 400): Promise<{ checked: number; refined: number }> {
  if (!igdbConfigured()) return { checked: 0, refined: 0 };
  const rows = await prisma.discoverPoolGame.findMany({
    where: { status: "ready", genresCheckedAt: null },
    orderBy: { rank: "asc" },
    take: limit,
    select: { steamAppId: true, genres: true },
  });
  if (rows.length === 0) return { checked: 0, refined: 0 };
  const found = await igdbGenresBySteamIds(rows.map(r => r.steamAppId));
  const now = new Date();
  let refined = 0;
  const unchanged: number[] = [];
  for (const r of rows) {
    const next = addGenres(r.genres, found.get(r.steamAppId) ?? []);
    if (!next) { unchanged.push(r.steamAppId); continue; }
    await prisma.discoverPoolGame.update({ where: { steamAppId: r.steamAppId }, data: { genres: next, genresCheckedAt: now } });
    refined++;
  }
  if (unchanged.length) await prisma.discoverPoolGame.updateMany({ where: { steamAppId: { in: unchanged } }, data: { genresCheckedAt: now } });
  return { checked: rows.length, refined };
}

/** Spieleliste: Genres von IGDB ergänzen (über die IGDB-ID, sonst die Steam-ID). */
export async function refineListGenres(limit = 400): Promise<{ checked: number; refined: number }> {
  if (!igdbConfigured()) return { checked: 0, refined: 0 };
  const rows = await prisma.game.findMany({
    where: { status: "APPROVED", genresCheckedAt: null, OR: [{ steamAppId: { not: null } }, { igdbId: { not: null } }] },
    orderBy: { inCount: "desc" },
    take: limit,
    select: { id: true, steamAppId: true, igdbId: true, genres: true, fieldSources: true },
  });
  if (rows.length === 0) return { checked: 0, refined: 0 };
  const [byIgdb, bySteam] = await Promise.all([
    igdbGenresByIds(rows.filter(r => r.igdbId).map(r => r.igdbId!)),
    igdbGenresBySteamIds(rows.filter(r => !r.igdbId && r.steamAppId).map(r => r.steamAppId!)),
  ]);
  const now = new Date();
  let refined = 0;
  const unchanged: string[] = [];
  for (const r of rows) {
    const extra = (r.igdbId ? byIgdb.get(r.igdbId) : r.steamAppId ? bySteam.get(r.steamAppId) : undefined) ?? [];
    const next = addGenres(r.genres, extra);
    if (!next) { unchanged.push(r.id); continue; }
    const sources = parseFieldSources(r.fieldSources);
    if (r.genres.length === 0) sources.genres = "igdb";
    await prisma.game.update({
      where: { id: r.id },
      data: { genres: next, genresCheckedAt: now, fieldSources: sources as Prisma.InputJsonObject },
    });
    refined++;
  }
  if (unchanged.length) await prisma.game.updateMany({ where: { id: { in: unchanged } }, data: { genresCheckedAt: now } });
  return { checked: rows.length, refined };
}
