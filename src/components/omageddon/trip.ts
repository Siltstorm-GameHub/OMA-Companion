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

/** Heizdecke: ein Karogespenst mit glühenden Drähten, das Kabel zieht es als Schwanz hinterher */
function blanket(f: number): string {
  const a = wave(f) * 5, b = wave(f + 1) * 5;
  const body = `M-46 ${38 + a}Q-52 -4 -44 -22Q-36 -58 0 -58Q36 -58 44 -22Q52 -4 46 ${38 - b}Q38 ${28 - b} 31 ${38 + b}Q23 ${48 + b} 15 ${36 - a}Q8 ${28 - a} 0 ${40 + a}Q-8 ${50 + a} -16 ${37 + b}Q-23 ${28 + b} -31 ${40 - a}Q-39 ${48 - a} -46 ${38 + a}Z`;
  const paw = (y: number) => fill(`M-42 -8Q-60 ${-26 + y} -68 ${-10 + y}Q-72 ${6 + y} -56 ${10 + y}Q-48 14 -42 14Z`, "url(#wool)", E), cord = `M40 30Q66 34 64 ${48 + a}T84 ${54 - a}`;
  const wire = `M-60 ${20 + b}L-40 ${28 + b}L-24 ${18 + b}L-8 ${28 + b}L8 ${18 + b}L24 ${28 + b}L40 ${18 + b}L60 ${26 + b}`;
  return line(cord, INK, 11) + line(cord, "#f4e7d0", 4) + rect(78, 46 - a, 16, 14, 4, "#2a2f45", T) + line(`M94 ${50 - a}h7M94 ${56 - a}h7`, "#ffd98a", 3) + paw(a) + mirror(paw(-a))
    + fill(body, "url(#wool)", E) + `<clipPath id="cl"><path d="${body}"/></clipPath><g clip-path="url(#cl)">`
    + range(4).map((i) => rect(-46 + i * 27, -62, 10, 120, 0, "#fff3d6", 'opacity=".34"') + rect(-64, -48 + i * 25, 130, 9, 0, "#5a0f24", 'opacity=".34"')).join("")
    + `<g opacity=".9" filter="url(#g)">${line(wire, "#ffb13d", 7)}</g>${line(wire, "#ffe9a0", 3)}</g>` + line("M-34 -28Q-28 -48 -8 -50", "#ffe0c4", 5, 'opacity=".8"')
    + both(ellipse(-16, -20, 12, 15, "#2b0612", ink(3)) + `<g opacity=".9" filter="url(#g)">${circle(-14, -17, 5, "#ffe45c")}</g>` + circle(-14, -17, 4.5, "#fff3a0")) + ellipse(0, 6 + a * 0.3, 9, 8 + b * 0.5, "#2b0612", ink(3));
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
/** Der Springteufel aus dem Geschenk, wippt auf seiner Feder */
function jack(f: number): string {
  const s = [0, 7, 0, -7][f], up = [0, 5, 9, 5][f], coil = range(5).map((i) => [s * (i + 1) * 0.22, -16 - i * (8.5 + up * 0.2)] as const);
  const top = -80 - up, x = s * 1.5;
  return rect(-36, -14, 72, 52, 6, "url(#paper)", E) + rect(-8, -14, 16, 52, 0, "url(#ribbon)", ink(4)) + fill("M-34 -14H34L26 -5H-26Z", "#1a0b33")
    + coil.map(([cx, cy]) => ellipse(cx, cy, 16, 6, "none", `stroke="${INK}" stroke-width="10"`) + ellipse(cx, cy, 16, 6, "none", 'stroke="#dfe5f5" stroke-width="4"')).join("")
    + `<g transform="translate(${x} ${top}) rotate(${s})">${both(fill("M-24 -14Q-46 -34 -50 -8Q-40 -14 -28 2Z", "#ff3d4f", T) + circle(-50, -6, 6, "#ffd75e", ink(3)))}${circle(0, 0, 30, "url(#clown)", E)}${both(fill("M-22 -12L-5 -6L-8 3Q-19 4 -22 -12Z", "#fff", ink(3)) + circle(-12, -3, 3.4, INK))}${fill("M-19 9Q0 17 19 9Q14 25 0 25Q-14 25 -19 9Z", "#43101a", ink(4))}${fill("M-12 11L-7 18L-2 13ZM2 13L7 18L12 11Z", "#fff")}${circle(0, 3, 6, "#ff3d4f", ink(3))}${line("M-18 -20Q-8 -27 4 -26", "#f2ffe0", 4, 'opacity=".8"')}</g>`
    + `<g transform="translate(50 ${-30 - up}) rotate(52)">${rect(-38, -9, 76, 18, 5, "url(#paper)", T)}${rect(-8, -9, 16, 18, 0, "url(#ribbon)", ink(3))}</g>`;
}
const GIFT_DEFS = BLUR + linear("paper", 'x1="0" y1="0" x2=".5" y2="1"', [[0, "#c79bff"], [0.5, "#7b3fd6"], [1, "#3a1780"]]) + linear("ribbon", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#fff0a8"], [0.5, "#ffc02e"], [1, "#b8700a"]]) + radial("clown", 'cx=".36" cy=".25" r=".9"', [[0, "#d8ffb0"], [0.5, "#6fce3f"], [1, "#1f6a2a"]]);

/** Reiseleiter: ein Regenschirm mit Wimpel. Zusammengeklappt hüpft er auf dem Griff, zum Rufen spannt er sich auf. */
function guide(f: number, up: boolean): string {
  const w = wave(f) * 5, tip = up ? -84 : -78, face = up ? -47 : -20;
  const stick = "M0 -10V46Q0 60 13 60Q24 60 24 49", flag = `M2 ${tip - 26}Q18 ${tip - 32 + w} 34 ${tip - 24}L28 ${tip - 16}L34 ${tip - 7}Q18 ${tip - 14 + w} 2 ${tip - 8}Z`;
  const eyes = both(fill("M-22 -8L-4 0L-6 9Q-19 10 -22 -8Z", "#fff", ink(3)) + circle(-12, 1, 3.4, INK));
  const canopy = up
    ? fill("M-72 -18Q-66 -80 0 -82Q66 -80 72 -18Q59 -32 44 -20Q30 -32 15 -20Q0 -32 -15 -20Q-30 -32 -44 -20Q-59 -32 -72 -18Z", "url(#coat)", E)
      + both(fill("M-44 -20Q-44 -58 0 -82Q-20 -60 -15 -20Q-30 -32 -44 -20Z", "#ffd04a", ink(3))) + line("M-58 -38Q-48 -64 -24 -72", "#e4ebff", 5, 'opacity=".8"')
    : fill("M0 -78Q38 -40 44 20Q32 10 22 24Q11 14 0 27Q-11 14 -22 24Q-32 10 -44 20Q-38 -40 0 -78Z", "url(#coat)", E)
      + both(fill("M0 -78Q-22 -40 -22 24Q-32 10 -44 20Q-38 -40 0 -78Z", "#ffd04a", ink(3))) + line("M-14 -34Q-20 -14 -23 4", "#fff6d0", 4, 'opacity=".9"') + rect(-44, 4, 88, 9, 4, "#e3203c", ink(4));
  return line(stick, INK, 17) + line(stick, "#c98544", 8) + line("M-1 0V44", "#f0c48a", 2.5) + line(`M0 ${tip + 4}V${tip - 28}`, INK, 9) + line(`M0 ${tip + 4}V${tip - 28}`, "#e8c48a", 3.5) + fill(flag, "url(#flag)", T)
    + `<g transform="rotate(${up ? w * 0.6 : 0})">${canopy}<g transform="translate(0 ${face}) scale(${up ? 1.2 : 1.45})">${eyes}${up ? ellipse(0, 16, 11, 7, "#4a0f1c", ink(4)) : line("M-8 13Q0 9 8 13", INK, 4.5)}</g></g>`
    + (up ? both(line(`M-78 ${-52 - f * 2}L-92 ${-60 - f * 3}M-82 -36H-98`, "#ffd75e", 5)) : "");
}
const GUIDE_DEFS = linear("coat", 'x1="0" y1="0" x2=".6" y2="1"', [[0, "#7f9bff"], [0.5, "#2f49b0"], [1, "#141f5c"]]) + linear("flag", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#ff7a5c"], [1, "#e3203c"]]);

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
const PRINT_WORDS = ["Kein Umtausch.", "Keine Rückfahrt.", "Keine Widerrede.", "Kein Kassenbon.", "Kein Entkommen."];
const smallPrint = (i: number) => rect(-76, -19, 152, 38, 0, "#fff6e4") + line("M-76 -19H76M-76 19H76", "#ff2d55", 5) + `<text x="0" y="5" font-family="Georgia,serif" font-weight="700" font-size="15" text-anchor="middle" fill="#2a1420">${PRINT_WORDS[i]}</text>`;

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
  jack: anim(range(4).map(jack), [-90, -132, 180, 176], 0.72, GIFT_DEFS),
  guide: anim(range(4).map((f) => guide(f, false)), [-104, -120, 208, 190], 0.6, GUIDE_DEFS),
  guideCall: anim(range(4).map((f) => guide(f, true)), [-104, -120, 208, 190], 0.6, GUIDE_DEFS),
  seat: sprite(seat, [-70, -112, 140, 234], 1, BLUR + linear("plush", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#7a4fc0"], [1, "#2c1a66"]]) + linear("back", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#4a2f92"], [1, "#8a5ad6"]])),
  bench: sprite(bench, [-106, -50, 212, 98], 1, BLUR + linear("wood", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#c98544"], [1, "#6e3d1a"]])),
  fountain: anim(range(4).map(fountain), [-150, -118, 300, 262], 1, BLUR + radial("water", 'cx=".5" cy=".4" r=".7"', [[0, "#5fc8ea"], [0.6, "#2377a8"], [1, "#123f70"]]) + linear("stone", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#c8d0e4"], [1, "#76809f"]]) + linear("stone2", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#76809f"], [1, "#353c58"]])),
  stall: sprite(stall, [-128, -78, 256, 144], 1, BLUR + CHROME + linear("cloth", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#8a5ad6"], [1, "#3a1780"]])),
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
