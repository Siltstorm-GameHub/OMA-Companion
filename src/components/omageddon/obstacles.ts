// ============================================
// OMAgeddon — Hindernisse: Fernseher, Parkbänke, Brunnen, Werkbank und Holzstapel
// ============================================
// 0/0 ist die Mitte der Stellfläche aus den Spielregeln (ROOMS in data.ts). Die Ausführungen sehen nur anders aus, im Weg stehen sie gleich.

import { furniture } from "./furniture";
import { anim, blur, circle, ellipse, fill, GOLD, INK, ink, line, linear, mirror, radial, range, rect, shade, sprite } from "./svg";

const E = ink(6), T = ink(4), S = ink(3), H = ink(2);
const both = (s: string) => s + mirror(s);
const at = (x: number, y: number, s: string, r = 0, k = 1) => `<g transform="translate(${x} ${y})${r ? ` rotate(${r})` : ""}${k === 1 ? "" : ` scale(${k})`}">${s}</g>`;
const shadow = (y: number, rx: number, ry: number) => ellipse(0, y, rx, ry, "#04050c", 'opacity=".55" filter="url(#g)"');
const down = (id: string, ...c: string[]) => linear(id, 'x1="0" y1="0" x2="0" y2="1"', c.map((v, i) => [+(i / (c.length - 1)).toFixed(2), v]));
const BLUR = blur("g", 5);
const STEEL = down("steel", "#f3f6ff", "#aab4cf", "#5f6988");
/** Fester Zufall zwischen 0 und 1 */
const bit = (n: number) => { const v = Math.sin(n * 83.1 + 3.7) * 43758.5; return v - Math.floor(v); };
const f1 = (v: number) => +v.toFixed(1);
/** Linie mit dunkler Kante */
const tube = (d: string, c: string, w: number) => line(d, INK, w + 5) + line(d, c, w);

// ── Fernseher ──

