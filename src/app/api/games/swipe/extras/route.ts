import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { getCardExtras } from "@/lib/games/card-extras";

const idParam = (v: string | null) => {
  const n = v ? Number(v) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
};

/**
 * GET /api/games/swipe/extras?steam=123&igdb=456 — Zusatzinfos für die Vorderseite einer GameSwipe-Karte
 * (Screenshots, Steam-Bewertung, Steam-Deck-Status, Spieldauer; siehe lib/games/card-extras.ts).
 * Getrennt vom Stapel, damit der schnell bleibt — die Karte lädt die Infos nach.
 */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht eingeloggt" }, { status: 401 });
  const steamAppId = idParam(req.nextUrl.searchParams.get("steam"));
  const igdbId = idParam(req.nextUrl.searchParams.get("igdb"));
  if (!steamAppId && !igdbId) return NextResponse.json({ error: "Spiel fehlt" }, { status: 400 });
  const extras = await getCardExtras({ steamAppId, igdbId });
  return NextResponse.json(extras, { headers: { "Cache-Control": "private, max-age=3600" } });
}
