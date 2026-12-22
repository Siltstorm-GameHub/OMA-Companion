import { NextRequest, NextResponse } from "next/server";
import { gameGenreInfo } from "@/lib/games/event-genre-server";

/**
 * Spielgenres eines Spiels laut Spieleliste und der Vorschlag fürs Event-Genre (Wanderpokal), siehe
 * lib/games/event-genre-server.ts. GET /api/game-genre?name=Valorant
 */
export async function GET(req: NextRequest) {
  const info = await gameGenreInfo(req.nextUrl.searchParams.get("name"));
  return NextResponse.json(info, { headers: { "Cache-Control": "public, max-age=300" } });
}
