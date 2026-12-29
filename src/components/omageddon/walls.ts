// ============================================
// OMAgeddon — Wandstücke: Kamin, Fenster, Herd, Spüle, Serverschränke und was sonst oben an der Wand steht
// ============================================
// Alle passen in den Streifen über dem Raum. ambience.ts setzt Dampf, Funken und Tropfen an feste Stellen:
// Töpfe bei -48/46, Wasserhahn bei 30, die lockere Sicherung bei 24.

import { VIEW } from "./coach";
import { anim, circle, ellipse, fill, GOLD, INK, ink, line, linear, radial, range, rect, shade, sprite } from "./svg";

const WALL: [number, number, number, number] = [-150, -46, 300, 92];
const W = VIEW.tile;
const E = ink(5), T = ink(3.5), S = ink(2.5);
const at = (x: number, y: number, s: string, r = 0) => `<g transform="translate(${x} ${y})${r ? ` rotate(${r})` : ""}">${s}</g>`;
/** Fester Zufall zwischen 0 und 1 */
const bit = (n: number) => { const v = Math.sin(n * 91.7 + 2.3) * 43758.5; return v - Math.floor(v); };
const f1 = (v: number) => +v.toFixed(1);
const down = (id: string, a: string, b: string) => linear(id, 'x1="0" y1="0" x2="0" y2="1"', [[0, a], [1, b]]);
const side = (id: string, ...c: string[]) => linear(id, 'x1="0" y1="0" x2="1" y2="0"', c.map((v, i) => [f1(i / (c.length - 1)), v]));
const METAL = side("metal", "#8f9ab4", "#e8eefa", "#a4aec6", "#59637f");
const WOOD = down("wood", "#a8704a", "#6a4030");

// ── Kamin und Fenster ──

const FIRE = [[-32, 24], [-12, 34], [12, 31], [32, 22]];
/** Eine Flammenzunge, die sich mit dem Bild `f` neigt */
const tongue = (x: number, h: number, w: number, lean: number, c: string) => fill(`M${f1(x - w)} 36Q${f1(x - w * 1.3)} ${f1(36 - h * 0.45)} ${f1(x - w * 0.2 + lean)} ${f1(36 - h * 0.66)}Q${f1(x + lean)} ${f1(36 - h * 0.85)} ${f1(x + lean * 1.6)} ${f1(36 - h)}Q${f1(x + w * 1.5)} ${f1(36 - h * 0.5)} ${f1(x + w)} 36Z`, c);
const fire = (f: number) => [["#d8481f", 1, 13], ["#ff9430", 0.76, 9.5], ["#ffe28a", 0.45, 5.5]].map(([c, k, w]) =>
  FIRE.map(([x, h], i) => tongue(x, (h + 5 * Math.sin((f * Math.PI) / 2 + i * 2.1)) * +k, +w, 4 * Math.sin((f * Math.PI) / 2 + i * 1.3), String(c))).join("")).join("");
