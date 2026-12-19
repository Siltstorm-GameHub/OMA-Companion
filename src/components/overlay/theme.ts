/**
 * Design des Streamer-Overlays: Stil-Vorlagen plus wenige eigene Regler (Akzentfarben, Schrift, Ecken,
 * Deckkraft). Bewusst ohne React, damit Server (Prüfen und Speichern), Overlay und Einstellungen
 * dieselben Definitionen nutzen.
 *
 * Funktionsweise: Die Kacheln lesen ihr Aussehen aus CSS-Variablen (`--oma-…`, siehe THEME_VARS), jede
 * mit dem bisherigen OMA-Look als Rückfallwert. `themeCssVars` setzt an der Wurzel des Overlays nur die
 * Variablen, die vom Standard abweichen — ohne Theme sieht alles exakt aus wie bisher. Freies CSS gibt
 * es absichtlich nicht: Lesbarkeit und Leicht-Modus bleiben so in jedem Stil garantiert.
 */

export type ThemePresetKey = "glass" | "neon" | "flat" | "arena" | "retro";
export const THEME_PRESET_KEYS: ThemePresetKey[] = ["glass", "neon", "flat", "arena", "retro"];

export type ThemeFont = "grotesk" | "jakarta" | "din" | "mono";
export const THEME_FONTS: ThemeFont[] = ["grotesk", "jakarta", "din", "mono"];

export type ThemeCorners = "round" | "soft" | "sharp" | "cut";
export const THEME_CORNERS: ThemeCorners[] = ["round", "soft", "sharp", "cut"];

/** Überschriften der Kacheln: nur farbiger Text oder als farbige Leiste. */
export type ThemeTitle = "text" | "bar";

/** Gespeicherte Auswahl des Streamers. `null` je Regler = Wert der Vorlage. */
export type OverlayTheme = {
  preset: ThemePresetKey;
  accent: string | null;
  accent2: string | null;
  font: ThemeFont | null;
  corners: ThemeCorners | null;
  /** Deckkraft der Kachelflächen in Prozent (50–100). */
  opacity: number | null;
};

export const DEFAULT_THEME: OverlayTheme = { preset: "glass", accent: null, accent2: null, font: null, corners: null, opacity: null };

export const THEME_OPACITY_MIN = 50;
export const THEME_OPACITY_MAX = 100;

/** Die Farben des bisherigen OMA-Looks (Rückfallwerte der CSS-Variablen). */
export const OMA_ACCENT = "#5eead4";
export const OMA_ACCENT2 = "#c4a3ff";

type ThemePreset = {
  key: ThemePresetKey;
  label: string;
  hint: string;
  accent: string;
  accent2: string;
  font: ThemeFont;
  corners: ThemeCorners;
  opacity: number;
  /** Grundfarbe der Kachelflächen (RGB). */
  surface: string;
  /** Glas-/Unschärfe-Effekt hinter den Kacheln. */
  glass: boolean;
  title: ThemeTitle;
  /** Rahmen um die Kacheln (CSS `border`), darf `var(--oma-accent-rgb)` nutzen. */
  border: string;
  shadow: string;
  /** Kante oben an jeder Kachel: CSS-Hintergrund und Höhe in px (0 = keine). */
  edge: string;
  edgeHeight: number;
  /** Deckkraft des OMA-Wasserzeichens in den großen Kacheln. */
  watermark: number;
};

const ACCENT_RGB = "var(--oma-accent-rgb)";
const ACCENT2_RGB = "var(--oma-accent2-rgb)";

