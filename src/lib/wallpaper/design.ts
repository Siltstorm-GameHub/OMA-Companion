import { COLOR_PAIRS, hexCenterY, ringCGeometry, type ColorPair, type MotifKey } from "./motifs";
import { SPECIALS, hasDisc, isSpecial, specialCenter } from "./specials";

/**
 * Was ein Wallpaper ausmacht und wo Bild, Name und Logo stehen. Reine Rechnung ohne Canvas (Tests:
 * design.test.ts). Größen stehen in Einheiten von 1/1000 der kürzeren Bildseite (`u`), damit alle Formate
 * gleich aussehen; Positionen als Anteil von Breite/Höhe.
 */
export const WALLPAPER_FORMATS = [
  { key: "fhd", label: "Full HD", w: 1920, h: 1080, group: "Desktop" },
  { key: "qhd", label: "WQHD", w: 2560, h: 1440, group: "Desktop" },
  { key: "uhd", label: "4K", w: 3840, h: 2160, group: "Desktop" },
  { key: "uw", label: "Ultrawide", w: 3440, h: 1440, group: "Desktop" },
  { key: "phone", label: "Smartphone", w: 1179, h: 2556, group: "Handy" },
  { key: "tablet", label: "Tablet", w: 2048, h: 2732, group: "Handy" },
  { key: "pause", label: "Pausenbild", w: 1920, h: 1080, group: "Stream & Profil" },
  { key: "twitch", label: "Twitch-Banner", w: 1200, h: 480, group: "Stream & Profil" },
  { key: "discord", label: "Discord-Banner", w: 1360, h: 480, group: "Stream & Profil" },
] as const;
export type WallpaperFormatKey = (typeof WALLPAPER_FORMATS)[number]["key"];

/**
 * Formate mit gleichem Seitenverhältnis teilen sich eigene Verschiebungen (z. B. Full HD und 4K). Solange ein
 * Format nicht selbst angepasst wurde, übernimmt es die Verschiebungen aus `BASE_FRAME`.
 */
export type Frame = "wide" | "uw" | "phone" | "tablet" | "twitch" | "discord";
const BASE_FRAME: Partial<Record<Frame, Frame>> = { uw: "wide", twitch: "wide", discord: "wide", tablet: "phone" };
export function frameOf(w: number, h: number): Frame {
  const r = w / h;
  if (r < 0.6) return "phone";
  if (r < 1) return "tablet";
  return r < 2 ? "wide" : r < 2.44 ? "uw" : r < 2.66 ? "twitch" : "discord";
}

/** "standard" = OMA-Standard, "photo" = eigenes Bild weichgezeichnet, "scene" = fertiges Bild */
export type Background =
  | { kind: "motif"; key: MotifKey }
  | { kind: "standard" }
  | { kind: "photo" }
  | { kind: "scene"; key: string; hasLettering?: boolean };

export type LayoutKey = "motif" | "center" | "side" | "signature" | "split" | "mosaic";
export const LAYOUTS: { key: LayoutKey; label: string; hint: string }[] = [
  { key: "motif", label: "Im Motiv", hint: "Du sitzt mitten im Motiv" },
  { key: "center", label: "Mitte", hint: "Bild oben, Name darunter" },
  { key: "side", label: "Nebeneinander", hint: "Bild links, Name rechts" },
  { key: "signature", label: "Signatur", hint: "Klein in der Ecke" },
  { key: "split", label: "Split", hint: "Großes Bild, schräge Kante" },
  { key: "mosaic", label: "Mosaik", hint: "Dein Bild als Muster" },
];

export type PhotoShape = "circle" | "hex" | "rounded" | "free";
export const SHAPES: { key: PhotoShape; label: string }[] = [
  { key: "circle", label: "Kreis" }, { key: "hex", label: "Sechseck" },
  { key: "rounded", label: "Quadrat" }, { key: "free", label: "Freigestellt" },
];
export type PhotoFrame = "none" | "line" | "neon" | "split" | "shop";
export const FRAMES: { key: PhotoFrame; label: string }[] = [
  { key: "none", label: "Ohne" }, { key: "line", label: "Linie" },
  { key: "neon", label: "Neon" }, { key: "split", label: "Zweifarbig" },
];

