import { prisma } from "@/lib/prisma";
import { getStreamerConfig, getLinkOverlayPayload, invalidateStreamerConfig, explainStreamerEventMode, getStreamerEventCandidates } from "@/lib/overlay-state";
import { parseOverlayControl, parseStreamerConfig, sanitizeControl, activeZoom, showsBracket, showsTable } from "@/components/overlay/layout";
import {
  ELEMENT_LABELS, PROFILE_ELEMENT_LABELS, ZOOMABLE_ELEMENTS, ZOOMABLE_PROFILE_ELEMENTS, ELEMENT_KEYS, PROFILE_ELEMENT_KEYS,
  OVERLAY_SCENES, type StreamerOverlayPayload, type OverlayControl, type OverlayScene,
} from "@/components/overlay/types";
import { getOverlayClips } from "@/lib/overlay-clips";
import { TWITCH_ELEMENT_KEYS, TWITCH_ELEMENT_LABELS, TWITCH_EVENT_TYPES, type TwitchEventType } from "@/components/overlay/twitchTypes";
import { placeInConfig, studioSceneElements } from "@/components/overlay/studioPatch";
import { cameraSceneRect } from "@/components/overlay/sceneLayouts";
import { isGreenscreen } from "@/components/overlay/frames";
import { keepWeb, placeInWeb, webOverlayOf, WEB_TILES } from "@/components/overlay/webOverlay";
import { recordTestEvent } from "@/lib/twitch-events";

/** Live-Steuerung des eigenen Streamer-Overlays — gemeinsam genutzt von der Webseite
 *  (/api/profile/overlay/control, Anmeldung per Sitzung) und der Desktop-App (/api/studio/overlay,
 *  Geräte-Schlüssel). Wirkt nur auf das Overlay dieses Users — die Event-weite Steuerung des
 *  Touchscreen-Widgets bleibt davon unberührt (siehe getStreamerOverlayPayload). */

const ZOOM_SECONDS_MIN = 3;
const ZOOM_SECONDS_MAX = 600;
const COUNTDOWN_MINUTES_MAX = 120;

/** Twitch-Kacheln — in beiden Modi dabei, sobald der Streamer mit Twitch angemeldet ist. */
function twitchElements(payload: StreamerOverlayPayload) {
  const t = payload.twitch;
  if (!t?.connected) return [];
  const available: Record<string, boolean> = { lastFollower: !!t.lastFollower, lastSub: !!t.lastSub, followGoal: t.followers != null };
  return TWITCH_ELEMENT_KEYS.map(key => ({ key, label: TWITCH_ELEMENT_LABELS[key], available: available[key], zoomable: false }));
}

/** Was zeigt das Overlay gerade, und welche Elemente haben Inhalt? */
function describe(payload: StreamerOverlayPayload) {
  if (payload.mode === "event") {
    const e = payload.event;
    const hasMatches = e.matches.length > 0;
    const available: Record<string, boolean> = {
      brand: true,
      liveinfo: true,
      ticker: e.matches.some(m => m.playedAt || m.player1Id || m.entries.length > 0),
      // Gruppenphase + K.O.: Baum erst, wenn es K.O.-Matches gibt
      bracket: showsBracket(e.format) && e.matches.some(m => m.groupIndex == null),
      table: showsTable(e.format) && (hasMatches || e.participants.length > 0),
      seriesTable: (e.seriesTable?.ranking.length ?? 0) > 0,
      participants: e.participants.length > 0,
    };
    return {
      mode: "event" as const,
      title: e.title,
      // Zoom, den gerade das Touchscreen-Widget fürs ganze Event gesetzt hat (Info für die Seite).
      eventZoom: e.control.zoom,
      elements: [...ELEMENT_KEYS.map(key => ({
        key, label: ELEMENT_LABELS[key], available: available[key], zoomable: ZOOMABLE_ELEMENTS.includes(key),
      })), ...twitchElements(payload)],
    };
  }
  const p = payload.profile;
  const available: Record<string, boolean> = {
    brand: true, rank: true,
    nextEvent: p.upcomingEvents.length > 0,
    community: p.community.length > 0,
    liveMembers: p.liveMembers.length > 0,
  };
  return {
    mode: "profile" as const,
    title: null,
    eventZoom: null,
    elements: [...PROFILE_ELEMENT_KEYS.map(key => ({
      key, label: PROFILE_ELEMENT_LABELS[key], available: available[key], zoomable: ZOOMABLE_PROFILE_ELEMENTS.includes(key),
    })), ...twitchElements(payload)],
  };
}

