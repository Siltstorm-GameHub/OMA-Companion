/**
 * Was OMA Hub Studio seiner eigenen Overlay-Quelle (`studio=1`) außer dem Look noch direkt mitgibt (studioBridge.ts):
 *   - Texte von Pause, Intro und Outro je Setup oder Szene,
 *   - Elemente, die in einer Szene an oder aus sind (Abweichung vom Layout),
 *   - Live-Befehle (Countdown, nächster Clip, Ausblenden), bis der Server sie auch kennt,
 *   - wo die Kamera liegt: der Kamera-Rahmen folgt ihr,
 *   - neue Plätze beim Verschieben der Elemente im Studio; gespeichert werden sie im Layout des Streamers.
 * Bewusst ohne React (Server, Overlay und Tests nutzen es).
 */
import {
  adaptEventLayout, defaultProfileLayout, defaultStreamerEventLayout, sanitizeLayout, sanitizePauseText,
  DEFAULT_EVENT_POSITIONS, DEFAULT_PROFILE_POSITIONS, type StreamerOverlayConfig,
} from "./layout";
import {
  ELEMENT_KEYS, PROFILE_ELEMENT_KEYS, OVERLAY_SCENES,
  type ElementKey, type LayoutEntry, type LayoutPositions, type OverlayLayout, type OverlayScene, type ProfileElementKey, type StreamerOverlayPayload,
} from "./types";
import { ALERT_POSITIONS, DEFAULT_TWITCH_POSITIONS, TWITCH_ELEMENT_KEYS, defaultTwitchLayout, type AlertPosition } from "./twitchTypes";
import { DEFAULT_FRAME_POSITIONS, DEFAULT_PAUSE_FRAME_POSITIONS, FRAME_ELEMENT_KEYS, GAME_FRAME_KEYS, mergeNameTile, type FrameElementKey, type StudioCamera } from "./frames";
import { CLIP_WIDGET_KEYS, DEFAULT_CAMERA_SLOTS, DEFAULT_PAUSE_SLOTS, PAUSE_WIDGET_KEYS, type ClipWidgetKey, type PauseWidgetKey } from "./sceneLayouts";

/* ── Texte und Elemente je Szene ── */

export type StudioTexts = { pause: string | null; intro: string | null; outro: string | null };
/** Element → an/aus. Nur Abweichungen; was fehlt, bleibt wie im Layout. */
export type StudioElements = Record<string, boolean>;

export function sanitizeStudioTexts(raw: unknown): StudioTexts {
  const r = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  return { pause: sanitizePauseText(r.pause), intro: sanitizePauseText(r.intro), outro: sanitizePauseText(r.outro) };
}

export function sanitizeStudioElements(raw: unknown): StudioElements {
  if (!raw || typeof raw !== "object") return {};
  return Object.fromEntries(Object.entries(raw).filter(([k, v]) => /^[a-zA-Z]{1,24}$/.test(k) && typeof v === "boolean").slice(0, 40)) as StudioElements;
}

export function withStudioTexts(payload: StreamerOverlayPayload, texts: StudioTexts): StreamerOverlayPayload {
  if (!texts.pause && !texts.intro && !texts.outro) return payload;
  return {
    ...payload,
    pauseText: texts.pause ?? payload.pauseText,
    clips: { ...payload.clips, introText: texts.intro ?? payload.clips.introText, outroText: texts.outro ?? payload.clips.outroText },
  };
}

/** Layout-Ebene mit an-/ausgeschalteten Elementen; neu eingeschaltete stehen auf ihrem Standardplatz. */
function toggleEntries<K extends string>(layout: OverlayLayout<K>, keys: readonly K[], places: Record<K, LayoutEntry>, on: StudioElements): OverlayLayout<K> {
  const elements: LayoutPositions<K> = { ...layout.elements };
  let changed = false;
  for (const k of keys) {
    if (on[k] === true && !elements[k]) { elements[k] = { ...places[k] }; changed = true; }
    if (on[k] === false && elements[k]) { delete elements[k]; changed = true; }
  }
  return changed ? { ...layout, elements } : layout;
}