export type FontKey = "modern" | "clean" | "sport" | "scifi" | "arcade" | "stencil" | "classic" | "terminal";
export const FONTS: { key: FontKey; label: string }[] = [
  { key: "modern", label: "Modern" }, { key: "clean", label: "Klar" }, { key: "sport", label: "Sport" },
  { key: "scifi", label: "Sci-Fi" }, { key: "arcade", label: "Arcade" }, { key: "stencil", label: "Einsatz" },
  { key: "classic", label: "Klassisch" }, { key: "terminal", label: "Terminal" },
];
export type TextStyle = "plain" | "neon" | "outline" | "gradient" | "shop";
export const TEXT_STYLES: { key: TextStyle; label: string }[] = [
  { key: "plain", label: "Schlicht" }, { key: "neon", label: "Neon" },
  { key: "outline", label: "Umriss" }, { key: "gradient", label: "Verlauf" },
];

export type ElementKey = "photo" | "text" | "logo";
export type Override = { x?: number; y?: number; scale?: number };
export type Overrides = Partial<Record<Frame, Partial<Record<ElementKey, Override>>>>;

/** Team-Wallpaper: alle Mitglieder statt des eigenen Bilds. Der Teamname steht in `name`. */
export type TeamChoice = { id: string; size: number; showNames: boolean };
/** Sieger-Wallpaper: Überzeile, Zeile unter dem Titel und auf Wunsch das Emblem eines Wanderpokals. */
export type WinChoice = { id: string; label: string; detail: string; trophy: string | null };

export type WallpaperDesign = {
  background: Background;
  colors: ColorPair;
  layout: LayoutKey;
  showPhoto: boolean;
  showName: boolean;
  showLogo: boolean;
  name: string;
  subtitle: string;
  /** null = passend zur Anordnung */
  shape: PhotoShape | null;
  frame: PhotoFrame | null;
  aura: boolean;
  font: FontKey;
  textStyle: TextStyle;
  textColor: string;
  uppercase: boolean;
  zoom: number;
  offsetX: number;
  offsetY: number;
  /** 0…0.8, null = passend zur Anordnung */
  dim: number | null;
  infos: { rank: boolean; title: boolean; team: boolean; trophies: boolean };
  team: TeamChoice | null;
  win: WinChoice | null;
  /** Von Hand verschobene oder skalierte Elemente je Format-Familie */
  overrides: Overrides;
};

export const NO_OVERRIDES: Overrides = {};
export const DEFAULT_SUBTITLE = "Old Masters Allies";

export function overridesFor(d: WallpaperDesign, f: Frame): Partial<Record<ElementKey, Override>> {
  const base = BASE_FRAME[f];
  return d.overrides[f] ?? (base && d.overrides[base]) ?? {};
}
/** Split und Mosaik zeigen das Bild als Fläche statt als einzelnes Element. */
export const photoFillsBackground = (l: LayoutKey) => l === "split" || l === "mosaic";
export const hasText = (d: WallpaperDesign) => d.showName;

export type Placement = {
  x: number; y: number;
  /** Bild/Logo: Kantenlänge bzw. Durchmesser, Text: Schriftgröße des Namens */
  size: number;
};
export type TextPlacement = Placement & { maxW: number; align: "left" | "center"; anchor: "top" | "middle" };
export type Layout = { photo: Placement; text: TextPlacement; logo: Placement };

/** Raster für die Mitglieder: möglichst große Bilder, die samt Namen in die Fläche passen. */
export function teamGrid(n: number, maxW: number, maxH: number, names: boolean): { cols: number; rows: number; size: number } {
  let best = { cols: 1, rows: Math.max(1, n), size: 0 };
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    const rows = Math.ceil(Math.max(1, n) / cols);
    const size = Math.min(TEAM_MAX_SIZE, maxW / (cols * TEAM_CELL_W - (TEAM_CELL_W - 1)), maxH / (rows * teamCellH(names)));
    if (size > best.size + 0.01) best = { cols, rows, size };
  }
  return best;
}
export const TEAM_MAX_SIZE = 250;
/** Zellengröße als Vielfaches des Bilddurchmessers */
export const TEAM_CELL_W = 1.32;
export const teamCellH = (names: boolean) => (names ? 1.5 : 1.22);
export function teamArea(W: number, H: number) {
  return H > W ? { y: H * 0.56, maxW: W * 0.84, maxH: H * 0.42 } : { y: 635, maxW: Math.min(W * 0.84, 1750), maxH: 500 };
}

