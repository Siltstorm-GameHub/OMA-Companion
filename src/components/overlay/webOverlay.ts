/**
 * Das einfache Overlay von oma-app.de: So sieht der Link für OBS aus. Immer OMA Glas (Event-Looks gehen von selbst vor),
 * sieben Kacheln, die man ein- und ausschalten, verschieben und in der Größe ändern kann, dazu Alerts, Leicht-Modus und
 * Übergänge. Alles andere steht fest.
 *
 * Gestaltet wird sonst nur in OMA Hub Studio. Dessen Einstellungen liegen in den übrigen Feldern der
 * StreamerOverlayConfig und haben mit diesen hier nichts zu tun: Die Webseite schreibt nur `web`, das Programm alles
 * andere – so kann keine Seite die andere überschreiben. Bewusst ohne React (Server, Seite und Tests).
 */
import { DEFAULT_EVENT_POSITIONS, DEFAULT_PROFILE_POSITIONS, defaultStreamerEventLayout, defaultProfileLayout, sanitizeLayout, type StreamerOverlayConfig } from "./layout";
import { DEFAULT_FRAME_CONFIG } from "./frames";
import { AUTO_PAUSE_BACKGROUND } from "./pauseBackgrounds";
import { musicVolume } from "./sceneMusic";
import { DEFAULT_THEME } from "./theme";
import { DEFAULT_ALERT_CONFIG, DEFAULT_TWITCH_POSITIONS, defaultTwitchLayout } from "./twitchTypes";
import { DEFAULT_ROTATE_SECONDS, snapScale, type LayoutEntry, type OverlayControl, type OverlayScene } from "./types";

export type WebView = "profile" | "event";
export type WebTileKey = "brand" | "nextEvent" | "community" | "bracket" | "table" | "seriesTable" | "lastFollower";
export type WebTiles = Partial<Record<WebTileKey, LayoutEntry>>;
/** Kacheln je Ansicht. „Logo & Kanal“ und „Letzter Follower“ gibt es in beiden: an oder aus gilt für beide, der Platz je Ansicht. */
export const WEB_TILES: Record<WebView, WebTileKey[]> = {
  profile: ["brand", "nextEvent", "community", "lastFollower"],
  event: ["brand", "bracket", "table", "seriesTable", "lastFollower"],
};
export const WEB_SHARED: WebTileKey[] = ["brand", "lastFollower"];

export type WebOverlay = {
  profile: WebTiles;
  event: WebTiles;
  alerts: boolean;
  lite: boolean;
  sceneTransitions: boolean;
  /** Lautstärke der Musik (sceneMusic.ts), 0 bis 100, 0 = aus */
  music: number;
};

export const webPosition = (view: WebView, key: WebTileKey): LayoutEntry =>
  ({ ...({ ...DEFAULT_PROFILE_POSITIONS, ...DEFAULT_EVENT_POSITIONS, ...DEFAULT_TWITCH_POSITIONS, ...(view === "profile" ? { brand: DEFAULT_PROFILE_POSITIONS.brand } : {}) })[key] });

/** Nur die erlaubten Kacheln, nur Platz und Größe. */
function tilesOf(view: WebView, raw: unknown): WebTiles {
  const l = sanitizeLayout({ elements: raw }, WEB_TILES[view]);
  return Object.fromEntries(Object.entries(l?.elements ?? {}).map(([k, e]) => [k, { x: e!.x, y: e!.y, ...(e!.scale ? { scale: snapScale(e!.scale) } : {}) }]));
}

/** An oder aus gilt für die gemeinsamen Kacheln in beiden Ansichten. */
function share(w: WebOverlay): WebOverlay {
  const out = { ...w, profile: { ...w.profile }, event: { ...w.event } };
  for (const k of WEB_SHARED) {
    if (out.profile[k] && !out.event[k]) out.event[k] = webPosition("event", k);
    if (out.event[k] && !out.profile[k]) out.profile[k] = webPosition("profile", k);
  }
  return out;
}

export function sanitizeWebOverlay(raw: unknown): WebOverlay | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  return share({ profile: tilesOf("profile", r.profile), event: tilesOf("event", r.event), alerts: r.alerts !== false, lite: r.lite === true, sceneTransitions: r.sceneTransitions !== false, music: musicVolume(r.music) });
}