const CASES = ["#a8683c", "#c8483f", "#2f8a88", "#d8b878"];
const glowing = (d: string, c: string) => `<path d="${d}" fill="${c}" filter="url(#g)" opacity=".7"/>` + fill(d, c);
/** 0 böses Gesicht, 1 Testbild, 2 Kleinstorm Television, 3 Rauschen mit Grinsen. Bildschirm: -44/-29 bis 22/27 */
const PROGRAMS = [
  glowing("M-35 -13L-18 -4L-20 4L-34 -2Z", "#5ff5e2") + glowing("M13 -13L-4 -4L-2 4L12 -2Z", "#5ff5e2") + line("M-32 15L-24 9L-16 15L-8 9L0 15L8 9", "#5ff5e2", 3.6),
  ["#e8e8ee", "#e8d048", "#4fd0d8", "#58c868", "#d860b8", "#e05050", "#4860d8"].map((c, i) => rect(f1(-46 + i * 9.9), -31, 10.4, 40, 0, c)).join("") + rect(-46, 9, 72, 20, 0, "#1c2036") + range(5).map((i) => rect(-42 + i * 13, 13, 11, 10, 0, ["#2c3560", "#fff", "#50408a", "#11131f", "#8a90a8"][i])).join("") + circle(-11, -6, 16, "#11131fd0") + `<text x="-11" y="-1.6" font-family="Arial Black,Arial" font-weight="900" font-size="12" text-anchor="middle" fill="#fff">OMA</text>`,
  rect(-46, -31, 72, 62, 0, "#123c46") + range(5).map((i) => fill(`M${-46 + i * 17} 30L${-38 + i * 17} -31H${-31 + i * 17}L${-39 + i * 17} 30Z`, "#1c5a62")).join("") + `<text x="-11" y="2" font-family="Arial Black,Arial" font-weight="900" font-style="italic" font-size="25" text-anchor="middle" fill="#7ff5e6" stroke="${INK}" stroke-width="3" paint-order="stroke">KS</text>` + rect(-36, 9, 50, 11, 2, "#e23a4c", H) + `<text x="-11" y="17.6" font-family="Arial" font-weight="700" font-size="8.4" text-anchor="middle" fill="#fff">TELEVISION</text>`,
  rect(-46, -31, 72, 62, 0, "#39415a") + range(90).map((i) => rect(f1(-45 + bit(i) * 68), f1(-30 + bit(i + 100) * 57), f1(2 + bit(i + 200) * 6), 1.8, 0, i % 3 ? "#c8d0e4" : "#10131f", `opacity="${f1(0.3 + bit(i + 300) * 0.5)}"`)).join("") + [-25, 3].map((x) => circle(x, -8, 6.5, "#0a0d1d") + circle(x + 1.5, -9.5, 2, "#fff")).join("") + fill("M-33 6Q-11 28 11 6Q-11 14 -33 6Z", "#0a0d1d"),
];
const ONTOP = [
  "", // Häkeldeckchen
  at(0, -44, fill("M-34 -3H34L30 9Q25 13 20 9Q15 14 10 9Q5 14 0 9Q-5 14 -10 9Q-15 14 -20 9Q-25 13 -30 9Z", "#f6eedd", S) + range(6).map((i) => circle(-25 + i * 10, 4, 1.6, "#b8a486")).join("")),
  at(36, -46, fill("M-9 0V-11L-6 -17L-2 -13H3L7 -17L9 -11V0Z", "#2a2f45", S) + circle(-3, -8, 1.6, "#ffe45c") + circle(4, -8, 1.6, "#ffe45c") + line("M9 -2Q17 -4 14 -12", INK, 4)),
  at(-38, -46, rect(-10, -5, 20, 6, 2, "#c8483f", S) + rect(-9, -10, 18, 6, 2, "#3f7f88", S) + line("M-6 -7H2", "#fff", 1.6)),
];
function tv(v: number): string {
  const c = CASES[v], wood = v === 0;
  return shadow(48, 64, 14) + both(tube("M-28 42L-37 56", "#7a4a2a", 6) + line("M-29 43L-36 54", "#c08a58", 1.8)) + both(tube("M-3 -46L-28 -78", "#aab4cf", 3.4) + circle(-28, -79, 5.5, "url(#steel)", S)) + ellipse(0, -46, 13, 6, "#39415a", S)
    + rect(-59, -45, 118, 91, 14, "url(#case)", E) + line("M-47 -39.5H46", "#fff", 3, 'opacity=".45"') + (wood ? line("M-53 -30Q-51 0 -54 34M31 40Q0 36 -40 40M53 -30Q51 4 54 32M-30 36.5H20", shade(c, 0.55), 1.8, 'opacity=".8"') : line("M-54 -28V32", "#fff", 2.4, 'opacity=".25"'))
    + rect(-50, -35, 78, 69, 17, "#c8cede", T) + rect(-46.5, -31.5, 71, 62, 14, "#0a0d1d") + `<clipPath id="tube"><rect x="-44" y="-29" width="66" height="57" rx="12"/></clipPath><g clip-path="url(#tube)">${rect(-46, -31, 72, 62, 0, "url(#screen)")}${PROGRAMS[v]}`
    // Bildzeilen, Wölbung und Spiegelung
    + `<path d="${range(14).map((i) => `M-46 ${-28 + i * 4.2}H26`).join("")}" stroke="#000" stroke-width="1.4" opacity=".2"/>` + rect(-46, -31, 72, 62, 0, "url(#bulge)") + fill("M-44 -29H-14L-34 27H-44Z", "#fff", 'opacity=".12"') + "</g>" + line("M-36 -23Q-28 -26 -18 -26", "#fff", 3, 'opacity=".7"')
    + rect(32, -33, 22, 66, 5, shade(c, 0.62), S) + [-21, -1].map((y, i) => circle(43, y, 8, "url(#steel)", S) + at(43, y, line("M0 -1V-5.5", "#2a2f45", 2.6), i ? -50 : 40 + v * 60)).join("") + range(4).map((i) => line(`M37 ${13 + i * 4.6}H49`, INK, 2.2)).join("") + circle(49, 29.5, 1.8, "#ff5c6c") + ONTOP[v];
}

// ── Parkbank ──