export const THEME_PRESETS: Record<ThemePresetKey, ThemePreset> = {
  glass: {
    key: "glass", label: "OMA Glas", hint: "Der bekannte OMA-Look: Glas, Teal und Weinrot",
    accent: OMA_ACCENT, accent2: OMA_ACCENT2, font: "grotesk", corners: "round", opacity: 84,
    surface: "9,9,14", glass: true, title: "text",
    border: "1px solid rgba(255,255,255,0.08)", shadow: "0 24px 60px rgba(0,0,0,0.55)",
    edge: "linear-gradient(90deg, #14b8a6 0%, #5eead4 20%, #14b8a6 45%, #7a1f3d 75%, #9f2b52 100%)", edgeHeight: 2,
    watermark: 0.05,
  },
  neon: {
    key: "neon", label: "Neon", hint: "Leuchtende Ränder für Abend- und Arcade-Streams",
    accent: "#f472b6", accent2: "#67e8f9", font: "grotesk", corners: "round", opacity: 80,
    surface: "8,4,20", glass: true, title: "text",
    border: `1px solid rgba(${ACCENT_RGB},0.65)`,
    shadow: `0 0 22px rgba(${ACCENT_RGB},0.35), inset 0 0 18px rgba(${ACCENT_RGB},0.12), 0 20px 50px rgba(0,0,0,0.5)`,
    edge: `linear-gradient(90deg, rgba(${ACCENT_RGB},1), rgba(${ACCENT2_RGB},1))`, edgeHeight: 2,
    watermark: 0.04,
  },
  flat: {
    key: "flat", label: "Minimal", hint: "Flach und ruhig, ohne Effekte – lenkt am wenigsten ab",
    accent: "#e5e7eb", accent2: "#93c5fd", font: "jakarta", corners: "soft", opacity: 92,
    surface: "17,17,21", glass: false, title: "text",
    border: "1px solid rgba(255,255,255,0.06)", shadow: "0 8px 24px rgba(0,0,0,0.35)",
    edge: "none", edgeHeight: 0,
    watermark: 0,
  },
  arena: {
    key: "arena", label: "Arena", hint: "Kantig und kräftig für Turniere und Shooter",
    accent: "#fbbf24", accent2: "#38bdf8", font: "din", corners: "cut", opacity: 92,
    surface: "10,12,18", glass: false, title: "bar",
    border: "1px solid rgba(255,255,255,0.1)", shadow: "0 18px 40px rgba(0,0,0,0.55)",
    edge: `rgba(${ACCENT_RGB},1)`, edgeHeight: 3,
    watermark: 0.04,
  },
  retro: {
    key: "retro", label: "Retro", hint: "Harte Kanten und Pixel-Schatten für Indie- und Retro-Spiele",
    accent: "#facc15", accent2: "#fb7185", font: "mono", corners: "sharp", opacity: 94,
    surface: "22,12,44", glass: false, title: "bar",
    border: `2px solid rgba(${ACCENT_RGB},0.9)`, shadow: `6px 6px 0 rgba(${ACCENT2_RGB},0.75)`,
    edge: "none", edgeHeight: 0,
    watermark: 0.03,
  },
};

export const THEME_FONT_LABELS: Record<ThemeFont, { label: string; stack: string }> = {
  grotesk: { label: "Grotesk", stack: "var(--font-display, 'Space Grotesk'), sans-serif" },
  jakarta: { label: "Modern", stack: "var(--font-jakarta, 'Plus Jakarta Sans'), 'Segoe UI', sans-serif" },
  // Bahnschrift ist auf jedem Windows ab 10 vorhanden (OBS läuft meist dort) — sonst schmale Systemschrift.
  din: { label: "Kantig", stack: "Bahnschrift, 'DIN Alternate', 'Arial Narrow', sans-serif" },
  mono: { label: "Retro", stack: "'Cascadia Code', Consolas, 'SF Mono', Menlo, monospace" },
};

export const THEME_CORNER_LABELS: Record<ThemeCorners, string> = {
  round: "Rund", soft: "Leicht rund", sharp: "Eckig", cut: "Abgeschrägt",
};

const CORNER_RADIUS: Record<ThemeCorners, number> = { round: 14, soft: 8, sharp: 0, cut: 0 };
const CUT = 14;
const CUT_CLIP = `polygon(${CUT}px 0, 100% 0, 100% calc(100% - ${CUT}px), calc(100% - ${CUT}px) 100%, 0 100%, 0 ${CUT}px)`;

