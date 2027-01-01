/**
 * Rahmen-Ebene des Streamer-Overlays: Kamera-Rahmen, Namensbanner und Social-Leiste. Eigene Layouts
 * für die Spiel- und die Pausen-Szene (die Kamera steht im Spiel meist klein in der Ecke, in der Pause
 * groß). Ohne gespeichertes Layout ist die Ebene leer — für bestehende Overlays ändert sich nichts.
 *
 * Der Kamera-Rahmen ist innen durchsichtig: Die Kamera liegt in OBS als eigene Quelle UNTER dem
 * Overlay. In der Pause schneidet das Overlay dafür ein Loch in den Hintergrund (cameraHoleMask).
 * Bewusst ohne React, damit Server und Client dieselben Definitionen nutzen.
 */
import { DEFAULT_ROTATE_SECONDS, type LayoutEntry, type OverlayLayout } from "./types";

export type FrameElementKey = "camera" | "nameplate" | "socials";
export const FRAME_ELEMENT_KEYS: FrameElementKey[] = ["camera", "nameplate", "socials"];
/** Im Spiel gibt es „Logo & Kanal“ als Kachel („brand“), nicht zusätzlich in der Rahmen-Ebene. */
export const GAME_FRAME_KEYS: FrameElementKey[] = ["camera", "socials"];

type Elements = Record<string, LayoutEntry | undefined>;
type Tiles = { elements: Elements };
/**
 * Früher gab es im Spiel zwei fast gleiche Kacheln: „OMA-Logo & Ich“ und das Namensbanner. Das Banner entfällt; war nur
 * das Banner an, steht „Logo & Kanal“ jetzt an dessen Platz. Mehrfach anwenden schadet nicht.
 */
export function mergeNameTile<F extends Tiles | null, L extends Tiles | null>(frames: F, layouts: L[]): { frames: F; layouts: L[] } {
  const place = frames?.elements.nameplate;
  if (!frames || !place) return { frames, layouts };
  const elements = { ...frames.elements };
  delete elements.nameplate;
  return {
    frames: { ...frames, elements },
    layouts: layouts.map(l => (l && !l.elements.brand ? { ...l, elements: { ...l.elements, brand: place } } : l)),
  };
}

export type CameraAspect = "16:9" | "4:3" | "1:1" | "9:16";
export const CAMERA_ASPECTS: CameraAspect[] = ["16:9", "4:3", "1:1", "9:16"];
const ASPECT_RATIO: Record<CameraAspect, number> = { "16:9": 16 / 9, "4:3": 4 / 3, "1:1": 1, "9:16": 9 / 16 };

export type CameraStyle = "theme" | "glow" | "clean" | "corners";
export const CAMERA_STYLES: { key: CameraStyle; label: string; hint: string }[] = [
  { key: "theme", label: "Wie Stil", hint: "Rahmen und Ecken aus deinem Stil" },
  { key: "glow", label: "Leuchten", hint: "Leuchtender Rand in deiner Hauptfarbe" },
  { key: "clean", label: "Schlicht", hint: "Dünne helle Linie" },
  { key: "corners", label: "Ecken", hint: "Nur Eckwinkel – lässt am meisten frei" },
];

export type SocialPlatform = "twitch" | "youtube" | "tiktok" | "instagram" | "x" | "discord" | "web";
export const SOCIAL_PLATFORMS: { key: SocialPlatform; label: string; color: string; placeholder: string }[] = [
  { key: "twitch", label: "Twitch", color: "#9146ff", placeholder: "deinkanal" },
  { key: "youtube", label: "YouTube", color: "#ff0033", placeholder: "@deinkanal" },
  { key: "tiktok", label: "TikTok", color: "#25f4ee", placeholder: "@deinname" },
  { key: "instagram", label: "Instagram", color: "#e1306c", placeholder: "@deinname" },
  { key: "x", label: "X", color: "#e5e7eb", placeholder: "@deinname" },
  { key: "discord", label: "Discord", color: "#5865f2", placeholder: "discord.gg/…" },
  { key: "web", label: "Web", color: "#5eead4", placeholder: "deine-seite.de" },
];
const SOCIAL_KEYS = SOCIAL_PLATFORMS.map(p => p.key);