function toggleHidden<K extends string>(hidden: K[], keys: readonly K[], on: StudioElements): K[] {
  return [...hidden.filter(k => on[k] !== true), ...keys.filter(k => on[k] === false && !hidden.includes(k))];
}

function toggleSlots<S extends string>(slots: Partial<Record<PauseWidgetKey, S>>, places: Record<PauseWidgetKey, S>, on: StudioElements): Partial<Record<PauseWidgetKey, S>> {
  const out = { ...slots };
  for (const k of PAUSE_WIDGET_KEYS) {
    if (on[k] === false) delete out[k];
    else if (on[k] === true) out[k] ??= places[k];
  }
  return out;
}

/** Overlay-Daten mit den Elementen der Studio-Szene. Ausblenden im Spiel läuft über `hidden`, damit Stapel weich wechseln. */
export function withStudioElements(payload: StreamerOverlayPayload, on: StudioElements, scene: OverlayScene | null = null): StreamerOverlayPayload {
  if (Object.keys(on).length === 0) return payload;
  // Früher eigenes Namensbanner im Spiel: in einer Szene eigens eingeschaltet gilt das jetzt der gemeinsamen Kachel
  if (scene === "gameplay" && on.nameplate === true && on.brand === undefined) on = { ...on, brand: true };
  const add = Object.fromEntries(Object.entries(on).filter(([, v]) => v)) as StudioElements;
  const common = {
    twitchLayout: toggleEntries(payload.twitchLayout, TWITCH_ELEMENT_KEYS, DEFAULT_TWITCH_POSITIONS, add),
    twitchHidden: toggleHidden(payload.twitchHidden, TWITCH_ELEMENT_KEYS, on),
    frameLayout: toggleEntries(payload.frameLayout, GAME_FRAME_KEYS, DEFAULT_FRAME_POSITIONS, on),
    // Gilt das Studio-Bild dem Spiel, bleibt die Pause unberührt: „Pause für alle“ soll keine Kamera freilegen
    pauseFrameLayout: scene === "gameplay" ? payload.pauseFrameLayout : toggleEntries(payload.pauseFrameLayout, FRAME_ELEMENT_KEYS, DEFAULT_PAUSE_FRAME_POSITIONS, on),
    pauseLayout: {
      ...payload.pauseLayout, slots: toggleSlots(payload.pauseLayout.slots, DEFAULT_PAUSE_SLOTS, on),
      clips: on.clips ?? payload.pauseLayout.clips, footer: on.footer ?? payload.pauseLayout.footer,
    },
    clipLayout: Object.fromEntries(CLIP_WIDGET_KEYS.map(k => [k, on[k] ?? payload.clipLayout[k]])) as Record<ClipWidgetKey, boolean>,
    cameraScene: {
      ...payload.cameraScene, slots: toggleSlots(payload.cameraScene.slots, DEFAULT_CAMERA_SLOTS, on),
      nameplate: on.nameplate ?? payload.cameraScene.nameplate, socials: on.socials ?? payload.cameraScene.socials, twitch: on.twitch ?? payload.cameraScene.twitch,
    },
    alerts: typeof on.alerts === "boolean" ? { ...payload.alerts, enabled: on.alerts } : payload.alerts,
  };
  if (payload.mode === "event") {
    const { event } = payload;
    return {
      ...payload, ...common,
      layout: adaptEventLayout(toggleEntries<ElementKey>(payload.layout, ELEMENT_KEYS, DEFAULT_EVENT_POSITIONS, add), event.format),
      event: { ...event, control: { ...event.control, hidden: toggleHidden<ElementKey>(event.control.hidden, ELEMENT_KEYS, on) } },
    };
  }
  return {
    ...payload, ...common,
    layout: toggleEntries<ProfileElementKey>(payload.layout, PROFILE_ELEMENT_KEYS, DEFAULT_PROFILE_POSITIONS, add),
    profileControl: { ...payload.profileControl, hidden: toggleHidden(payload.profileControl.hidden, PROFILE_ELEMENT_KEYS, on) },
  };
}

