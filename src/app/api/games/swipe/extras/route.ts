import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { getCardExtras } from "@/lib/games/card-extras";

const MAX_ITEMS = 6;

const idOf = (v: string | undefined) => {
  const n = v ? Number(v) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
};

/**
 * GET /api/games/swipe/extras?items=123:,:456,789:1011 — Zusatzinfos für die Vorderseiten mehrerer GameSwipe-Karten
 * auf einmal (Screenshots, Steam-Bewertung, Steam-Deck-Status, Spieldauer; siehe lib/games/card-extras.ts).
 * Jedes Element ist "steamAppId:igdbId" (eine Seite darf leer sein). Antwort: { items: CardExtras[] } in derselben
 * Reihenfolge. Getrennt vom Stapel, damit der schnell bleibt — die Karten laden die Infos nach.
 */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Nicht eingeloggt" }, { status: 401 });
  const raw = (req.nextUrl.searchParams.get("items") ?? "").split(",").filter(Boolean).slice(0, MAX_ITEMS);
  const ids = raw.map(r => {
    const [s, i] = r.split(":");
    return { steamAppId: idOf(s), igdbId: idOf(i) };
  });
  if (ids.length === 0 || ids.some(x => !x.steamAppId && !x.igdbId)) {
    return NextResponse.json({ error: "Spiel fehlt" }, { status: 400 });
  }
  const items = await Promise.all(ids.map(x => getCardExtras(x)));
  return NextResponse.json({ items }, { headers: { "Cache-Control": "private, max-age=3600" } });
}