/** Steuerungszustand — mit Restzeit statt Zeitstempel, damit der Countdown nicht
 *  von der (evtl. falsch gehenden) Uhr des Geräts abhängt. */
export function controlResponse(control: OverlayControl) {
  const zoom = activeZoom(control);
  return {
    control: { ...control, zoom, zoomUntil: zoom ? control.zoomUntil : null },
    zoomRemainingMs: zoom && control.zoomUntil ? Math.max(0, control.zoomUntil - Date.now()) : null,
    countdownRemainingMs: control.countdownUntil ? Math.max(0, control.countdownUntil - Date.now()) : null,
  };
}

/** Vollständiger Zustand für eine Steuerungs-Oberfläche (Webseite oder App); null = kein Overlay. */
export async function overlayControlState(userId: string, surface: "studio" | "web" = "studio") {
  const stored = await getStreamerConfig(userId);
  if (!stored) return null;
  const payload = await getLinkOverlayPayload(userId, stored, { studio: surface === "studio" });
  if (!payload) return null;

  // Wie viele Clips der Loop gerade hat — damit leere Clip-Szenen in der Steuerung erklärbar sind.
  const [clips, eventReason, eventOptions] = await Promise.all([
    getOverlayClips(userId, payload.clips).catch(() => []),
    // Ohne Turniermodus: erklären, warum (läuft etwas, bei dem der User nicht dabei/nicht live ist?)
    payload.mode === "profile" ? explainStreamerEventMode(userId).catch(() => null) : Promise.resolve(null),
    // Laufende Events, bei denen der User dabei ist — mehrere = Auswahl in der Live-Steuerung.
    getStreamerEventCandidates(userId).catch(() => []),
  ]);
  const all = describe(payload);
  // Der OBS-Link hat nur die Kacheln der Webseite
  const shown = surface === "studio" ? all : { ...all, elements: all.elements.filter(e => (WEB_TILES[all.mode] as string[]).includes(e.key)) };
  // Von der Event-Steuerung ausgeblendet (gilt für alle Overlays des Events), nicht vom Streamer selbst
  const locked = payload.mode === "event" ? payload.event.control.hidden.filter(k => !stored.control.hidden.includes(k)) : [];
  return {
    surface, ...shown, ...controlResponse(stored.control), clipCount: clips.length, eventReason,
    // Twitch-Login vorhanden → Test-Alerts möglich (Live-Steuerung, Desktop-App)
    twitchConnected: !!payload.twitch?.connected,
    // Gibt gerade ein Event den Stil vor? (Hinweis in der App: OMA Originals gehen vor jedem eigenen Look)
    eventLook: payload.mode === "event" && payload.themeSource === "event" ? { original: !!payload.event.look?.original } : null,
    // Für OMA Hub Studio: Elemente jeder Szene, Texte und Grundstil (Abweichungen je Studio-Szene, siehe studioPatch.ts)
    sceneElements: studioSceneElements(payload, shown.elements, locked),
    texts: { pause: stored.config.pauseText, intro: stored.config.clips.introText, outro: stored.config.clips.outroText },
    // Platz der Kamera in der Kamera-Szene (px bei 1920×1080) — die App setzt die Kamera dort auf Klick hinein
    cameraRect: cameraSceneRect(payload.cameraScene.variant, isGreenscreen(payload.frames, "camera") && payload.cameraScene.greenscreenLook === "free"),
    base: { preset: stored.config.theme.preset, background: stored.config.pauseBackground },
    eventOptions, activeEventId: payload.mode === "event" ? payload.eventId : null,
  };
}

/**
 * { zoom?: key | null, zoomSeconds?: number | null, hidden?: key[], place?: { mode, keys }, scene?: OverlayScene, countdownMinutes?: number | null, skipClip?: true | number, eventChoice?: string | null, testAlert?: "follow"|"sub"|"gift"|"cheer"|"raid" } — nur
 * mitgeschickte Felder ändern sich. zoomSeconds = automatisch nach so vielen Sekunden beenden
 * (null/fehlt = bis zum Zurücksetzen). place = eingeschaltete Kacheln, die im Layout noch keinen Platz haben. Offene Quellen übernehmen die Änderung binnen ~2s.
 */
