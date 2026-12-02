/**
 * Unklare Mehrspieler-Spiele bei IGDB nachschlagen — nur serverseitig.
 *
 * Steam setzt bei vielen Spielen nur die Kategorie "Mehrspieler" ohne Koop/PvP (siehe unspecifiedMultiplayer
 * in options.ts). IGDB kennt die Art des Mehrspielers oft. Abgeglichen werden:
 * - Pool-Karten (discover-pool.ts), deren Steam-Kategorien und Pool-Tags nichts Genaueres sagen
 * - Spiele der Spieleliste — außer, ein Mitglied hat die Modi selbst eingetragen (fieldSources "user")
 * Jedes Spiel wird höchstens einmal nachgeschlagen (igdbCheckedAt bzw. modesCheckedAt), IGDB-Aufrufe je Lauf
 * sind gedeckelt (IGDB erlaubt ~4 Anfragen/Sekunde).
 */

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { mergeIgdbModes, parseFieldSources, type GameFields } from "./draft";
import { poolModes } from "./discover-parse";
import { fetchIgdbGameDraft, findIgdbGameBySteamId, igdbConfigured } from "./igdb";
import { unspecifiedMultiplayer } from "./options";

type ModeFields = Pick<GameFields, "modes" | "minPlayers" | "maxPlayers">;

async function igdbModes(ids: { steamAppId: number | null; igdbId: number | null }): Promise<ModeFields | null> {
  const d = ids.igdbId ? await fetchIgdbGameDraft(ids.igdbId) : ids.steamAppId ? await findIgdbGameBySteamId(ids.steamAppId) : null;
  return d ? { modes: d.modes, minPlayers: d.minPlayers, maxPlayers: d.maxPlayers } : null;
}

/** Pool-Karten mit unklarem Mehrspieler: Modi und Spielerzahl von IGDB ergänzen. */
export async function refinePoolModes(limit = 15): Promise<{ checked: number; refined: number }> {
  if (!igdbConfigured()) return { checked: 0, refined: 0 };
  const rows = await prisma.discoverPoolGame.findMany({
    where: { status: "ready", igdbCheckedAt: null, NOT: { modes: { hasSome: ["coop", "pvp"] } } },
    orderBy: { rank: "asc" },
    take: limit * 4,
    select: { steamAppId: true, modes: true, steamTags: true, minPlayers: true, maxPlayers: true },
  });
  const todo = rows
    .filter(r => unspecifiedMultiplayer({ modes: poolModes(r.modes, r.steamTags), minPlayers: r.minPlayers, maxPlayers: r.maxPlayers }))
    .slice(0, limit);
  let refined = 0;
  for (const r of todo) {
    const igdb = await igdbModes({ steamAppId: r.steamAppId, igdbId: null }).catch(err => {
      console.error("[games] IGDB-Modi (Pool)", err);
      return undefined;
    });
    if (igdb === undefined) break; // IGDB gestört → nächster Lauf
    const merged = mergeIgdbModes(r, igdb);
    await prisma.discoverPoolGame.update({
      where: { steamAppId: r.steamAppId },
      data: { igdbCheckedAt: new Date(), ...(merged ?? {}) },
    });
    if (merged) refined++;
  }
  return { checked: todo.length, refined };
}

/** Spieleliste: unklare Mehrspieler-Einträge einmalig bei IGDB nachschlagen (Bereinigung, läuft im täglichen Cron). */
export async function refineListModes(limit = 15): Promise<{ checked: number; refined: number }> {
  if (!igdbConfigured()) return { checked: 0, refined: 0 };
  const rows = await prisma.game.findMany({
    where: {
      status: "APPROVED", modesCheckedAt: null,
      OR: [{ steamAppId: { not: null } }, { igdbId: { not: null } }],
      NOT: { modes: { hasSome: ["coop", "pvp"] } },
    },
    orderBy: { inCount: "desc" },
    take: limit * 4,
    select: { id: true, steamAppId: true, igdbId: true, modes: true, minPlayers: true, maxPlayers: true, fieldSources: true },
  });
  const todo = rows.filter(r => unspecifiedMultiplayer(r) && parseFieldSources(r.fieldSources).modes !== "user").slice(0, limit);
  let refined = 0;
  for (const r of todo) {
    const igdb = await igdbModes(r).catch(err => {
      console.error("[games] IGDB-Modi (Liste)", err);
      return undefined;
    });
    if (igdb === undefined) break;
    const merged = mergeIgdbModes(r, igdb);
    const sources = parseFieldSources(r.fieldSources);
    const playersFromUser = sources.minPlayers === "user" || sources.maxPlayers === "user";
    if (merged) {
      sources.modes = "igdb";
      if (!playersFromUser && merged.maxPlayers !== r.maxPlayers) { sources.minPlayers = "igdb"; sources.maxPlayers = "igdb"; }
    }
    await prisma.game.update({
      where: { id: r.id },
      data: {
        modesCheckedAt: new Date(),
        ...(merged ? {
          modes: merged.modes,
          ...(playersFromUser ? {} : { minPlayers: merged.minPlayers, maxPlayers: merged.maxPlayers }),
          fieldSources: sources as Prisma.InputJsonObject,
        } : {}),
      },
    });
    if (merged) refined++;
  }
  return { checked: todo.length, refined };
}
