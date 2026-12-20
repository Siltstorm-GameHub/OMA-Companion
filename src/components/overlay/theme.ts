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

import { ORIGINAL_SKIN_CSS } from "./originalSkins";

export type UserPresetKey = "glass" | "neon" | "flat" | "arena" | "retro" | "brutal" | "glitch" | "synthwave";
/** Exklusive Designs der OMA Originals — nur als Look eines Original-Events bzw. einer Original-Reihe wählbar. */
export type OriginalPresetKey = "leaderboard" | "levelup" | "xmas" | "birthday" | "jubilee" | "blocks" | "charity";
export type ThemePresetKey = UserPresetKey | OriginalPresetKey;
/** Stile, die jeder Streamer für sich wählen kann. */
export const USER_PRESET_KEYS: UserPresetKey[] = ["glass", "neon", "flat", "arena", "retro", "brutal", "glitch", "synthwave"];
export const ORIGINAL_PRESET_KEYS: OriginalPresetKey[] = ["leaderboard", "levelup", "blocks", "xmas", "birthday", "jubilee", "charity"];
export const THEME_PRESET_KEYS: ThemePresetKey[] = [...USER_PRESET_KEYS, ...ORIGINAL_PRESET_KEYS];
/** Stile mit eigener Oberfläche, Typografie und Effekten (SKIN_CSS) – nicht nur andere Farben. */
export type ThemeSkin = "brutal" | "glitch" | "synthwave" | OriginalPresetKey;

export function isOriginalPreset(key: string): key is OriginalPresetKey {
  return (ORIGINAL_PRESET_KEYS as string[]).includes(key);
}

