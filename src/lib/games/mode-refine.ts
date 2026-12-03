/**
 * Unklare Mehrspieler-Spiele bei IGDB nachschlagen — nur serverseitig.
 *
 * Steam setzt bei vielen Spielen nur die Kategorie "Mehrspieler" ohne Koop/PvP (siehe unspecifiedMultiplayer
 * in options.ts) und kennt nie eine Höchstzahl an Spielern. IGDB weiß beides oft (needsIgdbModes). Abgeglichen werden:
 * - Pool-Karten (discover-pool.ts), deren Steam-Kategorien und Pool-Tags nichts Genaueres sagen bzw. ohne Höchstzahl
 * - Spiele der Spieleliste — außer, ein Mitglied hat die Modi selbst eingetragen (fieldSources "user")
 * Jedes Spiel wird höchstens einmal nachgeschlagen (igdbCheckedAt bzw. modesCheckedAt), IGDB-Aufrufe je Lauf
 * sind gedeckelt (IGDB erlaubt ~4 Anfragen/Sekunde).
 */

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { mergeIgdbModes, parseFieldSources, type GameFields } from "./draft";
import { poolModes } from "./discover-parse";
import { fetchIgdbGameDraft, findIgdbGameBySteamId, igdbConfigured } from "./igdb";
import { needsIgdbModes } from "./options";

type ModeFields = Pick<GameFields, "modes" | "minPlayers" | "maxPlayers">;

export async function igdbModes(ids: { steamAppId: number | null; igdbId: number | null }): Promise<ModeFields | null> {
  const d = ids.igdbId ? await fetchIgdbGameDraft(ids.igdbId) : ids.steamAppId ? await findIgdbGameBySteamId(ids.steamAppId) : null;
  return d ? { modes: d.modes, minPlayers: d.minPlayers, maxPlayers: d.maxPlayers } : null;
}

/** Mehrspieler ohne Koop/PvP oder ohne Höchstzahl — grobe Vorauswahl in der DB, genau prüft needsIgdbModes */
const CANDIDATES = { OR: [{ maxPlayers: null }, { NOT: { modes: { hasSome: ["coop", "pvp"] } } }] };

/** Pool-Karten mit unklarem Mehrspieler oder ohne Höchstzahl: Modi und Spielerzahl von IGDB ergänzen.
 *  Solche Karten erscheinen erst danach im Stapel (getPoolItems) — deshalb läuft das direkt nach dem Laden
 *  der Steam-Details, mit Zeitbudget statt fester Kleinstmenge. */
export async function refinePoolModes(limit = 80, budgetMs = 20_000): Promise<{ checked: number; refined: number }> {
  const until = Date.now() + budgetMs;
  if (!igdbConfigured()) return { checked: 0, refined: 0 };
  const rows = await prisma.discoverPoolGame.findMany({
    where: { status: "ready", igdbCheckedAt: null, ...CANDIDATES },
    orderBy: { rank: "asc" },
    take: limit * 6,
    select: { steamAppId: true, modes: true, steamTags: true, minPlayers: true, maxPlayers: true },
  });
  const todo = rows
    .filter(r => needsIgdbModes({ modes: poolModes(r.modes, r.steamTags, r.maxPlayers), minPlayers: r.minPlayers, maxPlayers: r.maxPlayers }))
    .slice(0, limit);
  let refined = 0, checked = 0;
  for (const r of todo) {
    if (Date.now() > until) break;
    checked++;
    const igdb = await igdbModes({ steamAppId: r.steamAppId, igdbId: null }).catch(err => {
      console.error("[games] IGDB-Modi (Pool)", err);
      return undefined;
    });
    if (igdb === undefined) break; // IGDB gestört → nächster Lauf
    // Gespeichert werden nur Steam- und IGDB-Modi; die Tag-Modi rechnet poolModes beim Lesen dazu
    const merged = mergeIgdbModes(r, igdb);
    await prisma.discoverPoolGame.update({
      where: { steamAppId: r.steamAppId },
      data: { igdbCheckedAt: new Date(), ...(merged ?? {}) },
    });
    if (merged) refined++;
  }
  return { checked, refined };
}

/**
 * Steam-Trend-Karten (steam-trends.ts): neue Einträge, die den Abgleich brauchen, bei IGDB nachschlagen und
 * das Ergebnis in IgdbModeCheck merken. Läuft direkt nach dem Aktualisieren der Trends.
 */
export async function refineTrendModes(
  items: { steamAppId: number; modes: readonly string[]; minPlayers: number | null; maxPlayers: number | null }[],
  budgetMs = 25_000,
): Promise<{ checked: number; found: number }> {
  if (!igdbConfigured()) return { checked: 0, found: 0 };
  const until = Date.now() + budgetMs;
  const need = items.filter(needsIgdbModes);
  const done = await prisma.igdbModeCheck.findMany({ where: { steamAppId: { in: need.map(i => i.steamAppId) } }, select: { steamAppId: true } });
  const have = new Set(done.map(d => d.steamAppId));
  let checked = 0, found = 0;
  for (const it of need) {
    if (have.has(it.steamAppId)) continue;
    if (Date.now() > until) break;
    const igdb = await igdbModes({ steamAppId: it.steamAppId, igdbId: null }).catch(err => {
      console.error("[games] IGDB-Modi (Trends)", err);
      return undefined;
    });
    if (igdb === undefined) break;
    checked++;
    if (igdb) found++;
    const data = { found: !!igdb, modes: igdb?.modes ?? [], minPlayers: igdb?.minPlayers ?? null, maxPlayers: igdb?.maxPlayers ?? null, checkedAt: new Date() };
    await prisma.igdbModeCheck.upsert({ where: { steamAppId: it.steamAppId }, create: { steamAppId: it.steamAppId, ...data }, update: data });
    have.add(it.steamAppId);
  }
  return { checked, found };
}

/** Spieleliste: unklare Mehrspieler-Einträge bzw. ohne Höchstzahl einmalig bei IGDB nachschlagen (Bereinigung, täglicher Cron). */
export async function refineListModes(limit = 20): Promise<{ checked: number; refined: number }> {
  if (!igdbConfigured()) return { checked: 0, refined: 0 };
  const rows = await prisma.game.findMany({
    where: {
      status: "APPROVED", modesCheckedAt: null,
      AND: [{ OR: [{ steamAppId: { not: null } }, { igdbId: { not: null } }] }, CANDIDATES],
    },
    orderBy: { inCount: "desc" },
    take: limit * 6,
    select: { id: true, steamAppId: true, igdbId: true, modes: true, minPlayers: true, maxPlayers: true, fieldSources: true },
  });
  // Modi von Hand eingetragen → Mitglied weiß es besser; Spielerzahl von Hand → wird unten nicht angefasst
  const todo = rows.filter(r => needsIgdbModes(r) && parseFieldSources(r.fieldSources).modes !== "user").slice(0, limit);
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
      if (merged.modes.length !== r.modes.length) sources.modes = "igdb";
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
