import { NextRequest, NextResponse } from "next/server";
import { getStudioUser } from "@/lib/studio/auth";
import { STREAM_KEY_LOGIN_PATH } from "@/lib/studio/stream-key";
import { fetchStreamKey } from "@/lib/twitch-broadcaster";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** POST /api/studio/stream-key — eigenen Twitch-Stream-Schlüssel an OMA Hub Studio durchreichen (wird nicht gespeichert).
 *  Ohne Twitch-Login bzw. ohne das Recht: { need: "login", loginUrl } — die App öffnet die Adresse und fragt erneut. */
export async function POST(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const r = await fetchStreamKey(user.id);
  if ("need" in r) return NextResponse.json({ need: r.need, loginUrl: `${req.nextUrl.origin}${STREAM_KEY_LOGIN_PATH}` }, { headers: NO_STORE });
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status, headers: NO_STORE });
  return NextResponse.json({ key: r.key, login: r.login }, { headers: NO_STORE });
}
