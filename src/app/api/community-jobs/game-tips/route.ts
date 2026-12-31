import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { getGameTips } from "@/lib/game-tips";

export const dynamic = "force-dynamic";

/** Büro-Werkzeug "Spieletipp": Angebote und Neuheiten von Steam und Xbox. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  return NextResponse.json(await getGameTips());
}
