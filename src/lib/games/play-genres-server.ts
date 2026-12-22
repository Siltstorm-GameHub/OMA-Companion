/**
 * Spielgenres von Hand setzen (nur Mods/Admins) — serverseitig. Leere Auswahl = zurück zur Ableitung aus
 * den Genres (play-genres.ts). Jede Änderung landet im Protokoll (GameEdit, Feld PLAY_GENRES_EDIT_FIELD)
 * und lässt sich im Admin-Bereich zurücksetzen.
 */

import type { GameEdit } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cleanPlayGenres, playGenresOf, type PlayGenre } from "./play-genres";

export const PLAY_GENRES_EDIT_FIELD = "playGenresManual";

type Result<T = object> = ({ ok: true } & T) | { ok: false; status: number; error: string };

export async function setPlayGenres(
  user: { id: string; isModerator: boolean }, slug: string, input: unknown,
): Promise<Result<{ playGenres: PlayGenre[]; manual: boolean }>> {
  if (!user.isModerator) return { ok: false, status: 403, error: "Nur Mods und Admins können Spielgenres zuordnen" };
  if (!Array.isArray(input)) return { ok: false, status: 400, error: "genres muss eine Liste sein" };
  const next = cleanPlayGenres(input);
  const game = await prisma.game.findUnique({ where: { slug }, select: { id: true, genres: true, playGenresManual: true } });
  if (!game) return { ok: false, status: 404, error: "Spiel nicht gefunden" };
  const before = cleanPlayGenres(game.playGenresManual);
  if (JSON.stringify(before) !== JSON.stringify(next)) {
    await prisma.$transaction([
      prisma.game.update({ where: { id: game.id }, data: { playGenresManual: next } }),
      prisma.gameEdit.create({ data: { gameId: game.id, userId: user.id, field: PLAY_GENRES_EDIT_FIELD, oldValue: before, newValue: next } }),
    ]);
  }
  return { ok: true, playGenres: playGenresOf({ genres: game.genres, playGenresManual: next }), manual: next.length > 0 };
}

/** Protokoll-Eintrag zurücksetzen (revertGameEdit in service.ts) */
export async function revertPlayGenresEdit(edit: GameEdit & { game: { playGenresManual: string[] } }): Promise<Result> {
  const current = cleanPlayGenres(edit.game.playGenresManual);
  if (JSON.stringify(current) !== JSON.stringify(cleanPlayGenres(edit.newValue ?? []))) {
    return { ok: false, status: 409, error: "Die Spielgenres wurden seitdem geändert — bitte direkt im Spiel bearbeiten." };
  }
  await prisma.$transaction([
    prisma.game.update({ where: { id: edit.gameId }, data: { playGenresManual: cleanPlayGenres(edit.oldValue ?? []) } }),
    prisma.gameEdit.update({ where: { id: edit.id }, data: { revertedAt: new Date() } }),
  ]);
  return { ok: true };
}
