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

// ── Einrichtung ──

/** Bussitz von oben schräg, Lehne links (Fahrtrichtung rechts) */
const seat = ellipse(4, 34, 56, 24, "#05060e", 'opacity=".5" filter="url(#g)"') + rect(-40, -38, 88, 74, 16, "url(#plush)", E)
  + `<g opacity=".75">${line("M-14 -22L-4 -10L-14 2M12 -26L22 -14L12 -2M-8 16L2 26M22 14L34 24", "#ffb13d", 5)}${line("M2 -28L-4 -20M28 4L20 12M-2 6L10 8", "#5ff0dc", 5)}</g>`
  + rect(-52, -46, 30, 90, 13, "url(#back)", E) + rect(-49, -28, 13, 54, 6, "#f4ead6", ink(4)) + line("M-30 -34V32", "#ff9db0", 4, 'opacity=".5"') + rect(-18, -46, 60, 11, 5, "#2a2f45", T) + rect(-18, 33, 60, 11, 5, "#2a2f45", T);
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
  seat: sprite(seat, [-70, -60, 140, 130], 1, BLUR + linear("plush", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#7a4fc0"], [1, "#2c1a66"]]) + linear("back", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#4a2f92"], [1, "#8a5ad6"]])),
  table: sprite(table, [-64, -60, 128, 124], 1, BLUR + CHROME + linear("cloth", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#e8745c"], [1, "#8a2430"]])),
  coffee: sprite(fill(PUDDLE, "url(#c)", 'stroke="#e8b27a" stroke-opacity=".5" stroke-width="3"') + line("M-66 -24Q-44 -46 -12 -44", "#ffe3c0", 5, 'opacity=".6"') + line("M20 42Q52 40 68 18", "#ffe3c0", 4, 'opacity=".4"') + circle(-30, 20, 7, "none", 'stroke="#ffd9ae" stroke-width="2.5" opacity=".6"') + circle(44, -22, 5, "none", 'stroke="#ffd9ae" stroke-width="2" opacity=".6"'),
    [-110, -80, 220, 160], 1, radial("c", 'cx=".45" cy=".4" r=".65"', [[0, "#a0602acc"], [0.7, "#6b3a1acc"], [1, "#3a1c0edd"]])),
  food4: sprite(cup, [-48, -64, 96, 106], 0.55, ""),
};
