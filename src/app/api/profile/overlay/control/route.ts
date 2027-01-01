import { NextRequest, NextResponse } from "next/server";
import { getOverlayEditorUserId } from "@/lib/studio/overlay-editor-auth";
import { controlSurface, markControlOpen } from "@/lib/overlay-watch";
import { overlayControlState, applyOverlayControl } from "@/lib/overlay-control";

/** Live-Steuerung des eigenen Streamer-Overlays (Seite /profile/overlay/live). Die Logik liegt in
 *  lib/overlay-control — die Desktop-App nutzt sie über /api/studio/overlay genauso. */

export async function GET() {
  const userId = await getOverlayEditorUserId();
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  await markControlOpen(userId); // OMA Hub Studio fragt ab jetzt öfter nach Befehlen
  const state = await overlayControlState(userId, await controlSurface(userId));
  if (!state) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  return NextResponse.json(state);
}

/** PUT — siehe applyOverlayControl (nur mitgeschickte Felder ändern sich). */
export async function PUT(req: NextRequest) {
  const userId = await getOverlayEditorUserId(); // auch Test-Alerts aus dem eingebetteten Editor der Desktop-App
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const r = await applyOverlayControl(userId, await req.json().catch(() => null), await controlSurface(userId));
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json(r);
}