type Draft = { photo?: Placement; text: TextPlacement; logo?: Placement };

/** Plätze im Motiv. Alles in `u`, W/H = Bildmaße in `u`. */
function motifSlots(key: MotifKey, W: number, H: number, photo: boolean, text: boolean): Draft {
  const p = H > W, cx = W / 2, cy = H / 2;
  const T = (x: number, y: number, size: number, maxW: number, anchor: "top" | "middle" = "middle", align: "left" | "center" = "center"): TextPlacement => ({ x, y, size, maxW, anchor, align });
  if (isSpecial(key)) {
    const c = specialCenter(W, H, key);
    if (!photo) return { text: hasDisc(key) ? T(c.x, c.y, 120, 440) : T(cx, cy, 170, W * (p ? 0.84 : 0.6)) };
    return { photo: { x: c.x, y: c.y, size: 400 }, text: T(cx, c.y + 318, p ? 130 : key === "victory" ? 88 : 104, p ? W * 0.84 : 1000, "top") };
  }
  switch (key) {
    case "ring-a":
    case "dots":
      if (!photo) return { text: T(cx, cy, 130, 540) };
      if (!text) return { photo: { x: cx, y: cy, size: key === "dots" ? 580 : 610 }, text: T(cx, cy, 90, 430) };
      return { photo: { x: cx, y: cy - 95, size: 330 }, text: T(cx, cy + 100, 84, 440, "top") };
    case "hexagon": {
      const y = hexCenterY(W, H);
      if (!photo) return { text: T(cx, y, 100, 400) };
      return { photo: { x: cx, y, size: 492 }, text: T(cx, y + (p ? 330 : 300), p ? 120 : 96, p ? 860 : 900, "top") };
    }
    case "ring-c": {
      const g = ringCGeometry(W, H);
      if (!p) return {
        photo: { x: g.cx, y: g.cy, size: 340 },
        text: T(94, cy, 170, g.cx - g.r - 94 - 60, "middle", "left"),
      };
      const top = H * 0.17;
      // Breite nur bis an den Bogen heran (auf Tablets steht er weiter oben)
      const dy = Math.abs(g.cy - (top + 390)), edge = dy < g.r ? g.cx - Math.sqrt(g.r * g.r - dy * dy) : W;
      return { photo: { x: 56 + 140, y: top, size: 280 }, text: T(56, top + 175, 150, Math.min(W - 112, edge - 56 - 50), "top", "left") };
    }
    case "slashes":
      if (!photo) return { text: T(cx, cy, 120, p ? 860 : 480) };
      if (!text) return { photo: { x: cx, y: cy, size: p ? 480 : 380 }, text: T(cx, cy, 90, 480) };
      return p
        ? { photo: { x: cx, y: cy - 170, size: 340 }, text: T(cx, cy + 65, 130, H > 1600 ? 820 : 480, "top") }
        : { photo: { x: cx, y: cy - 135, size: 270 }, text: T(cx, cy + 58, 96, 480, "top") };
    case "aurora":
      if (!photo) return { text: T(cx, cy, 170, W * 0.8) };
      if (!text) return { photo: { x: cx, y: cy, size: 480 }, text: T(cx, cy, 100, 900) };
      return { photo: { x: cx, y: cy - 140, size: 350 }, text: T(cx, cy + 105, 120, Math.min(W * 0.86, 1100), "top") };
  }
}

