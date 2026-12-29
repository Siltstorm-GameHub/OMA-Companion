// ============================================
// OMAgeddon — Szenario „Das Haus spielt verrückt“: Geräte, Endgegner, Einrichtung
// ============================================
// Gegner sind rund 100 breit, 0/0 ist die Mitte. Türkises Licht = ALLY hat das Gerät übernommen.

import { anim, blur, circle, ellipse, fill, GOLD, INK, ink, line, linear, mirror, radial, range, rect, sprite } from "./svg";

const E = ink(8), T = ink(5);
const wave = (f: number, n = 4) => Math.sin((f / n) * Math.PI * 2);
const both = (s: string) => s + mirror(s);
const STEEL = linear("steel", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#f3f6ff"], [0.35, "#aab4cf"], [0.6, "#6d7796"], [1, "#363d57"]]);
const BLUR = blur("g", 5);
/** Böses LED-Auge mit Leuchten */
const led = (d: string, c = "#5ff5e2") => `<g opacity=".8" filter="url(#g)">${fill(d, c)}</g>` + fill(d, c);

// ── Gegner ──

function vacuum(f: number): string {
  const brush = (x: number) => `<g transform="translate(${x} 30) rotate(${f * 30 * Math.sign(x)})">${range(3).map((i) => `<g transform="rotate(${i * 60})">${line("M-20 0H20", INK, 9)}${line("M-19 0H19", "#ffd75e", 4)}</g>`).join("")}</g>`;
  const teeth = "M-30 26L-22 36L-14 26L-6 36L2 26L10 36L18 26L26 36L32 26V22H-32V26Z";
  return brush(-42) + brush(42)
    + ellipse(0, 6, 58, 42, "#12152a", E) + ellipse(0, -2, 56, 39, "url(#body)", E)
    + line("M-44 -16C-34 -32 -12 -38 8 -37", "#fff", 5, 'opacity=".7"') + ellipse(0, -16, 24, 13, "url(#lid)", T) + circle(0, -18, 5, "#5ff5e2")
    + fill("M-50 10Q0 40 50 10L46 24Q0 52 -46 24Z", "#1a1d33", T) + led("M-36 0L-12 10L-14 17L-36 10Z", "#ff4d5e") + mirror(led("M-36 0L-12 10L-14 17L-36 10Z", "#ff4d5e")) + fill(teeth, "#f6f7ff", ink(3));
}
const VACUUM_DEFS = BLUR + radial("body", 'cx=".38" cy=".2" r=".95"', [[0, "#f2f5ff"], [0.4, "#b9c2de"], [0.8, "#6a7499"], [1, "#3a4263"]]) + linear("lid", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#4a5478"], [1, "#1c2138"]]);

function toaster(f: number): string {
  const up = [0, -5, -9, -4][f];
  const slice = (x: number, y: number) => fill(`M${x - 15} ${y + 34}V${y + 8}C${x - 26} ${y + 2} ${x - 18} ${y - 14} ${x} ${y - 12}C${x + 18} ${y - 14} ${x + 26} ${y + 2} ${x + 15} ${y + 8}V${y + 34}Z`, "url(#toast)", ink(6)) + line(`M${x - 9} ${y}Q${x} ${y - 5} ${x + 7} ${y - 2}`, "#ffe3ae", 3);
  const eye = "M-34 -8L-10 0L-12 10L-32 6Z";
  return line(`M44 26C70 30 62 50 ${80 + up} 46`, INK, 13) + line(`M44 26C70 30 62 50 ${80 + up} 46`, "#6b7596", 5)
    + slice(-17, -44 + up) + slice(17, -44 - up / 2)
    + both(rect(-36, 38, 18, 13, 4, "#23273f", T))
    + fill("M-50 40V-14Q-50 -30 -34 -30H34Q50 -30 50 -14V40Q50 44 46 44H-46Q-50 44 -50 40Z", "url(#steel)", E) + rect(-38, -30, 76, 9, 4, "#171a2c", ink(3))
    + line("M-40 -8V26", "#fff", 5, 'opacity=".8"') + rect(48, -10 - up, 15, 12, 4, "#e23a4c", T)
    + led(eye, "#ff8a2e") + mirror(led(eye, "#ff8a2e")) + fill("M-22 20Q0 12 22 20L18 33Q0 27 -18 33Z", "#1a0c10", ink(4)) + line("M-12 18L-10 30M0 16V29M12 18L10 30", "#ff8a2e", 3);
}
const TOASTER_DEFS = BLUR + STEEL + linear("toast", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#e9a85a"], [1, "#9a5a22"]]);

/** Falscher Enkel: ein altes Wählscheibentelefon mit Diebesmaske und Turnschuhen, der Hörer hüpft beim Rennen */
function phone(f: number): string {
  const s = [8, 0, -8, 0][f], up = [0, -5, 0, -5][f];
  const leg = (x: number, k: number) => line(`M${x} 40L${x + k * 0.6} 55`, INK, 14) + line(`M${x} 40L${x + k * 0.6} 55`, "#3b4470", 6) + fill(`M${x - 10 + k * 0.6} 53H${x + 9 + k * 0.6}Q${x + 17 + k * 0.6} 66 ${x + 5 + k * 0.6} 66H${x - 10 + k * 0.6}Z`, "#f6f7ff", T);
  const hand = (x: number, y: number) => line(`M${x * 0.76} 14L${x} ${y}`, INK, 13) + line(`M${x * 0.76} 14L${x} ${y}`, "#e32c40", 6) + circle(x, y, 9, "#fff", T);
  const holes = range(9).map((i) => { const a = 0.35 + i * 0.62 + f * 0.16; return circle(+(Math.cos(a) * 26).toFixed(1), +(10 + Math.sin(a) * 26).toFixed(1), 3.6, "#7d1020"); }).join("");
  return leg(-16, s) + leg(16, -s) + hand(-58, 16 - s) + hand(58, 4 + s)
    + fill("M-28 -22H28Q36 -22 40 -10L52 32Q55 46 42 46H-42Q-55 46 -52 32L-40 -10Q-36 -22 -28 -22Z", "url(#red)", E) + line("M-32 -12L-42 24", "#ffc2c8", 5, 'opacity=".8"')
    + both(rect(-26, -34, 13, 14, 4, "#7d1020", T)) + circle(0, 10, 33, "#ffeccb", T) + holes + circle(0, 10, 20.5, "#fffaf0", ink(3))
    + fill("M-34 -2Q-16 -9 0 -2Q16 -9 34 -2L31 12Q14 18 0 9Q-14 18 -31 12Z", "#1b1d2e", ink(3)) + both(ellipse(-13, 5, 8, 6.5, "#fff") + circle(-10 - s * 0.2, 5, 3.4, INK))
    + fill("M-12 19Q2 25 15 15Q12 29 0 29Q-10 28 -12 19Z", "#7c1230", ink(3)) + line("M-7 22Q3 25 11 20", "#fff", 3)
    + `<g transform="translate(0 ${up}) rotate(${s * 0.7} 0 -44)">${fill("M-56 -34Q-58 -62 -32 -62H32Q58 -62 56 -34Q56 -26 46 -26H36Q28 -26 28 -36Q28 -44 20 -44H-20Q-28 -44 -28 -36Q-28 -26 -36 -26H-46Q-56 -26 -56 -34Z", "url(#red)", E)}${line("M-42 -46Q-38 -54 -28 -54H10", "#ffd9dc", 5, 'opacity=".9"')}</g>`;
}
const PHONE_DEFS = linear("red", 'x1="0" y1="0" x2=".6" y2="1"', [[0, "#ff7a86"], [0.45, "#e02a3e"], [1, "#7d1020"]]);

/** Lautsprecher: ein Kassettenradio, die Boxen sind die Augen und pumpen im Takt */
function speaker(f: number): string {
  const p = 1 + wave(f) * 0.07;
  const cone = `<g transform="translate(-42 10) scale(${p.toFixed(3)})">${circle(0, 0, 25, "#0c0f20", T)}${circle(0, 0, 20, "url(#cone)")}${circle(0, 0, 11, "#fff", ink(3))}${circle(3, 2, 5, INK)}</g>` + fill("M-70 -20L-18 -5L-21 6Q-44 -10 -68 0Z", "#2b3157", T);
  const bars = range(6).map((i) => { const b = 4 + Math.abs(Math.sin(i * 1.7 + f * 1.57)) * 11; return rect(-23 + i * 8, -9 - b, 5.5, b, 1, i > 3 ? "#ff8a2e" : "#5ff5e2"); }).join("");
  return both(rect(-58, 42, 22, 10, 4, "#171a2c", T)) + line("M50 -30L74 -58", INK, 9) + line("M50 -30L74 -58", "#cfd6ea", 3) + circle(75, -59, 4.5, "#ff4d5e", ink(3))
    + line("M-46 -28V-48Q-46 -53 -40 -53H40Q46 -53 46 -48V-28", INK, 16) + line("M-46 -28V-48Q-46 -53 -40 -53H40Q46 -53 46 -48V-28", "#8b95bd", 7)
    + rect(-74, -32, 148, 78, 14, "url(#mesh)", E) + line("M-62 -24H-34", "#fff", 5, 'opacity=".7"') + rect(-28, -27, 56, 21, 4, "#0c0f20", ink(4)) + bars
    + both(cone) + rect(-15, 6, 30, 32, 5, "#0c0f20", T) + fill("M-11 11L-6 18L0 11L6 18L11 11V8H-11Z", "#fff") + fill("M-11 33L-6 26L0 33L6 26L11 33V36H-11Z", "#fff")
    + range(2).map((i) => (f + i) % 4 < 2 ? both(line(`M${82 + i * 6} ${-8 - i * 7}Q${88 + i * 7} 10 ${82 + i * 6} ${28 + i * 7}`, "#5ff5e2", 4.5, `opacity="${0.8 - i * 0.3}"`)) : "").join("");
}
const SPEAKER_DEFS = linear("mesh", 'x1="0" y1="0" x2=".5" y2="1"', [[0, "#a78bff"], [0.45, "#5c48c9"], [1, "#241a5e"]]) + radial("cone", 'cx=".4" cy=".35" r=".8"', [[0, "#7ff7e8"], [1, "#0f5f6e"]]);

/** Waschmaschine: rüttelt, die Wäsche dreht sich hinter dem Bullauge, eine Socke hängt schon heraus */
function washer(f: number): string {
  const s = [0, 2, 0, -2][f], eye = "M-25 -4L-5 6L-8 15L-24 9Z";
  return both(fill("M-46 48H-24V60H-46Z", "#2a2f48", T)) + `<g transform="rotate(${s} 0 56)">` + rect(-58, -66, 116, 118, 12, "url(#wh)", E) + line("M-52 -36H52", INK, 4)
    + rect(-47, -59, 34, 13, 4, "#8fa0c4", ink(4)) + circle(4, -52, 8, "#fff", ink(4)) + `<g transform="translate(4 -52) rotate(${f * 45})">${line("M0 0V-6", "#ff3d4f", 4)}</g>` + rect(22, -59, 28, 14, 3, "#0d2a2a", ink(4)) + rect(26, -54.5, f % 2 ? 19 : 12, 5, 1, "#5ff5e2")
    + circle(0, 10, 41, "#aab4cf", E) + circle(0, 10, 31, "url(#wat)", T)
    + `<g transform="rotate(${f * 90} 0 10)">${fill("M-24 10Q-20 -10 -4 -14Q-12 4 -8 18Q-18 24 -24 10Z", "#ff5c9a", 'opacity=".75"')}${fill("M24 10Q20 30 4 34Q12 16 8 2Q18 -4 24 10Z", "#ffd75e", 'opacity=".7"')}</g>` + fill("M-29 14Q-14 2 0 14T29 12Q26 38 0 40Q-26 38 -29 14Z", "#7fd6ff", 'opacity=".45"')
    + led(eye, "#ff4d5e") + mirror(led(eye, "#ff4d5e")) + line("M-17 27L-10 22L-4 28L3 22L10 28L17 22", "#fff", 5)
    + fill("M32 30Q50 32 52 50Q53 64 42 64Q32 63 33 50Q34 42 26 39Z", "#5fd6c4", T) + line("M36 50H50M34 42L47 38", "#fff", 5) + line("M-50 -28V34", "#fff", 5, 'opacity=".8"') + "</g>"
    + [[-50, -76, 9], [-32, -84, 6], [54, -80, 8]].map(([x, y, r], i) => circle(x, y - ((f + i) % 4) * 4, r, "#bdeaff", 'stroke="#fff" stroke-width="3" opacity=".8"')).join("");
}
const WASHER_DEFS = BLUR + linear("wh", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#ffffff"], [0.6, "#d3daea"], [1, "#8c96b4"]]) + radial("wat", 'cx=".5" cy=".35" r=".8"', [[0, "#3d86c9"], [1, "#0b1f45"]]);

/** Socke: Sockenpuppe mit Knopfaugen und großem Maul */
function sock(f: number): string {
  const s = [0, 6, 0, -6][f], open = [9, 14, 9, 5][f], button = (x: number, c: string) => circle(x, -45, 9.5, c, T) + line(`M${x - 3} -48L${x + 3} -42M${x + 3} -48L${x - 3} -42`, INK, 2.5);
  return `<g transform="translate(0 4) skewX(${-s})">`
    + fill("M-17 46V2Q-34 -4 -33 -24Q-32 -52 0 -52Q32 -52 33 -24Q34 -4 17 2V46Z", "url(#knit)", E) + `<clipPath id="so"><path d="M-17 46V2Q-34 -4 -33 -24Q-32 -52 0 -52Q32 -52 33 -24Q34 -4 17 2V46Z"/></clipPath>`
    + `<g clip-path="url(#so)">${rect(-20, 10, 40, 8, 0, "#fff")}${rect(-20, 25, 40, 8, 0, "#fff")}${ellipse(0, -56, 26, 13, "#ff7a5c")}</g>` + rect(-22, 37, 44, 14, 6, "#fff", T) + line("M-12 41V47M-4 41V47M4 41V47M12 41V47", "#b9c4d8", 2.5)
    + ellipse(0, -14, 24, open, "#5c1030", T) + ellipse(0, -14 + open * 0.55, 13, open * 0.4, "#ff7a9c") + button(-14, "#ffd75e") + button(14, "#ff8fc0")
    + line("M-3 -54Q-8 -66 -1 -66M3 -54Q12 -64 5 -70", INK, 5) + line("M-26 -26Q-26 -36 -21 -40", "#dffff8", 4, 'opacity=".8"') + "</g>";
}
const SOCK_DEFS = linear("knit", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#8ff0de"], [0.5, "#36b8a6"], [1, "#126a66"]]);

// ── Einrichtung und Essen ──

const flower = (x: number, y: number, c: string, r = 9) => range(5).map((i) => circle(+(x + Math.cos(i * 1.2566) * r).toFixed(1), +(y + Math.sin(i * 1.2566) * r).toFixed(1), r * 0.72, c, ink(3))).join("") + circle(x, y, r * 0.55, GOLD);
const bed = ellipse(0, 16, 78, 58, "#05080c", 'opacity=".5" filter="url(#g)"')
  + range(14).map((i) => { const a = (i / 14) * Math.PI * 2; return ellipse(+(Math.cos(a) * 66).toFixed(1), +(Math.sin(a) * 52 + 8).toFixed(1), 17, 13, "url(#stone)", ink(6)); }).join("")
  + ellipse(0, 0, 60, 46, "url(#soil)", ink(6))
  + [[-34, -8], [-8, -26], [24, -20], [38, 6], [4, 6], [-20, 18], [18, 24]].map(([x, y]) => fill(`M${x} ${y + 14}Q${x - 22} ${y + 6} ${x - 16} ${y - 6}Q${x - 2} ${y} ${x} ${y + 14}Q${x + 2} ${y} ${x + 16} ${y - 6}Q${x + 22} ${y + 6} ${x} ${y + 14}Z`, "#3fa35c", ink(3))).join("")
  + flower(-34, -14, "#ff8fc6") + flower(-8, -34, "#ffffff", 10) + flower(24, -26, "#ff6f7d") + flower(38, 0, "#c9a4ff") + flower(4, 0, "#ffb347", 11) + flower(-20, 12, "#ffffff", 8) + flower(18, 18, "#ff8fc6");
const gnome = ellipse(0, 40, 36, 11, "#05080c", 'opacity=".5" filter="url(#g)"') + both(fill("M-4 26H-24Q-32 40 -24 42H-4Z", "#5a3420", T))
  + fill("M-26 30Q-32 -4 0 -6Q32 -4 26 30Z", "#2f74e0", E) + rect(-26, 14, 52, 9, 2, "#5a3420", T) + rect(-7, 11, 14, 14, 3, GOLD, ink(4))
  + circle(0, -14, 20, "#f0bd9f", E) + fill("M-22 -14Q-24 18 0 24Q24 18 22 -14Q0 2 -22 -14Z", "#f4f6fc", T) + circle(0, -10, 6, "#e8907c", ink(3)) + both(circle(-9, -18, 3, INK))
  + fill("M-26 -20Q-16 -34 2 -82Q18 -36 26 -20Q0 -32 -26 -20Z", "url(#hat)", E) + line("M-6 -38Q-1 -50 1 -60", "#ffb3bb", 4);
const tv = ellipse(0, 46, 66, 16, "#04050c", 'opacity=".6" filter="url(#g)"') + both(line("M-24 40L-34 54", INK, 14) + line("M-24 40L-34 54", "#6b4226", 6)) + both(line("M-4 -44L-28 -78", INK, 11) + line("M-4 -44L-28 -78", "#aab4cf", 4) + circle(-28, -79, 6, "#aab4cf", ink(4)))
  + rect(-58, -44, 116, 88, 13, "url(#woodtv)", E) + rect(-48, -33, 74, 64, 15, "#0a0d1d", T) + rect(-43, -28, 64, 54, 12, "url(#snow)") + led("M-34 -8L-18 0L-20 6L-33 2Z") + `<g transform="translate(-22 0)">${mirror(led("M-34 -8L-18 0L-20 6L-33 2Z"))}</g>`
  + line("M-30 14L-22 9L-14 14L-6 9L2 14L10 9", "#5ff5e2", 3.5) + circle(42, -18, 8, "url(#steel)", ink(4)) + circle(42, 4, 8, "url(#steel)", ink(4)) + line("M35 22H49M35 30H49", INK, 4);

const FOOD = [
  // Toast, dann das neue Rezept des Küchenwunders: Kartoffel, halb geschälte Kartoffel, Pommes
  fill("M-26 30V2C-44 -8 -30 -34 0 -30C30 -34 44 -8 26 2V30Z", "#8f5320", E) + fill("M-18 22V-2C-32 -8 -20 -24 0 -22C20 -24 32 -8 18 -2V22Z", "#eebd74") + line("M-10 -12Q0 -17 10 -12", "#fff0cf", 4),
  fill("M-30 14C-42 -6 -24 -30 -2 -28C18 -36 40 -20 36 4C36 26 14 34 -4 28C-16 32 -26 26 -30 14Z", "url(#pot)", E) + line("M-18 -10Q-10 -18 0 -18", "#ffe6ad", 5) + [[8, -6], [-10, 8], [16, 12], [22, -12]].map(([x, y]) => ellipse(x, y, 4, 2.6, "#7d4a1c")).join(""),
  // Halb geschält, die Schale hängt noch dran
  fill("M-30 14C-42 -6 -24 -30 -2 -28C18 -36 40 -20 36 4C36 26 14 34 -4 28C-16 32 -26 26 -30 14Z", "url(#pot)", E) + fill("M-24 10C-34 -6 -20 -23 -2 -22C8 -27 18 -22 14 -8C8 6 -2 8 -4 22C-14 25 -21 20 -24 10Z", "#ffe9a6") + line("M16 -14Q6 4 2 24Q0 38 14 40Q24 40 20 32", INK, 12) + line("M16 -14Q6 4 2 24Q0 38 14 40Q24 40 20 32", "#c07f38", 6) + ellipse(24, 2, 4, 2.6, "#7d4a1c"),
  // Pommes in der Tüte
  [[-18, -34, -10], [-7, -42, -3], [5, -38, 4], [16, -32, 11]].map(([x, y, r]) => `<g transform="rotate(${r} ${x} 0)">${rect(x - 5, y, 11, 46, 2, "#ffcf4a", ink(5))}</g>`).join("") + fill("M-28 -8Q0 6 28 -8L20 36H-20Z", "#e8303c", E) + line("M-15 6L-11 28M0 9V29M15 6L11 28", "#fff", 5, 'opacity=".85"'),
];
const FOOD_DEFS = radial("pot", 'cx=".35" cy=".3" r=".8"', [[0, "#f0c987"], [0.55, "#cf9446"], [1, "#7d4a1c"]]);
const food = (i: number) => sprite(FOOD[i], [-48, -50, 96, 96], 0.5, FOOD_DEFS);
/** Farbe des Kleckses je Essen, zuletzt der Kaffeebecher der Kaffeefahrt */
export const FOOD_TINT = [0xe0a04a, 0xd9a55a, 0xffe08a, 0xffc53d, 0x7a4320];

export const HOUSE_SPRITES = {
  vacuum: anim(range(4).map(vacuum), [-72, -54, 144, 114], 0.68, VACUUM_DEFS),
  toaster: anim(range(4).map(toaster), [-72, -86, 164, 146], 0.62, TOASTER_DEFS),
  phone: anim(range(4).map(phone), [-76, -76, 152, 150], 0.56, PHONE_DEFS),
  speaker: anim(range(4).map(speaker), [-100, -70, 200, 128], 0.62, SPEAKER_DEFS),
  washer: anim(range(4).map(washer), [-76, -106, 152, 174], 0.74, WASHER_DEFS),
  sock: anim(range(4).map(sock), [-46, -74, 92, 132], 0.5, SOCK_DEFS),
  bed: sprite(bed, [-100, -70, 200, 160], 1, BLUR + radial("soil", 'cx=".4" cy=".3" r=".9"', [[0, "#6d4630"], [1, "#2a170f"]]) + linear("stone", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#aab2c4"], [1, "#565e74"]])),
  gnome: sprite(gnome, [-48, -92, 96, 156], 0.86, BLUR + linear("hat", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#ff7a88"], [0.5, "#e32c40"], [1, "#7d1020"]])),
  tv: sprite(tv, [-80, -92, 160, 170], 0.92, BLUR + STEEL + linear("woodtv", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#a8683c"], [1, "#4a2814"]]) + radial("snow", 'cx=".45" cy=".4" r=".8"', [[0, "#2c5a72"], [1, "#0a1424"]])),
  slick: sprite(
    fill("M-96 6C-100 -40 -52 -66 -8 -60C30 -72 96 -52 97 -4C102 40 50 66 8 60C-36 72 -94 48 -96 6Z", "url(#w)", 'stroke="#c8f4ff" stroke-opacity=".55" stroke-width="3"')
      + line("M-66 -24Q-44 -46 -12 -44", "#fff", 5, 'opacity=".7"') + line("M20 42Q52 40 68 18", "#fff", 4, 'opacity=".45"') + circle(-30, 20, 7, "none", 'stroke="#e6fbff" stroke-width="2.5" opacity=".7"') + circle(-12, 30, 4, "none", 'stroke="#e6fbff" stroke-width="2" opacity=".7"') + circle(44, -22, 5, "none", 'stroke="#e6fbff" stroke-width="2" opacity=".7"'),
    [-110, -80, 220, 160], 1, radial("w", 'cx=".45" cy=".4" r=".65"', [[0, "#9fe6ff66"], [0.7, "#4fb4e066"], [1, "#2a7fc088"]])),
  loot: sprite(fill("M-22 -14Q-40 26 0 30Q40 26 22 -14Q8 -8 -22 -14Z", "#c98f4a", E) + fill("M-20 -18L-26 -32L-8 -26L2 -34L10 -26L26 -32L20 -16Z", "#e2b271", ink(6)) + line("M-20 -15Q0 -9 20 -15", "#7a1020", 6) + circle(0, 9, 11, GOLD, ink(4)), [-44, -44, 88, 84], 0.42, ""),
  food0: food(0), food1: food(1), food2: food(2), food3: food(3),
};
