// ============================================
// OMAgeddon — Alles, was sich zur Zierde bewegt: Kram auf dem Boden, Tiere, Blätter, Autos und die Landschaft am Fenster
// ============================================
// Bewusst etwas gedämpft, damit Gegner, Schüsse und Münzen hervorstechen. Der Kram dreht sich beim Rollen um 0/0,
// deshalb ist sein Schatten nicht mitgezeichnet: Den legt ambience.ts darunter.

import { LAMP_X, VIEW } from "./view";
import { anim, blur, circle, ellipse, fill, INK, ink, line, linear, radial, range, rect, shade, sprite } from "./svg";

const T = ink(3), S = ink(2), H = ink(1.4);
const at = (x: number, y: number, s: string, r = 0, k = 1) => `<g transform="translate(${x} ${y})${r ? ` rotate(${r})` : ""}${k === 1 ? "" : ` scale(${k})`}">${s}</g>`;
/** Fester Zufall zwischen 0 und 1 */
const bit = (n: number) => { const v = Math.sin(n * 63.7 + 1.9) * 43758.5; return v - Math.floor(v); };
const f1 = (v: number) => +v.toFixed(1);
const down = (id: string, ...c: string[]) => linear(id, 'x1="0" y1="0" x2="0" y2="1"', c.map((v, i) => [f1(i / (c.length - 1)), v]));
const ball = (id: string, a: string, b: string, c: string) => radial(id, 'cx=".34" cy=".28" r=".85"', [[0, a], [0.5, b], [1, c]]);
const thing = (body: string, defs = "", k = 0.9) => sprite(body, [-28, -26, 56, 52], k, defs);
const TIN = down("tin", "#f2f5fc", "#a8b0c6", "#5f6884");

// ── Kram auf dem Boden ──

/** Liegende Getränkedose, `label` ist der Aufdruck */
const can = (label: string) => rect(-18, -10.5, 36, 21, 5, "url(#tin)", T) + rect(-13, -10.5, 26, 21, 0, "url(#can)") + label + line("M-13 -10V10M13 -10V10", INK, 1.4) + rect(-15, -7.5, 30, 3.4, 1.7, "#fff", 'opacity=".5"') + ellipse(17, 0, 3.6, 8.6, "#cdd4e6", H) + ellipse(17, 1, 1.5, 3.4, "#4a5270");
/** Wollknäuel: drei Lagen Fäden über Kreuz, ein Ende hängt heraus */
const yarn = (c: string) => thing(line("M9 9Q23 11 19 19Q14 23 22 24", INK, 5) + line("M9 9Q23 11 19 19Q14 23 22 24", shade(c, 1.35), 2.4) + circle(0, 0, 15, "url(#wool)", T) + `<clipPath id="k"><circle r="13.6"/></clipPath><g clip-path="url(#k)" fill="none" stroke-width="1.7">`
  + range(6).map((i) => `<path d="M-16 ${-13 + i * 4}Q-2 ${-19 + i * 4} 14 ${-8 + i * 4}" stroke="${shade(c, i % 2 ? 0.62 : 1.45)}"/>`).join("") + range(5).map((i) => `<path d="M${-9 + i * 4} 15Q${2 + i * 4} 5 ${3 + i * 5} -4" stroke="${shade(c, i % 2 ? 0.6 : 1.55)}"/>`).join("") + "</g>" + line("M-9 -7Q-6 -11 -1 -11.5", "#fff", 2, 'opacity=".55"'), ball("wool", shade(c, 1.35), c, shade(c, 0.45)));
const crumpled = (c: string, extra = "") => fill("M-15 -4L-10 -13L0 -11L8 -15L16 -5L13 4L15 11L4 15L-5 12L-13 13L-17 4Z", c, T) + fill("M-10 -13L0 -11L-3 0L-15 -4Z", shade(c, 1.2)) + fill("M8 -15L16 -5L5 2L0 -11Z", shade(c, 1.1)) + fill("M5 2L13 4L15 11L4 15L-3 0Z", shade(c, 0.72)) + fill("M-3 0L4 15L-5 12L-13 13L-17 4L-15 -4Z", shade(c, 0.88)) + line("M-10 -13L-3 0L16 -5M-15 -4L-3 0L4 15M0 -11L-3 0M5 2L13 4M-3 0L-13 13", shade(c, 0.5), 1.3) + extra;

