/**
 * Aufbau der Vollbild-Szenen des festen Streamer-Links — Pausen-Szene und Clip-Szenen (Intro, Clips,
 * Outro). Anders als im Spiel gibt es hier keine freie Anordnung mehr: Die Widgets stehen an festen
 * Plätzen, Streamer schalten sie nur an und aus.
 *
 *   Pause:  Titel in der Mitte, links und rechts je eine Spalte mit zwei Plätzen (oben/unten).
 *           Jedes Widget bekommt einen Platz; mehrere Widgets auf einem Platz wechseln sich ab.
 *           Dazu optional Community-Clips unter dem Titel und die Fußzeile.
 *   Clips:  Titel oben, Clip-Player mit Clip-Info, Fußzeile, im Outro die Raid-Tipps rechts.
 *
 * Gespeichert in denselben Feldern wie früher (`pauseLayout`, `clipLayout`); alte, frei angeordnete
 * Layouts werden beim Lesen übernommen: Was dort zu sehen war, bleibt eingeschaltet.
 */
import { DEFAULT_ROTATE_SECONDS } from "./types";

/* ── Pause ── */

export type PauseSlot = "lt" | "lb" | "rt" | "rb";
export const PAUSE_SLOTS: PauseSlot[] = ["lt", "lb", "rt", "rb"];
export const PAUSE_SLOT_LABELS: Record<PauseSlot, string> = { lt: "Links oben", lb: "Links unten", rt: "Rechts oben", rb: "Rechts unten" };

export type PauseWidgetKey = "main" | "info" | "match" | "series" | "community" | "live";
export const PAUSE_WIDGET_KEYS: PauseWidgetKey[] = ["main", "info", "match", "series", "community", "live"];

export type PauseWidgets = {
  /** Platz je Widget; fehlt ein Widget, ist es aus. */
  slots: Partial<Record<PauseWidgetKey, PauseSlot>>;
  /** Community-Clips unter dem Titel in der Mitte. */
  clips: boolean;
  /** Fußzeile (Link zur App bzw. gemeinsam Streamende). */
  footer: boolean;
  /** Takt, in dem sich mehrere Widgets auf einem Platz abwechseln. */
  rotateSeconds: number;
};

/** Standard: links Turnier bzw. nächste Events und die Reihentabelle, rechts Live-Info/Clips oben,
 *  Match/Gerade live unten. Event- und Normal-Widgets teilen sich Plätze — es ist immer nur eins davon da. */
export const DEFAULT_PAUSE_SLOTS: Record<PauseWidgetKey, PauseSlot> = {
  main: "lt", series: "lb", info: "rt", community: "rt", match: "rb", live: "rb",
};

export function defaultPauseLayout(): PauseWidgets {
  return { slots: { ...DEFAULT_PAUSE_SLOTS }, clips: false, footer: true, rotateSeconds: DEFAULT_ROTATE_SECONDS };
}

/* ── Intro · Clips · Outro ── */

export type ClipWidgetKey = "title" | "player" | "footer" | "raid";
export const CLIP_WIDGET_KEYS: ClipWidgetKey[] = ["title", "player", "footer", "raid"];
export type ClipWidgets = Record<ClipWidgetKey, boolean>;

export function defaultClipLayout(): ClipWidgets {
  return { title: true, player: true, footer: true, raid: true };
}

/* ── Lesen und Prüfen ── */

const clampRotate = (v: unknown) => {
  const n = typeof v === "number" ? v : parseInt(String(v), 10);
  return Number.isFinite(n) ? Math.min(60, Math.max(4, Math.round(n))) : DEFAULT_ROTATE_SECONDS;
};
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Gespeicherte Pausen-Einstellung prüfen; altes Positions-Layout (`elements`) wird übernommen. null = unbrauchbar. */
export function sanitizePauseWidgets(raw: unknown): PauseWidgets | null {
  if (!isObj(raw)) return null;
  if (isObj(raw.elements)) {
    const el = raw.elements;
    return {
      slots: Object.fromEntries(PAUSE_WIDGET_KEYS.filter(k => isObj(el[k])).map(k => [k, DEFAULT_PAUSE_SLOTS[k]])),
      clips: isObj(el.clips), footer: isObj(el.footer), rotateSeconds: clampRotate(raw.rotateSeconds),
    };
  }
  if (!isObj(raw.slots)) return null;
  const slots: PauseWidgets["slots"] = {};
  for (const k of PAUSE_WIDGET_KEYS) {
    const s = raw.slots[k];
    if (typeof s === "string" && (PAUSE_SLOTS as string[]).includes(s)) slots[k] = s as PauseSlot;
  }
  return { slots, clips: raw.clips === true, footer: raw.footer !== false, rotateSeconds: clampRotate(raw.rotateSeconds) };
}