const log = (x: number, y: number, w: number, r: number) => at(x, y, rect(-w / 2, -5, w, 10, 5, "#5a3524", S) + line(`M${-w / 2 + 8} -1.5H${w / 2 - 14}M${-w / 2 + 14} 2H${w / 2 - 20}`, "#8a5a3c", 1.6) + ellipse(w / 2 - 4, 0, 4, 5, "#d8a878", ink(2)) + circle(w / 2 - 4, 0, 1.6, "#8a5a3c"), r);
const STONES = ["#7a5058", "#8a5a58", "#6c4650", "#94685e"];
const stones = range(4).map((r) => range(8).map((i) => {
  const x = -122 + i * 32 - (r % 2) * 14, l = Math.max(-116, x), w = Math.min(116, x + 30) - l;
  if (w < 6) return "";
  const c = STONES[Math.floor(bit(r * 9 + i) * 4)];
  return rect(l, -9 + r * 14, w, 12, 3, c, ink(2)) + line(`M${l + 4} ${-6 + r * 14}H${l + w - 5}`, shade(c, 1.4), 1.8, 'opacity=".7"');
}).join("")).join("");
const opening = "M-58 46V16Q-58 -8 0 -8Q58 -8 58 16V46Z";
const arch = range(9).map((i) => {
  const a = Math.PI * (1 + i / 9), b = Math.PI * (1 + (i + 1) / 9), p = (t: number, k: number) => `${f1(Math.cos(t) * (58 + k * 13))} ${f1(16 + Math.sin(t) * (24 + k * 10))}`;
  return fill(`M${p(a, 0)}L${p(a, 1)}L${p(b, 1)}L${p(b, 0)}Z`, i === 4 ? "#d8b088" : i % 2 ? "#b08470" : "#a07464", ink(2.2));
}).join("");
const mantelpiece = rect(-126, -14, 252, 7, 2, "#54301f", T) + range(24).map((i) => rect(-119 + i * 10.2, -12, 4.5, 4, 1, "#a8704a")).join("") + rect(-138, -24, 276, 11, 4, "url(#wood)", E) + line("M-131 -21H124", "#e0a878", 2.2, 'opacity=".8"');
const onMantel =
  // Tischuhr, Bilder der Enkel, Kerzen und eine Topfpflanze
  at(0, -25, fill("M-17 0V-8Q-17 -19 0 -19Q17 -19 17 -8V0Z", "#8a4a30", S) + circle(0, -9, 7, "#fff4dc", ink(2)) + line("M0 -9V-13.5M0 -9L3.5 -7", INK, 1.6))
  + [[-52, "#357f88"], [-84, "#c98a3c"]].map(([x, c], i) => at(+x, -25, rect(-11, -18, 22, 18, 2, String(c), S) + rect(-7.5, -14.5, 15, 11, 1, "#fff0d8") + circle(0, -10, 3, "#e8b090") + fill(`M-5 -3.5Q0 -9.5 5 -3.5Z`, i ? "#3b78dd" : "#d8433f"), i ? -4 : 3)).join("")
  + [48, 62].map((x, i) => at(x, -25, rect(-3, -13 + i * 4, 6, 13 - i * 4, 1.5, "#fff0d8", ink(2)) + rect(-6, -3, 12, 4, 2, GOLD, ink(2)) + ellipse(0, -16 + i * 4, 2, 3.4, "#ffc04a"))).join("")
  + at(98, -25, fill("M-9 -9H9L7 0H-7Z", "#b8563a", S) + [-52, -18, 18, 52].map((r) => `<path d="M0 0Q-5 -6 0 -13Q5 -6 0 0Z" fill="#5aa860" stroke="${INK}" stroke-width="1.6" transform="translate(0 -8) rotate(${r})"/>`).join(""));
const fireplace = (f: number) => rect(-118, -10, 236, 60, 3, "#2c1a20", E) + stones + arch + fill(opening, "url(#soot)", T) + ellipse(0, 40, 50, 14, "#ff7a2a", 'opacity=".35"')
  + log(-14, 37, 66, -5) + log(20, 38, 56, 7) + fire(f) + log(2, 41, 78, 0) + range(9).map((i) => circle(-40 + i * 10, 44 - (i % 2) * 2, 2.4, (i + f) % 3 ? "#ff7a2a" : "#ffd070")).join("")
  // Funkengitter
  + line("M-46 46V28M46 46V28", INK, 6) + line("M-46 46V28M46 46V28", "#8a8494", 2.6) + circle(-46, 26, 4, GOLD, ink(2)) + circle(46, 26, 4, GOLD, ink(2)) + mantelpiece + onMantel;