/** Hex-Farbe (#rgb oder #rrggbb) → "r,g,b", sonst null. */
export function hexToRgb(hex: string): string | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split("").map(c => c + c).join("") : m[1];
  const n = parseInt(h, 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

function sanitizeColor(raw: unknown): string | null {
  if (typeof raw !== "string" || !hexToRgb(raw)) return null;
  return raw.trim().toLowerCase();
}

function pick<T extends string>(raw: unknown, allowed: readonly T[]): T | null {
  return typeof raw === "string" && (allowed as readonly string[]).includes(raw) ? raw as T : null;
}

/** Prüft ein gespeichertes oder gesendetes Theme — Unbekanntes fällt still auf die Vorlage zurück. */
export function sanitizeTheme(raw: unknown): OverlayTheme {
  const r = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const opacity = typeof r.opacity === "number" && Number.isFinite(r.opacity)
    ? Math.round(Math.min(THEME_OPACITY_MAX, Math.max(THEME_OPACITY_MIN, r.opacity)))
    : null;
  return {
    preset: pick(r.preset, THEME_PRESET_KEYS) ?? DEFAULT_THEME.preset,
    accent: sanitizeColor(r.accent),
    accent2: sanitizeColor(r.accent2),
    font: pick(r.font, THEME_FONTS),
    corners: pick(r.corners, THEME_CORNERS),
    opacity,
  };
}

/** Theme mit Vorlage zusammengeführt — die tatsächlich wirksamen Werte. */
export function resolveTheme(theme: OverlayTheme) {
  const p = THEME_PRESETS[theme.preset] ?? THEME_PRESETS.glass;
  return {
    ...p,
    accent: theme.accent ?? p.accent,
    accent2: theme.accent2 ?? p.accent2,
    font: theme.font ?? p.font,
    corners: theme.corners ?? p.corners,
    opacity: theme.opacity ?? p.opacity,
  };
}

/** Theme gleich dem bisherigen Standard-Look? Dann setzt das Overlay gar keine Variablen. */
export function isDefaultTheme(theme: OverlayTheme): boolean {
  const t = resolveTheme(theme);
  const d = resolveTheme(DEFAULT_THEME);
  return t.key === d.key && t.accent === d.accent && t.accent2 === d.accent2
    && t.font === d.font && t.corners === d.corners && t.opacity === d.opacity;
}

/**
 * CSS-Variablen für die Wurzel des Overlays. Leer beim Standard-Look — die Kacheln haben dessen Werte
 * als Rückfall (siehe THEME_VARS), so bleibt er bis aufs Pixel wie vorher.
 */
export function themeCssVars(theme: OverlayTheme): Record<string, string> {
  if (isDefaultTheme(theme)) return {};
  const t = resolveTheme(theme);
  const radius = CORNER_RADIUS[t.corners];
  return {
    "--oma-accent": t.accent,
    "--oma-accent-rgb": hexToRgb(t.accent) ?? "94,234,212",
    "--oma-accent2": t.accent2,
    "--oma-accent2-rgb": hexToRgb(t.accent2) ?? "196,163,255",
    "--oma-font": THEME_FONT_LABELS[t.font].stack,
    "--oma-surface": `rgba(${t.surface},${(t.opacity / 100).toFixed(2)})`,
    "--oma-blur": t.glass ? "blur(18px) saturate(1.4)" : "none",
    "--oma-border": t.border,
    "--oma-shadow": t.shadow,
    "--oma-radius": `${radius}px`,
    "--oma-radius-lg": `${radius === 14 ? 16 : radius}px`,
    "--oma-clip": t.corners === "cut" ? CUT_CLIP : "none",
    "--oma-edge": t.edge,
    "--oma-edge-h": `${t.edgeHeight}px`,
    "--oma-watermark": String(t.watermark),
    "--oma-title-color": t.title === "bar" ? "#0b0b10" : t.accent,
    "--oma-title-bg": t.title === "bar" ? t.accent : "transparent",
    "--oma-title-pad": t.title === "bar" ? "3px 10px" : "0",
  };
}

/**
 * Die CSS-Variablen samt Rückfall auf den bisherigen Look — so lesen die Kacheln ihr Aussehen. Wer
 * eine Farbe mit Deckkraft braucht: `accentA(0.5)` statt einer festen rgba-Farbe.
 */
export const THEME_VARS = {
  accent: `var(--oma-accent, ${OMA_ACCENT})`,
  accent2: `var(--oma-accent2, ${OMA_ACCENT2})`,
  font: "var(--oma-font, var(--font-display, 'Space Grotesk'), sans-serif)",
  surface: (fallbackAlpha = 0.82) => `var(--oma-surface, rgba(9,9,14,${fallbackAlpha}))`,
  blur: (fallback = "blur(18px) saturate(1.4)") => `var(--oma-blur, ${fallback})`,
  border: "var(--oma-border, 1px solid rgba(255,255,255,0.08))",
  shadow: "var(--oma-shadow, 0 24px 60px rgba(0,0,0,0.55))",
  radius: "var(--oma-radius, 14px)",
  radiusLg: "var(--oma-radius-lg, 16px)",
  clip: "var(--oma-clip, none)",
  edge: `var(--oma-edge, ${THEME_PRESETS.glass.edge})`,
  edgeHeight: "var(--oma-edge-h, 2px)",
  watermark: "var(--oma-watermark, 0.05)",
  titleColor: `var(--oma-title-color, ${OMA_ACCENT})`,
  titleBg: "var(--oma-title-bg, transparent)",
  titlePad: "var(--oma-title-pad, 0)",
} as const;

/** Akzentfarbe mit Deckkraft; `fallbackRgb` hält den bisherigen Farbton, solange kein Theme gesetzt ist. */
export function accentA(alpha: number, fallbackRgb = "94,234,212"): string {
  return `rgba(var(--oma-accent-rgb, ${fallbackRgb}),${alpha})`;
}
export function accent2A(alpha: number): string {
  return `rgba(var(--oma-accent2-rgb, 196,163,255),${alpha})`;
}