/* ── Kamera-Rahmen folgt der Kamera ── */

/** undefined = Rahmen steht wie im Layout, null = keine Kamera im Bild (dann auch kein Rahmen). */
export function sanitizeStudioCamera(raw: unknown): StudioCamera | null | undefined {
  if (raw === null) return null;
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const [x, y, w, h] = [r.x, r.y, r.w, r.h].map(v => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 10_000 ? Math.round(v) : NaN));
  if (![x, y, w, h].every(Number.isFinite) || w < 20 || h < 20) return undefined;
  const radius = typeof r.r === "number" && r.r > 0 ? Math.min(Math.round(r.r), Math.ceil(Math.min(w, h) / 2)) : 0;
  return { x, y, w, h, r: radius, over: r.over === true, cut: r.cut === true };
}

/** Rahmen im Spiel und in der Pause an die Kamera legen — nur, wo er eingeschaltet ist. Die Kamera-Szene hat ihren eigenen. */
export function withStudioCamera(payload: StreamerOverlayPayload, cam: StudioCamera | null | undefined): StreamerOverlayPayload {
  if (cam === undefined || !payload.frames) return payload;
  const follow = (l: OverlayLayout<FrameElementKey>, show: boolean): OverlayLayout<FrameElementKey> => {
    if (!l.elements.camera) return l;
    const { camera, ...rest } = l.elements;
    return { ...l, elements: cam && show ? { ...rest, camera: { ...(camera.cycle ? { cycle: camera.cycle } : {}), x: cam.x / 19.2, y: cam.y / 10.8, w: cam.w } } : rest };
  };
  // Freigestellt UNTER dem Overlay verdeckt das Pausenbild die Kamera — dann leuchtet dort auch kein Boden
  const inPause = !!cam && (cam.over || !cam.cut);
  return {
    ...payload, frameLayout: follow(payload.frameLayout, true), pauseFrameLayout: follow(payload.pauseFrameLayout, inPause),
    frames: cam ? { ...payload.frames, cam, greenscreen: { ...payload.frames.greenscreen, game: cam.cut, pause: cam.cut } } : payload.frames,
  };
}

/** Daten einer älteren Webseite: auch dort nur noch eine Kachel für Logo und Kanal. */
export function withOneLogoTile(p: StreamerOverlayPayload): StreamerOverlayPayload {
  if (!p.frameLayout?.elements.nameplate) return p;
  const { frames, layouts } = mergeNameTile(p.frameLayout, [p.layout]);
  return { ...p, frameLayout: frames, layout: layouts[0] } as StreamerOverlayPayload;
}

/** Chat der Kamera-Szene: Im Studio gibt es nur den Multichat, das Overlay zeichnet dann nur dessen Rahmen. */
export function withStudioChat(payload: StreamerOverlayPayload, chat: boolean | undefined): StreamerOverlayPayload {
  return chat === undefined ? payload : { ...payload, studioChat: chat };
}

/* ── Live-Befehle: gelten sofort, bis der Server nachzieht ── */

type Timed<T> = { v: T; at: number };
export type StudioLive = {
  scene?: Timed<OverlayScene>;
  countdown?: Timed<number | null>;
  /** Sprungmarke des Clip-Loops (Zeitstempel der App, der Server übernimmt denselben). */
  skip?: number;
  /** Überall ein-/ausgeblendete Elemente (nur, was sich geändert hat). */
  shown: Record<string, Timed<boolean>>;
  /** Neue Plätze, Schlüssel „Ebene:Element“. */
  moves: Record<string, Timed<StudioMove>>;
};
export const NO_LIVE: StudioLive = { shown: {}, moves: {} };

/** So lange gilt ein direkter Befehl mindestens — Antworten von vorher sollen ihn nicht zurücknehmen. */
export const HOLD_MIN_MS = 2500;
/** Schickt der Server danach noch einen neuen Stand ohne den Befehl, gilt seiner. Ohne neue Daten (offline) bleibt es dabei. */
export const HOLD_MAX_MS = 12_000;