const curtain = fill("M-88 -40H-34Q-36 -4 -62 14Q-66 28 -64 46H-88Z", "url(#velvet)", T) + line("M-78 -36Q-76 0 -80 42M-66 -36Q-64 -4 -73 20M-52 -36Q-54 -8 -68 8", "#4a1c30", 3, 'opacity=".6"') + line("M-72 -36Q-70 0 -75 40M-46 -36Q-48 -14 -62 4", "#e08aa0", 1.8, 'opacity=".55"') + line("M-88 15Q-74 20 -60 13", INK, 7) + line("M-88 15Q-74 20 -60 13", GOLD, 3.4);
const nightWindow = rect(-70, -38, 140, 78, 4, "url(#wood)", E) + rect(-61, -32, 122, 64, 2, "url(#sky)", ink(2.5)) + `<clipPath id="pane"><rect x="-60" y="-31" width="120" height="62"/></clipPath><g clip-path="url(#pane)">`
  + circle(28, -12, 22, "#fff0c8", 'opacity=".14"') + circle(28, -12, 12, "#fff3cf") + circle(24, -15, 2.4, "#e0cfa0") + circle(32, -9, 3, "#e0cfa0") + circle(30, -18, 1.6, "#e0cfa0")
  + range(12).map((i) => circle(f1(-40 + i * 4.6 + bit(i) * 4), f1(-28 + bit(i * 3 + 40) * 30), i % 4 ? 1 : 1.8, "#e6ecff")).join("")
  + fill("M-60 18Q-34 2 -8 14Q22 0 60 16V32H-60Z", "#26305e") + fill("M-60 26Q-20 12 14 24Q40 16 60 24V32H-60Z", "#1a2146") + at(-12, 20, rect(-9, -8, 18, 12, 0, "#121736") + fill("M-12 -7L0 -16L12 -7Z", "#121736") + rect(-5, -4, 4, 5, 0, "#ffc860") + rect(2, -4, 4, 5, 0, "#ffc860"))
  + fill("M-60 -31H-30L-52 32H-60Z", "#fff", 'opacity=".07"') + "</g>" + line("M0 -32V32M-61 -2H61", INK, 8) + line("M0 -32V32M-61 -2H61", "#a8704a", 4.4) + curtain + `<g transform="scale(-1 1)">${curtain}</g>`
  + rect(-60, 34, 120, 9, 3, "url(#wood)", T) + at(-22, 34, fill("M-8 -9H8L6 0H-6Z", "#357f88", S) + fill("M-5 -9Q-7 -24 0 -24Q7 -24 5 -9Z", "#5aa860", S) + line("M-1.5 -20V-12M2 -18V-12", "#c8f0b8", 1.4) + circle(0, -25, 2.6, "#ff7ab0", ink(1.5)))
  + line("M-98 -41H98", INK, 8) + line("M-98 -41H98", GOLD, 3.8) + circle(-99, -41, 4, GOLD, ink(2)) + circle(99, -41, 4, GOLD, ink(2));

// ── Küche ──

const knob = (x: number, y: number, r = 0) => circle(x, y, 5.4, "url(#metal)", ink(2)) + at(x, y, line("M0 -1V-4", "#2a2f45", 1.8), r);
const cabinet = (x: number, w: number, c: string) => rect(x, 6, w, 42, 2, c, T) + rect(x + 6, 12, w - 12, 29, 2, shade(c, 0.86), ink(1.8)) + line(`M${x + 8} 14H${x + w - 8}`, shade(c, 1.35), 1.8, 'opacity=".7"') + circle(x + w / 2, 18, 2.8, GOLD, ink(1.6));
const worktop = (x: number, w: number) => rect(x, -4, w, 11, 3, "url(#wood)", T) + line(`M${x + 5} -1H${x + w - 6}`, "#e8b888", 1.8, 'opacity=".8"');
const potOn = (x: number, c: string, lift: number, dots: boolean) => at(x, 0, range(5).map((i) => ellipse(-16 + i * 8, -7, 2.4, 3.4, "#6ab8ff")).join("") + line("M-27 -22H-35M27 -22H35", INK, 8) + line("M-28 -22H-34M28 -22H34", "#c5cde0", 3.4)
  + fill("M-26 -30H26V-14Q26 -9 20 -9H-20Q-26 -9 -26 -14Z", c, T) + (dots ? range(9).map((i) => circle(-20 + i * 5, i % 2 ? -14 : -22, 1.9, "#fff")).join("") : line("M-22 -18H22", "#fff", 2.4, 'opacity=".75"')) + line("M-21 -26V-15", "#fff", 2.6, 'opacity=".5"')
  + at(0, -lift, fill("M-28 -29Q-22 -39 0 -39Q22 -39 28 -29Z", shade(c, 1.15), T) + line("M-18 -33Q-10 -36 0 -36", "#fff", 2, 'opacity=".6"') + circle(0, -41, 3.6, "#2a2f45", ink(1.6))));
