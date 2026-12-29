// ============================================
// OMAgeddon — Bausteine zum Zeichnen der Vektorgrafiken
// ============================================

/** Brillengläser je Stimmung */
export const LENSES = {
  normal: [[0, "#d8fffa"], [0.5, "#5eead4"], [1, "#12998a"]],
  low: [[0, "#ffe0e3"], [0.5, "#ff5c6c"], [1, "#a3101f"]],
  level: [[0, "#fffbe0"], [0.5, "#fbbf24"], [1, "#b87708"]],
} satisfies Record<string, [number, string][]>;

export const INK = "#07070d", TEAL = "#2dd4bf", RED = "#ff5c6c", GOLD = "#fbbf24";
export const fill = (d: string, f: string, x = "") => `<path d="${d}" fill="${f}" ${x}/>`;
export const line = (d: string, c: string, w: number, x = "") =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
export const ink = (w: number) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"`;
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const mirror = (s: string) => `<g transform="scale(-1 1)">${s}</g>`;
export const circle = (x: number, y: number, r: number, f: string, a = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${a}/>`;
export const ellipse = (x: number, y: number, rx: number, ry: number, f: string, a = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${a}/>`;
export const rect = (x: number, y: number, w: number, h: number, rx: number, f: string, a = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${a}/>`;

/** Farbe #rrggbb heller (über 1) oder dunkler (unter 1) */
export const shade = (hex: string, f: number) => "#" + [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f)).toString(16).padStart(2, "0")).join("");

export const linear = (id: string, attrs: string, stops: [number, string][]) =>
  `<linearGradient id="${id}" ${attrs}>${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`;
export const radial = (id: string, attrs: string, stops: [number, string][]) => linear(id, attrs, stops).replaceAll("linearGradient", "radialGradient");
export const blur = (id: string, d: number) => `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${d}"/></filter>`;

export interface SpriteDef {
  svg: string;
  /** Sichtfenster der Zeichnung: x, y, Breite, Höhe — 0/0 ist der Ankerpunkt */
  box: [number, number, number, number];
  /** Zeichnungs-Einheiten → Welt-Einheiten */
  scale: number;
  /** Einzelbilder der Bewegung (das erste entspricht `svg`) */
  frames?: string[];
}
export const sprite = (body: string, box: SpriteDef["box"], scale: number, defs = ""): SpriteDef => ({
  svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(" ")}" width="${box[2]}" height="${box[3]}"><defs>${defs}</defs>${body}</svg>`,
  box, scale,
});
export const anim = (frames: string[], box: SpriteDef["box"], scale: number, defs: string): SpriteDef => {
  const all = frames.map((b) => sprite(b, box, scale, defs));
  return { ...all[0], frames: all.map((s) => s.svg) };
};
