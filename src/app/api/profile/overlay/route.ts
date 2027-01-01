import { NextRequest, NextResponse } from "next/server";
import { sanitizeCommunityChat } from "@/components/overlay/communityChat";
import { getOverlayEditor } from "@/lib/studio/overlay-editor-auth";
import { prisma } from "@/lib/prisma";
import { ensureUserOverlayToken, buildStreamerOverlayUrl, STREAMER_OVERLAY_SETTINGS_PATH } from "@/lib/overlay";
import { parseOverlayControl, sanitizeLayout, sanitizePauseText, parseStreamerConfig, sanitizeClipConfig } from "@/components/overlay/layout";
import { addedTiles, keepWeb, sanitizeWebOverlay, webOverlayOf } from "@/components/overlay/webOverlay";
import { isPauseBackground } from "@/components/overlay/pauseBackgrounds";
import { ELEMENT_KEYS, PROFILE_ELEMENT_KEYS } from "@/components/overlay/types";
import { sanitizePauseWidgets, sanitizeClipWidgets, sanitizeCameraScene } from "@/components/overlay/sceneLayouts";
import { invalidateStreamerConfig } from "@/lib/overlay-state";
import { TWITCH_ELEMENT_KEYS, sanitizeAlertConfig, sanitizeFollowGoal } from "@/components/overlay/twitchTypes";
import { sanitizeTheme } from "@/components/overlay/theme";
import { sanitizeEventLookPref } from "@/components/overlay/eventLook";
import { sanitizeThemeRules } from "@/components/overlay/themeRules";
import { FRAME_ELEMENT_KEYS, sanitizeFrameConfig } from "@/components/overlay/frames";

async function requireStreamer() {
  // Website-Login oder Geräte-Schlüssel der Desktop-App (eingebetteter Editor)
  const editor = await getOverlayEditor();
  if (!editor) return { error: NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 }) };
  const user = await prisma.user.findUnique({ where: { id: editor.userId }, select: { id: true, twitchLogin: true } });
  if (!user) return { error: NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 }) };
  if (!user.twitchLogin) {
    return { error: NextResponse.json({ error: "Kein Twitch-Konto hinterlegt", code: "NO_TWITCH" }, { status: 400 }) };
  }
  return { userId: user.id, studio: editor.studio };
}

/** Fester Streamer-Link + Pfad der Einstellungsseite. */
export async function GET() {
  const r = await requireStreamer();
  if ("error" in r) return r.error;
  const token = await ensureUserOverlayToken(r.userId);
  return NextResponse.json({ overlayUrl: buildStreamerOverlayUrl(r.userId, token), settingsUrl: STREAMER_OVERLAY_SETTINGS_PATH });
}

/** Die Webseite ändert nur ihr einfaches Overlay und die Chat-Quelle, nie das Design aus OMA Hub Studio. */
async function saveWeb(userId: string, body: { web?: unknown; communityChat?: unknown }) {
  const current = await prisma.user.findUnique({ where: { id: userId }, select: { overlayLayoutJson: true, overlayControlJson: true } });
  const config = parseStreamerConfig(current?.overlayLayoutJson);
  const data: { overlayLayoutJson?: string; overlayControlJson?: string } = {};
  const web = sanitizeWebOverlay(body.web);
  if (web) {
    const added = addedTiles(webOverlayOf(config), web);
    const control = parseOverlayControl(current?.overlayControlJson);
    // Neu eingeschaltet: nicht mehr über die Live-Steuerung ausgeblendet lassen
    if (control.hidden.some(k => added.includes(k))) data.overlayControlJson = JSON.stringify({ ...control, hidden: control.hidden.filter(k => !added.includes(k)) });
    config.web = web;
  }
  if ("communityChat" in body) config.communityChat = sanitizeCommunityChat(body.communityChat, config.communityChat);
  data.overlayLayoutJson = JSON.stringify(config);
  await prisma.user.update({ where: { id: userId }, data });
  invalidateStreamerConfig(userId);
  return NextResponse.json({ ok: true, web: config.web, communityChat: config.communityChat });
}

/**
 * Von der Webseite: PUT { web?, communityChat? } (siehe saveWeb). Aus OMA Hub Studio:
 * PUT { event?, profile?, pauseLayout?, clipLayout?, twitchLayout?, pauseText?, lite?, pauseBackground?, clips?, togetherHint?, statusHint?, followGoal?, alerts?, theme?, eventLook?, themeRules?, frameLayout?, pauseFrameLayout?, frames?, cameraScene?, communityChat?, sceneTransitions? } — speichert die Einstellungen des festen
 * Streamer-Links. Nur mitgeschickte Felder ändern sich; event/profile = null setzt den Modus aufs
 * Standard-Layout zurück. Offene OBS-Quellen übernehmen die Änderung binnen ~2s.
 */