const ovenLight = ["#ff9a3c", "#ffa84a", "#ff9434", "#ffb055"];
const stove = (f: number) => cabinet(-147, 40, "#4f8792") + worktop(-149, 44) + cabinet(107, 40, "#4f8792") + worktop(105, 44)
  // Gewürze links, Brett mit Brot rechts
  + [["#d8433f", 0], ["#e8a83c", 1], ["#5aa860", 2]].map(([c, i]) => at(-139 + +i * 12, -5, rect(-4.5, -13, 9, 13, 2, String(c), ink(2)) + rect(-4, -17, 8, 5, 1.5, "#dfe5f5", ink(1.8)) + rect(-3, -9, 6, 4, 0.5, "#fff4dc"))).join("")
  + at(127, -5, rect(-19, -3, 38, 4, 1.5, "#d8a064", ink(2)) + fill("M-14 -3Q-17 -15 0 -15Q17 -15 14 -3Z", "#c07a38", S) + line("M-7 -13L-4 -7M1 -14L4 -8M8 -12L10 -7", "#f0c080", 2))
  + rect(-104, 0, 208, 52, 5, "url(#enamel)", E) + line("M-98 8V40", "#fff", 3, 'opacity=".7"') + rect(-100, 2, 200, 13, 3, "#d5deea", ink(2)) + [-88, -70, 70, 88].map((x, i) => knob(x, 8.5, [0, 70, -40, 20][i])).join("") + rect(-22, 4, 44, 9, 2, "#141a2c", ink(1.8)) + `<text x="0" y="11.4" font-family="Consolas,monospace" font-weight="700" font-size="8.5" text-anchor="middle" fill="#5ff5e2">12:00</text>`
  + rect(-64, 18, 128, 32, 5, "#2a2f45", T) + rect(-55, 24, 110, 22, 3, ovenLight[f], ink(2)) + rect(-55, 24, 110, 22, 3, "url(#heat)") + fill("M-24 42Q-26 29 0 29Q26 29 24 42Z", "#a85a28", ink(2)) + line("M-14 34Q-6 31 4 32", "#ffd098", 2) + line("M-52 42H52", "#5a3420", 2) + fill("M-50 25H-34L-44 45H-54Z", "#fff", 'opacity=".22"')
  + line("M-58 20H58", INK, 6) + line("M-58 20H58", "#e8eefa", 2.8)
  // Geschirrtuch am Griff
  + fill("M66 20H92V44Q79 47 66 44Z", "#fff4e8", S) + line("M71 22V44M87 22V44", "#d8433f", 2.4) + line("M67 36H91", "#d8433f", 2.4) + rect(-110, -8, 220, 9, 3, "#39435c", T) + line("M-104 -6H100", "#9aa8c4", 1.8)
  + potOn(-48, "#d0463c", f === 1 ? 3 : 0, true) + potOn(46, "#2f8f98", f === 3 ? 3 : 0, false);

