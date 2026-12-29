// OMAgeddon — die gestickten Teppiche in Omas Wohnzimmer. Alles besteht aus einzelnen Stichen, passend zum Logo in rug-logo.ts.
import { RUG_LOGO } from "./rug-logo";
import { circle, ellipse, range } from "./svg";

/** Garndicke und Stichlänge wie beim gestickten Logo */
const THREAD = 2.5, STITCH = 11;
export const RUG_LOGO_SIZE = 286;

const shade = (hex: string, f: number) => "#" + [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f)).toString(16).padStart(2, "0")).join("");
/** Kein Faden ist genau so hell wie der nächste. Fester Zufall, damit der Teppich immer gleich aussieht */
const uneven = (n: number) => { const v = Math.sin(n * 91.7) * 43758.5453; return 0.84 + 0.32 * (v - Math.floor(v)); };

/** Fläche zwischen zwei Radien: ein Faden je Runde, die Stiche versetzt wie Mauersteine */
const band = (cx: number, cy: number, from: number, to: number, col: string) => circle(cx, cy, to, shade(col, 0.5)) + range(Math.floor((to - from) / THREAD)).map((i) => {
  const r = +(to - (i + 0.5) * THREAD).toFixed(2), n = Math.max(6, Math.round((r * Math.PI * 2) / STITCH));
  // pathLength: Die Stiche gehen auf jeder Runde genau auf, ohne kurzen Rest am Ende
  const round = (c: string, w: number, a: string) => circle(cx, cy, r, "none", `stroke="${c}" stroke-width="${w}" pathLength="${n * 10}" stroke-dasharray="9 1" stroke-dashoffset="${((i % 3) * 3.33).toFixed(1)}"${a}`);
  return round(shade(col, uneven(i + to)), THREAD - 0.35, "") + round(shade(col, 1.55), 0.6, ' opacity=".5"');
}).join("");

/** Kreis aus dicht nebeneinanderliegenden Fäden, die zur Teppichmitte zeigen */
const knot = (id: string, r: number, col: string) => {
  const rows = Math.max(3, Math.round((r * 2) / THREAD)), gap = (r * 2) / rows;
  return `<g id="${id}">${circle(1, 1.6, r + 1.8, "#0d0812", 'opacity=".6"')}${circle(0, 0, r + 0.6, shade(col, 0.45))}${range(rows).map((i) => {
    const y = (i + 0.5) * gap - r, x = Math.sqrt(r * r - y * y);
    const d = `M${(-x).toFixed(1)} ${y.toFixed(1)}H${x.toFixed(1)}`;
    return `<path d="${d}" stroke="${shade(col, uneven(i + r) * 1.06)}" stroke-width="${(gap - 0.3).toFixed(2)}" stroke-linecap="round"/><path d="${d}" stroke="${shade(col, 1.6)}" stroke-width=".6" opacity=".55"/>`;
  }).join("")}</g>`;
};
const wreath = (id: string, cx: number, cy: number, at: number, n: number) => range(n).map((i) => `<use href="#${id}" transform="translate(${cx} ${cy}) rotate(${((i / n) * 360).toFixed(2)}) translate(${at.toFixed(1)})"/>`).join("");

/** Gedrehte Kordel als Naht zwischen zwei Flächen */
const cord = (cx: number, cy: number, r: number, w: number, dark: string, light: string) => {
  const n = Math.round((r * Math.PI * 2) / (w * 1.65)), round = (c: string, k: number, dash: string) => circle(cx, cy, r, "none", `stroke="${c}" stroke-width="${(w * k).toFixed(1)}" pathLength="${n * 10}" stroke-dasharray="${dash}"`);
  return circle(cx, cy, r, "none", `stroke="#120d18" stroke-width="${w * 1.55}"`) + round(dark, 1, "8 2") + round(light, 0.3, "4.5 5.5");
};

/** Runder Stickteppich. Farben: Blüten, Grund, zweiter Ring, zweite Blüten. `middle`: So weit bleibt die Mitte frei */
const rug = (id: string, cx: number, cy: number, r: number, [petal, base, ring, bloom]: string[], middle = 0) => {
  const rings: [number, string][] = [[1, base], [0.76, ring], [0.54, base], [0.31, ring]];
  const wreaths: [at: number, count: number, size: number, col: string][] = [[0.85, 32, 0.056, petal], [0.64, 26, 0.05, bloom], [0.41, 18, 0.048, petal], [0.17, 9, 0.044, bloom]];
  const w = r > 150 ? 4.5 : 2.6;
  return ellipse(cx, cy + 6, r * 1.12, r * 1.12, "#05060e", 'opacity=".45" filter="url(#f9)"') + `<defs>${knot(`${id}p`, r * 0.09, petal)}</defs>` + wreath(`${id}p`, cx, cy, r, 36)
    + rings.filter(([k]) => r * k > middle).map(([k, col], i) => band(cx, cy, Math.max(middle, r * (rings[i + 1]?.[0] ?? 0)), r * k, col) + cord(cx, cy, r * k, w, shade(petal, 1.25), "#f3dfe6")).join("")
    + wreaths.filter(([at]) => r * at > middle).map(([at, n, size, col], i) => `<defs>${knot(`${id}${i}`, r * size, col)}</defs>` + wreath(`${id}${i}`, cx, cy, r * at, n)).join("")
    + (middle ? "" : `<defs>${knot(`${id}m`, r * 0.07, petal)}</defs><use href="#${id}m" x="${cx}" y="${cy}"/>`);
};

/** Mitte des großen Teppichs: Leinen mit goldener Kordel und dem OMA-Logo */
const logo = (cx: number, cy: number, live: boolean) => circle(cx, cy, 166, "#2c1c30")
  + `<clipPath id="rug"><circle cx="${cx}" cy="${cy}" r="164"/></clipPath><path clip-path="url(#rug)" stroke="#fff" stroke-width="1.6" opacity=".045" d="${range(56).map((i) => `M${cx - 168} ${cy - 165 + i * 6}h336M${cx - 165 + i * 6} ${cy - 168}v336`).join("")}"/>`
  + cord(cx, cy, 158, 7, "#c99a4a", "#f4dca4") + ellipse(cx + 3, cy + 5, 138, 138, "#0d0812", 'opacity=".35" filter="url(#f9)"')
  // Im Spiel zeichnet renderer.ts das Logo selbst auf den Boden
  + (live ? "" : `<image href="${RUG_LOGO}" x="${cx - RUG_LOGO_SIZE / 2}" y="${cy - RUG_LOGO_SIZE / 2}" width="${RUG_LOGO_SIZE}" height="${RUG_LOGO_SIZE}" opacity=".92"/>`);

export const rugs = (w: number, h: number, live: boolean): string => {
  const grey = ["#8f86a8", "#554b6e", "#40395a", "#8f86a8"];
  return rug("ra", w / 2, h / 2, 235, ["#8a4a62", "#542c48", "#24505c", "#357680"], 163) + logo(w / 2, h / 2, live) + rug("rb", 170, 170, 78, grey) + rug("rc", w - 180, h - 170, 86, grey);
};
