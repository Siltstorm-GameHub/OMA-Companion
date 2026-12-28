// ============================================
// OMAgeddon — die Gegenstände vom Küchentisch als Vektorgrafik
// ============================================
// Jede Zeichnung passt in ein Feld von -50 bis 50. Gleicher Stil wie die Figuren: dunkler Umriss, Verlauf, Glanz.

import { circle, ellipse, fill, ink, INK, line, linear, radial, range, rect, sprite } from "./svg";

const O = ink(4), T = ink(2.6);
/** Verlauf von oben links nach unten rechts */
const g = (id: string, ...c: string[]) => linear(id, 'x2="1" y2="1"', c.map((s, i) => [i / (c.length - 1), s]));
const r = (id: string, ...c: string[]) => radial(id, 'cx=".35" cy=".3" r=".8"', c.map((s, i) => [i / (c.length - 1), s]));
const at = (x: number, y: number, s: string, rot = 0, scale = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${scale})">${s}</g>`;
const shadow = (w: number, y = 42) => ellipse(0, y, w, 5, INK, 'opacity=".22"');
const shine = (d: string, w = 4, o = 0.75) => line(d, "#fff", w, `opacity="${o}"`);
/** Linie mit dunklem Umriss */
const tube = (d: string, c: string, w: number) => line(d, INK, w + 5) + line(d, c, w);
const steam = (x: number, y: number) => line(`M${x} ${y}q-7-7 0-14t0-13`, "#9fb0cf", 4, 'opacity=".55"');
const flower = (x: number, y: number, c: string, s = 1) => at(x, y, range(5).map((i) => ellipse(0, -5, 2.8, 4.4, c, `transform="rotate(${i * 72})"`)).join("") + circle(0, 0, 2.4, "#fbbf24"), 0, s);
const label = (x: number, y: number, s: string, size: number, c: string) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="${size}" fill="${c}">${s}</text>`;

const ART: Record<string, [body: string, defs?: string]> = {
  suppe: [
    shadow(34) + steam(-14, -20) + steam(4, -24) + tube("M20 -10L38 -40", "#c9d0e2", 4)
    + fill("M-42 -8H42Q42 26 16 36H-16Q-42 26 -42 -8Z", "url(#a)", O) + line("M-39 5Q0 19 39 5", "#2f74e0", 5) + line("M-36 13Q0 26 36 13", "#2f74e0", 2)
    + ellipse(0, -8, 42, 13, "#fff", O) + ellipse(0, -7, 35, 9, "#f2a93b") + ellipse(-6, -9, 24, 5, "#ffd479", 'opacity=".7"')
    + line("M-24 -7q5-5 10 0t10 0M-4 -3q5-4 10 0t9-1", "#fff1c2", 3) + [[-16, -11], [8, -10], [20, -5]].map(([x, y]) => ellipse(x, y, 5, 3, "#f26a2e", ink(1.6))).join("")
    + [[-2, -12], [-25, -6], [14, -13]].map(([x, y]) => circle(x, y, 1.8, "#3f9a46")).join("") + fill("M-17 34H17L20 41H-20Z", "#e3e9f5", T) + shine("M-33 2Q-31 18 -20 26"),
    g("a", "#ffffff", "#eaf0fb", "#a9b8d6"),
  ],
  strickjacke: [
    shadow(30, 44) + fill("M-18 -38L-45 -16L-38 26L-22 22V40H22V22L38 26L45 -16L18 -38L0 -26Z", "url(#a)", O)
    + fill("M-38 26L-22 22L-23 12L-40 16ZM38 26L22 22L23 12L40 16ZM-22 32H22V40H-22Z", "#6d43b5", T)
    + range(9).map((i) => line(`M${-19 + i * 4.8} 33V39`, "#c9aef5", 1.4)).join("")
    + range(4).map((i) => line(`M-15 ${-16 + i * 12}q6 3 0 6t0 6M-9 ${-16 + i * 12}q-6 3 0 6t0 6M15 ${-16 + i * 12}q-6 3 0 6t0 6M9 ${-16 + i * 12}q6 3 0 6t0 6`, "#d9c4ff", 2)).join("")
    + line("M-22 22V-10M22 22V-10", INK, 2.6) + fill("M-18 -38L0 -8L18 -38L12 -42L0 -24L-12 -42Z", "#f0e4ff", T) + line("M0 -8V32", INK, 3)
    + [2, 13, 24].map((y) => circle(4.5, y, 3, "#e9b063", ink(1.6))).join("") + fill("M-36 0q-4-5 0-7 3 0 3 3 1-3 4-2 3 3-2 8Z", "#ff6d8a", ink(1.6)) + shine("M-39 -13L-24 -28", 3.4, 0.5),
    g("a", "#b48cf0", "#8a5bd6", "#5c35a0"),
  ],
  kaffee: [
    shadow(28) + steam(-28, -8) + tube("M22 8Q42 4 38 20T20 30", "url(#a)", 7) + fill("M-26 -2H26V30Q24 40 12 40H-12Q-24 40 -26 30Z", "url(#a)", O)
    + line("M-23 24H23", "#fff", 3, 'opacity=".7"') + flower(0, 12, "#fff", 1.1) + shine("M-19 6V26")
    + ellipse(0, -3, 32, 6, "#f3f6fd", O) + fill("M-26 -30H26L10 -5H-10Z", "#ffffff", O) + fill("M-31 -44L-24 -30H24L31 -44Q16 -38 0 -42T-31 -44Z", "#e2c49a", T)
    + ellipse(0, -31, 23, 5, "#5b2f16", ink(2)) + ellipse(-4, -32, 13, 2.4, "#8a5230") + line("M-15 -22L-8 -9M-6 -23L-3 -9M15 -22L8 -9M6 -23L3 -9", "#c9d4ea", 2.4),
    g("a", "#7ff0e0", "#2dd4bf", "#12867a"),
  ],
  eierlikoer: [
    shadow(34) + at(-10, 0, fill("M-8 -34H8V-22Q20 -16 20 -2V34Q20 41 13 41H-13Q-20 41 -20 34V-2Q-20 -16 -8 -22Z", "url(#a)", O) + rect(-9, -46, 18, 13, 3, "#b9834f", O) + line("M-5 -43V-37M1 -43V-37", "#7c4f28", 1.8)
      + rect(-16, -1, 32, 27, 4, "#fff8ea", T) + ellipse(0, 11, 7.5, 9.5, "#fff", ink(2)) + circle(0, 13, 4.2, "#f7b21a") + line("M-11 22H11", "#d6455c", 2) + shine("M-14 -6Q-14 -14 -6 -18"))
    + at(27, 22, fill("M-13 -12H13L9 6Q0 12 -9 6Z", "url(#a)", O) + ellipse(0, -12, 13, 4, "#ffe58a", ink(2.6)) + line("M0 9V17", INK, 6) + ellipse(0, 18, 9, 2.6, "#dfe7f5", ink(2.4)) + shine("M-8 -7L-6 1", 2.6)),
    g("a", "#fff0a0", "#fbcf3d", "#d08a10"),
  ],
  lesebrille: [
    tube("M-43 -10Q-50 26 -20 36T34 34Q50 26 43 -10", "#fbbf24", 1.6) + [[-46, 8], [-38, 25], [-22, 36], [-4, 39], [15, 38], [33, 34], [45, 19]].map(([x, y], i) => circle(x, y, 4, ["#ff6d8a", "#2dd4bf", "#fff"][i % 3], ink(2))).join("")
    + [-1, 1].map((s) => `<g transform="scale(${s} 1)">${fill("M4 -10Q8 -22 26 -22Q36 -24 48 -34Q48 -10 40 2Q30 14 16 10Q4 6 4 -10Z", "url(#a)", O)}${fill("M9 -8Q12 -16 25 -16Q34 -17 40 -21Q39 -7 34 -1Q27 8 17 5Q9 2 9 -8Z", "url(#b)", ink(2.2))}${circle(41, -25, 2.4, "#fff")}${circle(35, -20.5, 1.6, "#fff")}</g>`).join("")
    + line("M-6 -12Q0 -18 6 -12", INK, 8) + line("M-6 -12Q0 -18 6 -12", "#d92f52", 4) + shine("M-33 -4L-24 -13M-27 1L-20 -7M17 -4L26 -13", 3.4, 0.9),
    g("a", "#ff8ba0", "#e32c50", "#8f1230") + g("b", "#e2fbff", "#a7e6f0", "#63b4cf"),
  ],
  salbe: [
    shadow(32) + at(0, 0, fill("M-15 -30H15L20 24H-20Z", "url(#a)", O) + fill("M-22 22H22V33H-22Z", "#cfd9ee", O) + line("M-16 24V31M-10 24V31M-4 24V31M2 24V31M8 24V31M14 24V31", "#8fa0c4", 1.8)
      + rect(-9, -44, 18, 15, 4, "#2f9a5c", O) + line("M-4 -41V-33M1 -41V-33", "#8fe0b0", 1.8)
      + fill("M-17 -14L17 -14L19 12H-19Z", "#2f9a5c") + fill("M0 -12Q14 -6 9 6Q0 12 -7 5Q-10 -6 0 -12Z", "#c9f5b8", ink(2)) + line("M-5 5Q0 -2 4 -8", "#2f9a5c", 2) + label(0, 20.5, "Rheuma", 8.5, "#1d5e3a") + shine("M-11 -25L-12 -17", 3.4), 24)
    + fill("M-42 34Q-46 24 -36 24Q-38 14 -28 17Q-24 24 -18 26Q-14 36 -24 38H-36Q-41 38 -42 34Z", "#fff", T) + line("M-36 31q5 3 11 0", "#c9d4ea", 2.4),
    g("a", "#ffffff", "#f0f5ff", "#a8b7d6"),
  ],
  struempfe: [
    shadow(32) + [at(9, -2, "§", 9), at(-11, 0, "§", -5)].map((s, i) => s.replace("§", fill("M-13 -40H11Q12 -12 10 8Q12 16 24 22Q32 28 26 35Q20 41 6 38Q-10 35 -12 18Q-11 -12 -13 -40Z", i ? "url(#a)" : "url(#b)", O)
      + fill("M-15 -44H13V-31H-15Z", "#fff1e2", O) + line("M-11 -41V-34M-6 -41V-34M-1 -41V-34M4 -41V-34M9 -41V-34", "#d6a08a", 2)
      + line("M-11 -22H10M-11 -14H10", "#fff", 3.6, 'opacity=".85"') + fill("M-11 14Q-10 30 2 34Q4 22 -4 14Z", "#c23c6b", T) + fill("M17 19Q31 25 26 34Q22 39 15 38Q12 28 17 19Z", "#c23c6b", T) + shine("M-7 -8V8", 3, 0.5))).join(""),
    g("a", "#ffc0cf", "#f47c9c", "#b33d63") + g("b", "#f29ab0", "#cf5a7c", "#8c2c4c"),
  ],
  hoergeraet: [
    fill("M-22 38Q-34 26 -30 8Q-40 -6 -34 -22Q-24 -44 0 -42Q26 -38 26 -12Q26 2 14 10Q8 16 8 26Q6 42 -8 43Q-17 44 -22 38Z", "url(#a)", O)
    + line("M-22 -8Q-22 -30 -2 -31Q15 -29 14 -12Q13 -2 3 3Q-6 9 -4 20", "#9a5a48", 5) + line("M-13 -6Q-8 -18 2 -14", "#9a5a48", 4)
    + tube("M-6 6Q-18 0 -14 -18Q-10 -34 8 -40", "#e9f2ff", 3) + fill("M4 -47Q24 -50 34 -34Q42 -18 34 0Q26 4 24 -6Q26 -24 6 -33Q-2 -40 4 -47Z", "url(#b)", O) + circle(-5, 8, 7, "url(#b)", O)
    + circle(31, -12, 2.6, "#fbbf24", ink(1.6)) + line("M27 -27L31 -21", INK, 3) + shine("M10 -42Q19 -42 25 -35", 3.4) + line("M36 14q6 6 1 14M44 8q10 12 1 26", "#2dd4bf", 4),
    g("a", "#fbd3b8", "#e6a585", "#b06f5a") + g("b", "#a9fff2", "#2dd4bf", "#0f7f74"),
  ],
  rente: [
    shadow(36) + at(-5, -4, fill("M-28 -38H16L30 -24V38H-28Z", "url(#a)", O) + fill("M16 -38V-24H30Z", "#b9c7e4", T) + circle(-14, -24, 7, "#2f74e0", ink(2)) + line("M-17 -24L-15 -21L-10 -27", "#fff", 2.6)
      + line("M-1 -27H9M-1 -21H9", "#7a88a8", 3) + label(0, -2, "Rente", 14, "#22305a") + line("M-20 7H21M-20 14H21M-20 21H4", "#a9b6d2", 3) + at(13, 26, circle(0, 0, 9, "none", 'stroke="#d6304c" stroke-width="2.6"') + line("M-5 0H5M0 -5V5", "#d6304c", 2.4), -14), -6)
    + [[27, 38], [27, 31], [27, 24]].map(([x, y]) => ellipse(x, y, 16, 6, "url(#b)", O)).join("") + ellipse(27, 22, 9, 3, "#fff0a8") + at(9, 38, ellipse(0, 0, 13, 5, "url(#b)", O) + ellipse(-1, -1, 7, 2, "#fff0a8")),
    g("a", "#ffffff", "#fdf6e6", "#dfd2b6") + g("b", "#ffe58a", "#fbbf24", "#b87708"),
  ],
  rollator: [
    shadow(38, 45) + tube("M-20 32L-12 -34Q-14 -42 -28 -41", "#8f9bb8", 5) + tube("M26 32L4 -20L-12 -34", "#d5dcec", 5) + tube("M-17 6H15", "#d5dcec", 4)
    + rect(-40, -46, 17, 10, 5, "#e32c50", O) + fill("M-20 -12H17L13 14H-16Z", "url(#a)", O) + line("M-18 -5H15M-17 2H14M-16 8H13M-11 -11L-9 13M-2 -11V13M7 -11L6 13", "#7c4a18", 2)
    + at(-6, -14, tube("M0 0Q-6 -9 2 -12", "#5f8f3e", 2.4) + fill("M-14 2Q-12 -10 -2 -6Q6 -14 13 2Z", "#ff9a3c", T)) + at(9, -15, circle(0, 0, 6, "#3f9a46", ink(2)))
    + [[-20, 36], [28, 36]].map(([x, y]) => circle(x, y, 10, "#2a2f45", O) + circle(x, y, 5, "#d5dcec", ink(2)) + line(`M${x - 6} ${y - 3}q2-4 5-4`, "#fff", 2, 'opacity=".7"')).join("") + tube("M17 -6H34", "#fbbf24", 3) + circle(37, -6, 5, "#fbbf24", O),
    g("a", "#f0c07a", "#d99a4e", "#9a6327"),
  ],
  haftcreme: [
    shadow(36) + at(-14, -6, fill("M-13 -26H13L17 24H-17Z", "url(#a)", O) + fill("M-19 22H19V32H-19Z", "#e3a2c2", O) + rect(-8, -38, 16, 13, 4, "#2f74e0", O) + fill("M-15 -10H15L17 10H-16Z", "#2f74e0") + label(0, 4, "HAFT", 10.5, "#fff") + shine("M-9 -21L-10 -14", 3.2), -18)
    + at(22, 22, fill("M-25 -4Q-24 -20 0 -20T25 -4Q26 6 18 7H-18Q-26 6 -25 -4Z", "url(#b)", O) + range(6).map((i) => rect(-20 + i * 6.8, -5, 6.2, 12, 2.4, "#fff", ink(1.8))).join("") + shine("M-17 -10Q-10 -15 -2 -15", 3.2), 6)
    + line("M-2 -40q4 8 14 7t10 8", INK, 9) + line("M-2 -40q4 8 14 7t10 8", "#ffc4dc", 5),
    g("a", "#ffffff", "#ffe6f1", "#d99abb") + g("b", "#ffa9bd", "#f0708c", "#b03a58"),
  ],
  kreuzwort: [
    shadow(36) + at(-4, 0, rect(-30, -38, 60, 76, 4, "#d6455c", O) + rect(-26, -40, 60, 76, 4, "url(#a)", O) + label(4, -25, "RÄTSEL", 12.5, "#c0223e")
      + rect(-20, -20, 48, 48, 2, INK) + range(25).map((i) => [1, 5, 9, 12, 18, 21].includes(i) ? "" : rect(-18.5 + (i % 5) * 9.2, -18.5 + Math.floor(i / 5) * 9.2, 8.2, 8.2, 0.8, i > 5 && i < 9 ? "#c9fff5" : "#fff")).join("")
      + ["O", "M", "A"].map((c, i) => label(-5.2 + i * 9.2, -2.6, c, 8, "#0f5f57")).join(""), -5)
    + at(26, 14, rect(-5, -30, 10, 44, 1, "url(#b)", O) + rect(-5, -38, 10, 10, 4, "#ff8ba0", O) + fill("M-5 14H5L0 27Z", "#f6d7ae", O) + fill("M-2 21H2L0 27Z", INK), 32),
    g("a", "#fffdf5", "#fbf0d8", "#dcc9a0") + linear("b", 'x2="1"', [[0, "#ffe58a"], [0.5, "#fbbf24"], [1, "#c07d08"]]),
  ],
  kittel: [
    shadow(30, 45) + tube("M-16 -34Q0 -52 16 -34", "#fff", 4) + fill("M-17 -36Q0 -24 17 -36L22 -8Q36 16 38 40Q0 50 -38 40Q-36 16 -22 -8Z", "url(#a)", O)
    + [[-24, 22], [-8, -14], [10, -8], [27, 18], [-28, 36], [28, 36], [0, 40]].map(([x, y], i) => flower(x, y, i % 2 ? "#ffd1dc" : "#fff", 0.9)).join("") + line("M-22 -6Q0 4 22 -6", INK, 9) + line("M-22 -6Q0 4 22 -6", "#ff6d8a", 5)
    + tube("M-6 12L-12 -8", "#e0a86a", 3) + ellipse(-13, -11, 5, 7, "#e0a86a", T) + fill("M-15 10H15V26Q0 34 -15 26Z", "#dceaff", O) + line("M-12 14H12", "#2f74e0", 2.4, 'stroke-dasharray="3 3"') + shine("M-17 -26L-19 -13", 3, 0.6),
    g("a", "#86b6ff", "#3f7fe6", "#1f4a9c"),
  ],
  sparschwein: [
    shadow(36) + line("M37 -2q9-4 6-11t-8 1", INK, 7) + line("M37 -2q9-4 6-11t-8 1", "#f58aa8", 3.4) + fill("M-24 24H-10V40H-24ZM12 24H26V40H12Z", "#d9607f", O)
    + ellipse(3, 6, 36, 28, "url(#a)", O) + fill("M-20 -14L-26 -32Q-12 -30 -6 -20Z", "#f58aa8", O) + ellipse(-31, 8, 10, 12, "#ffb3c6", O) + ellipse(-34, 5, 2, 3.4, "#a8385a") + ellipse(-28, 5, 2, 3.4, "#a8385a")
    + line("M-23 -6q4-5 8 0", INK, 3.4) + line("M-20 16q5 5 10 1", INK, 3) + ellipse(-13, 8, 5, 3.4, "#ff6d8a", 'opacity=".6"') + line("M-2 -19Q8 -23 19 -18", INK, 5) + at(9, -32, ellipse(0, 0, 12, 12, "url(#b)", O) + circle(0, 0, 7, "none", 'stroke="#b87708" stroke-width="2"'))
    + flower(17, 8, "#fff", 1.4) + shine("M-14 -13Q-7 -18 -2 -14"),
    r("a", "#ffd3de", "#f9a0b8", "#cf5a7c") + g("b", "#ffe58a", "#fbbf24", "#b87708"),
  ],
  lupe: [
    at(-6, -6, tube("M20 20L42 42", "url(#c)", 11) + line("M18 18L25 25", INK, 15) + line("M18 18L25 25", "#fbbf24", 9) + circle(0, 0, 32, "url(#b)", O) + circle(0, 0, 25, "#fffaf0", O)
      + line("M-20 -12H20M-22 12H22", "#c9bfae", 2) + label(0, 13, "Aa", 30, "#2a1a1f") + circle(0, 0, 23, "url(#a)", 'opacity=".45"') + shine("M-17 -7Q-13 -17 -3 -19", 5, 0.95)),
    r("a", "#ffffff00", "#8fe6ff55", "#3aa6d8") + g("b", "#fff0a8", "#fbbf24", "#a56a08") + g("c", "#a8662c", "#6b3a16"),
  ],
  dauerwelle: [
    ellipse(0, 12, 22, 26, "url(#b)", O) + line("M-12 14q4-4 8 0M4 14q4-4 8 0", INK, 3.2) + line("M-6 26q6 5 12 0", INK, 3) + ellipse(-13, 21, 4, 2.6, "#ff6d8a", 'opacity=".6"') + ellipse(13, 21, 4, 2.6, "#ff6d8a", 'opacity=".6"')
    + [[-26, 14, 10], [26, 14, 10], [-30, 0, 11], [30, 0, 11], [-26, -15, 12], [26, -15, 12], [-13, -26, 13], [13, -26, 13], [0, -13, 13], [-14, -6, 9], [14, -6, 9]].map(([x, y, q]) => circle(x, y, q, "url(#a)", O) + line(`M${x - q * 0.4} ${y + 1}a${q * 0.4} ${q * 0.4} 0 1 1 ${q * 0.5} ${q * 0.4}`, "#7a4fc0", 2)).join("")
    + [[-13, -30, -12], [13, -30, 12]].map(([x, y, a]) => at(x, y, rect(-9, -5, 18, 10, 5, "#ff8fc6", O) + line("M-4 -3V3M0 -3V3M4 -3V3", "#a82a6c", 1.6), a)).join("")
    + [[-42, -30, -20], [42, -30, 20], [0, -45, 0]].map(([x, y, a]) => at(x, y, fill("M2 -9L-6 2H-1L-3 10L6 -2H1Z", "#ffe14d", ink(2.4)), a)).join(""),
    r("a", "#f3e8ff", "#c3a4f5", "#8558d0") + g("b", "#ffd9c0", "#eeb394", "#bb7a64"),
  ],
  kissen: [
    shadow(38) + [[-37, -30], [37, -30], [-39, 32], [39, 32]].map(([x, y]) => line(`M${x} ${y}l${Math.sign(x) * 7} ${Math.sign(y) * 5}`, INK, 10) + line(`M${x} ${y}l${Math.sign(x) * 7} ${Math.sign(y) * 5}`, "#fbbf24", 5)).join("")
    + fill("M-37 -30Q-18 -36 0 -22Q18 -36 37 -30Q43 0 39 32Q0 42 -39 32Q-43 0 -37 -30Z", "url(#a)", O)
    + line("M-32 -24Q-37 2 -33 27Q0 35 33 27Q37 2 32 -24", "#ffe3b0", 2.4, 'stroke-dasharray="4 4"') + at(0, 8, range(8).map((i) => ellipse(0, -10, 5, 8, i % 2 ? "#fff1e2" : "#ffb3c4", `transform="rotate(${i * 45})" ${ink(1.8)}`)).join("") + circle(0, 0, 6, "#fbbf24", ink(2.4)))
    + line("M-9 -17Q0 -10 9 -17", "#7d1830", 3) + shine("M-29 -18Q-31 -6 -30 2", 4, 0.5),
    r("a", "#ff8f9f", "#d6304c", "#8a1630"),
  ],
  gartenzwerg: [
    shadow(28, 45) + fill("M-18 30H-3V43H-22Q-24 34 -18 30ZM18 30H3V43H22Q24 34 18 30Z", "#6b3f22", O) + fill("M-22 6Q0 -4 22 6L24 34H-24Z", "url(#b)", O) + line("M-23 24H23", INK, 8) + line("M-23 24H23", "#7c4a18", 4) + rect(-6, 19, 12, 10, 2, "#fbbf24", T)
    + tube("M30 -6V40", "#b9834f", 4) + fill("M22 30H38V40Q30 50 22 40Z", "#c3ccdf", O) + circle(27, 14, 6, "#f3b48e", O) + circle(-26, 18, 6, "#f3b48e", O)
    + circle(0, -6, 17, "#f3b48e", O) + fill("M-19 -8Q-17 26 0 28Q17 26 19 -8Q10 4 0 2Q-10 4 -19 -8Z", "url(#c)", O) + circle(0, 0, 5, "#f07d6a", T) + circle(-7, -7, 2.4, INK) + circle(7, -7, 2.4, INK)
    + fill("M-21 -12Q-9 -46 8 -48Q6 -36 21 -12Q0 -20 -21 -12Z", "url(#a)", O) + shine("M-10 -21Q-6 -32 0 -38", 3.4, 0.6) + line("M-7 14Q-4 20 -5 23M6 14Q3 20 4 23", "#a9b6d2", 2),
    g("a", "#ff7a88", "#e32c40", "#7d1020") + g("b", "#5f9bff", "#2f6fe0", "#163b86") + g("c", "#ffffff", "#e6ecf8"),
  ],
  heizdecke: [
    shadow(38) + steam(-18, -22) + steam(0, -26) + steam(18, -22)
    + [[20, "#c2410c"], [6, "#ea7a2c"], [-8, "#ffa75a"]].map(([y, c]) => fill(`M-34 ${y}H28Q38 ${y} 38 ${+y + 8}T28 ${+y + 16}H-34Q-41 ${+y + 8} -34 ${y}Z`, String(c), O) + line(`M-20 ${y}V${+y + 16}M-4 ${y}V${+y + 16}M12 ${y}V${+y + 16}`, "#7a2a08", 3, 'opacity=".45"') + line(`M-30 ${+y + 5}H30`, "#fff1c2", 2.4, 'opacity=".75"')).join("")
    + range(5).map((i) => line(`M-38 ${-4 + i * 9}h-5`, "#ffe3b0", 3)).join("") + tube("M14 34Q22 46 34 38", "#39405c", 3) + at(34, 28, rect(-9, -13, 18, 26, 5, "#fff", O) + circle(0, -5, 4, "#ff5c6c", ink(1.8)) + line("M-4 4H4M-4 8H2", "#8f9bb8", 2), 12),
  ],
};

const cache = new Map<string, string>();
export const itemIcon = (id: string): string => {
  let src = cache.get(id);
  if (!src) cache.set(id, (src = `data:image/svg+xml,${encodeURIComponent(sprite(ART[id][0], [-52, -52, 104, 104], 1, ART[id][1]).svg)}`));
  return src;
};
export const DRAWN_ITEMS = Object.keys(ART);
