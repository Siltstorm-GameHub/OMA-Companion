import { NextRequest, NextResponse } from "next/server";
import { enrichPendingGames, importCommunityGames } from "@/lib/games/service";
import { syncStores } from "@/lib/games/store-sync";
import { refreshDiscoverCache } from "@/lib/games/discover-cache";
import { applyServerAutoDetection } from "@/lib/games/server-candidates-server";
import { refineListModes } from "@/lib/games/mode-refine";
import { refineListGenres } from "@/lib/games/genre-refine";
import { playGenresOf } from "@/lib/games/play-genres";
import { fillSteamReviews } from "@/lib/games/steam-reviews";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(req: NextRequest): boolean {
  return req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;
}

// Spieleliste aktuell halten: neue Spielnamen aus Events, Spieltagen, Gameservern, Profilen und
// Ideen übernehmen, einen Schwung Einträge mit Steam/IGDB ergänzen, Steam-Preise/Rabatte und den
// Game-Pass-Katalog abgleichen (neue Angebote → Hinweis an alle mit dem Spiel auf der Wunschliste) und
// bekannte Server-Spiele als OMA-Server-tauglich markieren (nur, wo noch nichts eingetragen ist), und
// Einträge mit unklarem Mehrspieler bzw. ohne Höchstzahl einmalig bei IGDB nachschlagen und Steam-Bewertungen vorhalten.
// Wird täglich um 05:20 UTC von Vercel Cron aufgerufen.
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const imported = await importCommunityGames();
  const enriched = await enrichPendingGames(10);
  const stores = await syncStores();
  refreshDiscoverCache("games-discover-feeds"); // neuer Game-Pass-Index
  const servers = await applyServerAutoDetection().catch(err => ({ error: String(err) }));
  // Bereinigung: unklarer Mehrspieler (kein Koop/PvP) oder keine Höchstzahl → bei IGDB nachschlagen
  const modes = await refineListModes().catch(err => ({ error: String(err) }));
  // Genres einmalig um die von IGDB ergänzen (Steam kennt z. B. keinen Shooter) — für die Spielgenres
  const genres = await refineListGenres().catch(err => ({ error: String(err) }));
  // Steam-Bewertungen der Liste vorab speichern (Steam lehnt Live-Abfragen manchmal ab)
  const reviews = await prisma.game
    .findMany({ where: { status: "APPROVED", steamAppId: { not: null } }, orderBy: { inCount: "desc" }, take: 300, select: { steamAppId: true } })
    .then(rows => fillSteamReviews(rows.map(r => r.steamAppId!), 10))
    .catch(err => ({ error: String(err) }));
  // Wie viele Spiele noch ohne Spielgenre sind (Mods ordnen sie von Hand zu: Filter "Ohne Genre")
  const withoutPlayGenre = await prisma.game
    .findMany({ where: { status: "APPROVED" }, select: { genres: true, playGenresManual: true } })
    .then(rows => rows.filter(r => playGenresOf(r).length === 0).length)
    .catch(err => ({ error: String(err) }));
  const result = { imported, enriched, stores, servers, modes, genres, withoutPlayGenre, reviews };
  console.log("[games] Cron game-list-sync", JSON.stringify(result));
  return NextResponse.json(result);
}