export type SocialLink = { platform: SocialPlatform; handle: string };

export type FrameConfig = {
  aspect: CameraAspect;
  style: CameraStyle;
  /** Zweite Zeile im Namensbanner, null = Twitch-Kanal bzw. Rang. */
  nameSub: string | null;
  /** Einträge der Social-Leiste (wechseln sich ab). */
  socials: SocialLink[];
  /** Freigestellte Kamera (Greenscreen oder virtuell entfernter Hintergrund) — je Szene, weil viele
   *  im Spiel freigestellt, im Talk aber mit echtem Hintergrund zu sehen sein wollen. Freigestellt:
   *  kein Kasten und kein Loch im Hintergrund — die Kamera liegt in OBS ÜBER dem Overlay. */
  greenscreen: GreenscreenScenes;
  /** Nur im OMA Hub Studio: Hier liegt die Kamera wirklich, der Rahmen folgt ihr (studioPatch.ts). Wird nie gespeichert. */
  cam?: StudioCamera;
};

/** Kamera im Bild des OMA Hub Studio, px bei 1920×1080. */
export type StudioCamera = {
  x: number; y: number; w: number; h: number;
  /** Rundung der Ecken in px (halbe Breite = Kreis). */
  r: number;
  /** Liegt die Kamera über dem Overlay? Dann steht der Rahmen außen um sie herum. */
  over: boolean;
  /** Freigestellt: leuchtender Boden statt Kasten. */
  cut: boolean;
};

export type GreenscreenScene = "game" | "pause" | "camera";
export const GREENSCREEN_SCENES: GreenscreenScene[] = ["game", "pause", "camera"];
export type GreenscreenScenes = Record<GreenscreenScene, boolean>;
export const NO_GREENSCREEN: GreenscreenScenes = { game: false, pause: false, camera: false };

export const DEFAULT_FRAME_CONFIG: FrameConfig = { aspect: "16:9", style: "theme", nameSub: null, socials: [], greenscreen: { ...NO_GREENSCREEN } };

/** Ist die Kamera in dieser Szene freigestellt? (Fehlende Daten = nein.) */
export function isGreenscreen(config: FrameConfig | null | undefined, scene: GreenscreenScene): boolean {
  return !!config?.greenscreen?.[scene];
}

/** Früher ein Schalter für alle Szenen (true/false) — wird auf alle Szenen übertragen. */
function sanitizeGreenscreen(raw: unknown, base: GreenscreenScenes): GreenscreenScenes {
  if (typeof raw === "boolean") return { game: raw, pause: raw, camera: raw };
  if (!raw || typeof raw !== "object") return { ...base };
  const r = raw as Record<string, unknown>;
  return Object.fromEntries(GREENSCREEN_SCENES.map(s => [s, typeof r[s] === "boolean" ? r[s] : base[s]])) as GreenscreenScenes;
}
export const NAME_SUB_MAX = 40;
export const SOCIAL_HANDLE_MAX = 40;
export const SOCIALS_MAX = 6;

/** Breite des Kamera-Rahmens in px (bei 1920×1080). */
export const CAMERA_WIDTH = { min: 160, max: 1600, default: 480 } as const;

/** Grundgröße je Baustein. Der Kamera-Rahmen hat seine Breite im Layout-Eintrag (`w`), die Höhe
 *  folgt dem Seitenverhältnis — hier steht nur das Verhältnis (Breite 480). */
export function frameElementSize(aspect: CameraAspect): Record<FrameElementKey, { width: number; height: number }> {
  return {
    camera: { width: CAMERA_WIDTH.default, height: Math.round(CAMERA_WIDTH.default / ASPECT_RATIO[aspect]) },
    nameplate: { width: 420, height: 80 },
    socials: { width: 420, height: 56 },
  };
}