export type StudioCommand = { scene?: unknown; countdownUntil?: unknown; clipSkip?: unknown; shown?: unknown; moves?: unknown };

/** Befehl der App in den lokalen Stand übernehmen. */
export function takeStudioCommand(live: StudioLive, msg: StudioCommand, now: number): StudioLive {
  const next: StudioLive = { ...live };
  if (OVERLAY_SCENES.includes(msg.scene as OverlayScene)) next.scene = { v: msg.scene as OverlayScene, at: now };
  if (msg.countdownUntil === null) next.countdown = { v: null, at: now };
  else if (typeof msg.countdownUntil === "number" && msg.countdownUntil > 0) next.countdown = { v: msg.countdownUntil, at: now };
  if (typeof msg.clipSkip === "number" && msg.clipSkip > 0) next.skip = msg.clipSkip;
  const shown = Object.entries(sanitizeStudioElements(msg.shown));
  if (shown.length) next.shown = { ...live.shown, ...Object.fromEntries(shown.map(([k, v]) => [k, { v, at: now }])) };
  const moves = sanitizeStudioMoves(msg.moves);
  if (moves.length) next.moves = { ...live.moves, ...Object.fromEntries(moves.map(m => [`${m.layer}:${m.key}`, { v: m, at: now }])) };
  return next;
}

const COUNTDOWN_TOLERANCE_MS = 10_000; // PC- und Server-Uhr gehen selten gleich

/** Was der Server inzwischen selbst weiß (oder nicht übernommen hat), fällt weg. servedAt = wann sein letzter Stand kam. */
export function settleStudioLive(live: StudioLive, served: StreamerOverlayPayload, servedAt: number, now: number): StudioLive {
  const done = (at: number, same: boolean) => now - at >= HOLD_MIN_MS && (same || servedAt >= at + HOLD_MAX_MS);
  const hidden = hiddenOf(served);
  const cd = live.countdown;
  const sceneDone = !!live.scene && done(live.scene.at, served.scene === live.scene.v);
  const cdDone = !!cd && done(cd.at, cd.v === null || served.countdownUntil === null
    ? cd.v === served.countdownUntil : Math.abs(cd.v - served.countdownUntil) < COUNTDOWN_TOLERANCE_MS);
  const shown = Object.entries(live.shown).filter(([k, t]) => !done(t.at, t.v ? !hidden.has(k) && isPlacedTile(served, k) : hidden.has(k)));
  const moves = Object.entries(live.moves).filter(([, t]) => !done(t.at, isPlaced(served, t.v)));
  if (!sceneDone && !cdDone && shown.length === Object.keys(live.shown).length && moves.length === Object.keys(live.moves).length) return live;
  return {
    ...live, scene: sceneDone ? undefined : live.scene, countdown: cdDone ? undefined : cd,
    shown: Object.fromEntries(shown), moves: Object.fromEntries(moves),
  };
}

/** Wartet noch etwas auf den Server? (Die Sprungmarke der Clips nicht — sie steigt nur.) */
export const studioLivePending = (l: StudioLive) => !!l.scene || !!l.countdown || Object.keys(l.shown).length > 0 || Object.keys(l.moves).length > 0;

const isPlacedTile = (p: StreamerOverlayPayload, key: string) => key in p.layout.elements || key in p.twitchLayout.elements;
const hiddenOf = (p: StreamerOverlayPayload) => new Set<string>([...(p.mode === "event" ? p.event.control.hidden : p.profileControl.hidden), ...p.twitchHidden]);