function slots(d: WallpaperDesign, W: number, H: number): Draft {
  const p = H > W, cx = W / 2, photo = d.showPhoto, text = hasText(d);
  if (d.team) {
    const a = teamArea(W, H);
    return {
      photo: { x: cx, y: a.y, size: teamGrid(d.team.size, a.maxW, a.maxH, d.team.showNames).size },
      text: photo
        ? { x: cx, y: p ? H * 0.18 : 110, size: p ? 130 : 135, maxW: W * (p ? 0.86 : 0.8), align: "center", anchor: "top" }
        : { x: cx, y: H / 2, size: 180, maxW: W * 0.84, align: "center", anchor: "middle" },
    };
  }
  const centered = (): Draft => {
    const mid: TextPlacement = { x: cx, y: H / 2, size: 150, maxW: W * (p ? 0.86 : 0.7), align: "center", anchor: "middle" };
    if (!photo) return { text: mid };
    if (!text) return { photo: { x: cx, y: H / 2, size: 560 }, text: mid };
    const y = H * (p ? 0.42 : 0.4), size = p ? 480 : 440;
    return { photo: { x: cx, y, size }, text: { ...mid, y: y + size / 2 + (p ? 90 : 65), size: 120, anchor: "top" } };
  };
  switch (d.layout) {
    case "motif":
      return d.background.kind === "motif" ? motifSlots(d.background.key, W, H, photo, text) : centered();
    case "center":
      return centered();
    case "side": {
      if (p || !photo || !text) return centered();
      const x = W * 0.16 + 260, left = x + 260 + 110;
      return { photo: { x, y: H / 2, size: 520 }, text: { x: left, y: H / 2, size: 150, maxW: W * 0.92 - left, align: "left", anchor: "middle" } };
    }
    case "signature": {
      // Über Taskleiste bzw. Dock bleiben
      // Auf Discord sitzt unten links das Profilbild
      const x = p ? 70 : frameOf(W, H) === "discord" ? W * 0.36 : 60, size = p ? 150 : 110, y = H - (p ? 260 : 80) - size / 2;
      const left = photo ? x + size + size * 0.24 : x;
      return {
        photo: { x: x + size / 2, y, size },
        text: { x: left, y, size: p ? 72 : 50, maxW: (p ? W - 70 : W * 0.6) - left - (p ? 160 : 0), align: "left", anchor: "middle" },
        logo: { x: W - (p ? 70 : 60) - 50, y, size: 100 },
      };
    }
    case "split": {
      if (p) return {
        text: { x: cx, y: H * 0.55 + 290, size: 130, maxW: W * 0.84, align: "center", anchor: "top" },
        logo: { x: cx, y: H - 190, size: 130 },
      };
      const left = W * 0.52 + 280, maxW = W * 0.94 - left, x = left + maxW / 2;
      return { text: { x, y: H / 2 - 30, size: 128, maxW, align: "center", anchor: "top" }, logo: { x, y: H / 2 - 165, size: 150 } };
    }
    case "mosaic": {
      const size = p ? 260 : 220;
      return {
        text: { x: cx, y: H / 2 + (d.showLogo ? 30 : -80), size: 130, maxW: W * (p ? 0.84 : 0.6), align: "center", anchor: "top" },
        logo: { x: cx, y: H / 2 - size / 2 - 35, size },
      };
    }
  }
}

/** Endgültige Plätze in Bildpunkten: Vorschlag der Anordnung plus eigene Verschiebungen. */
export function resolveLayout(d: WallpaperDesign, w: number, h: number): Layout {
  const u = Math.min(w, h) / 1000, W = w / u, H = h / u, p = H > W;
  const s = slots(d, W, H);
  const own = overridesFor(d, frameOf(w, h));
  const place = <T extends Placement>(base: T, o: Override | undefined): T => ({
    ...base,
    x: (o?.x ?? base.x / W) * w,
    y: (o?.y ?? base.y / H) * h,
    size: base.size * (o?.scale ?? 1) * u,
  });
  const text = place(s.text, own.text);
  return {
    photo: place(s.photo ?? { x: W / 2, y: H / 2, size: 440 }, own.photo),
    text: { ...text, maxW: Math.min(s.text.maxW * (own.text?.scale ?? 1), W * 0.96) * u },
    logo: place(s.logo ?? (p ? { x: W / 2, y: H - 190, size: 110 } : { x: W - 110, y: H - 120, size: 100 }), own.logo),
  };
}

export function resolveShape(d: WallpaperDesign): PhotoShape {
  if (d.team && d.shape === "free") return "circle";
  if (d.shape) return d.shape;
  if (d.team) return "circle";
  if (d.layout === "motif" && d.background.kind === "motif" && d.background.key === "hexagon") return "hex";
  return d.layout === "side" ? "rounded" : "circle";
}