const plate = (x: number, c: string) => ellipse(x, -18, 4.5, 12.5, c, S) + ellipse(x + 0.8, -18, 1.8, 8, "none", 'stroke="#5b8fd0" stroke-width="1.4"');
const sink = (f: number) => cabinet(-147, 78, "#4f8792") + cabinet(69, 78, "#4f8792") + worktop(-149, 298)
  // Spülstein aus Keramik
  + fill("M-68 -5H68V38Q68 46 58 46H-58Q-68 46 -68 38Z", "url(#china)", E) + fill("M-58 0H58V9Q58 21 44 21H-44Q-58 21 -58 9Z", "#1c2a3c", S) + fill("M-55 9H55Q54 18.5 43 18.5H-43Q-54 18.5 -55 9Z", "#3f8fb8") + ellipse(-10, 11, 24, 2, "#bfeaff", 'opacity=".5"') + [[-34, 10, 5], [-26, 8, 6.5], [-17, 10, 4.5], [-42, 11, 3.5]].map(([x, y, r]) => circle(x, y, r, "#f2fbff", 'stroke="#8ac0dc" stroke-width="1.2"')).join("") + line("M-60 28V38", "#fff", 3.4) + line("M-22 34H22", "#5b8fd0", 2, 'opacity=".6"') + circle(0, 34, 3.4, "#5b8fd0")
  // Hahn: Der Auslauf endet dort, wo die Tropfen fallen
  + line("M0 -4V-24Q0 -39 15 -39Q30 -39 30 -27", INK, 13) + line("M0 -4V-24Q0 -39 15 -39Q30 -39 30 -27", "#a8b4cc", 7.5) + line("M-1.8 -6V-24Q-1.8 -37 12 -40.5", "#fff", 2.2, 'opacity=".9"') + rect(24, -28, 12, 5, 2, "#dfe5f5", ink(2)) + rect(-9, -8, 18, 6, 2.5, "url(#metal)", ink(2))
  + [[-18, "#d8433f"], [18, "#3b78dd"]].map(([x, c]) => line(`M${x} -5V-12`, INK, 6) + line(`M${x} -5V-12`, "#c5cde0", 2.6) + line(`M${+x - 6} -14H${+x + 6}`, INK, 6.5) + line(`M${+x - 6} -14H${+x + 6}`, String(c), 3)).join("")
  + (f ? fill(`M30 ${[-22, -8, 4][f - 1]}q-4.5 7 0 9.5q4.5 -2.5 0 -9.5Z`, "#a8e4ff", ink(1.4)) : "")
  // Abtropfgestell, Spüli und Schwamm
  + [-134, -124, -114, -104].map((x, i) => plate(x, i % 2 ? "#dbe4f4" : "#fff")).join("") + line("M-143 -6H-94M-139 -6V-13M-129 -6V-13M-119 -6V-13M-109 -6V-13M-99 -6V-13", INK, 5) + line("M-143 -6H-94M-139 -6V-13M-129 -6V-13M-119 -6V-13M-109 -6V-13M-99 -6V-13", "#c5cde0", 2)
  + at(88, -5, fill("M-7 0V-15Q-7 -20 -3 -20H3Q7 -20 7 -15V0Z", "#5fc86a", S) + rect(-3, -27, 6, 8, 1.5, "#fff", ink(1.8)) + rect(-4.5, -13, 9, 7, 1, "#fff4a8")) + at(114, -5, rect(-12, -9, 24, 9, 2.5, "#ffd04a", S) + rect(-12, -9, 24, 3.4, 1.5, "#4a9a64") + circle(-4, -3, 1.2, "#c99a20") + circle(5, -2.6, 1.4, "#c99a20"));

// ── Keller ──

