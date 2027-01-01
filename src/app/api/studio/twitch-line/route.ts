import { NextRequest, NextResponse } from "next/server";
import { getStudioUser } from "@/lib/studio/auth";
import { parseLineSession, parseTwitchId } from "@/lib/studio/twitch-line";
import { subscribeStudioLine } from "@/lib/twitch-broadcaster";
import { profileImages } from "@/lib/twitch-events";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** POST { session } — Ereignisse des eigenen Kanals für die Twitch-Verbindung der App anmelden. 409 = nicht mit Twitch angemeldet. */
export async function POST(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const session = parseLineSession(await req.json().catch(() => null));
  if (!session) return NextResponse.json({ error: "Ungültige Daten" }, { status: 400, headers: NO_STORE });
  const r = await subscribeStudioLine(user.id, session);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}

/** GET ?user=<Twitch-ID> — Profilbild für einen Alert, der direkt von Twitch kam. */
export async function GET(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const id = parseTwitchId(req.nextUrl.searchParams.get("user"));
  if (!id) return NextResponse.json({ error: "Ungültige Daten" }, { status: 400, headers: NO_STORE });
  return NextResponse.json({ image: (await profileImages([id])).get(id) ?? null }, { headers: NO_STORE });
}