export async function applyOverlayControl(userId: string, raw: unknown, surface: "studio" | "web" = "studio"):
  Promise<{ error: string; status: number } | ({ ok: true } & ReturnType<typeof controlResponse>)> {
  const body = raw as { zoom?: unknown; zoomSeconds?: unknown; hidden?: unknown; place?: unknown; pause?: unknown; scene?: unknown; countdownMinutes?: unknown; skipClip?: unknown; eventChoice?: unknown; testAlert?: unknown } | null;
  if (!body || typeof body !== "object") return { error: "Ungültige Daten", status: 400 };

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { overlayControlJson: true } });
  if (!user) return { error: "Nicht gefunden", status: 404 };
  const place = body.place as { mode?: unknown; keys?: unknown } | null | undefined;
  const placeKeys = Array.isArray(place?.keys) ? place.keys.filter((k): k is string => typeof k === "string").slice(0, 20) : [];
  const control = parseOverlayControl(user.overlayControlJson);

  if ("zoom" in body) {
    const seconds = Number(body.zoomSeconds);
    control.zoom = typeof body.zoom === "string" ? body.zoom : null;
    control.zoomUntil = control.zoom && Number.isFinite(seconds) && seconds > 0
      ? Date.now() + Math.min(ZOOM_SECONDS_MAX, Math.max(ZOOM_SECONDS_MIN, seconds)) * 1000
      : null;
  }
  if ("hidden" in body) control.hidden = Array.isArray(body.hidden) ? body.hidden : [];
  if ("pause" in body) control.scene = body.pause === true ? "pause" : "gameplay"; // älteres Format
  if (OVERLAY_SCENES.includes(body.scene as OverlayScene)) control.scene = body.scene as OverlayScene;
  if (body.skipClip === true) control.clipSkip = Date.now(); // Clip-Loop springt zum nächsten Clip
  // Zahl = Sprungmarke der Desktop-App: Ihre eigene Quelle ist schon gesprungen und soll es nicht noch einmal tun
  else if (typeof body.skipClip === "number" && Math.abs(body.skipClip - Date.now()) < 86_400_000) control.clipSkip = Math.round(body.skipClip);
  // Für welches Event streame ich? (Event-ID, "none" = kein Turniermodus, null = automatisch)
  if ("eventChoice" in body) control.eventChoice = typeof body.eventChoice === "string" ? body.eventChoice : null;
  if ("countdownMinutes" in body) {
    // Intro-Countdown: Minuten ab jetzt, null/0 = beenden.
    const minutes = Number(body.countdownMinutes);
    control.countdownUntil = Number.isFinite(minutes) && minutes > 0
      ? Date.now() + Math.min(COUNTDOWN_MINUTES_MAX, minutes) * 60_000
      : null;
  }

  // Test-Alert: erscheint in allen offenen Quellen (ändert die Steuerung selbst nicht).
  if (TWITCH_EVENT_TYPES.includes(body.testAlert as TwitchEventType)) {
    await recordTestEvent(userId, body.testAlert as TwitchEventType);
    if (Object.keys(body).length === 1) return { ok: true, ...controlResponse(control) };
  }

  const next = sanitizeControl(control);
  const data: { overlayControlJson: string; overlayLayoutJson?: string } = { overlayControlJson: JSON.stringify(next) };
  if (placeKeys.length) {
    const row = await prisma.user.findUnique({ where: { id: userId }, select: { overlayLayoutJson: true } });
    const config = parseStreamerConfig(row?.overlayLayoutJson);
    const view = place?.mode === "event" ? "event" : "profile";
    const placed = surface === "web" ? { ...config, web: placeInWeb(webOverlayOf(config), view, placeKeys) } : placeInConfig(keepWeb(config), view, placeKeys);
    if (placed !== config) data.overlayLayoutJson = JSON.stringify(placed);
  }
  await prisma.user.update({ where: { id: userId }, data });
  invalidateStreamerConfig(userId);
  return { ok: true, ...controlResponse(next) };
}