const SLATS = ["#c98544", "#4f9a62", "#c95a48", "#5a86b8"];
/** Auf der letzten Bank sitzen Gründer, deshalb liegt dort nichts */
const FORGOTTEN = [
  // Zeitung und Brötchentüte für die Tauben
  at(-40, 6, fill("M-22 2L10 -7L22 3L-10 12Z", "#f3ecde", S) + line("M-12 1.5L7 -4", "#3a3444", 2.6) + line("M-8 5L12 -0.5M-4 8.5L8 5", "#a59c98", 1.5)) + at(46, 0, fill("M-10 -16L-6 -13L-2 -17L3 -13L8 -17L10 12H-10Z", "#d8a874", S) + line("M-6 -9V7M5 -9V6", "#a87848", 1.6) + ellipse(0, -1, 5, 3.4, "#f4dcb4")),
  // Regenschirm und vergessener Schal
  at(-30, 4, tube("M-34 8L28 -5", "#c5cde0", 2.6) + fill("M-28 2Q0 -13 24 -8L26 0Q2 3 -25 11Z", "#7a4ab8", S) + line("M-24 6Q0 -4 24 -5", "#b890e8", 2) + tube("M28 -5Q38 -8 36 0", "#8a5a3a", 3.4)) + at(58, -18, fill("M-9 -16H9V20L5 26L2 21L-1 27L-5 21L-9 25Z", "#e8a83c", S) + line("M-7 -8H7M-7 2H7M-7 12H7", "#c8483f", 3)),
  // Strickzeug im Korb
  at(38, 0, `<path d="M-15 -4Q0 -30 15 -4" fill="none" stroke="${INK}" stroke-width="7"/><path d="M-15 -4Q0 -30 15 -4" fill="none" stroke="#c98a50" stroke-width="3"/>` + tube("M-3 -8L-16 -24M5 -8L17 -22", "#dfe5f5", 2) + circle(-6, -7, 8, "#d86a9a", H) + circle(7, -6, 7, "#4fb8b0", H) + line("M-12 -8Q-6 -11 0 -7M2 -7Q7 -10 12 -6", "#fff", 1.4, 'opacity=".7"') + fill("M-18 -5H18L14 13H-14Z", "#b87840", S) + line("M-16 1H16M-15 7H15M-8 -4L-6 12M0 -4V12M8 -4L6 12", "#7a4a24", 1.8)),
  "",
];
const slat = (x: number, y: number, w: number, h: number, i: number) => rect(x, y, w, h, 4, `url(#slat${i % 2})`, T) + line(`M${x + 6} ${y + 3.4}H${x + w - 14}`, "#fff", 2, 'opacity=".4"') + line(`M${x + 14 + i * 9} ${y + h - 4}Q${x + w / 2} ${y + h - 6.5} ${x + w - 26 + i * 4} ${y + h - 4}`, "#2a140a", 1.4, 'opacity=".45"');
const bench = (v: number) => shadow(27, 94, 14)
  // Gusseiserne Seitenteile mit Schnörkel
  + both(tube("M-66 8V30M-74 32H-56", "#59637f", 7) + tube("M-84 20Q-86 31 -92 32", "#59637f", 5)) + both(rect(-73, -42, 9, 40, 3, "#59637f", S))
  + slat(-88, -41, 176, 11, 0) + slat(-88, -28, 176, 11, 1) + slat(-88, -15, 176, 10, 2) + slat(-93, -3, 186, 11, 3) + slat(-93, 8, 186, 12, 4) + rect(-93, 19, 186, 5, 2, "#1c1420", 'opacity=".85"')
  + [-68, 68].map((x) => [-35.5, -22.5, -10].map((y) => circle(x, y, 2.3, "#dfe5f5", ink(1.4))).join("")).join("") + rect(-13, -26, 26, 7, 1.5, "#d8b04a", H) + line("M-9 -22.5H9", "#7a5414", 1.6)
  + FORGOTTEN[v]
  + both(tube("M-90 -26Q-104 -24 -101 -10Q-98 2 -90 8", "#7a86a8", 6) + line("M-92 -27Q-105 -23 -102.5 -11", "#dfe6f8", 1.8) + circle(-90, -17, 4, "#59637f", H));

// ── Brunnen ──