const LED = ["#5ff5e2", "#7a9cff", "#ffcf5a", "#7aea8a"];
/** Ein Einschub, 70 breit und 17 hoch. Ein Licht blinkt nicht im Takt, sondern jedes für sich */
const units: ((f: number, k: number) => string)[] = [
  // Festplatten
  (f, k) => range(6).map((i) => rect(-32 + i * 8.6, -5.5, 7, 11, 1, "#39436a", ink(1.2)) + circle(-28.5 + i * 8.6, 2.8, 1.5, (i * 3 + k + f) % 4 ? LED[3] : "#24304a")).join("") + rect(22, -4, 9, 8, 1, "#0c1020") + circle(26.5, 0, 2, LED[(k + (f >> 1)) % 2]),
  // Netzwerk: bunte Kabel stecken in den Buchsen
  (f, k) => range(8).map((i) => rect(-32 + i * 8, -5, 6, 5, 0.8, "#0a0d1a") + circle(-29 + i * 8, 4, 1.4, (i * 5 + f * 3 + k) % 3 ? LED[0] : "#24434a")).join("") + line("M-29 -2Q-24 8 -13 -2M-5 -2Q4 9 19 -2", INK, 4) + line("M-29 -2Q-24 8 -13 -2", "#ff7a5c", 2) + line("M-5 -2Q4 9 19 -2", "#ffcf5a", 2),
  // Lüfter
  (f) => [-20, 6].map((x) => circle(x, 0, 7, "#0c1020", ink(1.5)) + at(x, 0, range(3).map((i) => `<path d="M0 0Q5 -1 5.5 -4.5Q1 -6 0 0Z" fill="#8a96bc" transform="rotate(${i * 120})"/>`).join("") + circle(0, 0, 1.6, "#c5cde0"), f * 30)).join("") + line("M20 -4H31M20 0H31M20 4H31", "#0c1020", 2.2),
  // Anzeige mit Ausschlag
  (f, k) => rect(-32, -6, 40, 12, 1.5, "#06242a", ink(1.4)) + line(`M-29 1${range(7).map((i) => `L${-24 + i * 5} ${f1(Math.sin((f * Math.PI) / 2 + i * 1.7 + k) * 4)}`).join("")}`, LED[0], 1.6) + range(4).map((i) => circle(15 + i * 5, -2, 1.7, (i + f + k) % 4 ? LED[1] : "#28305a")).join("") + rect(13, 2, 18, 3, 1, "#39436a"),
];
const ORDER = [[1, 0, 3, 2], [3, 1, 2, 0], [0, 2, 1, 3]];
const rack = (f: number) => line("M-92 -44V-32M0 -44V-32M92 -44V-32", INK, 20) + [-92, 0, 92].map((x, k) => at(x, 0,
  line("M-50 -44Q-46 -20 -46 0T-48 46", INK, 8) + line("M-50 -44Q-46 -20 -46 0T-48 46", ["#ff7a5c", "#8b5cf6", "#2dd4bf"][k], 3.6)
  + rect(-41, -43, 82, 90, 5, "url(#case)", E) + line("M-37 -38V42", "#8f9ccc", 1.8, 'opacity=".6"') + rect(-36, -38, 72, 82, 2, "#0b0e1c")
  + ORDER[k].map((u, r) => at(0, -29 + r * 19.5, rect(-35, -8.5, 70, 17, 2, "url(#unit)", ink(1.5)) + line("M-33 -7H33", "#7682b0", 1.2, 'opacity=".8"') + units[u](f, k * 2 + r))).join("")
  + fill("M10 -38H26L-2 44H-18Z", "#b8c8ff", 'opacity=".07"'))).join("")
  // Klebezettel am mittleren Schrank
  + at(27, 36, rect(-8, -7, 16, 14, 1, "#ffe45c", ink(1.6)) + line("M-5 -3H5M-5 1H3", "#6a5a10", 1.5), -7);

const breaker = (i: number, off: boolean) => at(-76 + i * 25, 0, rect(-9.5, -21, 19, 32, 2.5, "url(#plastic)", S) + rect(-5, -14, 10, 17, 2, "#c5cde0", ink(1.6)) + rect(-4, off ? -5 : -13, 8, 7, 1.5, off ? "#ff3d4f" : "#2b3152", ink(1.4)) + rect(-6, 6, 12, 2.6, 0.5, "#8a94b0") + circle(0, 18, 6, off ? "#ff3d4f" : "#5fe08a", 'opacity=".25"') + circle(0, 18, 3.2, off ? "#ff3d4f" : "#5fe08a", ink(1.4)));
/** Sicherungskasten im LAN-Keller: Eine Sicherung ist rausgeflogen */
const fuses = (f: number) => range(5).map((i) => line(`M${-60 + i * 30} -46V-34`, INK, 9) + line(`M${-60 + i * 30} -46V-34`, ["#ff7a5c", "#5b9bff", "#ffcf5a", "#7aea8a", "#8b5cf6"][i], 4.4)).join("") + rect(-104, -39, 208, 80, 6, "url(#box)", E) + line("M-98 -34H96", "#fff", 2.2, 'opacity=".55"')
  + rect(-94, -30, 188, 61, 3, "#1b2140", S) + line("M-90 -6H90", "#59637f", 5) + range(7).map((i) => breaker(i, i === 4 && f > 0)).join("") + [[-99, -34], [99, -34], [-99, 36], [99, 36]].map(([x, y]) => circle(x, y, 2, "#dfe5f5", ink(1.2))).join("")
  // Aufgeklappte Tür mit Warnzeichen
  + fill("M-106 -37L-142 -43V44L-106 39Z", "#7c88aa", T) + fill("M-124 -16L-112 5H-136Z", "#ffcf3c", S) + fill("M-122 -11L-128 -1H-124L-126 4L-119 -4H-123Z", INK)
  + at(128, -16, rect(-18, -17, 35, 34, 1.5, "#ffe45c", S) + rect(-10, -20, 19, 7, 1, "#fff", 'opacity=".65"') + line("M-12 -7H11M-12 -1H8M-12 5H10", "#6a5a10", 2.2), 5);

