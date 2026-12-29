/** Eigene Spiele (own-games.ts) in der Spieleliste anlegen — nur serverseitig. */

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { OWN_GAMES } from "./own-games";
import { gameNameKey, uniqueGameSlug } from "./slug";

/** Stand bis 29.12.2026 am Ende der Beschreibung von OMAgeddon. Nur der unveränderte alte Text wird ersetzt. */
const OLD_BETA_NOTE = " Noch eine Testversion.";

/**
 * Legt fehlende eigene Spiele an. Gibt es den Eintrag schon (z. B. von Hand als Freitext angelegt), werden nur
 * leere Angaben ergänzt und ein wartender Eintrag freigeschaltet — Änderungen und Ausblenden durchs Team bleiben.
 */
export async function ensureOwnGames(): Promise<{ created: number; completed: number }> {
  let created = 0, completed = 0;
  for (const own of OWN_GAMES) {
    const nameKey = gameNameKey(own.name);
    const now = new Date();
    const game = await prisma.game.findUnique({ where: { nameKey } });
    if (!game) {
      const slugs = new Set((await prisma.game.findMany({ select: { slug: true } })).map(g => g.slug));
      const res = await prisma.game.createMany({
        data: [{
          slug: uniqueGameSlug(own.name, s => slugs.has(s)), nameKey, name: own.name, coverUrl: own.coverUrl, releaseYear: own.releaseYear,
          ...own.fields, status: "APPROVED",
          // Kein Abgleich mit Steam/IGDB, kein eigener Gameserver
          enrichedAt: now, modesCheckedAt: now, genresCheckedAt: now, serverCapable: false, serverSource: "team",
        }],
        skipDuplicates: true, // gleichzeitiger Lauf von Deploy und Cron
      });
      created += res.count;
      continue;
    }
    const f = own.fields;
    const data: Prisma.GameUpdateInput = {
      // Genaue Schreibweise: Events erkennen OMA Blocks am Namen (isBlocksGame)
      ...(game.name !== own.name && { name: own.name }),
      ...(!game.coverUrl && { coverUrl: own.coverUrl }),
      ...(game.releaseYear === null && { releaseYear: own.releaseYear }),
      ...((!game.description || game.description === `${f.description}${OLD_BETA_NOTE}`) && { description: f.description }),
      ...(game.genres.length === 0 && { genres: f.genres }),
      ...(game.modes.length === 0 && { modes: f.modes }),
      ...(game.platforms.length === 0 && { platforms: f.platforms }),
      ...(game.isFree === null && { isFree: f.isFree }),
      ...(game.minPlayers === null && { minPlayers: f.minPlayers }),
      ...(game.maxPlayers === null && { maxPlayers: f.maxPlayers }),
      ...(game.sessionLength === null && { sessionLength: f.sessionLength }),
      ...(game.enrichedAt === null && { enrichedAt: now }),
      ...(game.status === "PENDING" && { status: "APPROVED" }),
    };
    if (Object.keys(data).length === 0) continue;
    await prisma.game.update({ where: { id: game.id }, data });
    completed++;
  }
  return { created, completed };
}