/** Gespeicherter Stand. Wer vorher schon ein Overlay hatte, behält Platz und Größe der Kacheln, die es noch gibt. */
export function webOverlayOf(c: StreamerOverlayConfig): WebOverlay {
  if (c.web) return c.web;
  const twitch = (c.twitchLayout ?? defaultTwitchLayout()).elements;
  return share({
    profile: tilesOf("profile", { ...(c.profile ?? defaultProfileLayout()).elements, ...twitch }),
    event: tilesOf("event", { ...(c.event ?? defaultStreamerEventLayout()).elements, ...twitch }),
    alerts: c.alerts.enabled, lite: c.lite, sceneTransitions: c.sceneTransitions, music: 0,
  });
}

/** Vor dem ersten Speichern aus dem Programm: den bisherigen Stand des OBS-Links festhalten, damit er sich nicht mit ändert. */
export const keepWeb = (c: StreamerOverlayConfig): StreamerOverlayConfig => (c.web ? c : { ...c, web: webOverlayOf(c) });

/** Kachel ein- oder ausschalten; gemeinsame Kacheln in beiden Ansichten. `parked` = zuletzt benutzte Plätze. */
export function toggleWebTile(w: WebOverlay, view: WebView, key: WebTileKey, on: boolean, parked: Partial<Record<WebView, WebTiles>> = {}): WebOverlay {
  const next = { ...w };
  for (const v of WEB_SHARED.includes(key) ? (["profile", "event"] as const) : [view]) {
    const tiles = { ...next[v] };
    if (on) tiles[key] ??= parked[v]?.[key] ?? webPosition(v, key); else delete tiles[key];
    next[v] = tiles;
  }
  return next;
}

/** Aus der Live-Steuerung eingeschaltete Kacheln, die noch keinen Platz haben. */
export const placeInWeb = (w: WebOverlay, view: WebView, keys: readonly string[]): WebOverlay =>
  WEB_TILES[view].filter(k => keys.includes(k)).reduce((x, k) => toggleWebTile(x, view, k, true), w);

/** Kacheln, die neu dazugekommen sind – was live ausgeblendet war, soll dann wieder zu sehen sein. */
export const addedTiles = (was: WebOverlay, now: WebOverlay): string[] =>
  (["profile", "event"] as const).flatMap(v => WEB_TILES[v].filter(k => now[v][k] && !was[v][k]));

/** Einstellungen, mit denen der OBS-Link gezeichnet wird: alles Standard bis auf `web`. Die Chats bleiben, sie gehören zur Chat-Quelle. */
export function linkConfig(c: StreamerOverlayConfig, view: WebView): StreamerOverlayConfig {
  const w = webOverlayOf(c);
  const pick = (v: WebView, twitch: boolean) => ({
    elements: Object.fromEntries(Object.entries(w[v]).filter(([k]) => (k === "lastFollower") === twitch)), rotateSeconds: DEFAULT_ROTATE_SECONDS,
  });
  return {
    web: w, communityChat: c.communityChat,
    event: pick("event", false), profile: pick("profile", false), twitchLayout: pick(view, true),
    theme: { ...DEFAULT_THEME }, themeRules: [], eventLook: "full", pauseBackground: AUTO_PAUSE_BACKGROUND,
    lite: w.lite, sceneTransitions: w.sceneTransitions, alerts: { ...DEFAULT_ALERT_CONFIG, enabled: w.alerts },
    pauseText: null, clips: { source: "all", muted: true, mature: true, music: w.music, introText: null, outroText: null },
    pauseLayout: null, clipLayout: null, cameraScene: null, frameLayout: null, pauseFrameLayout: null, frames: { ...DEFAULT_FRAME_CONFIG },
    togetherHint: true, statusHint: true, followGoal: null,
  };
}

/** Die Kamera-Szene gibt es nur in OMA Hub Studio. */
export const linkScene = (s: OverlayScene): OverlayScene => (s === "camera" ? "gameplay" : s);
export const linkControl = (c: OverlayControl): OverlayControl => ({ ...c, scene: linkScene(c.scene) });
