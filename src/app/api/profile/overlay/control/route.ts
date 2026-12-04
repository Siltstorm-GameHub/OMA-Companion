import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { overlayControlState, applyOverlayControl } from "@/lib/overlay-control";

/** Live-Steuerung des eigenen Streamer-Overlays (Seite /profile/overlay/live). Die Logik liegt in
 *  lib/overlay-control — die Desktop-App nutzt sie über /api/studio/overlay genauso. */

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const state = await overlayControlState(session.user.id);
  if (!state) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  return NextResponse.json(state);
}

/** PUT — siehe applyOverlayControl (nur mitgeschickte Felder ändern sich). */
export async function PUT(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const r = await applyOverlayControl(session.user.id, await req.json().catch(() => null));
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json(r);
}