export function withStudioLive(payload: StreamerOverlayPayload, live: StudioLive): StreamerOverlayPayload {
  let p = payload;
  for (const { v } of Object.values(live.moves)) p = movePayload(p, v);
  const shown = Object.entries(live.shown);
  if (shown.length) {
    const on = Object.fromEntries(shown.map(([k, t]) => [k, t.v]));
    // Eingeschaltet, aber noch ohne Platz im Layout: Standardplatz (der Server trägt ihn ebenfalls ein, placeInConfig)
    const add = Object.fromEntries(Object.entries(on).filter(([, v]) => v)) as StudioElements;
    p = p.mode === "event"
      ? { ...p, layout: adaptEventLayout(toggleEntries<ElementKey>(p.layout, ELEMENT_KEYS, DEFAULT_EVENT_POSITIONS, add), p.event.format), event: { ...p.event, control: { ...p.event.control, hidden: toggleHidden<ElementKey>(p.event.control.hidden, ELEMENT_KEYS, on) } } }
      : { ...p, layout: toggleEntries<ProfileElementKey>(p.layout, PROFILE_ELEMENT_KEYS, DEFAULT_PROFILE_POSITIONS, add), profileControl: { ...p.profileControl, hidden: toggleHidden(p.profileControl.hidden, PROFILE_ELEMENT_KEYS, on) } };
    p = { ...p, twitchLayout: toggleEntries(p.twitchLayout, TWITCH_ELEMENT_KEYS, DEFAULT_TWITCH_POSITIONS, add), twitchHidden: toggleHidden(p.twitchHidden, TWITCH_ELEMENT_KEYS, on) };
  }
  if (live.countdown) p = { ...p, countdownUntil: live.countdown.v };
  if (live.skip && live.skip > (p.clipSkip ?? 0)) p = { ...p, clipSkip: live.skip };
  return p;
}

/** Kacheln der Spiel-Szene, die im Layout noch fehlen, auf ihren Standardplatz setzen. Vorhandene bleiben, wo sie sind. */
export function placeInConfig(config: StreamerOverlayConfig, mode: "event" | "profile", keys: readonly string[]): StreamerOverlayConfig {
  const add: StudioElements = Object.fromEntries(keys.map(k => [k, true]));
  const twitch = config.twitchLayout ?? defaultTwitchLayout();
  const twitchLayout = toggleEntries(twitch, TWITCH_ELEMENT_KEYS, DEFAULT_TWITCH_POSITIONS, add);
  const next = twitchLayout === twitch ? config : { ...config, twitchLayout };
  if (mode === "event") {
    const was = config.event ?? defaultStreamerEventLayout();
    const event = toggleEntries<ElementKey>(was, ELEMENT_KEYS, DEFAULT_EVENT_POSITIONS, add);
    return event === was ? next : { ...next, event };
  }
  const was = config.profile ?? defaultProfileLayout();
  const profile = toggleEntries<ProfileElementKey>(was, PROFILE_ELEMENT_KEYS, DEFAULT_PROFILE_POSITIONS, add);
  return profile === was ? next : { ...next, profile };
}

/* ── Elemente verschieben ── */

/** event/profile = Kacheln der Spiel-Szene je Modus, frames/pauseFrames = Rahmen-Ebene im Spiel bzw. in der Pause. */
export type StudioLayer = "event" | "profile" | "twitch" | "frames" | "pauseFrames" | "alerts";
export type StudioMove = {
  layer: StudioLayer; key: string;
  /** Prozent von 1920×1080 wie im Layout. */
  x: number; y: number;
  scale?: number;
  /** Nur Kamera-Rahmen: Breite in px. */
  w?: number;
  /** Nur Alerts. */
  position?: AlertPosition;
};
const LAYER_KEYS: Record<StudioLayer, readonly string[]> = {
  event: ELEMENT_KEYS, profile: PROFILE_ELEMENT_KEYS, twitch: TWITCH_ELEMENT_KEYS, frames: FRAME_ELEMENT_KEYS, pauseFrames: FRAME_ELEMENT_KEYS, alerts: ["alerts"],
};