// ── Schreinerei ──

/** Werkzeugwand der Schreinerei */
const steel = (d: string) => fill(d, "url(#metal)", S);
const handle = (x: number, y: number, h: number, c: string) => rect(x - 5.5, y, 11, h, 4, c, S) + line(`M${x - 2} ${y + 4}V${y + h - 5}`, "#fff", 2, 'opacity=".5"');
const TOOLS = rect(-146, -42, 292, 85, 4, "url(#wood)", E) + range(5).map((i) => line(`M-140 ${-32 + i * 16}H140`, "#4a2a1c", 1.6, 'opacity=".55"')).join("") + range(45).map((i) => circle(-134 + (i % 15) * 19.2, -34 + Math.floor(i / 15) * 34, 1.6, "#2c180f")).join("")
  // Fuchsschwanz mit Zähnen
  + steel(`M-138 -18L-78 -28L-74 -6${range(9).map((i) => `L${-78 - i * 6.6} ${f1(-2 - i * 0.3)}L${-81 - i * 6.6} ${f1(-7 - i * 0.6)}`).join("")}Z`) + fill("M-80 -30L-56 -33Q-48 -20 -56 -4L-76 -4Z", "#c9553c", S) + fill("M-72 -24L-60 -25Q-57 -18 -61 -11L-71 -11Z", "#6a4030", ink(1.8))
  // Wasserwaage
  + rect(-136, 14, 80, 13, 2, "#ffc42e", S) + rect(-107, 16.5, 22, 8, 3, "#b8f07a", ink(1.6)) + circle(-96, 20.5, 2.6, "#fff")
  + handle(-22, -14, 46, "#d9a868") + steel("M-40 -33H-10Q-4 -33 -2 -24L-8 -16H-40Z") + line("M-36 -29H-14", "#fff", 2)
  + [[20, "#ffb13d", 24], [40, "#2dd4bf", 30], [60, "#ff5c6c", 20]].map(([x, c, h]) => steel(`M${+x - 2.5} ${-30}H${+x + 2.5}V${-30 + +h}H${+x - 2.5}Z`) + handle(+x, -8 + +h - 24, 24, String(c))).join("")
  // Maßband und Säge-Blatt
  + circle(106, -4, 27, "url(#metal)", S) + range(16).map((i) => `<path d="M0 -26L5 -32L6 -25Z" fill="#c5cde0" stroke="${INK}" stroke-width="1.6" transform="translate(106 -4) rotate(${i * 22.5})"/>`).join("") + circle(106, -4, 20, "none", 'stroke="#59637f" stroke-width="1.6"') + circle(106, -4, 7, "#d8433f", ink(2)) + circle(106, -4, 2.4, INK)
  + at(8, 29, rect(-12, -7, 24, 13, 3, "#ffd04a", S) + rect(11, 0, 22, 4, 0.5, "#fff4b8", ink(1.4)) + line("M16 1V3M21 1V3M26 1V3", INK, 1.2) + circle(-1, 0, 3.4, "#2b3152"));