const RIM = range(16).map((i) => {
  const a = (i / 16) * Math.PI * 2, b = ((i + 1) / 16) * Math.PI * 2, p = (t: number, x: number, y: number) => `${f1(Math.cos(t) * x)} ${f1(Math.sin(t) * y)}`;
  return `<path d="M${p(a, 121, 105)}A121 105 0 0 1 ${p(b, 121, 105)}L${p(b, 98, 83)}A98 83 0 0 0 ${p(a, 98, 83)}Z" fill="${["#b8c0d6", "#a4adc6", "#c4cbdd", "#adb5cb"][Math.floor(bit(i + 3) * 4)]}" stroke="#3a4260" stroke-width="2.4"/>`
    + `<path d="M${p(a + 0.05, 117, 101)}A117 101 0 0 1 ${p(b - 0.05, 117, 101)}" fill="none" stroke="#fff" stroke-width="2.6" opacity=".45"/>`;
}).join("");
const WALL = range(9).map((i) => { const x = -104 + i * 26, y = (k: number) => f1(Math.sqrt(Math.max(0, 1 - (k / 122) ** 2)) * 105); return line(`M${x} ${y(x)}V${+y(x) + 15}`, "#262c44", 2.4); }).join("");
const MOSS = [0.55, 0.85, 1.5, 2.5, 2.75, 3.5, 5.9].map((a, i) => `<g transform="translate(${f1(Math.cos(a) * 109)} ${f1(Math.sin(a) * 94)}) rotate(${f1((a * 180) / Math.PI + 90)})">${ellipse(0, 0, 11 + (i % 3) * 3, 5.5, "#4f8a48", 'opacity=".9"')}${ellipse(-3, -1, 6, 2.6, "#8ac870", 'opacity=".8"')}${circle(7, 1.5, 2, "#8ac870")}</g>`).join("");
const COINS = [[-44, 30], [30, 60], [66, 8], [-70, -14], [-28, 68], [48, -34], [6, 40]].map(([x, y]) => ellipse(x, y, 5, 3.6, "#e8b83c", 'opacity=".75"') + ellipse(x - 1, y - 1, 2.2, 1.4, "#fff0b0", 'opacity=".8"')).join("");
/** Entchen auf dem Wasser, k = Blickrichtung */
const duck = (x: number, y: number, k: number) => `<g transform="translate(${x} ${f1(y)}) scale(${k} 1)">` + ellipse(0, 10, 23, 5.5, "#e4faff", 'opacity=".6"') + ellipse(0, 11, 17, 3, "#1a5a88", 'opacity=".5"') + fill("M-20 -7Q-13 -2 -6 -5Q12 -7 16 2Q14 11 -2 11Q-16 10 -20 -7Z", "url(#duck)", S) + fill("M-11 -1Q0 -5 7 1Q2 8 -6 6Q-10 4 -11 -1Z", "#f0b428", ink(1.6)) + line("M-6 1Q-1 4 4 1.5", "#b87a10", 1.5)
  + circle(10, -10, 8.6, "url(#duck)", S) + fill("M17 -13Q26 -12 26 -8Q22 -5 17 -6Z", "#ff8a2e", H) + line("M18 -9H24", "#b8501a", 1.3) + circle(12, -12, 2.2, INK) + circle(12.8, -12.8, 0.8, "#fff") + circle(8, -7, 2, "#ff9a6a", 'opacity=".6"') + "</g>";
