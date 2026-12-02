import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { listUserMatches } from "@/lib/games/matches";

/** GET /api/games/matches — eigene Matches (Spiele, bei denen man und mindestens ein anderer "Am Start" ist). */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht eingeloggt" }, { status: 401 });
  return NextResponse.json({ matches: await listUserMatches(user.id) });
}