/** Gespeicherte Clip-Szenen-Einstellung prüfen; altes Positions-Layout wird übernommen. null = unbrauchbar. */
export function sanitizeClipWidgets(raw: unknown): ClipWidgets | null {
  if (!isObj(raw)) return null;
  if (isObj(raw.elements)) {
    const el = raw.elements;
    return { title: isObj(el.title), player: isObj(el.player) || isObj(el.caption), footer: isObj(el.footer), raid: isObj(el.live) };
  }
  if (!CLIP_WIDGET_KEYS.some(k => typeof raw[k] === "boolean")) return null;
  return Object.fromEntries(CLIP_WIDGET_KEYS.map(k => [k, raw[k] !== false])) as ClipWidgets;
}

/** Widgets eines Platzes in fester Reihenfolge. */
export function widgetsInSlot(w: PauseWidgets, slot: PauseSlot): PauseWidgetKey[] {
  return PAUSE_WIDGET_KEYS.filter(k => w.slots[k] === slot);
}

/* ── Kamera-Szene ── */

/** solo = nur Kamera, info = Kamera mit Widgets rechts, chat = Kamera mit Twitch-Chat rechts. */
export type CameraVariant = "solo" | "info" | "chat";
export const CAMERA_VARIANTS: CameraVariant[] = ["solo", "info", "chat"];
/** Plätze rechts neben der Kamera (Variante „info“). */
export type CameraSlot = "t" | "b";
export const CAMERA_SLOTS: CameraSlot[] = ["t", "b"];
export const CAMERA_SLOT_LABELS: Record<CameraSlot, string> = { t: "Oben", b: "Unten" };
/** Greenscreen: Person im Rahmen vor dem Hintergrund — oder frei stehend ohne Rahmen. */
export type GreenscreenLook = "framed" | "free";

export type CameraScene = {
  variant: CameraVariant;
  /** Platz je Widget (nur „info“); fehlt ein Widget, ist es aus. Mehrere auf einem Platz wechseln sich ab. */
  slots: Partial<Record<PauseWidgetKey, CameraSlot>>;
  rotateSeconds: number;
  /** Namensbanner, Social-Leiste und Twitch-Leiste (letzter Follower/Sub, Ziel) unter bzw. an der Kamera. */
  nameplate: boolean;
  socials: boolean;
  twitch: boolean;
  /** Nur mit Greenscreen (frames.greenscreen). */
  greenscreenLook: GreenscreenLook;
};

/** Standard: oben Turnier bzw. nächste Events und Live-Info, unten Match bzw. Gerade live/Community. */
export const DEFAULT_CAMERA_SLOTS: Record<PauseWidgetKey, CameraSlot> = {
  main: "t", info: "t", series: "t", match: "b", community: "b", live: "b",
};

export function defaultCameraScene(): CameraScene {
  return {
    variant: "solo", slots: { ...DEFAULT_CAMERA_SLOTS }, rotateSeconds: DEFAULT_ROTATE_SECONDS,
    nameplate: true, socials: true, twitch: true, greenscreenLook: "framed",
  };
}

export function sanitizeCameraScene(raw: unknown): CameraScene | null {
  if (!isObj(raw)) return null;
  const base = defaultCameraScene();
  const slots: CameraScene["slots"] = {};
  if (isObj(raw.slots)) {
    for (const k of PAUSE_WIDGET_KEYS) {
      const s = raw.slots[k];
      if (typeof s === "string" && (CAMERA_SLOTS as string[]).includes(s)) slots[k] = s as CameraSlot;
    }
  }
  return {
    variant: (CAMERA_VARIANTS as unknown[]).includes(raw.variant) ? raw.variant as CameraVariant : base.variant,
    slots: isObj(raw.slots) ? slots : base.slots,
    rotateSeconds: clampRotate(raw.rotateSeconds),
    nameplate: raw.nameplate !== false,
    socials: raw.socials !== false,
    twitch: raw.twitch !== false,
    greenscreenLook: raw.greenscreenLook === "free" ? "free" : "framed",
  };
}

/** Widgets eines Kamera-Platzes in fester Reihenfolge. */
export function cameraWidgetsInSlot(c: CameraScene, slot: CameraSlot): PauseWidgetKey[] {
  return PAUSE_WIDGET_KEYS.filter(k => c.slots[k] === slot);
}

/**
 * Feste Maße der Kamera-Szene (px bei 1920×1080). Die Kamera ist hier immer 16:9.
 *   solo: großer Rahmen mittig.  info/chat: Kamera links, rechts eine Spalte, unter der Kamera eine Leiste.
 *   Greenscreen frei stehend: dieselbe Größe, aber unten bündig (die Person „steht“ im Bild).
 */
export function cameraSceneRect(variant: CameraVariant, free = false): { x: number; y: number; width: number; height: number } {
  const r = variant === "solo" ? { x: 192, y: 48, width: 1536, height: 864 } : { x: 56, y: 112, width: 1280, height: 720 };
  return free ? { ...r, y: 1080 - r.height } : r;
}
/** Rechte Spalte der Varianten info/chat — so hoch wie Kamera, Rahmen und Leiste zusammen (Block mittig im Bild). */
export const CAMERA_SIDE = { x: 1384, y: 112, width: 480, height: 854 } as const;