export function sanitizeStudioMoves(raw: unknown): StudioMove[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 20).flatMap((r): StudioMove[] => {
    if (!r || typeof r !== "object") return [];
    const m = r as Record<string, unknown>;
    const layer = m.layer as StudioLayer;
    const key = String(m.key);
    if (!Object.hasOwn(LAYER_KEYS, String(m.layer)) || !LAYER_KEYS[layer].includes(key)) return [];
    if (layer === "alerts") {
      return ALERT_POSITIONS.some(p => p.key === m.position) ? [{ layer, key, x: 0, y: 0, position: m.position as AlertPosition }] : [];
    }
    // dieselben Grenzen wie beim Speichern des Layouts
    const e = sanitizeLayout({ elements: { [key]: m } }, [key])?.elements[key];
    return e ? [{ layer, key, x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10, ...(e.scale ? { scale: e.scale } : {}), ...(e.w && key === "camera" ? { w: e.w } : {}) }] : [];
  });
}

const spot = (e: LayoutEntry) => `${e.x.toFixed(1)},${e.y.toFixed(1)}`;

/** Element versetzen. Kacheln an derselben Stelle sind ein Stapel (sie wechseln sich ab) und bleiben zusammen. */
export function moveInLayout<K extends string>(layout: OverlayLayout<K>, m: StudioMove): OverlayLayout<K> {
  const from = layout.elements[m.key as K];
  if (!from) return layout;
  const stacked = (m.layer === "event" || m.layer === "profile") && m.key !== "brand";
  const elements = { ...layout.elements };
  for (const [k, e] of Object.entries(layout.elements) as [K, LayoutEntry][]) {
    if (k !== m.key && !(stacked && k !== "brand" && spot(e) === spot(from))) continue;
    elements[k] = { ...e, x: m.x, y: m.y, ...(m.scale ? { scale: m.scale } : {}), ...(m.w ? { w: m.w } : {}) };
  }
  return { ...layout, elements };
}

function movePayload(p: StreamerOverlayPayload, m: StudioMove): StreamerOverlayPayload {
  switch (m.layer) {
    case "event": return p.mode === "event" ? { ...p, layout: moveInLayout(p.layout, m) } : p;
    case "profile": return p.mode === "profile" ? { ...p, layout: moveInLayout(p.layout, m) } : p;
    case "twitch": return { ...p, twitchLayout: moveInLayout(p.twitchLayout, m) };
    case "frames": return { ...p, frameLayout: moveInLayout(p.frameLayout, m) };
    case "pauseFrames": return { ...p, pauseFrameLayout: moveInLayout(p.pauseFrameLayout, m) };
    case "alerts": return m.position ? { ...p, alerts: { ...p.alerts, position: m.position } } : p;
  }
}

/** Gespeicherter Eintrag eines Elements (ohne Abweichungen der Studio-Szene), null = steht nicht im Layout. */
export function layoutEntry(p: StreamerOverlayPayload, layer: StudioLayer, key: string): LayoutEntry | null {
  const layout = layer === "twitch" ? p.twitchLayout : layer === "frames" ? p.frameLayout : layer === "pauseFrames" ? p.pauseFrameLayout
    : layer === p.mode ? p.layout : null;
  return (layout?.elements as Record<string, LayoutEntry> | undefined)?.[key] ?? null;
}

function isPlaced(p: StreamerOverlayPayload, m: StudioMove): boolean {
  if (m.layer === "alerts") return p.alerts.position === m.position;
  const e = layoutEntry(p, m.layer, m.key);
  return !!e && spot(e) === spot(m) && (!m.scale || (e.scale ?? 1) === m.scale) && (!m.w || e.w === m.w);
}

/** Verschobene Elemente ins gespeicherte Layout übernehmen (auch OBS-Quellen und Editor sehen sie dort). */
export function moveInConfig(config: StreamerOverlayConfig, moves: StudioMove[]): StreamerOverlayConfig {
  const c = { ...config };
  for (const m of moves) {
    switch (m.layer) {
      case "event": c.event = moveInLayout(c.event ?? defaultStreamerEventLayout(), m); break;
      case "profile": c.profile = moveInLayout(c.profile ?? defaultProfileLayout(), m); break;
      case "twitch": c.twitchLayout = moveInLayout(c.twitchLayout ?? defaultTwitchLayout(), m); break;
      case "frames": c.frameLayout = c.frameLayout && moveInLayout(c.frameLayout, m); break;
      case "pauseFrames": c.pauseFrameLayout = c.pauseFrameLayout && moveInLayout(c.pauseFrameLayout, m); break;
      case "alerts": if (m.position) c.alerts = { ...c.alerts, position: m.position }; break;
    }
  }
  return c;
}

