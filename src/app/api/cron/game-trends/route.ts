import { NextRequest, NextResponse } from "next/server";
import { getSteamTrends, refreshSteamTrends } from "@/lib/games/steam-trends";
import { refineTrendModes } from "@/lib/games/mode-refine";
import { refreshDiscoverCache } from "@/lib/games/discover-cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(req: NextRequest): boolean {
  return req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;
}

// Steam-Trends für den GameSwipe-Stapel der Spieleliste neu aufbauen (meistgespielt, beliebte
// Neuerscheinungen, Topseller, beliebt und bald verfügbar — siehe lib/games/steam-trends.ts). Wird täglich um 05:40 UTC von Vercel Cron aufgerufen.
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const trends = await refreshSteamTrends();
  // Neue Trend-Spiele gleich bei IGDB abgleichen — vorher erscheinen sie nicht in GameSwipe (discover.ts)
  const modes = await getSteamTrends()
    .then(items => refineTrendModes(items, 20_000))
    .catch(err => ({ error: String(err) }));
  refreshDiscoverCache("games-discover-feeds");
  const items = await getSteamTrends().catch(() => []);
  const result = { ...trends, modes, trendsTotal: items.length };
  console.log("[games] Cron game-trends", JSON.stringify(result));
  return NextResponse.json(result);
}