export const TRIP_LITTER = {
  litter0: thing(can(`<path d="M-13 3Q-4 -7 4 1T13 -3V4Q6 -1 2 6T-13 9Z" fill="#f4e7d0"/>` + circle(-4, -1, 3.2, "#ffcf5a", H)), TIN + down("can", "#e0606c", "#7a2436")),
  litter1: thing(rect(-23, -9, 30, 18, 7, "url(#glass)", T) + fill("M5 -8Q9 -4 13 -4H22V4H13Q9 4 5 8Z", "url(#glass)", T) + rect(19, -5, 6, 10, 1.5, "#d8b04a", S) + rect(-17, -7.4, 16, 14.8, 1, "#efe2c4", H) + line("M-14 -3H-4M-14 0.5H-7M-14 4H-5", "#8a5a4a", 1.4) + line("M-18 -5.5H4", "#fff", 2, 'opacity=".55"') + line("M13 -1.5H18", "#fff", 1.4, 'opacity=".5"'), down("glass", "#6ac898", "#2a6a4e")),
  litter2: thing(crumpled("#c2bfcf", line("M-11 6L-6 5M-10 9L-7 8.5M9 -9L11 -6", "#5a6a9a", 1.4))),
  litter3: thing(circle(0, 0, 14.5, "url(#felt)", T) + range(22).map((i) => { const a = i * 2.4, r = 3 + (i % 5) * 2.2; return circle(f1(Math.cos(a) * r), f1(Math.sin(a) * r), 0.7, i % 2 ? "#e8f0a0" : "#6f7f24", 'opacity=".7"'); }).join("") + line("M-12.6 -6Q0 0 -5 13.4M12.6 6Q0 0 5 -13.4", "#5f6c22", 4.2) + line("M-12.6 -6Q0 0 -5 13.4M12.6 6Q0 0 5 -13.4", "#f6f8e4", 2.4) + circle(0, 0, 14.5, "none", T), ball("felt", "#e2ee7c", "#b4c448", "#5f6c20")),
  cup: thing(fill("M-13 -11H13L9 17Q0 20 -9 17Z", "url(#paper)", T) + fill("M-12 -3H12L10 10Q0 12.5 -10 10Z", "#a05a3a", H) + line("M-7 -2.5L-6 10M-2.5 -2L-2 11M2.5 -2L2 11M7 -2.5L6 10", "#7a3f28", 1.4) + circle(0, 4, 4, "#f0e0c8") + line("M0 1.6Q-1.6 4 0 6.4", "#7a3f28", 1.3) + rect(-16, -17, 32, 7.5, 3, "#4a3028", T) + rect(-12, -20.5, 24, 5, 2, "#5f4034", S) + line("M-11 -14.5H6", "#a88070", 1.6), linear("paper", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#f2e8dc"], [1, "#a89888"]])),
  napkin: thing(crumpled("#d4c8c8", `<path d="M-14 8Q-9 4 -5 8M-9 -6Q-4 -9 -2 -5M6 -8Q10 -9 11 -5" fill="none" stroke="#d8606c" stroke-width="2"/>`)),
  contract: thing(fill("M-15 -21H10L16 -15V20H-15Z", "url(#sheet)", T) + fill("M10 -21V-15H16Z", "#8f8690", H) + line("M-10 -14H3", "#4a3a56", 2.6) + line("M-10 -8H10M-10 -4H11M-10 0H8M-10 4H11", "#8a8090", 1.3) + line("M-10 13Q-6 8 -4 13T2 12", "#3b62b8", 1.8) + circle(9, 12.5, 4.8, "#c8404c", H) + circle(9, 12.5, 2.2, "#ef8a90"), down("sheet", "#d8cec8", "#a69ca0"), 0.82),
  coupon: thing(`<path d="M-21 -12H21V-4A4 4 0 0 0 21 4V12H-21V4A4 4 0 0 0 -21 -4Z" fill="url(#gold)" ${T}/>` + `<path d="M-13 -11V11" stroke="#6a3f1a" stroke-width="1.6" stroke-dasharray="2.4 2.4"/>` + `<text x="2.5" y="4.6" font-family="Arial Black,Arial" font-weight="900" font-size="10.5" text-anchor="middle" fill="#7a1f34">-80%</text>` + line("M-18 -8.6H15", "#fff", 1.6, 'opacity=".45"'), down("gold", "#d8a848", "#97702c"), 0.82),
};

/** 0 Eiche, 1 Ahorn, 2 Birke */
const LEAVES = [
  [fill("M-17 3Q-15 -4 -11 -3Q-10 -11 -4 -7Q0 -14 5 -8Q12 -11 12 -5Q19 -5 17 0Q16 5 11 4Q9 11 4 7Q-1 13 -5 7Q-11 10 -12 5Z", "url(#lf)", S) + line("M-22 5Q-4 2 13 -2M-6 2.5L-3 -4M-3 2L1 7M3 0.5L6 -5M6 0L9 3", "#5a3a1c", 1.6), "#d09a3c", "#8a5a26"],
  [fill("M-14 2L-10 -3L-15 -9L-6 -8L-6 -15L1 -9L6 -16L8 -7L17 -7L12 0L17 7L8 6L6 14L0 8L-6 13L-6 6L-14 8Z", "url(#lf)", S) + line("M-23 2Q-8 0 11 0M-3 0.5L-4 -9M-3 0.5L-4 8M3 0L6 -9M3 0L6 8", "#5a2418", 1.6), "#d8683c", "#8a3222"],
  [fill("M-14 2Q-8 -11 15 -5Q10 11 -14 2Z", "url(#lf)", S) + line("M-21 4Q-6 1 12 -4M-5 1L-2 -5M-1 0L4 4M4 -1.5L7 -6", "#4a4a1c", 1.6) + line("M-8 -3Q0 -8 8 -7", "#fff", 1.4, 'opacity=".35"'), "#b8a848", "#6f7030"],
].map(([body, a, b]) => sprite(body, [-26, -20, 48, 40], 0.78, linear("lf", 'x1="0" y1="0" x2="1" y2="1"', [[0, a], [1, b]])));

const butterfly = (c: string, d: string) => {
  const wing = fill("M1 -2Q8 -25 22 -23Q32 -20 25 -6Q20 1 1 1Z", "url(#wg)", S) + fill("M1 1Q19 -1 20 9Q19 21 10 19Q3 14 1 5Z", shade(c, 0.85), S) + line("M3 -3Q12 -10 22 -19M3 -2Q14 -5 25 -9M3 3Q11 7 14 16", shade(c, 0.45), 1.1) + circle(20.5, -15, 3.4, d) + circle(20.5, -15, 1.4, shade(c, 0.4)) + circle(14, 11.5, 2.4, d) + `<path d="M12 -22Q22 -25 27 -18" fill="none" stroke="${shade(c, 0.4)}" stroke-width="2.4" stroke-dasharray="2.4 2"/>`;
  return anim([1, 0.65, 0.25, 0.65].map((k) => `<g transform="scale(${k} 1)">${wing}</g><g transform="scale(${-k} 1)">${wing}</g>` + line("M-1 -11Q-4 -19 -8 -20M1 -11Q4 -19 8 -20", INK, 1.6) + ellipse(0, 1, 2.8, 11, "#3a2c30", ink(1.4)) + circle(0, -10, 3, "#3a2c30", ink(1.2)) + line("M-1.8 -2H1.8M-1.8 2H1.8M-1.5 6H1.5", "#c8a878", 1.2)), [-32, -30, 64, 56], 0.66, linear("wg", 'x1="0" y1="1" x2="1" y2="0"', [[0, shade(c, 1.2)], [1, shade(c, 0.75)]]));
};

const blade = (d: string, c: string) => line(d, "#0f2018", 6) + line(d, c, 3.4);
/** Grasbüschel, die zweite Ausführung blüht */
const tuft = (v: number) => sprite(ellipse(-1, 1, 17, 4, "#04100a", 'opacity=".5"') + blade("M-10 0Q-13 -12 -21 -19", "#2f6a40") + blade("M9 0Q13 -13 21 -20", "#2f6a40") + blade("M-6 0Q-9 -19 -14 -30", "#4a8a54") + blade("M5 0Q8 -19 14 -31", "#4a8a54") + blade("M-2 0Q-3 -22 -5 -38", "#6aa862") + blade("M2 0Q3 -20 5 -36", "#5a9a5a") + line("M-4.4 -24L-5 -36M4 -22L5 -34", "#b0d890", 1.2)
  + (v ? [[-15, -31, "#c8a0e0"], [6, -39, "#f0e4c0"], [18, -28, "#c8a0e0"]].map(([x, y, c]) => range(5).map((i) => ellipse(+x + f1(Math.cos(i * 1.257) * 3), +y + f1(Math.sin(i * 1.257) * 3), 2.4, 2.4, String(c), ink(0.8))).join("") + circle(+x, +y, 1.6, "#e8a83c")).join("") : ""), [-26, -46, 52, 52], 1);

export const HOUSE_LITTER = {
  leaf: LEAVES[0], leaf1: LEAVES[1], leaf2: LEAVES[2],
  yarnA: yarn("#a05a86"),
  yarnB: yarn("#4a8a94"),
  walnut: thing(`<path d="M-15 0Q-14 -12 0 -12.5Q14 -12 15 0Q14 11 0 12.5Q-14 11 -15 0Z" fill="url(#nut)" ${T}/>` + line("M-15 0Q-7 -3 0 0T15 0", "#4a2f1c", 2.2) + line("M-10 -5Q-7 -9 -3 -6Q-2 -3 -6 -3M3 -9Q8 -8 7 -4M10 -6Q12 -4 10 -3M-10 5Q-6 4 -5 8M0 4Q4 5 2 9M7 4Q11 5 9 8", "#6a4628", 1.5) + line("M-8 -8Q-3 -11 3 -10.5", "#f0d0a0", 1.5, 'opacity=".7"'), ball("nut", "#d0a068", "#a07444", "#54371e")),
  cork: thing(rect(-15, -9, 27, 18, 3, "url(#crk)", T) + ellipse(12, 0, 4.4, 9, "#d8b088", S) + circle(12, 0, 2.6, "#8a3048", 'opacity=".5"') + [[-10, -3], [-4, 4], [1, -5], [-8, 5], [4, 1], [-3, -1]].map(([x, y], i) => ellipse(x, y, 1.5 + (i % 2) * 0.6, 1, "#5f4028")).join("") + line("M-11 -6H5", "#fff", 1.5, 'opacity=".35"'), down("crk", "#cfa074", "#85603c")),
  spoon: thing(at(0, 0, line("M-4 0H22", INK, 7) + line("M-4 0H22", "#a8b2c8", 3.6) + line("M0 -1H20", "#f2f5fc", 1.2) + circle(22, 0, 3.4, "#a8b2c8", H) + ellipse(-13, 0, 11.5, 8, "url(#tin)", T) + ellipse(-13, 0.8, 8.4, 5.4, "#76809c") + `<path d="M-20 -1Q-17 -5 -11 -5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`, 28), TIN),
  apple: thing(`<path d="M0 -9Q-6 -14 -12 -9Q-18 -2 -13 8Q-8 17 0 13.5Q8 17 13 8Q18 -2 12 -9Q6 -14 0 -9Z" fill="url(#ap)" ${T}/>` + line("M0 -8Q0 -16 4 -20", INK, 4.4) + line("M0 -8Q0 -16 4 -20", "#7a5434", 2) + fill("M3 -14Q8 -23 19 -19Q15 -10 3 -14Z", "#5a9a52", S) + line("M5 -14.5L15 -18", "#b8e0a0", 1.1) + ellipse(-7, -4, 2.6, 4.4, "#fff", 'opacity=".55" transform="rotate(24 -7 -4)"') + range(7).map((i) => circle(f1(-6 + bit(i) * 16), f1(1 + bit(i + 9) * 9), 0.8, "#f0e0a0", 'opacity=".7"')).join(""), ball("ap", "#e8a868", "#c0503c", "#5f1f24")),
  screw: thing(at(0, 0, fill("M-8 -4.6H17L24 0L17 4.6H-8Z", "url(#tin)", S) + line("M-3 -4.6L0 4.6M2 -4.6L5 4.6M7 -4.6L10 4.6M12 -4.6L15 4.6", "#3a4260", 1.6) + `<path d="M-8 -9Q-18 -9 -18 0Q-18 9 -8 9Z" fill="url(#tin)" ${T}/>` + line("M-15.6 0H-9", "#2a3048", 2.6) + line("M-14 -5Q-12 -7 -10 -7", "#fff", 1.4), -28), TIN),
  disk: thing(fill("M-16 -16H12L16 -12V16H-16Z", "url(#dsk)", T) + rect(-9, -16, 18, 11, 1, "url(#tin)", H) + rect(1, -14, 5, 7, 0.6, "#2a3150") + rect(-11, -1, 22, 17, 1, "#e6e0d4", H) + line("M-8 3.6H7M-8 7H8M-8 10.4H3", "#7a84a8", 1.3) + rect(-11, -1, 22, 2.6, 0, "#e2606c"), TIN + down("dsk", "#5f70b0", "#2c3768")),
};
export const STORY_LITTER = {
  can: thing(can(`<path d="M-2 -8L-7 1H-2L-4 8L6 -2H1L4 -8Z" fill="#eaffb0" ${ink(1)}/>`), TIN + down("can", "#4fb46a", "#1f5a3c")),
  shaving: thing(line("M-17 9Q-21 -12 -4 -13Q13 -13 10 2Q6 12 -4 7Q-11 1 -3 -4M10 2Q14 14 23 7", INK, 9) + line("M-17 9Q-21 -12 -4 -13Q13 -13 10 2Q6 12 -4 7Q-11 1 -3 -4M10 2Q14 14 23 7", "#b47c42", 6) + line("M-17.6 6Q-19 -11 -4 -12Q11 -12 9 1Q5 9 -3 6M12 6Q16 11 22 6.6", "#edc88e", 2.4) + line("M-14 -5L-10 -3M-5 -14L-4 -10M7 -9L4 -7M9 4L6 3", "#7a4c22", 1)),
};

// ── Tiere ──

const PLUMAGE = [["#8a96ae", "#4d586f", "#4f9a80"], ["#c0a48c", "#75594a", "#9a6a86"]];
/** Pickt, pickt, sitzt, fliegt (zwei Flügelschläge) */
function pigeon(v: number) {
  const [c, dark, neck] = PLUMAGE[v];
  const head = (x: number, y: number) => fill(`M${x - 9} ${y + 12}Q${x - 9} ${y - 7} ${x} ${y - 7}Q${x + 8} ${y - 7} ${x + 7} ${y + 1}Q${x + 5} ${y + 9} ${x - 1} ${y + 12}Z`, c, T) + fill(`M${x - 8} ${y + 12}Q${x - 7} ${y + 4} ${x + 5} ${y + 5}Q${x + 3} ${y + 10} ${x - 1} ${y + 12}Z`, neck) + line(`M${x - 5} ${y + 8}Q${x - 1} ${y + 6} ${x + 3} ${y + 7}`, "#d8a0d0", 1.5, 'opacity=".8"')
    + fill(`M${x + 6} ${y - 2}L${x + 14} ${y + 3}L${x + 6} ${y + 4}Z`, "#e0a060", H) + circle(x + 7, y - 1.4, 1.8, "#fff") + circle(x + 2, y - 1.6, 2.7, "#ff9a4a", H) + circle(x + 2.3, y - 1.6, 1.2, INK);
  const body = fill("M-33 -6L-31 2L-18 5Q-11 11 0 10Q14 8 14 -4Q8 -13 -6 -10L-18 -6Z", `url(#pb)`, T) + fill("M-33 -6L-31 2L-23 3.6L-24 -5.4Z", dark, H);
  const folded = fill("M-22 -3Q-10 -13 4 -7Q7 1 -4 4Q-14 5 -22 -3Z", dark, H) + line("M-16 -2Q-8 3 2 0M-11 -6Q-4 -2 4 -4", shade(c, 1.25), 2.2);
  const legs = line("M-4 9V15M3 9V15M-7 16H-1M0 16H6", "#d0707a", 2);
  const wing = (up: boolean) => up
    ? fill("M-13 -6Q-30 -26 -20 -43Q-14 -38 -11 -40Q-9 -35 -4 -36Q-3 -31 2 -30Q10 -18 8 -5Z", "url(#pb)", T) + line("M-19 -38Q-20 -24 -9 -9M-10 -36Q-9 -22 -3 -9M0 -29Q3 -18 3 -9", dark, 1.8) + line("M-16 -20Q-6 -20 6 -16", dark, 3)
    : fill("M-13 -6Q-27 10 -18 25Q-13 21 -10 24Q-6 19 -2 20Q0 15 4 15Q10 4 8 -5Z", "url(#pb)", T) + line("M-17 21Q-18 8 -9 -3M-9 20Q-8 8 -2 -3M2 14Q4 6 4 -3", dark, 1.8) + line("M-16 6Q-6 8 6 4", dark, 3);
  const flat = line("M-6 10L-14 13M-1 10L-9 14", "#d0707a", 1.8);
  return anim([body + folded + legs + head(15, -11), body + folded + legs + at(15, 1, head(0, 0), 38), flat + body + head(17, -9) + wing(true), flat + body + head(17, -9) + wing(false)], [-36, -46, 74, 74], 1, down("pb", shade(c, 1.15), shade(c, 0.72)));
}
export const PIGEON_SPRITES = { pigeon: pigeon(0), pigeon1: pigeon(1) };
export const FLYING = { butterflyA: butterfly("#b48ad8", "#f4e8ff"), butterflyB: butterfly("#e09a4a", "#fff0c8"), tuft: tuft(0), tuft1: tuft(1) };

// ── Autos von oben, sie fahren nach rechts ──

function car(c: string, van: boolean) {
  const wheels = [[-32, -23], [22, -23], [-32, 17], [22, 17]].map(([x, y]) => rect(x, y, 16, 6, 2, "#0b0d18")).join("");
  const lights = [-18, 9].map((y) => rect(41, y, 7, 9, 3, "#fff6cf", H) + rect(-48, y, 5, 9, 2, "#ff5060", H)).join("");
  const shell = fill("M-46 -13Q-46 -21 -37 -21H30Q47 -20 47 -8V8Q47 20 30 21H-37Q-46 21 -46 13Z", "url(#paint)", ink(4)) + line("M-38 -16.5H30Q38 -16 41 -11", "#fff", 2, 'opacity=".55"');
  const glass = "#a8dcf4";
  const top = van
    // Kleiner Camper mit Dachluke und Surfbrett
    ? rect(-43, -17, 66, 34, 6, "#efe6d4", S) + fill("M25 -15L36 -12V12L25 15Z", glass, S) + line("M29 -11L33 -9V-2", "#fff", 1.8) + rect(-37, -12, 20, 13, 3, "#8a94b0", S) + rect(-34, -9.5, 14, 8, 2, "#c8ecfa") + ellipse(-8, 9, 27, 5, "#ff9a5a", S) + line("M-32 9H16", "#fff4d8", 1.8) + rect(-10, -13, 26, 3, 1.5, "#c8bca4") + rect(-10, -7, 26, 3, 1.5, "#c8bca4")
    // Kombi mit Koffern auf dem Dach
    : line("M34 -15L40 -13M34 15L40 13M36 -8H44M36 8H44", shade(c, 0.55), 1.6) + fill("M19 -15L31 -12V12L19 15Z", glass, S) + line("M23 -11L27 -9V-1", "#fff", 1.8) + fill("M-37 -12L-31 -14V14L-37 12Z", glass, S) + rect(-29, -16, 46, 32, 5, shade(c, 0.78), S) + line("M-29 -11H17M-29 11H17", "#c5cde0", 2) + rect(-25, -9, 18, 18, 2.5, "#a8683a", S) + line("M-20 -9V9M-12 -9V9", "#5f3418", 2) + rect(-4, -8, 16, 11, 2.5, "#4a8a94", S) + rect(-3, 5, 13, 5, 2.5, "#e8c05a", H);
  return sprite(fill("M44 -14L192 -36V36L44 14Z", "url(#beam)") + wheels + shell + top + lights + [-25, 22].map((y) => rect(17, y, 7, 4, 2, shade(c, 0.7), H)).join(""), [-52, -38, 246, 76], 0.8, linear("beam", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#ffe9b0b0"], [0.4, "#ffe9b050"], [1, "#ffe9b000"]]) + down("paint", shade(c, 1.2), shade(c, 0.68)));
}

// ── Landschaft: Streifen, die nahtlos an sich selbst anschließen ──

const W = VIEW.tile, STRIP: [number, number, number, number] = [0, -46, W, 92];
const ridge = (y: number, h: number, waves: number, off: number) => range(41).map((i) => `L${i * 20} ${f1(y - h * (0.5 + 0.36 * Math.sin((i / 40) * Math.PI * 2 * waves + off) + 0.14 * Math.sin((i / 40) * Math.PI * 2 * (waves * 3 + 1))))}`).join("");
/** Hügelkette mit einem Rest Abendlicht auf der Kante */
const hills = (y: number, h: number, waves: number, off: number, c: string, rim: string) => { const r = ridge(y, h, waves, off); return fill(`M0 46${r}L${W} 46Z`, c) + line(`M${r.slice(1)}`, rim, 1.6, 'opacity=".55"'); };
const house = (x: number, y: number, w: number, h: number, i: number) => rect(x, y - h, w, h, 0, "#1a1a3a") + fill(`M${x - 3} ${y - h}L${x + w / 2} ${y - h - 9}L${x + w + 3} ${y - h}Z`, "#2c2850") + line(`M${x - 3} ${y - h}L${x + w / 2} ${y - h - 9}`, "#7a6a9a", 1.2) + rect(x + 4, y - h + 5, 4.5, 5, 0.5, "#ffcf7a") + (i % 2 ? rect(x + w - 8, y - h + 5, 4.5, 5, 0.5, "#ffb45a") : rect(x + w - 7, y - 8, 4, 8, 0, "#0f1028"));
const village = (x: number, k: number) => ellipse(x + 44, 28, 80, 40, "url(#town)") + range(4).map((i) => house(x + i * 24, 36, 17 + (i % 2) * 3, 13 + ((i + k) % 3) * 4, i + k)).join("") + (k === 1 ? rect(x + 98, 6, 11, 30, 0, "#1a1a3a") + fill(`M${x + 95} 6L${x + 103.5} -14L${x + 112} 6Z`, "#2c2850") + circle(x + 103.5, 13, 3, "#ffe0a0") : "");
const far = rect(0, -46, W, 92, 0, "url(#sky)") + range(44).map((i) => circle(f1(bit(i) * W), f1(-44 + bit(i + 70) * 46), f1(0.7 + bit(i + 140) ** 3 * 1.6), "#e6ecff", `opacity="${f1(0.4 + bit(i + 200) * 0.6)}"`)).join("")
  + [[90, -22, 60], [520, -12, 80]].map(([x, y, w]) => ellipse(x, y, w, 3.4, "#a078b0", 'opacity=".22"') + ellipse(x + 26, y + 5, w * 0.7, 2.6, "#c88aa8", 'opacity=".2"')).join("")
  + hills(24, 36, 2, 0, "#322d5e", "#8a6a9c") + hills(36, 24, 3, 1, "#25264e", "#5f5488") + [110, 410, 670].map(village).join("") + hills(46, 14, 4, 2, "#191d3c", "#3f4470");

/** Laubbaum: dunkle Krone, vom Mond beschienene Büschel */
const tree = (x: number, k: number) => at(x, 40, line("M0 6V-16M0 -10L-9 -20M0 -8L8 -18", "#1c1518", 6) + [["#0c2220", 0], ["#17403a", 1], ["#2c6450", 2]].map(([c, l]) => [[0, -34, 17], [-15, -25, 13], [15, -24, 13], [-8, -42, 11], [9, -41, 11], [0, -20, 12]].map(([a, b, r]) => circle(a - +l * 2.2, b - +l * 3, f1(r * (1 - +l * 0.27)), String(c))).join("")).join(""), 0, k);
const fir = (x: number, k: number) => at(x, 42, rect(-3, -8, 6, 12, 0, "#1c1518") + [0, 1, 2, 3].map((i) => { const y = -4 - i * 14, w = 27 - i * 5.5; return fill(`M0 ${y - 24}L${w} ${y}Q${w * 0.7} ${y - 3} ${w * 0.5} ${y + 1}Q${w * 0.2} ${y - 3} 0 ${y + 2}Q${-w * 0.2} ${y - 3} ${-w * 0.5} ${y + 1}Q${-w * 0.7} ${y - 3} ${-w} ${y}Z`, i % 2 ? "#143a34" : "#0f2c2a") + line(`M-2 ${y - 20}L${f1(-w * 0.8)} ${y - 3}`, "#3f7a62", 1.8, 'opacity=".7"'); }).join(""), 0, k);
const bush = (x: number, k: number) => at(x, 44, circle(-10, -6, 10, "#0f2a26") + circle(8, -8, 12, "#0f2a26") + circle(-1, -12, 9, "#1a4238") + circle(-9, -9, 5, "#2c6450"), 0, k);
const lamp = circle(LAMP_X, -26, 46, "url(#halo)") + line(`M${LAMP_X + 26} 46V-20Q${LAMP_X + 24} -36 ${LAMP_X + 6} -31`, "#0a0c16", 7) + line(`M${LAMP_X + 25} 44V-20Q${LAMP_X + 23} -33 ${LAMP_X + 8} -30`, "#6a7494", 2) + fill(`M${LAMP_X - 14} -26Q${LAMP_X - 10} -36 ${LAMP_X + 10} -33L${LAMP_X + 13} -26Z`, "#59637f", S) + ellipse(LAMP_X, -26, 12, 4, "#fff6d8", H);
const sign = (x: number, a: string, b: string) => [-48, 48].map((d) => line(`M${x + d} 46V-6`, "#0a0c16", 7) + line(`M${x + d - 1} 44V6`, "#8a94b4", 2)).join("") + rect(x - 80, -37, 160, 48, 6, "#eef2fc", ink(2.5)) + rect(x - 76.5, -33.5, 153, 41, 4, "url(#board)") + fill(`M${x - 76} -33H${x - 20}L${x - 50} 7H${x - 76}Z`, "#fff", 'opacity=".1"')
  + `<g font-family="Arial,sans-serif" font-weight="700" text-anchor="middle" fill="#fff"><text x="${x}" y="-15.5" font-size="15">${a}</text><text x="${x}" y="2.5" font-size="15">${b}</text></g>`;
const verge = hills(41, 8, 4, 0, "#163a30", "#3f7a5a") + range(66).map((i) => { const x = i * 12.1 + bit(i) * 6; return line(`M${f1(x)} 46l${f1(-2 - bit(i + 5) * 3)} ${f1(-6 - bit(i + 9) * 7)}M${f1(x)} 46l${f1(1 + bit(i + 3) * 3)} ${f1(-5 - bit(i + 7) * 6)}`, i % 3 ? "#2a5e46" : "#4a8a5c", 1.7); }).join("");
const near = (body: string) => sprite(verge + body + lamp, STRIP, 1, radial("halo", 'cx=".5" cy=".5" r=".5"', [[0, "#fff0c0c0"], [0.35, "#ffd98a60"], [1, "#ffd98a00"]]) + down("board", "#2f74cc", "#1a4c94"));

/** Asphalt mit Flicken, Rissen und Mittelstreifen; `top` und `mid` sind die Höhen der Linien */
const asphalt = (c: string, top: number, seed: number) => rect(0, -46, W, 92, 0, c) + range(150).map((i) => circle(f1(bit(i + seed) * W), f1(-45 + bit(i + seed + 300) * 88), f1(0.5 + bit(i + seed + 90) * 0.9), i % 3 ? "#454a62" : "#0d0f1a")).join("")
  + [[70, -22, 90, 16], [430, 12, 120, 14], [640, -26, 60, 18]].map(([x, y, w, h]) => rect(x, y, w, h, 3, "#0e101c", 'opacity=".45"')).join("") + [[250, -24], [560, 16], [735, 12]].map(([x, y]) => line(`M${x} ${y}l9 5l4 -3l8 7l10 -1`, "#0a0c16", 1.6)).join("")
  + rect(0, top, W, 4, 0, "#c8cede", 'opacity=".55"') + range(8).map((i) => rect(i * 100 + 18, 2, 58, 6, 1.5, "#d8dcec", 'opacity=".75"') + rect(i * 100 + 30 + (i % 3) * 9, 3, 7, 3, 1, c, 'opacity=".7"')).join("");
const rail = rect(0, 36, W, 10, 0, "#163a30") + range(8).map((i) => rect(i * 100 + 45, 28, 9, 18, 2, "#59637f", S)).join("") + rect(0, 29, W, 8, 0, "#8a94b4") + line(`M0 30.5H${W}`, "#dfe6f6", 1.6) + line(`M0 33.5H${W}`, "#59637f", 1.6) + line(`M0 37H${W}`, INK, 1.6) + range(4).map((i) => rect(i * 200 + 47, 30.5, 5, 5, 1, "#ff9a4a", H)).join("");
const kerb = rect(0, 33, W, 13, 0, "#4a5270") + line(`M0 33.5H${W}`, "#8a94b4", 2) + range(20).map((i) => line(`M${i * 40 + 6} 35V46`, "#2a3048", 1.6)).join("");

export const VIEW_SPRITES = {
  viewFar: sprite(far, STRIP, 1, linear("sky", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#0f1638"], [0.45, "#332c68"], [0.75, "#7a4a78"], [1, "#b0687a"]]) + radial("town", 'cx=".5" cy=".5" r=".5"', [[0, "#ffb45a40"], [1, "#ffb45a00"]])),
  viewNear0: near(tree(90, 1) + tree(170, 0.75) + bush(222, 0.8) + fir(660, 0.95) + fir(715, 0.75) + bush(765, 0.7) + sign(340, "Ausfahrt", "leider ausverkauft")),
  viewNear1: near(fir(70, 0.85) + fir(120, 1.05) + fir(180, 0.8) + bush(232, 0.9) + tree(690, 1.05) + bush(745, 1) + sign(370, "Nächster Halt:", "Heizdecken")),
  viewRoad: sprite(asphalt("#20222f", -40, 0) + rail, STRIP, 1),
  car0: car("#c8404f", false),
  car1: car("#35938c", true),
};
export const viewLot = sprite(asphalt("#1b1e2c", -30, 500) + kerb, STRIP, 1);

// ── Der große Ball: geflickt, mit Kinderschrift ──

const patch = "M0 -34L32 -10L20 28H-20L-32 -10Z";
const BALL = circle(0, 0, 100, "url(#leather)", ink(8)) + `<clipPath id="bl"><circle r="96"/></clipPath><g clip-path="url(#bl)">`
  + range(5).map((i) => `<g transform="rotate(${i * 72})">${line("M0 -34V-70", INK, 4)}${line("M5 -38V-66", "#fff", 1.8, 'opacity=".8"')}${fill("M0 -72L34 -98L20 -130H-20L-34 -98Z", "url(#navy)", T)}<path d="M-26 -97L0 -78L26 -97" fill="none" stroke="#8f9ac8" stroke-width="1.8" stroke-dasharray="4 3.4"/></g>`).join("")
  + fill(patch, "url(#navy)", T) + `<path d="${patch}" transform="scale(.8)" fill="none" stroke="#8f9ac8" stroke-width="2.2" stroke-dasharray="5 4"/>`
  // Schrammen und Grasflecken
  + line("M44 30L58 40M48 26L64 36M-70 -8L-60 -16", "#9aa4bc", 2.4) + ellipse(28, 66, 17, 8, "#7aa860", 'opacity=".45" transform="rotate(-20 28 66)"') + ellipse(-58, -34, 11, 6, "#b08a5a", 'opacity=".4" transform="rotate(-50 -58 -34)"')
  + `<g transform="translate(-46 42) rotate(20)">${rect(-17, -14, 34, 28, 4, "#ff8a5c", T)}${rect(-12, -9, 24, 18, 2, "none", 'stroke="#ffd0b0" stroke-width="2" stroke-dasharray="4 3"')}${line("M0 6L-6 0Q-7 -5 -3 -5Q0 -5 0 -2Q0 -5 3 -5Q7 -5 6 0Z", "#fff", 2.2)}</g>`
  + `<text x="37" y="-48" font-family="Comic Sans MS,Segoe Print,cursive" font-weight="700" font-size="17" text-anchor="middle" fill="#3b62b8" transform="rotate(36 37 -48)">OMA</text>`
  + circle(0, 0, 100, "url(#round)") + "</g>" + ellipse(-36, -58, 24, 11, "#fff", 'opacity=".6" transform="rotate(-32 -36 -58)" filter="url(#hl)"');
export const gameBall = sprite(BALL, [-108, -108, 216, 216], 0.6, blur("hl", 4) + ball("leather", "#ffffff", "#e8ecf6", "#a4aec8") + ball("navy", "#4a5488", "#2b3152", "#161a32") + radial("round", 'cx=".36" cy=".3" r=".8"', [[0, "#10183000"], [0.65, "#10183010"], [1, "#101830a0"]]));
