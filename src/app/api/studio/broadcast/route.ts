import { NextRequest, NextResponse } from "next/server";
import { getStudioUser } from "@/lib/studio/auth";
import { fetchChannelInfo, updateChannelInfo } from "@/lib/twitch-broadcaster";
import { parseBroadcastPatch } from "@/lib/studio/broadcast";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/studio/broadcast — Titel und Kategorie des eigenen Twitch-Kanals (für OMA Hub Studio). */
export async function GET(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  try {
    const info = await fetchChannelInfo(user.id);
    return NextResponse.json({ twitch: info, profileUrl: `${req.nextUrl.origin}/profile` }, { headers: NO_STORE });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502, headers: NO_STORE });
  }
}

/** PATCH /api/studio/broadcast — { title?, gameId? } setzen. Nur mit Twitch-Login samt Recht channel:manage:broadcast. */
export async function PATCH(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const parsed = parseBroadcastPatch(await req.json().catch(() => null));
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400, headers: NO_STORE });
  const r = await updateChannelInfo(user.id, parsed.patch);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
