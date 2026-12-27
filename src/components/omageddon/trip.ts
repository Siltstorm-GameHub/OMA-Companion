// ============================================
// OMAgeddon — Szenario „Kaffeefahrt“: Gegner, Endgegner, Einrichtung
// ============================================
// Gegner sind rund 100 breit, 0/0 ist die Mitte. Rote Preisschilder = von RABATTO losgeschickt.

import { anim, blur, circle, ellipse, fill, GOLD, INK, ink, line, linear, mirror, radial, range, rect, sprite } from "./svg";

const E = ink(8), T = ink(5);
const wave = (f: number, n = 4) => Math.sin((f / n) * Math.PI * 2);
const both = (s: string) => s + mirror(s);
const BLUR = blur("g", 5);
const glowing = (d: string, c: string) => `<g opacity=".8" filter="url(#g)">${fill(d, c)}</g>` + fill(d, c);
const CHROME = linear("chrome", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#ffffff"], [0.35, "#b9c0d2"], [0.6, "#717a94"], [1, "#363c52"]]);
/** Preisschild mit Prozentzeichen */
const tag = (x: number, y: number, r: number) => `<g transform="translate(${x} ${y}) rotate(${r})">${fill("M-15 -9H9L18 0L9 9H-15Z", "#ff3d4f", ink(4))}${circle(9, 0, 2.6, "#fff")}<text x="-4" y="5" font-family="Arial Black,Arial" font-weight="900" font-size="13" text-anchor="middle" fill="#fff">%</text></g>`;

// ── Gegner ──

/** Heizdecke: flatternde Karodecke mit glühenden Drähten und Stecker */
function blanket(f: number): string {
  const a = wave(f) * 7, b = wave(f + 1) * 7;
  const body = `M-50 ${-34 + a}Q-24 ${-50 - a} 0 ${-38 + b}Q26 ${-26 + a} 50 ${-38 - b}Q58 0 ${50 + a * 0.5} ${34 + b}Q38 ${24 - b} 26 ${36 + a}Q12 ${46 - a} 0 ${34 - b}Q-14 ${24 + b} -26 ${36 - a}Q-40 ${46 + b} ${-52 - a * 0.5} ${32 - b}Q-58 0 -50 ${-34 + a}Z`;
  const eye = "M-34 -14L-10 -3L-13 7Q-28 9 -33 -2Z";
  const cord = `M48 24Q70 30 66 ${48 + a}T84 ${56 - a}`;
  return line(cord, INK, 11) + line(cord, "#f4e7d0", 4) + rect(78, 48 - a, 16, 14, 4, "#2a2f45", T) + line(`M94 ${52 - a}h7M94 ${58 - a}h7`, "#ffd98a", 3)
    + fill(body, "url(#wool)", E) + `<clipPath id="cl"><path d="${body}"/></clipPath><g clip-path="url(#cl)">`
    + range(4).map((i) => rect(-52 + i * 28, -56, 11, 120, 0, "#fff3d6", 'opacity=".28"') + rect(-64, -40 + i * 24, 130, 9, 0, "#5a0f24", 'opacity=".3"')).join("")
    + `<g opacity=".9" filter="url(#g)">${line(`M-60 ${22 + b}H-18Q-10 ${32 + b} 0 ${22 + b}T18 ${22 + b}H60M-60 -26H60`, "#ffb13d", 6)}</g>${line(`M-60 ${22 + b}H-18Q-10 ${32 + b} 0 ${22 + b}T18 ${22 + b}H60M-60 -26H60`, "#ffe08a", 2.5)}</g>`
    + glowing(eye, "#ffe45c") + mirror(glowing(eye, "#ffe45c")) + fill("M-18 11L-9 17L0 11L9 17L18 11Q14 25 0 25Q-14 25 -18 11Z", "#2b0612", ink(4)) + tag(-46, -36, -24);
}
const BLANKET_DEFS = BLUR + linear("wool", 'x1="0" y1="0" x2=".5" y2="1"', [[0, "#ff9a62"], [0.45, "#e0463c"], [1, "#7c1830"]]);

/** Rollkoffer von vorn, die Rollen drehen sich */
function suitcase(f: number): string {
  const s = [0, -3, 0, 2][f];
  const wheel = (x: number) => `<g transform="translate(${x} 45) rotate(${f * 45})">${circle(0, 0, 11, "#1a1d30", T)}${line("M-7 0H7M0 -7V7", "#8f98b8", 3)}</g>`;
  const eye = "M-28 -10L-8 -1L-10 9L-27 5Z";
  return both(line("M-15 -34V-66", INK, 12) + line("M-15 -34V-66", "#b9c0d2", 5)) + line("M-17 -67H17", INK, 17) + line("M-17 -67H17", "#3a4263", 8)
    + wheel(-26) + wheel(26)
    + `<g transform="translate(0 ${s})">${rect(-41, -38, 82, 78, 15, "url(#case)", E)}${range(4).map((i) => line(`M${-26 + i * 17} -31V33`, "#0a2f38", 4, 'opacity=".4"')).join("")}${line("M-33 -22Q-32 -31 -23 -31H10", "#d8fff8", 5, 'opacity=".8"')}`
    + `${both(rect(-41, -38, 14, 14, 5, "url(#chrome)", ink(4)) + rect(-41, 26, 14, 14, 5, "url(#chrome)", ink(4)))}${glowing(eye, "#ff5c4d")}${mirror(glowing(eye, "#ff5c4d"))}`
    + `${fill("M-24 15H24V27H-24Z", "#0c1a22", ink(4))}${line("M-20 21L-14 16L-8 26L-2 16L4 26L10 16L16 26L20 21", GOLD, 3.5)}</g>` + tag(34, -58 + s, 18);
}
const SUITCASE_DEFS = BLUR + CHROME + linear("case", 'x1="0" y1="0" x2=".5" y2="1"', [[0, "#5fe0d0"], [0.45, "#1f8f97"], [1, "#0c3e52"]]);

const BOW = both(fill("M0 -4Q-14 -30 -30 -24Q-38 -8 0 0Z", "url(#ribbon)", T)) + circle(0, -3, 8, "#ffd75e", ink(4));
/** Geschlossen sieht es fast wie Beute aus; nur ein Augenschlitz verrät es */
function gift(f: number): string {
  const r = [0, -3, 0, 3][f];
  return `<g transform="rotate(${r} 0 36)">${rect(-36, -14, 72, 52, 6, "url(#paper)", E)}${rect(-8, -14, 16, 52, 0, "url(#ribbon)", ink(4))}`
    + `${range(3).map((i) => circle(-25 + i * 4, -2 + i * 14, 3.4, "#fff", 'opacity=".6"') + circle(24 - i * 3, 2 + i * 13, 3.4, "#fff", 'opacity=".6"')).join("")}`
    + `${f === 2 ? both(line("M-28 -4L-14 0", "#ffe45c", 4)) : ""}${rect(-42, -30, 84, 19, 6, "url(#paper)", E)}${rect(-9, -30, 18, 19, 0, "url(#ribbon)", ink(4))}${line("M-34 -24H-14", "#fff", 4, 'opacity=".6"')}<g transform="translate(0 -30)">${BOW}</g></g>`;
}
function giftOpen(f: number): string {
  const up = [0, 5, 9, 5][f];
  const teeth = "M-34 -14L-26 0L-18 -14L-10 0L-2 -14L6 0L14 -14L22 0L34 -14Z";
  return rect(-36, -14, 72, 52, 6, "url(#paper)", E) + rect(-8, 6, 16, 32, 0, "url(#ribbon)", ink(4)) + fill(`M-36 -14L-32 ${-34 - up}H32L36 -14Q36 8 0 8Q-36 8 -36 -14Z`, "#3a0616", E)
    + fill("M-14 2Q0 -18 16 0Q24 22 8 24Q0 24 -4 8Z", "#ff6f8f", ink(4)) + fill(teeth, "#fff", ink(3)) + `<g transform="translate(0 ${-20 - up * 2}) rotate(180)">${fill(teeth, "#fff", ink(3))}</g>`
    + `<g transform="translate(0 ${-20 - up}) rotate(-9)">${rect(-42, -30, 84, 19, 6, "url(#paper)", E)}${rect(-9, -30, 18, 19, 0, "url(#ribbon)", ink(4))}<g transform="translate(0 -30)">${BOW}</g></g>`
    + `<g transform="translate(0 ${-24 - up})">${glowing("M-30 -8L-10 1L-12 9L-29 5Z", "#ffe45c")}${mirror(glowing("M-30 -8L-10 1L-12 9L-29 5Z", "#ffe45c"))}</g>`;
}
const GIFT_DEFS = BLUR + linear("paper", 'x1="0" y1="0" x2=".5" y2="1"', [[0, "#c79bff"], [0.5, "#7b3fd6"], [1, "#3a1780"]]) + linear("ribbon", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#fff0a8"], [0.5, "#ffc02e"], [1, "#b8700a"]]);

/** Reiseleiter: ein Megafon in Uniform, das Fähnchen geht hoch, wenn er ruft */
function guide(f: number, up: boolean): string {
  const s = [8, 0, -8, 0][f], w = wave(f) * 6;
  const leg = (x: number, k: number) => line(`M${x} 36L${x + k * 0.6} 54`, INK, 14) + line(`M${x} 36L${x + k * 0.6} 54`, "#26356e", 6) + ellipse(x + 3 + k * 0.6, 58, 13, 7, "#1a1d30", T);
  const hx = up ? 44 : 50, hy = up ? -24 : 14, top = up ? -92 : -48;
  return leg(-13, s) + leg(13, -s)
    + line(`M${hx} ${hy + 8}V${top}`, INK, 10) + line(`M${hx} ${hy + 8}V${top}`, "#e8c48a", 4) + fill(`M${hx} ${top}Q${hx + 20} ${top - 8 + w} ${hx + 44} ${top + 2}L${hx + 34} ${top + 16}L${hx + 44} ${top + 30}Q${hx + 20} ${top + 22 + w} ${hx} ${top + 30}Z`, "url(#flag)", T) + line(`M${hx + 8} ${top + 15}H${hx + 26}`, "#fff", 5)
    + fill("M-28 40Q-32 -2 0 -4Q32 -2 28 40Z", "url(#coat)", E) + line("M0 2V36", INK, 3) + both(circle(-6, 12, 3, GOLD) + circle(-6, 24, 3, GOLD)) + fill("M-7 0L0 16L7 0Z", "#ff3d4f", ink(3))
    + line(`M24 8L${hx} ${hy}`, INK, 14) + line(`M24 8L${hx} ${hy}`, "#3d56b8", 6) + circle(hx, hy, 9, "#fff", T) + line("M-24 8L-40 22", INK, 14) + line("M-24 8L-40 22", "#3d56b8", 6) + circle(-41, 24, 9, "#fff", T)
    + fill("M-32 -46Q-36 -4 0 -2Q36 -4 32 -46Q30 -56 0 -56Q-30 -56 -32 -46Z", "url(#head)", E) + both(fill("M-24 -34L-6 -26L-8 -17Q-22 -16 -25 -26Z", "#fff", ink(3)) + circle(-14, -24, 4, INK))
    + ellipse(0, -10, up ? 15 : 11, up ? 9 : 5, "#4a0f1c", ink(4)) + fill("M-36 -48Q-34 -74 0 -74Q34 -74 36 -48Q0 -58 -36 -48Z", "url(#coat)", E) + fill("M-34 -48Q0 -60 34 -48Q20 -38 0 -40Q-20 -38 -34 -48Z", "#10183a", T) + circle(0, -63, 6, GOLD, ink(3))
    + (up ? line(`M-46 ${-18 - f * 2}L-62 ${-24 - f * 3}M-46 -8H-64M-46 2L-62 8`, "#ffd75e", 5) : "");
}
const GUIDE_DEFS = linear("coat", 'x1="0" y1="0" x2=".6" y2="1"', [[0, "#6f8cff"], [0.5, "#2f49b0"], [1, "#141f5c"]]) + linear("flag", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#ff7a5c"], [1, "#e3203c"]]) + radial("head", 'cx=".4" cy=".3" r=".9"', [[0, "#fff6df"], [0.6, "#f0cfa0"], [1, "#a87848"]]);

// ── Endgegner ──

/** Der Vollautomat: Kaffeemaschine auf Beinen, zwei Düsen links und rechts, Bohnen im Kopf */
function barista(f: number, angry: boolean): string {
  const w = wave(f) * 6, drop = f * 9;
  const leg = (x: number, k: number) => line(`M${x} 78Q${x * 1.2} 94 ${x * 1.15 + k} 104`, INK, 25) + line(`M${x} 78Q${x * 1.2} 94 ${x * 1.15 + k} 104`, "#717a94", 12) + ellipse(x * 1.15 + k, 110, 25, 11, "#20253f", ink(7));
  const nozzle = line("M-94 -8Q-128 -10 -130 18", INK, 24) + line("M-94 -8Q-128 -10 -130 18", "#b9c0d2", 12) + fill("M-146 16H-114L-120 40H-140Z", "url(#chrome)", ink(7)) + ellipse(-130, 41, 9, 4, angry ? "#ffb13d" : "#e8f4ff");
  const eye = angry ? "M-52 -44L-12 -28L-15 -10Q-36 -4 -50 -20Z" : "M-52 -34Q-34 -48 -14 -34L-14 -16Q-34 -8 -52 -18Z", c = angry ? "#ff5230" : "#ffc04a";
  return leg(-52, w) + leg(52, -w) + both(nozzle)
    + fill("M-54 -96L-66 -142H66L54 -96Z", "url(#glass)", ink(9)) + range(11).map((i) => `<g transform="translate(${-46 + (i % 6) * 18 + (i > 5 ? 9 : 0)} ${-104 - Math.floor(i / 6) * 13 + (((i + f) % 4) - 1.5)}) rotate(${i * 47})">${ellipse(0, 0, 9, 6.5, "#5a2f16", ink(3))}${line("M-6 0Q0 3 6 0", "#2a1208", 2)}</g>`).join("") + rect(-72, -152, 144, 15, 7, "#2a2f45", ink(7)) + line("M-50 -132L-44 -106", "#fff", 6, 'opacity=".6"')
    + fill("M-98 78V-74Q-98 -98 -74 -98H74Q98 -98 98 -74V78Q98 88 88 88H-88Q-98 88 -98 78Z", "url(#shell)", ink(11)) + line("M-82 -66Q-82 -84 -64 -84H48", "#ffd9c0", 7, 'opacity=".85"') + line("M86 -56V64", "#ff9d7a", 4, 'opacity=".5"')
    + rect(-72, -66, 144, 66, 15, "#160a0c", ink(8)) + glowing(eye, c) + mirror(glowing(eye, c)) + both(circle(-30, -26, 6, "#2a0a08"))
    + rect(-58, 14, 116, 62, 9, "#0e0a10", ink(7)) + rect(-20, 10, 40, 16, 5, "url(#chrome)", ink(5)) + both(rect(-14, 24, 9, 9, 2, "#717a94", ink(3))) + both(line(`M-9.5 34V${44 + (drop % 12)}`, "#8a4a22", 5))
    + fill("M-22 48H22L17 72H-17Z", "#fff", ink(5)) + line("M22 53Q34 54 30 63Q26 68 19 66", "#fff", 5) + ellipse(0, 49, 20, 4.5, "#5a2f16") + both(circle(-44, 30, 6, angry ? "#ff4d5e" : "#6ee787", ink(3)) + circle(-44, 48, 6, GOLD, ink(3)))
    + `<g transform="translate(78 40) rotate(-12) scale(1.5)">${tag(0, 0, 0)}</g>`;
}
const BARISTA_DEFS = BLUR + CHROME + linear("shell", 'x1="0" y1="0" x2=".5" y2="1"', [[0, "#ff8a5c"], [0.4, "#c23428"], [1, "#4f0d1a"]]) + linear("glass", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#ffe9c888"], [0.5, "#c98f5a77"], [1, "#6b3a2099"]]);

/**
 * RABATTO: Verkaufsautomat im Goldanzug mit Fliege und Haarteil, Ware hinter Glas. burst = der Anzug ist geplatzt.
 */
function rabatto(f: number, burst: boolean): string {
  const w = wave(f) * 6, b = wave(f + 1) * 4;
  const leg = (x: number, k: number) => line(`M${x} 92L${x + k} 118`, INK, 32) + line(`M${x} 92L${x + k} 118`, burst ? "#717a94" : "#3a2a60", 18) + ellipse(x + 6 * Math.sign(x) + k, 126, 28, 12, "#1a1226", ink(7)) + ellipse(x + 2 * Math.sign(x) + k, 122, 12, 3, "#8d7ab8", 'opacity=".7"');
  const sleeve = burst ? "#b9c0d2" : "#e0a92e", cuff = "#fff";
  const arm = (x: number, y: number, hx: number, hy: number) => line(`M${x} ${y}Q${(x + hx) / 2 + (hx > 0 ? 16 : -16)} ${(y + hy) / 2 + 14} ${hx} ${hy}`, INK, 30) + line(`M${x} ${y}Q${(x + hx) / 2 + (hx > 0 ? 16 : -16)} ${(y + hy) / 2 + 14} ${hx} ${hy}`, sleeve, 17) + (burst ? "" : circle(hx, hy, 13, cuff, ink(5))) + circle(hx + (hx > 0 ? 9 : -9), hy - 6, 15, "#f7f3ff", ink(6));
  const goods = [["#e0463c", "#ffd75e"], ["#1f8f97", "#7ff0df"], ["#7b3fd6", "#ffc02e"]];
  const shelf = (y: number, k: number) => range(4).map((i) => { const c = goods[(i + k) % 3], x = -51 + i * 28, fall = burst && (i + k) % 3 === 0; return `<g transform="translate(${x} ${y + (fall ? 5 : 0)}) rotate(${fall ? 24 : 0})">${rect(0, 0, 19, 23, 3, c[0], ink(3))}${rect(3, 8, 13, 6, 1, c[1])}</g>`; }).join("") + line(`M-58 ${y + 27}H60`, "#c8d4f0", 4);
  const eye = burst ? "M-48 -92L-10 -76L-14 -60Q-34 -54 -46 -70Z" : "M-46 -84Q-30 -98 -12 -82L-14 -66Q-30 -58 -46 -68Z", c = burst ? "#ff5230" : "#ffe45c";
  const suit = burst
    // Fetzen am Rand, Federn und Funken
    ? fill("M-92 -28L-74 -14L-84 6L-66 22L-82 44L-62 58L-78 96H-92Z", "url(#gold)", ink(6)) + mirror(fill("M-92 -20L-70 -6L-86 18L-68 34L-80 60L-64 74L-76 96H-92Z", "url(#gold)", ink(6)))
      + line(`M84 -112Q${104 + b} -132 ${92 + b} -146T${112 - b} -166`, INK, 9) + line(`M84 -112Q${104 + b} -132 ${92 + b} -146T${112 - b} -166`, "#dfe6ff", 4) + fill(`M-104 -${120 + f * 3}l9 13h-8l7 14l-18 -17h9z`, "#fff27a", ink(3))
    : fill("M-92 -34L-62 -36L-22 98H-92Z", "url(#gold)", ink(7)) + mirror(fill("M-92 -34L-62 -36L-22 98H-92Z", "url(#gold)", ink(7))) + both(fill("M-74 -35L-50 -30L-38 18L-62 0L-52 -10Z", "#fff0b0", ink(5)) + circle(-34, 78, 6, "#fff0b0", ink(3)))
      + fill("M0 -28L-30 -42V-12Z", "#e3203c", ink(5)) + fill("M0 -28L30 -42V-12Z", "#e3203c", ink(5)) + circle(0, -28, 8, "#ff7a8c", ink(4));
  const hair = burst ? "" : fill("M-66 -122Q-70 -158 -22 -156Q22 -176 58 -148Q76 -138 66 -118Q40 -136 6 -130Q-34 -126 -66 -122Z", "url(#hair)", ink(8)) + line("M-46 -138Q-10 -152 36 -146", "#ffcf8a", 5, 'opacity=".7"');
  return leg(-44, w) + leg(44, -w) + arm(-86, -6, -132, 34 - b) + arm(86, -8, 128, burst ? -66 + b * 2 : -52 + b * 2)
    + rect(-92, -126, 184, 224, 24, "url(#case)", ink(11)) + line("M-76 -96Q-76 -112 -58 -112H40", "#f4e0ff", 7, 'opacity=".8"')
    + rect(-70, -106, 140, 62, 18, "#120a20", ink(8)) + glowing(eye, c) + mirror(glowing(eye, c)) + both(circle(-28, -74, 5, "#2a0a08"))
    + (burst ? line("M-30 -52L-18 -57L-6 -51L6 -57L18 -51L30 -56", "#ff5230", 6) : fill("M-30 -60Q0 -34 30 -60Q0 -50 -30 -60Z", "#fff", ink(3)))
    + rect(-64, -34, 128, 96, 9, "#1a1030", ink(8)) + shelf(-30, 0) + shelf(4, 1) + shelf(36, 2) + fill("M-58 -28H-24L-54 40H-58Z", "#fff", 'opacity=".14"') + (burst ? line("M20 -34L6 -6L24 10L4 34L18 62M6 -6L-26 6", "#dfe6ff", 4) : "")
    + rect(-34, 70, 68, 20, 6, "#120a20", ink(6)) + suit + hair + `<g transform="translate(${burst ? 136 : 138} ${(burst ? -92 : -80) + b * 2}) rotate(-14) scale(1.9)">${tag(0, 0, 0)}</g>`;
}
const RABATTO_DEFS = BLUR + linear("case", 'x1="0" y1="0" x2=".5" y2="1"', [[0, "#a477ff"], [0.45, "#5a2fb0"], [1, "#22104f"]]) + linear("gold", 'x1="0" y1="0" x2=".4" y2="1"', [[0, "#fff0a8"], [0.4, "#e0a92e"], [1, "#7d4c08"]]) + linear("hair", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#d98a3a"], [1, "#6e3512"]]);

/** Glücksrad: acht Felder, reihum Rollkoffer, Heizdecken, Geschenke, Trostpreis. Feld 0 liegt oben unter dem Zeiger. */
const WHEEL_COLORS = ["#1f8f97", "#e0463c", "#7b3fd6", "#e0a92e"];
const PRIZE_ICONS = [
  rect(-15, -9, 30, 25, 5, "#7ff0df", ink(4)) + line("M-7 -10V-19H7V-10", INK, 5) + line("M-6 -4V11M6 -4V11", INK, 3),
  rect(-17, -12, 34, 26, 4, "#ffd0c0", ink(4)) + line("M-11 -5H8V1H-9V7H11", "#e3203c", 4),
  rect(-15, -8, 30, 24, 3, "#c79bff", ink(4)) + line("M0 -8V16M-15 2H15", "#ffc02e", 5) + line("M0 -9Q-14 -20 -9 -8M0 -9Q14 -20 9 -8", "#ffc02e", 4),
  fill("M-18 -2H18Q16 17 0 17Q-16 17 -18 -2Z", "#fff", ink(4)) + ellipse(0, -2, 18, 6, "#ff9a3c", ink(4)) + line("M-6 -11Q-10 -16 -6 -21M6 -11Q2 -16 6 -21", "#fff", 3),
];
const wheel = circle(0, 0, 100, "#7d4c08", ink(9)) + range(8).map((i) => {
  const at = (a: number) => `${(Math.sin(a) * 88).toFixed(1)} ${(-Math.cos(a) * 88).toFixed(1)}`, a = (i * Math.PI) / 4;
  return fill(`M0 0L${at(a - Math.PI / 8)}A88 88 0 0 1 ${at(a + Math.PI / 8)}Z`, WHEEL_COLORS[i % 4], ink(4)) + `<g transform="rotate(${i * 45}) translate(0 -60)">${PRIZE_ICONS[i % 4]}</g>` + circle(+(Math.sin(a + Math.PI / 8) * 95).toFixed(1), +(-Math.cos(a + Math.PI / 8) * 95).toFixed(1), 5, "#fff3b0");
}).join("") + circle(0, 0, 17, "#fff0a8", ink(6)) + circle(0, 0, 6, "#e0a92e");
const pointer = fill("M-17 -122H17L0 -84Z", "#fff", ink(7)) + line("M-7 -115H7", "#ff3d4f", 5);

/** Ein Stück Vertrag mit Kleingedrucktem, 150 breit */
const PRINT_WORDS = ["Umtausch ausge-", "schlossen. Keine", "Rückfahrt ohne", "Kauf. Es gelten", "unsere Regeln."];
const smallPrint = (i: number) => rect(-76, -19, 152, 38, 0, "#fff6e4") + line("M-76 -19H76M-76 19H76", "#ff2d55", 5) + `<text x="0" y="6" font-family="Georgia,serif" font-weight="700" font-size="17" text-anchor="middle" fill="#2a1420">${PRINT_WORDS[i]}</text>`;

// ── Einrichtung ──

/** Bussitz von oben schräg, Lehne links (Fahrtrichtung rechts) */
const oneSeat = ellipse(4, 34, 56, 24, "#05060e", 'opacity=".5" filter="url(#g)"') + rect(-40, -38, 88, 74, 16, "url(#plush)", E)
  + `<g opacity=".75">${line("M-14 -22L-4 -10L-14 2M12 -26L22 -14L12 -2M-8 16L2 26M22 14L34 24", "#ffb13d", 5)}${line("M2 -28L-4 -20M28 4L20 12M-2 6L10 8", "#5ff0dc", 5)}</g>`
  + rect(-52, -46, 30, 90, 13, "url(#back)", E) + rect(-49, -28, 13, 54, 6, "#f4ead6", ink(4)) + line("M-30 -34V32", "#ff9db0", 4, 'opacity=".5"') + rect(-18, -46, 60, 11, 5, "#2a2f45", T) + rect(-18, 33, 60, 11, 5, "#2a2f45", T);
/** Doppelsitz: ein Hindernis ohne Lücke, in der etwas hängen bliebe */
const seat = [-52, 53].map((y) => `<g transform="translate(0 ${y})">${oneSeat}</g>`).join("");
/** Parkbank aus Latten, von schräg oben */
const bench = ellipse(0, 26, 92, 14, "#05060e", 'opacity=".5" filter="url(#g)"') + [-62, 62].map((x) => line(`M${x} 6V30`, INK, 16) + line(`M${x} 6V30`, "#4a5270", 8)).join("")
  + rect(-86, -34, 172, 15, 6, "url(#wood)", ink(7)) + rect(-86, -17, 172, 13, 6, "url(#wood)", ink(7)) + rect(-90, 0, 180, 20, 7, "url(#wood)", ink(7)) + line("M-78 5H70", "#ffd9a0", 3, 'opacity=".7"') + line("M-76 -29H40", "#ffd9a0", 3, 'opacity=".6"')
  + both(line("M-88 -20Q-98 -6 -88 8", INK, 13) + line("M-88 -20Q-98 -6 -88 8", "#6b7598", 6)) + [-62, 62].map((x) => circle(x, -26, 2.5, "#ffe9c0") + circle(x, -11, 2.5, "#ffe9c0")).join("");
/** Entchen auf dem Wasser, k = Blickrichtung */
const duck = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y.toFixed(1)}) scale(${k} 1)">${ellipse(0, 9, 21, 5, "#d8f6ff", 'opacity=".55"')}${fill("M-18 -4Q-10 0 -4 -4Q12 -6 15 2Q13 10 -2 10Q-15 9 -18 -4Z", "#ffd23f", ink(4))}${circle(10, -9, 8, "#ffd23f", ink(4))}${fill("M17 -10L25 -7L17 -4Z", "#ff8a2e", ink(2.5))}${circle(12, -11, 1.8, INK)}${line("M-9 3Q-3 6 3 2", "#e09a1a", 3)}</g>`;
/** Brunnen mit zwei Schalen */
const fountain = (f: number) => {
  const r = f * 7;
  return ellipse(0, 26, 134, 104, "#05060e", 'opacity=".5" filter="url(#g)"') + ellipse(0, 14, 122, 106, "url(#stone2)", E) + ellipse(0, 0, 122, 106, "url(#stone)", E) + range(12).map((i) => { const a = (i / 12) * Math.PI * 2; return line(`M${(Math.cos(a) * 101).toFixed()} ${(Math.sin(a) * 87).toFixed()}L${(Math.cos(a) * 118).toFixed()} ${(Math.sin(a) * 102).toFixed()}`, "#4a5270", 3, 'opacity=".7"'); }).join("")
    + ellipse(0, 0, 98, 83, "url(#water)", ink(7)) + [0, 1, 2].map((i) => { const k = ((i * 21 + r) % 63) / 63; return ellipse(0, 0, 34 + k * 60, 28 + k * 51, "none", `stroke="#d8f6ff" stroke-width="4" opacity="${(0.6 * (1 - k)).toFixed(2)}"`); }).join("")
    + line("M0 10V-54", INK, 30) + line("M0 10V-54", "#aab4d0", 18) + ellipse(0, -44, 46, 17, "url(#stone)", ink(7)) + ellipse(0, -48, 36, 11, "#8fe4ff")
    + both(line(`M-6 -88Q-34 -${96 - f} -38 -52`, "#c8f4ff", 6) + line(`M-40 -44Q-62 -${40 - f} -64 ${2 + f}`, "#c8f4ff", 6, 'opacity=".85"')) + line("M0 -52V-90", "#e8fbff", 8) + circle(0, -94 - f, 7, "#fff") + circle(-18, -80 + f * 3, 4, "#fff") + circle(20, -76 + f * 2, 4, "#fff")
    + duck(-68, 24 + wave(f) * 1.5, 1) + duck(56, 44 + wave(f + 1) * 1.5, -1) + duck(-14, 58 + wave(f + 2) * 1.5, 1);
};
/** Verkaufstisch mit Heizdecken, Töpfen und Preisschild */
const stall = ellipse(0, 40, 118, 18, "#05060e", 'opacity=".55" filter="url(#g)"') + rect(-108, -34, 216, 56, 10, "#fff4e4", E) + fill("M-110 8H110V40Q92 32 74 40T37 40T0 40T-37 40T-74 40T-110 40Z", "url(#cloth)", E)
  + `<g transform="translate(-66 -36)">${rect(-28, 10, 56, 15, 6, "#e0463c", ink(5))}${rect(-26, -3, 52, 15, 6, "#ffb13d", ink(5))}${rect(-27, -16, 54, 15, 6, "#e0463c", ink(5))}${line("M-18 -9H16M-18 17H16", "#ffe3a0", 3)}</g>`
  + `<g transform="translate(8 -30)">${rect(-24, -16, 48, 32, 8, "url(#chrome)", ink(6))}${ellipse(0, -17, 26, 8, "#dfe6ff", ink(5))}${circle(0, -27, 5, "#2a2f45", T)}${line("M-32 -6H-25M25 -6H32", INK, 8)}</g>`
  + `<g transform="translate(74 -30)">${rect(-20, -22, 40, 40, 5, "#7b3fd6", ink(6))}${line("M0 -22V18M-20 -2H20", "#ffc02e", 6)}</g>` + `<g transform="translate(-6 24) scale(1.5)">${tag(0, 0, -6)}</g>`;
/** Stehtisch mit Tischdecke, Tasse und Serviettenhalter */
const table = ellipse(0, 40, 48, 15, "#05060e", 'opacity=".55" filter="url(#g)"') + ellipse(0, 38, 26, 9, "url(#chrome)", T) + line("M0 36V0", INK, 18) + line("M0 36V0", "#9aa3bd", 8)
  + fill("M-50 -14Q-46 12 -36 8Q-26 18 -14 13Q0 22 14 13Q26 18 36 8Q46 12 50 -14Z", "url(#cloth)", E) + ellipse(0, -16, 50, 27, "#fff4e4", E) + `<clipPath id="tp"><ellipse cx="0" cy="-16" rx="46" ry="24"/></clipPath><g clip-path="url(#tp)" opacity=".55">${range(6).map((i) => line(`M${-60 + i * 22} -44V14`, "#e0463c", 8) + line(`M-54 ${-42 + i * 13}H54`, "#e0463c", 5)).join("")}</g>`
  + ellipse(-15, -14, 17, 8, "#fff", ink(4)) + fill("M-26 -28H-4L-7 -15Q-15 -10 -23 -15Z", "#fff", ink(4)) + ellipse(-15, -28, 11, 4, "#5a2f16", ink(3)) + rect(12, -38, 18, 22, 4, "url(#chrome)", ink(4)) + rect(15, -43, 12, 9, 1, "#fff", ink(3));
const PUDDLE = "M-96 6C-100 -40 -52 -66 -8 -60C30 -72 96 -52 97 -4C102 40 50 66 8 60C-36 72 -94 48 -96 6Z";

const cup = fill("M-22 -26H22L15 28Q0 34 -15 28Z", "#fff", E) + fill("M-20 -8H20L17 14H-17Z", "#e0463c") + rect(-27, -34, 54, 12, 5, "#3a2418", ink(6)) + line("M-14 -4L-11 10", "#ffb3a0", 4) + line("M-8 -42Q-14 -50 -8 -58M8 -42Q2 -50 8 -58", "#fff", 4, 'opacity=".7"');

export const TRIP_SPRITES = {
  blanket: anim(range(4).map(blanket), [-72, -66, 180, 140], 0.72, BLANKET_DEFS),
  suitcase: anim(range(4).map(suitcase), [-62, -86, 124, 150], 0.66, SUITCASE_DEFS),
  gift: anim(range(4).map(gift), [-60, -94, 120, 142], 0.66, GIFT_DEFS),
  giftOpen: anim(range(4).map(giftOpen), [-60, -94, 120, 142], 0.66, GIFT_DEFS),
  guide: anim(range(4).map((f) => guide(f, false)), [-76, -112, 184, 184], 0.6, GUIDE_DEFS),
  guideCall: anim(range(4).map((f) => guide(f, true)), [-76, -112, 184, 184], 0.6, GUIDE_DEFS),
  barista: anim(range(4).map((f) => barista(f, false)), [-160, -164, 320, 292], 0.86, BARISTA_DEFS),
  baristaAngry: anim(range(4).map((f) => barista(f, true)), [-160, -164, 320, 292], 0.86, BARISTA_DEFS),
  seat: sprite(seat, [-70, -112, 140, 234], 1, BLUR + linear("plush", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#7a4fc0"], [1, "#2c1a66"]]) + linear("back", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#4a2f92"], [1, "#8a5ad6"]])),
  bench: sprite(bench, [-106, -50, 212, 98], 1, BLUR + linear("wood", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#c98544"], [1, "#6e3d1a"]])),
  fountain: anim(range(4).map(fountain), [-150, -118, 300, 262], 1, BLUR + radial("water", 'cx=".5" cy=".4" r=".7"', [[0, "#5fc8ea"], [0.6, "#2377a8"], [1, "#123f70"]]) + linear("stone", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#c8d0e4"], [1, "#76809f"]]) + linear("stone2", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#76809f"], [1, "#353c58"]])),
  stall: sprite(stall, [-128, -78, 256, 144], 1, BLUR + CHROME + linear("cloth", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#8a5ad6"], [1, "#3a1780"]])),
  rabatto: anim(range(4).map((f) => rabatto(f, false)), [-180, -186, 360, 334], 0.86, RABATTO_DEFS),
  sellout: anim(range(4).map((f) => rabatto(f, true)), [-180, -186, 360, 334], 0.86, RABATTO_DEFS + CHROME),
  wheel: sprite(wheel, [-108, -108, 216, 216], 0.9),
  pointer: sprite(pointer, [-24, -130, 48, 54], 0.9),
  priceTag: sprite(`<g transform="scale(2)">${tag(0, 0, 0)}</g>`, [-38, -26, 82, 52], 0.62),
  print0: sprite(smallPrint(0), [-76, -23, 152, 46], 1),
  print1: sprite(smallPrint(1), [-76, -23, 152, 46], 1),
  print2: sprite(smallPrint(2), [-76, -23, 152, 46], 1),
  print3: sprite(smallPrint(3), [-76, -23, 152, 46], 1),
  print4: sprite(smallPrint(4), [-76, -23, 152, 46], 1),
  table: sprite(table, [-64, -60, 128, 124], 1, BLUR + CHROME + linear("cloth", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#e8745c"], [1, "#8a2430"]])),
  coffee: sprite(fill(PUDDLE, "url(#c)", 'stroke="#e8b27a" stroke-opacity=".5" stroke-width="3"') + line("M-66 -24Q-44 -46 -12 -44", "#ffe3c0", 5, 'opacity=".6"') + line("M20 42Q52 40 68 18", "#ffe3c0", 4, 'opacity=".4"') + circle(-30, 20, 7, "none", 'stroke="#ffd9ae" stroke-width="2.5" opacity=".6"') + circle(44, -22, 5, "none", 'stroke="#ffd9ae" stroke-width="2" opacity=".6"'),
    [-110, -80, 220, 160], 1, radial("c", 'cx=".45" cy=".4" r=".65"', [[0, "#a0602acc"], [0.7, "#6b3a1acc"], [1, "#3a1c0edd"]])),
  food4: sprite(cup, [-48, -64, 96, 106], 0.55, ""),
};
