import { NextRequest, NextResponse } from "next/server";
import { findGameCoverUrl } from "@/lib/game-cover-server";

/**
 * Returns the cover URL for a game name (lib/game-cover-server.ts: feste Liste, Spieleliste, Steam, IGDB).
 * `live=1` skips the static map (used by GameCover when the static image failed to load).
 * GET /api/game-cover?name=Rainbow+Six+Siege
 */
export async function GET(req: NextRequest) {
  const name = req.nextUrl.searchParams.get("name")?.trim();
  if (!name) return NextResponse.json({ url: null });
  const live = req.nextUrl.searchParams.get("live") === "1";

  const url = await findGameCoverUrl(name, { skipStatic: live });
  return NextResponse.json({ url }, {
    headers: { "Cache-Control": url ? "public, max-age=3600" : "public, max-age=60" },
  });
}
