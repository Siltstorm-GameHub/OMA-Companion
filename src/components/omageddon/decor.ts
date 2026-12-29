// ============================================
// OMAgeddon — Zeichnungen für das Leben in den Räumen
// ============================================
// Reine Zierde (ambience.ts bewegt sie). Bewusst gedämpft, damit Gegner, Schüsse und Münzen hervorstechen.

import { VIEW } from "./coach";
import { anim, circle, ellipse, fill, INK, ink, line, radial, range, rect, sprite } from "./svg";
import { WALL_SPRITES } from "./walls";

const SHADE = ellipse(0, 13, 19, 6, "#05060e", 'opacity=".5"');
const small = (body: string, defs = "", k = 0.85) => sprite(SHADE + body, [-28, -26, 56, 48], k, defs);
const T = VIEW.tile;

// ── Kapitel 1 ──

/** Parkplatz und Straße vor der Raststätte */
const lot = rect(0, -46, T, 92, 0, "#171a2a") + range(50).map((i) => circle((i * 131) % T, -40 + ((i * 37) % 80), 1.6, "#30354a")).join("") + rect(0, -30, T, 4, 0, "#d8dcec", 'opacity=".45"')
  + range(8).map((i) => rect(i * 100 + 18, 2, 58, 6, 2, "#d8dcec", 'opacity=".7"')).join("") + rect(0, 34, T, 12, 0, "#3a4058");
const wing = (up: boolean) => (up ? fill("M-12 -5Q-26 -34 -6 -40Q8 -24 8 -5Z", "#4e5a72", ink(4)) : fill("M-12 -4Q-24 16 -4 24Q10 12 8 -4Z", "#4e5a72", ink(4)));
const pigeonBody = fill("M-28 -3L-12 -8Q4 -14 13 -3Q12 9 -3 9Q-15 8 -28 -3Z", "#5f6b82", ink(4));
const head = (x: number, y: number) => circle(x, y, 7, "#55806f", ink(3.5)) + fill(`M${x + 6} ${y + 1}L${x + 14} ${y + 5}L${x + 5} ${y + 6}Z`, "#c98a4a") + circle(x + 2, y - 1, 1.8, INK);
const legs = line("M-4 9V15M3 9V15", "#a85a5a", 2.5);
const PIGEON: [number, number, number, number] = [-34, -46, 72, 74];
const paper = (body: string) => sprite(body, [-24, -28, 48, 56], 0.8);

/** Nur für Orte aus Kapitel 1 */
export const TRIP_DECOR = {
  viewLot: sprite(lot, [0, -46, T, 92], 1),
  neon: sprite(rect(-104, -34, 208, 68, 14, "#12101c", 'stroke="#3a3048" stroke-width="5"')
    + `<g font-family="Arial,sans-serif" font-weight="700" text-anchor="middle" stroke-linejoin="round"><text x="0" y="-3" font-size="25" fill="#ffe0f0" stroke="#ff5aa0" stroke-width="1.5">RASTSTÄTTE</text><text x="0" y="22" font-size="19" fill="#d8fff8" stroke="#4fe0c8" stroke-width="1.5">24 h geöffnet</text></g>`, [-108, -38, 216, 76], 1),
  cup: small(fill("M-13 -10H9L6 12H-10Z", "#c8b8a8", ink(4)) + fill("M-12 -4H8L7 5H-11Z", "#8a4a34") + rect(-15, -14, 26, 6, 3, "#5a3a2c", ink(3))),
  napkin: small(fill("M-16 -8L4 -14L16 -2L9 12L-10 11Z", "#a8a0a4", ink(4)) + line("M-16 -8L2 2L16 -2M2 2L-10 11", "#7a7078", 2.5)),
  // Pickt, pickt, sitzt, fliegt (zwei Flügelschläge)
  pigeon: anim([pigeonBody + legs + head(16, -7), pigeonBody + legs + head(17, 5), pigeonBody + head(17, -6) + wing(true), pigeonBody + head(17, -6) + wing(false)], PIGEON, 1, ""),
  contract: paper(rect(-15, -20, 30, 41, 2, "#a89c98", ink(3)) + line("M-9 -13H4M-9 -6H9M-9 0H9M-9 6H9M-9 14H-1", "#4a3a48", 2)),
  coupon: paper(rect(-18, -11, 36, 22, 3, "#a8803a", ink(3)) + `<text x="0" y="6" font-family="Arial,sans-serif" font-weight="700" font-size="14" text-anchor="middle" fill="#3a1a2c">-80%</text>`),
};