/* ── Auswahl für die App ── */

export type StudioSceneElement = { key: string; label: string; on: boolean; available: boolean; locked?: boolean };
export const FRAME_LABELS: Record<FrameElementKey, string> = { camera: "Kamera-Rahmen", nameplate: "Logo & Kanal", socials: "Social-Leiste" };
const CLIP_LABELS: Record<ClipWidgetKey, string> = { title: "Titel", player: "Clips", footer: "Fußzeile", raid: "Raid-Tipps" };

/** Welche Elemente jede Szene zeigen kann und ob sie dort von Haus aus an sind. tiles = Kacheln der Spiel-Szene. */
export function studioSceneElements(
  p: StreamerOverlayPayload, tiles: { key: string; label: string; available: boolean }[],
  /** Von der Event-Steuerung für alle Overlays ausgeblendet — kann der Streamer nicht einschalten. */
  locked: readonly string[] = [],
): Record<OverlayScene, StudioSceneElement[]> {
  const inGame: Record<string, unknown> = { ...p.layout.elements, ...p.twitchLayout.elements };
  const event = p.mode === "event";
  const alerts: StudioSceneElement[] = p.twitch?.connected ? [{ key: "alerts", label: "Alerts", on: p.alerts.enabled, available: true }] : [];
  const frames = (l: OverlayLayout<FrameElementKey>, keys = FRAME_ELEMENT_KEYS): StudioSceneElement[] => keys.map(key => ({
    key, label: FRAME_LABELS[key], on: !!l.elements[key], available: key !== "socials" || p.frames.socials.length > 0,
  }));
  const widgets = (slots: Partial<Record<PauseWidgetKey, string>>): StudioSceneElement[] => ([
    ["main", event ? "Turnierstand" : "Nächste Events", true], ["info", "Live / Event / Spiel", event], ["match", "Aktuelles Match", event],
    ["series", "Reihentabelle", event], ["community", "Community", !event], ["live", "Gerade live", !event],
  ] as [PauseWidgetKey, string, boolean][]).map(([key, label, available]) => ({ key, label, on: !!slots[key], available }));
  const clips = (keys: readonly ClipWidgetKey[]): StudioSceneElement[] => keys.map(key => ({ key, label: CLIP_LABELS[key], on: p.clipLayout[key], available: true }));
  const cam = p.cameraScene;
  return {
    gameplay: [...tiles.map(t => ({ ...t, on: !!inGame[t.key], ...(locked.includes(t.key) ? { locked: true } : {}) })), ...frames(p.frameLayout, GAME_FRAME_KEYS), ...alerts],
    pause: [...widgets(p.pauseLayout.slots), { key: "clips", label: "Clips", on: p.pauseLayout.clips, available: true }, { key: "footer", label: "Fußzeile", on: p.pauseLayout.footer, available: true }, ...frames(p.pauseFrameLayout), ...alerts],
    camera: [
      ...(cam.variant === "info" ? widgets(cam.slots) : []), { key: "nameplate", label: FRAME_LABELS.nameplate, on: cam.nameplate, available: true },
      { key: "socials", label: FRAME_LABELS.socials, on: cam.socials, available: p.frames.socials.length > 0 },
      { key: "twitch", label: "Follower & Subs", on: cam.twitch, available: !!p.twitch?.connected }, ...alerts,
    ],
    intro: [...clips(["title", "player", "footer"]), ...alerts],
    clips: [...clips(["title", "player", "footer"]), ...alerts],
    outro: [...clips(CLIP_WIDGET_KEYS), ...alerts],
    rewind: alerts,
  };
}
