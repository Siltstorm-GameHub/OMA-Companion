import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStudioUser } from "@/lib/studio/auth";
import { ensureUserOverlayToken, buildStreamerOverlayUrl, STREAMER_OVERLAY_SETTINGS_PATH } from "@/lib/overlay";
import { STUDIO_OVERLAY_EDITOR_PATH } from "@/lib/studio/overlay-editor-auth";
import { appBaseUrl } from "@/lib/brand";
import { overlayControlState, applyOverlayControl } from "@/lib/overlay-control";
import { studioLookCatalog } from "@/components/overlay/studioLook";
import { moveInConfig, sanitizeStudioMoves } from "@/components/overlay/studioPatch";
import { parseStreamerConfig } from "@/components/overlay/layout";
import { keepWeb } from "@/components/overlay/webOverlay";
import { invalidateStreamerConfig } from "@/lib/overlay-state";
import { SCENE_LABELS, OVERLAY_SCENES } from "@/components/overlay/types";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** Mitglied der Desktop-App mit Twitch-Konto (das Streamer-Overlay setzt eins voraus). */
async function studioStreamer(req: NextRequest) {
  const user = await getStudioUser(req);
  if (!user) return { error: NextResponse.json({ error: "Nicht verbunden" }, { status: 401, headers: NO_STORE }) };
  const u = await prisma.user.findUnique({ where: { id: user.id }, select: { twitchLogin: true } });
  if (!u?.twitchLogin) {
    return { error: NextResponse.json({ error: "Kein Twitch-Konto hinterlegt", code: "NO_TWITCH" }, { status: 400, headers: NO_STORE }) };
  }
  return { userId: user.id };
}

/**
 * GET /api/studio/overlay — für die Desktop-App: fester Streamer-Link (wird dort automatisch als
 * Browserquelle eingebunden, ohne `&scene=` → folgt der Live-Steuerung) und der Steuerungszustand.
 */
export async function GET(req: NextRequest) {
  const r = await studioStreamer(req);
  if ("error" in r) return r.error;
  const token = await ensureUserOverlayToken(r.userId);
  const state = await overlayControlState(r.userId);
  return NextResponse.json({
    overlayUrl: buildStreamerOverlayUrl(r.userId, token),
    settingsUrl: `${appBaseUrl()}${STREAMER_OVERLAY_SETTINGS_PATH}`,
    // Eingebetteter Editor in der App (App hängt den Geräte-Schlüssel selbst an, siehe lib/studio/overlay-editor-auth)
    editorUrl: `${appBaseUrl()}${STUDIO_OVERLAY_EDITOR_PATH}`,
    scenes: OVERLAY_SCENES.map(id => ({ id, label: SCENE_LABELS[id] })),
    // Stile und Hintergründe zur Auswahl je Setup und Szene in der App
    looks: studioLookCatalog(appBaseUrl()),
    state,
    // 2 = die Overlay-Seite nimmt Texte, Elemente, Live-Befehle und Verschieben direkt an (studioBridge.ts)
    // 3 = dazu `place`: Kacheln ohne Platz im Layout lassen sich einschalten
    // 4 = dazu `cam`: der Kamera-Rahmen folgt der Kamera
    direct: 4,
  }, { headers: NO_STORE });
}

/** PUT /api/studio/overlay — Live-Steuerung (Szene, Countdown, nächster Clip, Elemente, Event), wie /api/profile/overlay/control. */
export async function PUT(req: NextRequest) {
  const r = await studioStreamer(req);
  if ("error" in r) return r.error;
  const res = await applyOverlayControl(r.userId, await req.json().catch(() => null));
  if ("error" in res) return NextResponse.json({ error: res.error }, { status: res.status, headers: NO_STORE });
  return NextResponse.json(res, { headers: NO_STORE });
}

/** PATCH { moves: [{ layer, key, x, y, scale?, w? } | { layer: "alerts", key: "alerts", position }] } — in der App verschobene Elemente im Layout speichern. */
export async function PATCH(req: NextRequest) {
  const r = await studioStreamer(req);
  if ("error" in r) return r.error;
  const body = await req.json().catch(() => null) as { moves?: unknown } | null;
  const moves = sanitizeStudioMoves(body?.moves);
  if (!moves.length) return NextResponse.json({ error: "Ungültige Daten" }, { status: 400, headers: NO_STORE });
  const user = await prisma.user.findUnique({ where: { id: r.userId }, select: { overlayLayoutJson: true } });
  const config = moveInConfig(keepWeb(parseStreamerConfig(user?.overlayLayoutJson)), moves);
  await prisma.user.update({ where: { id: r.userId }, data: { overlayLayoutJson: JSON.stringify(config) } });
  invalidateStreamerConfig(r.userId);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