export async function PUT(req: NextRequest) {
  const r = await requireStreamer();
  if ("error" in r) return r.error;
  const body = await req.json().catch(() => null) as { event?: unknown; profile?: unknown; pauseText?: unknown; lite?: unknown; pauseBackground?: unknown; clips?: unknown; pauseLayout?: unknown; clipLayout?: unknown; togetherHint?: unknown; statusHint?: unknown; twitchLayout?: unknown; followGoal?: unknown; alerts?: unknown; theme?: unknown; eventLook?: unknown; themeRules?: unknown; frameLayout?: unknown; pauseFrameLayout?: unknown; frames?: unknown; cameraScene?: unknown; communityChat?: unknown; sceneTransitions?: unknown } | null;
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Ungültige Daten" }, { status: 400 });
  if (!r.studio) return saveWeb(r.userId, body);

  const event = body.event == null ? null : sanitizeLayout(body.event, ELEMENT_KEYS);
  const profile = body.profile == null ? null : sanitizeLayout(body.profile, PROFILE_ELEMENT_KEYS);
  const pauseLayout = body.pauseLayout == null ? null : sanitizePauseWidgets(body.pauseLayout);
  const clipLayout = body.clipLayout == null ? null : sanitizeClipWidgets(body.clipLayout);
  const twitchLayout = body.twitchLayout == null ? null : sanitizeLayout(body.twitchLayout, TWITCH_ELEMENT_KEYS);
  if ((body.event != null && !event) || (body.profile != null && !profile)
    || (body.pauseLayout != null && !pauseLayout) || (body.clipLayout != null && !clipLayout)
    || (body.twitchLayout != null && !twitchLayout)) {
    return NextResponse.json({ error: "Layout ungültig – mindestens ein Element muss aktiv sein" }, { status: 400 });
  }

  const current = await prisma.user.findUnique({ where: { id: r.userId }, select: { overlayLayoutJson: true } });
  let config = keepWeb(parseStreamerConfig(current?.overlayLayoutJson));
  if ("event" in body) config.event = event;
  if ("profile" in body) config.profile = profile;
  if ("pauseLayout" in body) config.pauseLayout = pauseLayout;
  if ("clipLayout" in body) config.clipLayout = clipLayout;
  if ("pauseText" in body) config.pauseText = sanitizePauseText(body.pauseText);
  if ("lite" in body) config.lite = body.lite === true;
  if ("togetherHint" in body) config.togetherHint = body.togetherHint !== false;
  if ("statusHint" in body) config.statusHint = body.statusHint !== false;
  if ("sceneTransitions" in body) config.sceneTransitions = body.sceneTransitions !== false;
  if ("pauseBackground" in body && isPauseBackground(body.pauseBackground)) config.pauseBackground = body.pauseBackground;
  // Teil-Update: nicht mitgeschickte Clip-Felder behalten ihren Wert.
  if ("clips" in body) config.clips = sanitizeClipConfig(body.clips, config.clips);
  if ("twitchLayout" in body) config.twitchLayout = twitchLayout;
  if ("followGoal" in body) config.followGoal = sanitizeFollowGoal(body.followGoal);
  // Teil-Update wie bei clips: nicht mitgeschickte Alert-Felder bleiben.
  if ("alerts" in body) config.alerts = sanitizeAlertConfig(body.alerts, config.alerts);
  if ("theme" in body) config.theme = sanitizeTheme(body.theme);
  if ("eventLook" in body) config.eventLook = sanitizeEventLookPref(body.eventLook);
  if ("themeRules" in body) config.themeRules = sanitizeThemeRules(body.themeRules);
  // Rahmen-Ebene darf leer sein (kein Kamera-Rahmen) — leer oder ungültig = null.
  if ("frameLayout" in body) config.frameLayout = sanitizeLayout(body.frameLayout, FRAME_ELEMENT_KEYS);
  if ("pauseFrameLayout" in body) config.pauseFrameLayout = sanitizeLayout(body.pauseFrameLayout, FRAME_ELEMENT_KEYS);
  if ("frames" in body) config.frames = sanitizeFrameConfig(body.frames, config.frames);
  if ("cameraScene" in body) config.cameraScene = sanitizeCameraScene(body.cameraScene);
  if ("communityChat" in body) config.communityChat = sanitizeCommunityChat(body.communityChat, config.communityChat);

  config = parseStreamerConfig(JSON.stringify(config)); // ältere Editoren können das frühere Namensbanner noch mitschicken
  await prisma.user.update({ where: { id: r.userId }, data: { overlayLayoutJson: JSON.stringify(config) } });
  invalidateStreamerConfig(r.userId);
  return NextResponse.json({ ok: true, ...config });
}