export function resolveFrame(d: WallpaperDesign): PhotoFrame {
  if (d.frame) return d.frame;
  if (d.team) return "line";
  if (d.layout === "motif" && d.background.kind === "motif") {
    const k = d.background.key;
    if (isSpecial(k)) return k === "victory" || k === "summer" || k === "halloween" || k === "valentine" ? "line" : "neon";
    // Hier ist das Motiv selbst schon der Rahmen
    if (k === "hexagon" || (!d.showName && (k === "ring-a" || k === "dots"))) return "none";
    return k === "aurora" || k === "slashes" ? "split" : "line";
  }
  return d.layout === "signature" || d.layout === "side" ? "line" : "neon";
}

/** Wie stark der Hintergrund abgedunkelt wird, solange nichts eingestellt ist. */
export function resolveDim(d: WallpaperDesign): number {
  if (d.dim !== null) return d.dim;
  if (photoFillsBackground(d.layout)) return 0;
  if (d.background.kind === "photo") return 0.5;
  if (d.background.kind !== "scene") return 0;
  return d.layout === "signature" ? 0 : d.layout === "side" ? 0.5 : 0.42;
}

/** Neuer Hintergrund: Die Anordnung wandert mit, ohne eine bewusst gewählte zu überschreiben. */
/** Standardfarben: Saison- und Sieger-Motive haben eigene, sonst gelten die OMA-Farben. */
export function defaultColors(b: Background): ColorPair {
  const { a, b: second } = b.kind === "motif" && isSpecial(b.key) ? SPECIALS[b.key].colors : COLOR_PAIRS[0];
  return { a, b: second };
}
const sameColors = (x: ColorPair, y: ColorPair) => x.a === y.a && x.b === y.b;
export const hasDefaultColors = (d: WallpaperDesign) => sameColors(d.colors, defaultColors(d.background));
/** Zurück auf die Standardfarben; ein Name in Farbe 1 oder 2 zieht mit. */
export function withDefaultColors(d: WallpaperDesign): WallpaperDesign {
  const colors = defaultColors(d.background);
  const textColor = d.textColor === d.colors.a ? colors.a : d.textColor === d.colors.b ? colors.b : d.textColor;
  return { ...d, colors, textColor };
}

export function withBackground(d: WallpaperDesign, background: Background): WallpaperDesign {
  let layout = d.layout;
  if (background.kind === "motif") {
    if (d.background.kind !== "motif" && !photoFillsBackground(layout)) layout = "motif";
  } else if (layout === "motif") {
    // Fertige Bilder mit eigenem Schriftzug in der Mitte: lieber klein in die Ecke
    layout = background.kind === "scene" && background.hasLettering ? "signature" : "center";
  }
  // Saison-Motive bringen ihre Farben mit; beim Verlassen kommen die OMA-Farben zurück
  const bringsColors = background.kind === "motif" && isSpecial(background.key);
  const colors = bringsColors || hasDefaultColors(d) ? defaultColors(background) : d.colors;
  return { ...d, background, layout, colors, overrides: layout === "motif" || layout !== d.layout ? NO_OVERRIDES : d.overrides };
}

export function withLayout(d: WallpaperDesign, layout: LayoutKey): WallpaperDesign {
  return { ...d, layout, overrides: NO_OVERRIDES };
}

export function withOverride(d: WallpaperDesign, f: Frame, key: ElementKey, patch: Override): WallpaperDesign {
  const own = overridesFor(d, f);
  return { ...d, overrides: { ...d.overrides, [f]: { ...own, [key]: { ...own[key], ...patch } } } };
}
/** Zurück zur Anordnung, nur für dieses Format (leer statt weg: sonst griffe wieder das Grundformat). */
export function withoutOverrides(d: WallpaperDesign, f: Frame): WallpaperDesign {
  return { ...d, overrides: { ...d.overrides, [f]: {} } };
}

// ── Ich, Team oder Sieg ─────────────────────────────────────────────────────

