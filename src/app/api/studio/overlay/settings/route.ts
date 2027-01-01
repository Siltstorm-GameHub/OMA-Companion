import { NextRequest, NextResponse } from "next/server";
import { getStudioUser } from "@/lib/studio/auth";
import { loadOverlaySettings } from "@/app/(app)/(dashboard)/profile/overlay/loadSettings";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
/** Aufbau der Antwort. Erhöhen, wenn ein älterer Editor in OMA Hub Studio damit nicht mehr umgehen kann. */
const EDITOR_SCHEMA = 1;

/**
 * GET /api/studio/overlay/settings — alle Overlay-Einstellungen für den Editor, den OMA Hub Studio mitbringt
 * (src/studio-overlay/Editor.tsx). Gespeichert wird wie auf der Webseite über PUT /api/profile/overlay.
 */
export async function GET(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE });
  const data = await loadOverlaySettings(user.id);
  if (!data) return NextResponse.json({ error: "Konto nicht gefunden" }, { status: 400, headers: NO_STORE });
  if (data === "no-twitch") return NextResponse.json({ error: "Kein Twitch-Konto hinterlegt", code: "NO_TWITCH" }, { status: 400, headers: NO_STORE });
  // Der Streamer-Link mit seinem Schlüssel gehört nicht in die Editor-Seite
  const { overlayUrl, ...settings } = data;
  void overlayUrl;
  return NextResponse.json({ schema: EDITOR_SCHEMA, settings }, { headers: NO_STORE });
}