const stream = (d: string, w: number) => line(d, "#7ad0f4", w + 3, 'opacity=".55"') + line(d, "#d8f8ff", w) + line(d, "#fff", w * 0.35);
/** Brunnen mit zwei Schalen und einem Pinienzapfen obendrauf */
const fountain = (f: number) => {
  const turn = (f * Math.PI) / 2, wave = (n: number) => Math.sin(turn + n) * 1.6;
  const ripple = (x: number, y: number, r: number, off: number) => { const k = ((off + f / 4) % 1); return ellipse(x, y, f1(6 + k * r), f1(4 + k * r * 0.62), "none", `stroke="#e4faff" stroke-width="2.4" opacity="${f1(0.8 * (1 - k))}"`); };
  return shadow(28, 134, 104) + ellipse(0, 17, 124, 107, "url(#base)", E) + WALL + ellipse(0, 0, 124, 108, "#3a4260", E) + RIM + MOSS
    + ellipse(0, 0, 98, 83, "url(#water)", ink(5)) + `<clipPath id="pool"><ellipse rx="96" ry="81"/></clipPath><g clip-path="url(#pool)">` + ellipse(0, -9, 98, 83, "none", 'stroke="#0a2a4c" stroke-width="16" opacity=".45"') + COINS
    + range(3).map((i) => { const k = (i + f / 4) / 3; return ellipse(0, 6, f1(30 + k * 66), f1(24 + k * 56), "none", `stroke="#d8f6ff" stroke-width="3" opacity="${f1(0.6 * (1 - k))}"`); }).join("")
    + range(7).map((i) => line(`M${f1(-70 + bit(i) * 130 + Math.sin(turn + i) * 4)} ${f1(-50 + bit(i + 9) * 110)}h${f1(8 + bit(i + 20) * 12)}`, "#e4faff", 2.4, 'opacity=".45"')).join("") + "</g>"
    // Säule mit Wulst und Fuß
    + ellipse(0, 14, 30, 13, "url(#stone)", T) + fill("M-11 -40H11Q7 -18 15 10Q0 17 -15 10Q-7 -18 -11 -40Z", "url(#pillar)", T) + ellipse(0, -14, 11, 4.5, "url(#stone)", S) + line("M-5 -34Q-3 -14 -8 7", "#fff", 2.4, 'opacity=".6"')
    + both(stream(`M-43 -45Q-63 -${43 - Math.round(wave(0))} -66 6`, 5)) + stream(`M-16 -36Q-24 -30 -25 20`, 4) + stream(`M16 -36Q24 -30 25 20`, 4) + [[-66, 8, 0], [66, 8, 0.5], [-25, 22, 0.3], [25, 22, 0.8]].map(([x, y, o]) => ripple(x, y, 15, o) + ellipse(x, y, 7, 3.6, "#fff", 'opacity=".75"')).join("")
    + fill("M-48 -47Q-40 -27 0 -27Q40 -27 48 -47Z", "url(#stone)", T) + range(7).map((i) => line(`M${-33 + i * 11} ${f1(-32 + Math.abs(i - 3) * 1.3)}V-41`, "#59637f", 1.8)).join("") + ellipse(0, -47, 48, 15, "url(#stone)", T) + ellipse(0, -48, 39, 10.5, "#5fc8ec", H) + ellipse(0, -49, 25 + (f % 2) * 4, 6 + (f % 2), "none", 'stroke="#fff" stroke-width="2" opacity=".7"')
    + both(stream(`M-3 -86Q-27 -${98 - Math.round(wave(1))} -31 -52`, 3.6)) + fill("M-6 -52Q-9 -66 -4 -74H4Q9 -66 6 -52Z", "url(#pillar)", S) + line("M-5 -60L5 -66M-6 -66L4 -72M5 -58L-4 -66", "#4a5478", 1.4) + stream("M0 -76V-90", 5) + circle(0, f1(-93 + wave(2)), 6, "#eafcff") + circle(-1.5, f1(-95 + wave(2)), 2.4, "#fff")
    + [[-18, -86, 0], [20, -82, 1.5], [-40, -66, 3], [42, -62, 4.5]].map(([x, y, o], i) => circle(x, f1(y + Math.sin(turn + o) * 5), i < 2 ? 3 : 2.2, "#eafcff")).join("")
    + duck(-68, 28 + wave(0), 1) + duck(56, 46 + wave(1), -1) + duck(-10, 60 + wave(2), 1);
};

// ── Schreinerei ──

