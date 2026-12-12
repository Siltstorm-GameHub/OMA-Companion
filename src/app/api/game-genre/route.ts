import { NextRequest, NextResponse } from "next/server";
import { eventGenreForGameName } from "@/lib/games/event-genre-server";

/**
 * Genre eines Spiels laut Spieleliste (lib/games/event-genre-server.ts), null = Spiel nicht in der Liste.
 * Die Formulare zeigen die Genre-Auswahl nur dann. GET /api/game-genre?name=Valorant
 */
export async function GET(req: NextRequest) {
  const name = req.nextUrl.searchParams.get("name")?.trim();
  if (!name) return NextResponse.json({ genre: null });
  const genre = await eventGenreForGameName(name);
  return NextResponse.json({ genre }, { headers: { "Cache-Control": "public, max-age=300" } });
}