/** Zurück zum eigenen Wallpaper. */
export function asSelf(d: WallpaperDesign, userName: string): WallpaperDesign {
  if (!d.team && !d.win) return d;
  const base = { ...d, team: null, win: null, name: userName, subtitle: DEFAULT_SUBTITLE, overrides: NO_OVERRIDES };
  return d.background.kind === "motif" && d.background.key === "victory" ? withBackground(base, { kind: "motif", key: "ring-a" }) : base;
}
export function asTeam(d: WallpaperDesign, team: { id: string; name: string; size: number }): WallpaperDesign {
  const self = asSelf(d, team.name), bg = self.background;
  // Ringe und Hexagon rahmen eine einzelne Person — für die Gruppe ein Motiv mit freier Mitte
  const framed = bg.kind === "motif" && ["ring-a", "ring-c", "hexagon", "dots"].includes(bg.key);
  const next = framed ? withBackground(self, { kind: "motif", key: "aurora" }) : self;
  return {
    ...next, name: team.name, team: { id: team.id, size: team.size, showNames: d.team?.showNames ?? true },
    layout: photoFillsBackground(next.layout) ? "center" : next.layout, showPhoto: true, showName: true, overrides: NO_OVERRIDES,
  };
}
export function asWin(d: WallpaperDesign, win: WinChoice & { title: string }, userName: string): WallpaperDesign {
  const next = withBackground({ ...asSelf(d, userName), layout: "motif" }, { kind: "motif", key: "victory" });
  return {
    ...next, layout: "motif", showPhoto: true, showName: true, subtitle: win.title, overrides: NO_OVERRIDES,
    win: { id: win.id, label: win.label, detail: win.detail, trophy: win.trophy },
  };
}

// ── Verschieben in der Vorschau ─────────────────────────────────────────────

export type Box = { x: number; y: number; w: number; h: number };

/** Ränder, die frei bleiben sollten: unten Taskleiste bzw. Dock, auf dem Handy oben die Uhr. */
export function safeArea(w: number, h: number): Box {
  const u = Math.min(w, h) / 1000, p = h > w;
  const f = frameOf(w, h), side = 60 * u, top = (p ? 260 : 60) * u, bottom = (p ? 260 : f === "twitch" || f === "discord" ? 60 : 80) * u;
  return { x: side, y: top, w: w - side * 2, h: h - top - bottom };
}

export function unionBox(boxes: (Box | undefined)[]): Box | null {
  const b = boxes.filter((x): x is Box => !!x);
  if (!b.length) return null;
  const x = Math.min(...b.map((v) => v.x)), y = Math.min(...b.map((v) => v.y));
  return { x, y, w: Math.max(...b.map((v) => v.x + v.w)) - x, h: Math.max(...b.map((v) => v.y + v.h)) - y };
}

/** Verschiebung an Mitte und sicheren Rändern einrasten lassen; `gx`/`gy` = Hilfslinien. */
export function snapMove(box: Box, dx: number, dy: number, w: number, h: number, tolerance: number) {
  const s = safeArea(w, h);
  const axis = (start: number, len: number, d: number, total: number, lo: number, hi: number) => {
    let best = d, guide: number | null = null, dist = tolerance;
    for (const [at, line] of [[start + len / 2, total / 2], [start, lo], [start + len, hi]] as const) {
      const off = Math.abs(at + d - line);
      if (off < dist) { dist = off; best = line - at; guide = line; }
    }
    // Die Mitte des Elements bleibt immer im Bild
    const mid = start + len / 2;
    return { d: Math.max(-mid, Math.min(total - mid, best)), guide };
  };
  const X = axis(box.x, box.w, dx, w, s.x, s.x + s.w), Y = axis(box.y, box.h, dy, h, s.y, s.y + s.h);
  return { dx: X.d, dy: Y.d, gx: X.guide, gy: Y.guide };
}

/** Feste Plätze: 0 = links/oben, 1 = Mitte, 2 = rechts/unten. Liefert die nötige Verschiebung. */
export function quickMove(box: Box, col: 0 | 1 | 2, row: 0 | 1 | 2, w: number, h: number) {
  const s = safeArea(w, h);
  const to = (lo: number, len: number, total: number, size: number, i: number) => i === 1 ? (total - size) / 2 : i === 0 ? lo : lo + len - size;
  return { dx: to(s.x, s.w, w, box.w, col) - box.x, dy: to(s.y, s.h, h, box.h, row) - box.y };
}

/** Farben eines CSS-Verlaufs der Namensfarben aus dem Shop ("linear-gradient(90deg, #a, #b)"). */
export const gradientStops = (css: string): string[] => css.match(/#[0-9a-f]{3,8}\b/gi) ?? [];