export type ThemeFont = "grotesk" | "jakarta" | "din" | "mono" | "black" | "impact" | "serif" | "rounded";
export const THEME_FONTS: ThemeFont[] = ["grotesk", "jakarta", "din", "mono", "black", "impact", "serif", "rounded"];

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
  /** Muster über der Kachelfläche (CSS-Hintergrundbild, z. B. Scanlines), sonst keins. */
  pattern?: string;
  /** Hintergrund der Titel-Leiste statt der Akzentfarbe (nur bei title "bar"). */
  titleBg?: string;
  /** Eigene Oberfläche, Typografie und Effekte, siehe SKIN_CSS. */
  skin?: ThemeSkin;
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
  brutal: {
    key: "brutal", label: "Brutal", hint: "Plakativ: schwarze Blöcke, Großbuchstaben, harte Schatten in Signalfarbe",
    accent: "#ff3b00", accent2: "#ffffff", font: "black", corners: "sharp", opacity: 100,
    surface: "10,10,10", glass: false, title: "bar",
    border: "3px solid #ffffff", shadow: `10px 10px 0 rgba(${ACCENT_RGB},1)`,
    edge: "none", edgeHeight: 0,
    watermark: 0,
    skin: "brutal",
  },
  glitch: {
    key: "glitch", label: "Glitch", hint: "Cyber-Look mit Farbversatz, Scanlines und kurzen Störblitzen",
    accent: "#00f0ff", accent2: "#ff0040", font: "impact", corners: "sharp", opacity: 90,
    surface: "8,8,12", glass: false, title: "text",
    border: `1px solid rgba(${ACCENT_RGB},0.45)`,
    shadow: `-4px 0 0 rgba(${ACCENT2_RGB},0.7), 4px 0 0 rgba(${ACCENT_RGB},0.7), 0 20px 50px rgba(0,0,0,0.6)`,
    edge: `linear-gradient(90deg, rgba(${ACCENT2_RGB},1) 0 28%, transparent 28% 32%, rgba(${ACCENT_RGB},1) 32% 74%, transparent 74% 76%, rgba(${ACCENT2_RGB},1) 76%)`, edgeHeight: 2,
    watermark: 0.03,
    pattern: "repeating-linear-gradient(0deg, rgba(255,255,255,0.04) 0 1px, transparent 1px 4px)",
    skin: "glitch",
  },
  synthwave: {
    key: "synthwave", label: "Synthwave", hint: "80er-Retro: Sonnenuntergang, Gitterboden und Chrom-Schrift",
    accent: "#ff2bd6", accent2: "#00e5ff", font: "impact", corners: "soft", opacity: 88,
    surface: "26,11,46", glass: true, title: "bar",
    border: `1px solid rgba(${ACCENT_RGB},0.6)`,
    shadow: `0 0 0 1px rgba(${ACCENT2_RGB},0.2), 0 0 26px rgba(${ACCENT_RGB},0.35), 0 20px 50px rgba(0,0,0,0.55)`,
    edge: `linear-gradient(90deg, #ffd23f, rgba(${ACCENT_RGB},1) 55%, rgba(${ACCENT2_RGB},1))`, edgeHeight: 3,
    watermark: 0.03,
    pattern: `linear-gradient(180deg, transparent 45%, rgba(${ACCENT_RGB},0.16) 100%)`,
    titleBg: `linear-gradient(90deg, #ffd23f, rgba(${ACCENT_RGB},1))`,
    skin: "synthwave",
  },

  // ── OMA Originals (Verzierungen und Bewegung: originalSkins.ts) ──
  leaderboard: {
    key: "leaderboard", label: "Leaderboard", hint: "Esport-HUD mit Klammern und Scan-Licht. Die Hauptfarbe ist die Saisonfarbe",
    accent: "#ff6a13", accent2: "#4cc9f0", font: "impact", corners: "cut", opacity: 94,
    surface: "11,14,20", glass: false, title: "bar",
    border: "1px solid rgba(255,255,255,0.09)", shadow: `0 0 0 1px rgba(${ACCENT_RGB},0.18), 0 20px 50px rgba(0,0,0,0.6)`,
    edge: `rgba(${ACCENT_RGB},1)`, edgeHeight: 3,
    watermark: 0.03,
    pattern: "repeating-linear-gradient(135deg, rgba(255,255,255,0.025) 0 2px, transparent 2px 11px)",
    skin: "leaderboard",
  },
  levelup: {
    key: "levelup", label: "Level-UP-League", hint: "Verspielt und rund: XP-Balken, Level-Stern und aufsteigende XP in der Pause",
    accent: "#b6f23a", accent2: "#a78bfa", font: "rounded", corners: "round", opacity: 90,
    surface: "27,20,50", glass: true, title: "bar",
    border: `2px solid rgba(${ACCENT2_RGB},0.45)`, shadow: `0 0 0 5px rgba(${ACCENT2_RGB},0.1), 0 18px 44px rgba(0,0,0,0.5)`,
    edge: "none", edgeHeight: 0,
    watermark: 0.03,
    pattern: "radial-gradient(rgba(255,255,255,0.06) 1.2px, transparent 1.7px) 0 0 / 16px 16px",
    titleBg: `linear-gradient(90deg, rgba(${ACCENT_RGB},1), #e4ff7a)`,
    skin: "levelup",
  },
  blocks: {
    key: "blocks", label: "OMA Blocks", hint: "Spielfeld-Raster, Blocksteine und fallende Teile in den Farben von OMA Blocks",
    accent: "#2dd4bf", accent2: "#fbbf24", font: "mono", corners: "sharp", opacity: 95,
    surface: "11,15,23", glass: false, title: "bar",
    border: "2px solid rgba(255,255,255,0.08)", shadow: `5px 5px 0 rgba(${ACCENT_RGB},0.3), 0 18px 40px rgba(0,0,0,0.55)`,
    edge: "linear-gradient(90deg, #2dd4bf 0 14.3%, #fbbf24 14.3% 28.6%, #c084fc 28.6% 42.9%, #4ade80 42.9% 57.2%, #fb7185 57.2% 71.5%, #60a5fa 71.5% 85.8%, #fb923c 85.8%)", edgeHeight: 4,
    watermark: 0.03,
    pattern: "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px) 0 0 / 18px 18px, linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px) 0 0 / 18px 18px",
    skin: "blocks",
  },
  xmas: {
    key: "xmas", label: "Weihnachtsfeier", hint: "Tannengrün und Gold, Lichterkette, Stechpalme und leiser Schneefall",
    accent: "#e9c46a", accent2: "#ff7b7b", font: "serif", corners: "soft", opacity: 93,
    surface: "15,40,29", glass: false, title: "text",
    border: `2px solid rgba(${ACCENT_RGB},0.7)`,
    shadow: `inset 0 0 0 4px rgba(15,40,29,1), inset 0 0 0 5px rgba(${ACCENT_RGB},0.35), 0 18px 44px rgba(0,0,0,0.55)`,
    edge: "none", edgeHeight: 0,
    watermark: 0.03,
    pattern: "radial-gradient(rgba(255,255,255,0.06) 1.2px, transparent 1.7px) 0 0 / 22px 22px",
    skin: "xmas",
  },
  birthday: {
    key: "birthday", label: "Geburtstag", hint: "Party: Wimpelkette, Luftballon, Konfetti und Sticker-Titel",
    accent: "#ff5fa8", accent2: "#ffd23f", font: "black", corners: "round", opacity: 93,
    surface: "40,14,42", glass: false, title: "bar",
    border: "2px solid rgba(255,255,255,0.14)", shadow: `0 12px 0 -5px rgba(${ACCENT_RGB},0.4), 0 18px 44px rgba(0,0,0,0.5)`,
    edge: "linear-gradient(90deg, #ff5fa8 0 20%, #ffd23f 20% 40%, #3fe0ff 40% 60%, #9bff6a 60% 80%, #c084fc 80%)", edgeHeight: 4,
    watermark: 0.03,
    titleBg: `linear-gradient(90deg, rgba(${ACCENT_RGB},1), rgba(${ACCENT2_RGB},1))`,
    skin: "birthday",
  },
  jubilee: {
    key: "jubilee", label: "Jubiläum", hint: "Gala in Schwarz und Gold: Doppelrahmen, Art-déco-Ecken und Goldschimmer",
    accent: "#d4af37", accent2: "#f3e5ab", font: "serif", corners: "sharp", opacity: 96,
    surface: "10,10,11", glass: false, title: "text",
    border: `1px solid rgba(${ACCENT_RGB},0.85)`,
    shadow: `inset 0 0 0 5px rgba(10,10,11,1), inset 0 0 0 6px rgba(${ACCENT_RGB},0.45), 0 20px 50px rgba(0,0,0,0.6)`,
    edge: "none", edgeHeight: 0,
    watermark: 0.04,
    pattern: `linear-gradient(180deg, rgba(${ACCENT_RGB},0.07), transparent 45%)`,
    skin: "jubilee",
  },
  charity: {
    key: "charity", label: "Spenden-Stream", hint: "Ruhig und warm: Herzschlag, weiche Kanten und aufsteigende Herzen",
    accent: "#ff8fa3", accent2: "#7dd3c0", font: "rounded", corners: "round", opacity: 88,
    surface: "17,30,31", glass: true, title: "text",
    border: `1px solid rgba(${ACCENT_RGB},0.35)`, shadow: `0 0 0 6px rgba(${ACCENT_RGB},0.06), 0 20px 50px rgba(0,0,0,0.5)`,
    edge: `linear-gradient(90deg, transparent, rgba(${ACCENT_RGB},1), transparent)`, edgeHeight: 2,
    watermark: 0.03,
    skin: "charity",
  },
};