// ── Wandflächen, in Grau: Die Farbe kommt je Raum dazu ──

const skirting = rect(0, 26, W, 20, 0, "#4a4a4a") + rect(0, 24, W, 5, 0, "#9c9c9c") + line(`M0 38H${W}`, "#303030", 2) + rect(0, -46, W, 7, 0, "#333") + rect(0, -39, W, 9, 0, "#000", 'opacity=".22"');
const damask = (x: number, y: number) => at(x, y, `<g opacity=".75">${fill("M0 -13Q8 -5 0 5Q-8 -5 0 -13Z", "#a2a2a2")}${fill("M-2 4Q-13 5 -11 -5Q-4 -4 -2 4ZM2 4Q13 5 11 -5Q4 -4 2 4Z", "#8f8f8f")}${circle(0, 9, 2.2, "#a2a2a2")}</g>`);
const paper = rect(0, -46, W, 92, 0, "#686868") + range(W / 40).map((i) => rect(i * 40, -46, 20, 92, 0, "#707070") + rect(i * 40 + 19, -46, 1.6, 92, 0, "#8a8a8a") + damask(i * 40 + 10, -14) + damask(i * 40 + 30, 10)).join("") + skirting;
const tiled = rect(0, -46, W, 92, 0, "#3a3a3a") + range(4).map((r) => range(W / 40).map((i) => { const x = i * 40 + (r % 2 ? 20 : 0), v = 104 + Math.floor(bit(r * 31 + i) * 26), c = "#" + v.toString(16).repeat(3); return [x, x - W].map((o) => rect(o + 1, -40 + r * 17, 38, 15, 2, c) + line(`M${o + 5} ${-37 + r * 17}H${o + 30}`, "#d0d0d0", 1.6, 'opacity=".5"')).join(""); }).join("")).join("") + skirting;
const brickwork = rect(0, -46, W, 92, 0, "#383838") + range(6).map((r) => range(W / 32).map((i) => { const x = i * 32 + (r % 2 ? 16 : 0), v = 84 + Math.floor(bit(r * 47 + i + 9) * 34), c = "#" + v.toString(16).repeat(3); return [x, x - W].map((o) => rect(o + 1, -40 + r * 11.4, 29.5, 9.6, 1.5, c) + line(`M${o + 4} ${f1(-38 + r * 11.4)}H${o + 24}`, "#a8a8a8", 1.2, 'opacity=".45"')).join(""); }).join("")).join("") + skirting;
const backdrop = (s: string) => sprite(s, [0, -46, W, 92], 1);

export const WALL_SPRITES = {
  wallpaper: backdrop(paper),
  wallTiles: backdrop(tiled),
  wallBricks: backdrop(brickwork),
  fireplace: anim(range(4).map(fireplace), WALL, 1, WOOD + radial("soot", 'cx=".5" cy="1" r="1"', [[0, "#5a2414"], [0.6, "#1c0e10"], [1, "#0a0608"]])),
  nightWindow: sprite(nightWindow, WALL, 1, WOOD + down("sky", "#111840", "#4a4a8c") + side("velvet", "#6a2840", "#a84862", "#7a3048")),
  stove: anim(range(4).map(stove), WALL, 1, WOOD + METAL + down("enamel", "#f4f8fc", "#a8b8c8") + radial("heat", 'cx=".5" cy=".9" r=".75"', [[0, "#5a180000"], [1, "#5a1800b0"]])),
  sink: anim(range(4).map(sink), WALL, 1, WOOD + METAL + down("china", "#ffffff", "#b4c4d8")),
  rack: anim(range(4).map(rack), WALL, 1, side("case", "#4a5684", "#2c3558", "#1a2040") + down("unit", "#39436c", "#1e2542")),
};
/** Nur im LAN-Keller und in der Schreinerei */
export const STORY_WALLS = {
  fuses: anim([fuses(0), fuses(1)], WALL, 1, down("box", "#a4b0cc", "#5a6486") + down("plastic", "#ffffff", "#c2cbe0")),
  toolWall: sprite(TOOLS, WALL, 1, WOOD + METAL),
};