/** Typische Plätze: Kamera unten rechts, Namensbanner direkt darüber, Socials unten links. */
export const DEFAULT_FRAME_POSITIONS: Record<FrameElementKey, LayoutEntry> = {
  camera: { x: 73.5, y: 72.4, w: CAMERA_WIDTH.default },
  nameplate: { x: 73.5, y: 63.5 },
  socials: { x: 1.5, y: 92.2 },
};

/** Pause: große Kamera links, Name darunter. */
export const DEFAULT_PAUSE_FRAME_POSITIONS: Record<FrameElementKey, LayoutEntry> = {
  camera: { x: 4.2, y: 22.2, w: 800 },
  nameplate: { x: 4.2, y: 66.7 },
  socials: { x: 4.2, y: 75.5 },
};

/** Leere Ebene — der Kamera-Rahmen erscheint erst, wenn der Streamer ihn einschaltet. */
export function emptyFrameLayout(): OverlayLayout<FrameElementKey> {
  return { elements: {}, rotateSeconds: DEFAULT_ROTATE_SECONDS };
}

/** Größe des Kamera-Rahmens in px (Außenmaß). */
export function cameraSize(entry: LayoutEntry, aspect: CameraAspect): { width: number; height: number } {
  const width = entry.w ?? CAMERA_WIDTH.default;
  return { width, height: Math.round(width / ASPECT_RATIO[aspect]) };
}

/** Kamera-Rahmen als Rechteck in px — für das Loch im Pausen-Hintergrund und die OBS-Anleitung. */
export function cameraRect(layout: OverlayLayout<FrameElementKey> | null | undefined, aspect: CameraAspect) {
  const entry = layout?.elements.camera;
  if (!entry) return null;
  const { width, height } = cameraSize(entry, aspect);
  return { x: Math.round((entry.x / 100) * 1920), y: Math.round((entry.y / 100) * 1080), width, height };
}

/** Aussparung im Pausen-Hintergrund, in der die Kamera zu sehen ist. null = keine: kein Rahmen, oder die Kamera liegt über dem Overlay. */
export function pauseCameraHole(layout: OverlayLayout<FrameElementKey> | null | undefined, frames: FrameConfig | null | undefined) {
  if (!frames || isGreenscreen(frames, "pause")) return null;
  const { cam } = frames;
  if (!cam) return cameraRect(layout, frames.aspect);
  return layout?.elements.camera && !cam.over ? { x: cam.x, y: cam.y, width: cam.w, height: cam.h, radius: cam.r } : null;
}

function cleanText(raw: unknown, max: number): string | null {
  if (typeof raw !== "string") return null;
  const t = raw.replace(/\s+/g, " ").trim().slice(0, max);
  return t || null;
}

export function sanitizeFrameConfig(raw: unknown, base: FrameConfig = DEFAULT_FRAME_CONFIG): FrameConfig {
  const r = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const socials = Array.isArray(r.socials)
    ? r.socials.flatMap((s): SocialLink[] => {
      const o = s && typeof s === "object" ? s as Record<string, unknown> : {};
      const handle = cleanText(o.handle, SOCIAL_HANDLE_MAX);
      return SOCIAL_KEYS.includes(o.platform as SocialPlatform) && handle ? [{ platform: o.platform as SocialPlatform, handle }] : [];
    }).slice(0, SOCIALS_MAX)
    : base.socials;
  return {
    aspect: CAMERA_ASPECTS.includes(r.aspect as CameraAspect) ? r.aspect as CameraAspect : base.aspect,
    style: CAMERA_STYLES.some(s => s.key === r.style) ? r.style as CameraStyle : base.style,
    nameSub: "nameSub" in r ? cleanText(r.nameSub, NAME_SUB_MAX) : base.nameSub,
    socials,
    greenscreen: sanitizeGreenscreen(r.greenscreen, base.greenscreen ?? NO_GREENSCREEN),
  };
}