export const THEME_FONT_LABELS: Record<ThemeFont, { label: string; stack: string }> = {
  grotesk: { label: "Grotesk", stack: "var(--font-display, 'Space Grotesk'), sans-serif" },
  jakarta: { label: "Modern", stack: "var(--font-jakarta, 'Plus Jakarta Sans'), 'Segoe UI', sans-serif" },
  // Bahnschrift ist auf jedem Windows ab 10 vorhanden (OBS läuft meist dort) — sonst schmale Systemschrift.
  din: { label: "Kantig", stack: "Bahnschrift, 'DIN Alternate', 'Arial Narrow', sans-serif" },
  mono: { label: "Retro", stack: "'Cascadia Code', Consolas, 'SF Mono', Menlo, monospace" },
  // Ebenfalls Systemschriften auf jedem Windows (OBS) – nichts muss geladen oder ausgeliefert werden.
  black: { label: "Extra fett", stack: "'Arial Black', 'Segoe UI Black', 'Helvetica Neue', sans-serif" },
  impact: { label: "Plakat", stack: "Impact, Haettenschweiler, 'Arial Narrow', sans-serif" },
  serif: { label: "Festlich", stack: "Georgia, 'Palatino Linotype', 'Book Antiqua', 'Times New Roman', serif" },
  rounded: { label: "Freundlich", stack: "'Trebuchet MS', 'Segoe UI', 'Helvetica Neue', sans-serif" },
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

/**
 * Prüft ein gespeichertes oder gesendetes Theme — Unbekanntes fällt still auf die Vorlage zurück.
 * Original-Designs nur mit `originals` (Look eines Events bzw. einer Reihe), sonst gilt der Standard-Stil.
 */
export function sanitizeTheme(raw: unknown, { originals = false }: { originals?: boolean } = {}): OverlayTheme {
  const r = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const opacity = typeof r.opacity === "number" && Number.isFinite(r.opacity)
    ? Math.round(Math.min(THEME_OPACITY_MAX, Math.max(THEME_OPACITY_MIN, r.opacity)))
    : null;
  return {
    preset: pick(r.preset, originals ? THEME_PRESET_KEYS : USER_PRESET_KEYS) ?? DEFAULT_THEME.preset,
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
    "--oma-surface": `${t.pattern ? `${t.pattern}, ` : ""}rgba(${t.surface},${(t.opacity / 100).toFixed(2)})`,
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
    "--oma-title-bg": t.title === "bar" ? (t.titleBg ?? t.accent) : "transparent",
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

/** Stil mit eigenen Effekten? Kommt als `data-oma-skin` an die Wurzel des Overlays (für SKIN_CSS). */
export function themeSkin(theme: OverlayTheme): ThemeSkin | undefined {
  return (THEME_PRESETS[theme.preset] ?? THEME_PRESETS.glass).skin;
}

const A = (alpha: number) => `rgba(var(--oma-accent-rgb),${alpha})`;
const A2 = (alpha: number) => `rgba(var(--oma-accent2-rgb),${alpha})`;
const TILE = (skin: ThemeSkin) => `[data-oma-skin="${skin}"] [data-oma-tile]`;

/**
 * Was ein Stil über Farben hinaus ändert: Typografie, Effekte und Bewegung der Kacheln (alles mit
 * `data-oma-tile`). Einmal pro Overlay einbetten; greift nur unter `data-oma-skin`. Leicht-Modus und
 * „Bewegung reduzieren“ schalten die Dauer-Animationen ab.
 */
export const SKIN_CSS = `
  [data-oma-skin] [data-oma-tile] { isolation: isolate; }

  ${TILE("brutal")} { text-transform: uppercase; letter-spacing: -0.01em; }

  ${TILE("glitch")} { text-transform: uppercase; letter-spacing: 0.03em; text-shadow: -1.5px 0 ${A2(0.75)}, 1.5px 0 ${A(0.75)}; }
  ${TILE("glitch")}::after {
    content: ""; position: absolute; left: 0; right: 0; top: 30%; height: 12%; z-index: 2; pointer-events: none;
    background: ${A(0.22)}; mix-blend-mode: screen; opacity: 0;
    animation: oma-glitch-tear 7s steps(1, end) infinite;
  }
  @keyframes oma-glitch-tear {
    0%, 86%  { opacity: 0; }
    87%      { opacity: 1; top: 18%; height: 9%;  transform: translateX(-10px); background: ${A(0.28)}; }
    88.5%    { opacity: 1; top: 58%; height: 16%; transform: translateX(12px);  background: ${A2(0.26)}; }
    90%      { opacity: 1; top: 40%; height: 5%;  transform: translateX(-4px);  background: ${A(0.4)}; }
    91%, 100% { opacity: 0; }
  }

  ${TILE("synthwave")} { font-style: italic; letter-spacing: 0.02em; text-shadow: 2px 2px 0 ${A(0.55)}; }
  ${TILE("synthwave")}::after {
    content: ""; position: absolute; left: -30%; right: -30%; bottom: 0; height: 55%; z-index: -1; pointer-events: none;
    background-image: linear-gradient(${A(0.4)} 1px, transparent 1px), linear-gradient(90deg, ${A(0.4)} 1px, transparent 1px);
    background-size: 44px 16px;
    transform: perspective(90px) rotateX(48deg); transform-origin: bottom;
    -webkit-mask-image: linear-gradient(transparent, #000 80%); mask-image: linear-gradient(transparent, #000 80%);
    animation: oma-synth-grid 2.4s linear infinite;
  }
  @keyframes oma-synth-grid { from { background-position: 0 0; } to { background-position: 0 16px; } }

  .oma-lite [data-oma-tile]::after { animation: none !important; }
  @media (prefers-reduced-motion: reduce) { [data-oma-tile]::after { animation: none !important; } }
${ORIGINAL_SKIN_CSS}`;