// ── Omas Haus ──

const flap = (k: number, c: string, d: string) => `<g transform="scale(${k} 1)">${fill("M0 0Q16 -26 26 -14Q30 0 0 2Q24 6 18 18Q8 22 0 3Z", c, ink(3))}${circle(17, -9, 3.5, d)}</g><g transform="scale(${-k} 1)">${fill("M0 0Q16 -26 26 -14Q30 0 0 2Q24 6 18 18Q8 22 0 3Z", c, ink(3))}${circle(17, -9, 3.5, d)}</g>${line("M0 -9V12", INK, 5)}`;
const butterfly = (c: string, d: string) => anim([1, 0.65, 0.25, 0.65].map((k) => flap(k, c, d)), [-32, -30, 64, 56], 0.62, "");
const yarn = (a: string, b: string) => small(circle(0, 0, 14, a, ink(4)) + line("M-12 -5Q0 -10 11 -6M-13 3Q0 -3 13 2M-9 10Q2 4 11 8", b, 2.5) + line("M10 9Q22 14 18 20", b, 2.5), "", 1);

export const HOUSE_DECOR = {
  ...WALL_SPRITES,
  // Auch der Kurpark hat Blätter
  leaf: sprite(fill("M-14 4Q-8 -12 14 -8Q10 10 -14 4Z", "#8a7a3a", ink(3)) + line("M-18 6L8 -5", "#5a4a24", 2.5), [-22, -18, 44, 36], 0.75),
  yarnA: yarn("#7a4a68", "#a87a94"),
  yarnB: yarn("#3f7078", "#74a0a8"),
  walnut: small(ellipse(0, 0, 13, 11, "#8a6844", ink(4)) + line("M-12 0Q0 -4 12 0M-6 -6Q-2 -3 -5 4M5 -7Q2 -2 6 4", "#5a4028", 2.5)),
  cork: small(rect(-13, -9, 26, 18, 5, "#a88058", ink(4)) + circle(-4, -2, 1.8, "#6a4a30") + circle(4, 3, 1.8, "#6a4a30") + circle(6, -4, 1.4, "#6a4a30")),
  spoon: small(line("M-2 2L18 11", INK, 9) + line("M-2 2L18 11", "#8a98a8", 4) + `<g transform="rotate(24 -9 -2)">${ellipse(-9, -2, 11, 7, "#a0aebc", ink(4))}</g>`),
  tuft: sprite(line("M-9 0Q-12 -16 -18 -24M-4 0Q-5 -22 -8 -34M1 0Q2 -24 5 -38M6 0Q9 -18 15 -28", "#12241b", 7) + line("M-9 0Q-12 -16 -18 -24M-4 0Q-5 -22 -8 -34M1 0Q2 -24 5 -38M6 0Q9 -18 15 -28", "#4a8050", 3.5), [-26, -44, 48, 48], 1),
  butterflyA: butterfly("#b89ad0", "#e8dcf4"),
  butterflyB: butterfly("#d0a860", "#f4e4c0"),
  apple: small(circle(0, 1, 13, "url(#ap)", ink(4)) + line("M0 -11Q1 -18 6 -20", "#4a3420", 3.5) + fill("M3 -15Q12 -22 16 -14Q10 -10 3 -15Z", "#4a8050", ink(2.5)), radial("ap", 'cx=".35" cy=".3" r=".8"', [[0, "#a8b060"], [1, "#5f7030"]])),
  screw: small(line("M-10 5L12 -5", INK, 10) + line("M-10 5L12 -5", "#7a84a0", 5) + circle(-11, 5, 7, "#8a94b0", ink(3.5)) + line("M-14 2L-8 8", INK, 2.5)),
  disk: small(rect(-14, -14, 28, 27, 3, "#3f4a7a", ink(4)) + rect(-7, -14, 14, 10, 1, "#8a94b0") + rect(-9, 1, 18, 12, 1, "#a8a8b8")),
};