const grain = (x: number, y: number, w: number, k: number) => line(`M${x} ${y}Q${x + w * 0.3} ${y - k} ${x + w * 0.55} ${y}T${x + w} ${y}`, "#7a4420", 1.8, 'opacity=".55"');
const WORKBENCH = shadow(46, 142, 16) + both(rect(-126, 10, 24, 42, 3, "url(#leg)", T) + line("M-121 16V46", "#e0a870", 2, 'opacity=".5"')) + rect(-104, 26, 208, 12, 2, "#6a3f22", T)
  + rect(-142, 4, 284, 16, 4, "#9a5f34", E) + rect(-142, -36, 284, 46, 6, "url(#beech)", E) + line("M-136 -32H132", "#fff", 2.4, 'opacity=".45"') + [-20.5, -5].map((y) => line(`M-138 ${y}H138`, "#8a5428", 2.4)).join("") + grain(-128, -26, 110, 5) + grain(40, -13, 90, 5) + grain(-60, 3, 130, 4) + grain(-130, -12, 60, 4) + [[-118, 3], [132, -27], [14, -27]].map(([x, y]) => ellipse(x, y, 4, 2, "#7a4420")).join("") + range(7).map((i) => circle(-120 + i * 40, 13, 2.4, "#3a2214")).join("")
  // Schraubstock
  + tube("M-168 -20V6", "#dfe5f5", 3.4) + circle(-168, -21, 3.4, "#aab4cf", H) + circle(-168, 7, 3.4, "#aab4cf", H) + tube("M-166 -7H-150", "#8a94b0", 6) + rect(-154, -26, 12, 38, 3, "url(#vise)", T) + rect(-140, -28, 17, 42, 3, "url(#vise)", T) + line("M-150 -21V6M-135 -22V7", "#c8d6ff", 1.8, 'opacity=".7"')
  // Hobel mit langem Span
  + at(-72, -4, fill("M-40 0V-12Q-38 -19 -28 -19H26Q37 -18 39 -7V0Z", "url(#plane)", T) + line("M-33 -14H24", "#ffe0b0", 2, 'opacity=".7"') + fill("M-4 -18L6 -38H15L8 -18Z", "url(#steel)", S) + rect(8, -30, 8, 12, 2, "#5f3418", H) + circle(27, -23, 6, "#7a4a22", S) + fill("M-31 -17Q-37 -34 -26 -36Q-17 -34 -20 -17Z", "#7a4a22", S)) + line("M-32 -5Q-12 -18 -9 -3Q-9 9 -20 4Q-24 -3 -16 -4M-9 -3Q-6 10 6 6", INK, 7) + line("M-32 -5Q-12 -18 -9 -3Q-9 9 -20 4Q-24 -3 -16 -4M-9 -3Q-6 10 6 6", "#f4d49a", 3.6)
  // Vogelhäuschen, noch nicht ganz fertig gestrichen
  + at(54, -4, rect(-26, -32, 52, 34, 2, "#e0b070", T) + line("M-24 -21H24M-24 -10H24", "#a8743c", 1.8) + circle(0, -17, 8.5, "#3a1f12", S) + tube("M0 -4V3", "#c98544", 3) + fill("M-37 -28L0 -62L37 -28L30 -23L0 -51L-30 -23Z", "#c9413c", T) + line("M-29 -29L0 -56", "#ff9a8a", 2.4) + fill("M-24 -29L0 -51L24 -29V-32H-24Z", "#e0b070") + circle(0, -37, 3, GOLD, H)) + at(104, -8, rect(-9, -16, 18, 18, 2, "#e8eefa", S) + ellipse(0, -16, 9, 3.4, "#c9413c", H) + tube("M3 -18L14 -38", "#d8a868", 3) + fill("M-10 -11Q-6 -2 -4 -11Z", "#c9413c"))
  // Zollstock und Bleistift
  + at(122, 1, fill("M-8 -4L20 -12L22 -7L-6 1Z", "#ffd04a", H) + line("M-1 -5L0 -2M6 -7L7 -4M13 -9L14 -6", INK, 1.2)) + at(6, -29, tube("M-12 0H9", "#ff9a3c", 2.8) + fill("M9 -3L17 0L9 3Z", "#ffe0b0", ink(1.4)), 6);

