import { NextRequest, NextResponse } from "next/server";
import { getStudioUser } from "@/lib/studio/auth";
import { getAppAccessToken } from "@/lib/twitch";
import { cleanQuery, mapCategories } from "@/lib/studio/broadcast";

export const dynamic = "force-dynamic";

/** GET /api/studio/categories?q=elden — Twitch-Kategorien (Spiele) für die Auswahl in OMA Hub Studio. */
export async function GET(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401 });
  const q = cleanQuery(req.nextUrl.searchParams.get("q"));
  if (!q) return NextResponse.json({ categories: [] });
  try {
    const token = await getAppAccessToken();
    const res = await fetch(`https://api.twitch.tv/helix/search/categories?first=10&query=${encodeURIComponent(q)}`, {
      headers: { "Client-ID": process.env.TWITCH_CLIENT_ID ?? "", Authorization: `Bearer ${token}` },
      next: { revalidate: 600 },
    });
    if (!res.ok) return NextResponse.json({ error: `Twitch: Fehler ${res.status}` }, { status: 502 });
    return NextResponse.json({ categories: mapCategories(await res.json()) }, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch {
    return NextResponse.json({ error: "Twitch nicht erreichbar" }, { status: 502 });
  }
}
