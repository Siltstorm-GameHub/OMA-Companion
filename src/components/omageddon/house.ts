// ============================================
// OMAgeddon — Szenario „Das Haus spielt verrückt“: Geräte, Endgegner, Einrichtung
// ============================================
// Gegner sind rund 100 breit, 0/0 ist die Mitte. Türkises Licht = HELFI hat das Gerät übernommen.

import { anim, blur, circle, ellipse, fill, GOLD, INK, ink, line, linear, mirror, radial, range, rect, RED, sprite } from "./svg";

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

/** Falscher Enkel: ein Handy mit Kappe und viel zu freundlichem Lächeln */
function phone(f: number): string {
  const s = [8, 0, -8, 0][f];
  const leg = (x: number, k: number) => line(`M${x} 42L${x + k * 0.6} 56`, INK, 13) + line(`M${x} 42L${x + k * 0.6} 56`, "#3b4470", 5) + fill(`M${x - 9 + k * 0.6} 54H${x + 10 + k * 0.6}Q${x + 16 + k * 0.6} 66 ${x + 4 + k * 0.6} 66H${x - 9 + k * 0.6}Z`, "#ff5c6c", T);
  const hand = (x: number, y: number) => line(`M${x * 0.72} 8L${x} ${y}`, INK, 12) + line(`M${x * 0.72} 8L${x} ${y}`, "#3b4470", 5) + circle(x, y, 9, "#fff", T);
  return leg(-14, s) + leg(14, -s) + hand(-48, 6 - s) + hand(48, -16 + s)
    + rect(-34, -44, 68, 90, 13, "#20243f", E) + rect(-27, -30, 54, 66, 6, "url(#scr)") + fill("M-27 -30H2L-20 36H-27Z", "#fff", 'opacity=".16"')
    + both(ellipse(-12, -6, 8, 10, "#fff", ink(3)) + circle(-10, -4, 4, INK) + line("M-20 -20Q-12 -25 -5 -20", INK, 4))
    + fill("M-20 10Q0 16 20 10Q16 30 0 30Q-16 30 -20 10Z", "#7c1230", ink(4)) + fill("M-16 13Q0 18 16 13L13 19Q0 23 -13 19Z", "#fff")
    + fill("M-38 -36Q-36 -66 0 -66Q36 -66 38 -36Q0 -46 -38 -36Z", "url(#cap)", E) + fill("M20 -46Q62 -48 66 -34Q44 -30 28 -36Z", "#c21d33", T) + circle(0, -66, 5, GOLD, ink(3));
}
const PHONE_DEFS = linear("scr", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#9ff0c8"], [1, "#2aa57c"]]) + linear("cap", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#ff8a96"], [0.5, "#e32c40"], [1, "#7d1020"]]);

function speaker(f: number): string {
  const p = 1 + wave(f) * 0.07;
  return both(rect(-32, 40, 20, 12, 5, "#171a2c", T))
    + fill("M-40 -34V30Q-40 46 0 46Q40 46 40 30V-34Z", "url(#mesh)", E) + range(5).map((i) => line(`M-36 ${-18 + i * 13}Q0 ${-8 + i * 13} 36 ${-18 + i * 13}`, "#0c0f20", 2.5, 'opacity=".5"')).join("")
    + ellipse(0, -36, 40, 15, "#20253f", E) + ellipse(0, -37, 29, 9, "none", 'stroke="#5ff5e2" stroke-width="6"') + `<g filter="url(#g)" opacity=".9">${ellipse(0, -37, 29, 9, "none", 'stroke="#5ff5e2" stroke-width="7"')}</g>`
    + `<g transform="translate(0 18) scale(${p.toFixed(3)})">${circle(0, 0, 21, "#0c0f20", ink(5))}${circle(0, 0, 14, "url(#cone)")}${circle(0, 0, 6, "#0c0f20")}</g>`
    + led("M-31 -16L-8 -8L-10 0L-30 -4Z") + mirror(led("M-31 -16L-8 -8L-10 0L-30 -4Z"))
    + range(2).map((i) => (f + i) % 4 < 2 ? both(line(`M${54 + i * 13} ${-14 - i * 5}Q${64 + i * 15} 8 ${54 + i * 13} ${30 + i * 5}`, "#5ff5e2", 5, `opacity="${0.8 - i * 0.3}"`)) : "").join("");
}
const SPEAKER_DEFS = BLUR + linear("mesh", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#8b95bd"], [0.35, "#59638c"], [1, "#232843"]]) + radial("cone", 'cx=".4" cy=".35" r=".8"', [[0, "#6a759e"], [1, "#20253f"]]);

// ── Endgegner ──

/** Küchenwunder 3000: Küchenmaschine auf Saugfüßen, der Rührbesen dreht sich in der Schüssel */
function mixer(f: number): string {
  const w = wave(f) * 5;
  const foot = (x: number, k: number) => line(`M${x} 84Q${x * 1.15} 100 ${x * 1.2 + k} 106`, INK, 24) + line(`M${x} 84Q${x * 1.15} 100 ${x * 1.2 + k} 106`, "#59638c", 12) + ellipse(x * 1.2 + k, 111, 23, 10, "#20253f", ink(7));
  const eye = "M-52 -88L-10 -74L-14 -54Q-34 -48 -50 -62Z";
  const whisk = `<g transform="translate(-52 -8)">${[-1, 0, 1].map((i) => line(`M0 -32C${(i * 34 + w * 2).toFixed(1)} -14 ${(i * 34 + w * 2).toFixed(1)} 24 0 38`, INK, 11) + line(`M0 -32C${(i * 34 + w * 2).toFixed(1)} -14 ${(i * 34 + w * 2).toFixed(1)} 24 0 38`, "#e4e9f8", 5)).join("")}</g>`;
  return foot(-86, w) + foot(86, w) + foot(-30, -w) + foot(34, -w)
    + fill("M34 80V-60H96Q112 -60 112 -40V80Z", "url(#mint)", ink(11)) + line("M102 -36V60", "#fff", 6, 'opacity=".5"')
    + rect(-124, 66, 248, 26, 12, "url(#mint)", ink(11)) + line("M-108 74H40", "#eafff8", 5, 'opacity=".8"')
    + whisk
    + fill("M-116 6H12Q12 66 -22 72H-82Q-116 66 -116 6Z", "url(#steel)", ink(11)) + ellipse(-52, 6, 64, 14, "#f7d9a4", ink(8)) + ellipse(-66 + w, 4, 20, 5, "#fff3d6") + line("M-102 24Q-100 48 -84 60", "#fff", 7, 'opacity=".8"')
    + fill("M-118 -50Q-118 -112 -54 -112H70Q116 -112 116 -72Q116 -36 82 -34H-88Q-118 -34 -118 -50Z", "url(#mint)", ink(11)) + line("M-96 -86Q-84 -100 -56 -100H54", "#f2fffb", 7, 'opacity=".85"')
    + `<g transform="translate(-22 4)">${led(eye, "#ff4d5e")}${mirror(led(eye, "#ff4d5e"))}${both(circle(-32, -66, 6, "#fff"))}</g>`
    + `<g transform="translate(78 -72)">${circle(0, 0, 22, "url(#steel)", ink(7))}<g transform="rotate(${f * 24})">${line("M0 0V-15", RED, 7)}</g></g>`
    + rect(-94, -34, 84, 11, 4, "#1c2138") + rect(44, 2, 60, 26, 6, "#1c2138", ink(4)) + `<text x="74" y="22" font-family="Arial Black,Arial" font-weight="900" font-size="21" text-anchor="middle" fill="${GOLD}">3000</text>`
    + both(line("M-122 -96Q-140 -112 -134 -128", INK, 14) + line("M-122 -96Q-140 -112 -134 -128", "#59638c", 6) + circle(-134, -130, 9, "#ff4d5e", ink(5)));
}
const MIXER_DEFS = BLUR + STEEL + linear("mint", 'x1="0" y1="0" x2=".4" y2="1"', [[0, "#a9f7e0"], [0.4, "#3fbf9f"], [1, "#0f5548"]]);

/** HELFI: schwebender Hausassistent mit Fliege, weißen Handschuhen und Dauerlächeln */
function helfi(f: number, angry: boolean): string {
  const w = wave(f) * 5, c = angry ? "#ff9a2e" : "#5ff5e2";
  const eye = angry ? "M-54 -34L-14 -16L-16 0Q-38 6 -52 -10Z" : "M-52 -8Q-34 -42 -14 -8L-22 -4Q-34 -22 -44 -4Z";
  const smile = angry ? "M-48 16L-36 26L-24 16L-12 27L0 16L12 27L24 16L36 26L48 16Q40 50 0 50Q-40 50 -48 16Z" : "M-40 16Q0 30 40 16Q30 46 0 46Q-30 46 -40 16Z";
  const glove = (k: number) => `<g transform="translate(${-122 + k} ${30 - k * 1.4}) rotate(${k * 2})">${range(3).map((i) => rect(-22 + i * 14, -32, 13, 30, 6, "#fff", ink(6))).join("")}${rect(-26, -14, 48, 38, 15, "#fff", ink(7))}${rect(18, -10, 20, 14, 7, "#fff", ink(6))}${rect(-20, 20, 36, 14, 6, "#20253f", ink(6))}</g>`;
  return ellipse(0, 104, 62, 16, c, 'opacity=".5" filter="url(#g2)"') + fill("M-44 78H44L30 98H-30Z", "#20253f", ink(8)) + ellipse(0, 98, 30, 6, c)
    + glove(w) + mirror(glove(-w))
    + line("M0 -98V-126", INK, 15) + line("M0 -98V-126", "#aab4cf", 6) + circle(0, -132, 13, c, ink(7))
    + `<g transform="translate(0 -6)">${ellipse(0, 0, 102, 94, "url(#shell)", ink(11))}${line("M-78 -36Q-62 -76 -22 -84", "#fff", 9, 'opacity=".95"')}</g>`
    + rect(-80, -58, 160, 112, 46, "#0a0d1d", ink(8)) + rect(-73, -51, 146, 98, 40, "url(#face)")
    + led(eye, c) + mirror(led(eye, c)) + led(smile, c) + (angry ? "" : both(circle(-58, 14, 9, "#ff7aa8", 'opacity=".6"'))) + fill("M-62 -48Q-20 -56 10 -51L-30 44H-50Q-70 36 -73 4Z", "#fff", 'opacity=".07"')
    + fill("M0 76L-40 58V96ZM0 76L40 58V96Z", "url(#bow)", ink(8)) + circle(0, 77, 11, "#c21d33", ink(6));
}
const HELFI_DEFS = (angry: boolean) => BLUR + blur("g2", 10) + radial("shell", 'cx=".36" cy=".22" r=".95"', [[0, "#ffffff"], [0.5, "#dfe5f5"], [0.85, "#98a2c4"], [1, "#5c6688"]])
  + radial("face", 'cx=".5" cy=".4" r=".8"', angry ? [[0, "#4a1a0e"], [1, "#0d0710"]] : [[0, "#12394a"], [1, "#070b18"]]) + linear("bow", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#ff7a88"], [0.5, "#e32c40"], [1, "#7d1020"]]);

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
  // Toast, Tomate, Ei, Karotte
  fill("M-26 30V2C-44 -8 -30 -34 0 -30C30 -34 44 -8 26 2V30Z", "#8f5320", E) + fill("M-18 22V-2C-32 -8 -20 -24 0 -22C20 -24 32 -8 18 -2V22Z", "#eebd74") + line("M-10 -12Q0 -17 10 -12", "#fff0cf", 4),
  circle(0, 3, 30, "url(#tom)", E) + fill("M0 -22L-18 -32L-8 -20L-20 -10L-2 -16L18 -8L8 -20L20 -30Z", "#43b05c", ink(4)) + ellipse(-11, -3, 8, 5, "#fff", 'opacity=".7"'),
  fill("M0 -34C22 -34 30 0 28 10C26 28 12 34 0 34C-12 34 -26 28 -28 10C-30 0 -22 -34 0 -34Z", "url(#egg)", E) + ellipse(-9, -12, 6, 10, "#fff"),
  fill("M-30 -14Q-22 -30 -6 -20L34 26Q38 34 28 32L-24 2Q-34 -4 -30 -14Z", "#ff8a1f", E) + line("M-10 -4L-2 -12M6 8L12 2", "#b34a05", 4) + fill("M-22 -18L-40 -30L-28 -32L-30 -44L-16 -30Z", "#43b05c", ink(5)),
];
const FOOD_DEFS = radial("tom", 'cx=".35" cy=".3" r=".8"', [[0, "#ff8a7a"], [0.5, "#e8303c"], [1, "#8a0f1f"]]) + radial("egg", 'cx=".35" cy=".3" r=".8"', [[0, "#fff"], [0.6, "#f6e3c8"], [1, "#c49a6c"]]);
const food = (i: number) => sprite(FOOD[i], [-48, -50, 96, 96], 0.5, FOOD_DEFS);
/** Farbe des Kleckses je Essen, zuletzt der Kaffeebecher der Kaffeefahrt */
export const FOOD_TINT = [0xe0a04a, 0xe8303c, 0xffd36a, 0xff8a1f, 0x7a4320];

export const HOUSE_SPRITES = {
  vacuum: anim(range(4).map(vacuum), [-72, -54, 144, 114], 0.68, VACUUM_DEFS),
  toaster: anim(range(4).map(toaster), [-72, -86, 164, 146], 0.62, TOASTER_DEFS),
  phone: anim(range(4).map(phone), [-74, -80, 150, 156], 0.56, PHONE_DEFS),
  speaker: anim(range(4).map(speaker), [-92, -64, 184, 122], 0.7, SPEAKER_DEFS),
  mixer: anim(range(4).map(mixer), [-156, -150, 312, 280], 0.9, MIXER_DEFS),
  helfi: anim(range(4).map((f) => helfi(f, false)), [-180, -154, 360, 286], 0.82, HELFI_DEFS(false)),
  helfiAngry: anim(range(4).map((f) => helfi(f, true)), [-180, -154, 360, 286], 0.82, HELFI_DEFS(true)),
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