const BOARDS = ["#b8783e", "#d8a260", "#9f6236", "#cb8d4e"];
/** 0 Bretter mit Spanngurten, 1 Rundholz mit Axt */
const lumber = (v: number) => shadow(46, 86, 14) + (v
  ? [[-50, 28], [0, 28], [50, 28], [-25, -8], [25, -8], [0, -42]].map(([x, y], i) => { const r = 24, c = BOARDS[i % 4]; return circle(x, y, r, "#8a5a36", T) + range(12).map((k) => { const a = (k / 12) * 6.28 + i; return line(`M${f1(x + Math.cos(a) * 19.5)} ${f1(y + Math.sin(a) * 19.5)}L${f1(x + Math.cos(a) * 21.5)} ${f1(y + Math.sin(a) * 21.5)}`, "#4a2a18", 2.2); }).join("") + circle(x, y, 17, shade(c, 1.2), H) + [13, 8.8, 4.6].map((q, k) => circle(x + k * 0.6, y - k * 0.5, q, "none", `stroke="${shade(c, 0.72)}" stroke-width="1.8"`)).join("") + circle(x + 1.5, y - 1.5, 1.8, shade(c, 0.5)) + line(`M${x + 3} ${y + 1}L${x + 12} ${y + 8}M${x - 3} ${y + 2}L${x - 9} ${y + 6}`, shade(c, 0.6), 1.6) + line(`M${x - 13} ${y - 11}Q${x - 7} ${y - 16} ${x} ${y - 16}`, "#fff", 2, 'opacity=".45"'); }).join("")
    + tube("M-82 50V8M82 50V8", "#7a86a8", 6) + tube("M-82 53H82", "#59637f", 5) + at(-34, -40, tube("M-28 30L10 -8", "#d8a868", 4.6) + fill("M2 -22Q12 -20 22 -8L12 4Q10 -4 -2 -6Z", "url(#steel)", S) + fill("M2 -22L-6 -14L-2 -6L8 -12Z", "#c9413c", H)) + ellipse(58, 6, 11, 5, "#5a9a50", H) + ellipse(56, 4, 6, 2, "#8ac870")
  : range(5).map((i) => {
    const y = 28 - i * 18.4, x = [0, 6, -5, 3, -2][i], c = BOARDS[i % 4];
    return rect(x - 80, y, 160, 17, 2.5, c, T) + rect(x - 78, y + 1.6, 134, 4.4, 1.5, shade(c, 1.25), 'opacity=".8"') + grain(x - 66, y + 11, 108, 3) + ellipse(x - 34 + i * 13, y + 10, 4.6, 2.4, shade(c, 0.55)) + ellipse(x - 34 + i * 13, y + 10, 2, 1, "#3a1f12")
      // Stirnholz mit Jahresringen
      + rect(x + 58, y, 22, 17, 2.5, shade(c, 1.35), S) + `<path d="M${x + 61} ${y + 15}Q${x + 68} ${y + 3} ${x + 77} ${y + 15}M${x + 65} ${y + 15}Q${x + 69} ${y + 9} ${x + 73} ${y + 15}" fill="none" stroke="${shade(c, 0.7)}" stroke-width="1.7"/>`;
  }).join("") + [-48, 34].map((x) => line(`M${x} -46V46`, INK, 12) + line(`M${x} -45V45`, "#2f9a90", 7) + line(`M${x - 1.6} -44V44`, "#8af0e0", 1.6) + rect(x - 8, -28, 16, 14, 2, "url(#steel)", S) + line(`M${x - 4} -21H${x + 4}`, "#2a2f45", 2.4)).join("") + at(-6, -51, rect(-17, -5, 32, 8, 2, "#ffd04a", H) + line("M-12 -1H9", "#7a5414", 1.6), -4));

export const CELLAR_TVS = furniture("tv", (v) => sprite(tv(v), [-80, -92, 160, 170], 0.92, BLUR + STEEL + down("case", shade(CASES[v], 1.25), CASES[v], shade(CASES[v], 0.5)) + radial("screen", 'cx=".45" cy=".4" r=".8"', [[0, "#2f6a80"], [1, "#0a1424"]]) + radial("bulge", 'cx=".48" cy=".45" r=".72"', [[0, "#00000000"], [0.6, "#00000010"], [1, "#000000a0"]])));
export const PARK_BLOCKS = {
  ...furniture("bench", (v) => sprite(bench(v), [-112, -56, 224, 108], 1, BLUR + down("slat0", shade(SLATS[v], 1.2), shade(SLATS[v], 0.7)) + down("slat1", shade(SLATS[v], 1.08), shade(SLATS[v], 0.6)))),
  fountain: anim(range(4).map(fountain), [-150, -118, 300, 262], 1, BLUR + radial("water", 'cx=".5" cy=".42" r=".7"', [[0, "#6ad4f0"], [0.55, "#2a86ba"], [1, "#134674"]]) + down("stone", "#e4e9f6", "#8a94b2") + down("base", "#76809f", "#333a58") + linear("pillar", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#c4cce0"], [0.35, "#eef2fc"], [1, "#6d7796"]]) + down("duck", "#ffe468", "#f2b21c")),
};
export const WORKSHOP_BLOCKS = {
  workbench: sprite(WORKBENCH, [-176, -76, 352, 146], 1, BLUR + STEEL + down("beech", "#eabc80", "#b87844") + down("leg", "#8a5630", "#4a2a16") + down("vise", "#6d86c8", "#2f3f74") + down("plane", "#dc9a56", "#8a5028")),
  ...furniture("lumber", (v) => sprite(lumber(v), [-96, -76, 192, 150], 1, BLUR + STEEL)),
};
