// ============================================
// OMAgeddon — Reisebus: was draußen vorbeizieht und drinnen herumrollt
// ============================================
// Reine Zierde, das Spiel weiß davon nichts. Die Streifen sind 800 breit und schließen nahtlos an sich selbst an.

import { ellipse, fill, circle, ink, line, linear, radial, range, rect, sprite } from "./svg";

export const VIEW = { tile: 800, height: 92, gap: 14 };
/** Laterne im Streifen: von hier fällt beim Vorbeifahren Licht in den Bus */
export const LAMP_X = 560;

const T = VIEW.tile, STRIP: [number, number, number, number] = [0, -46, T, 92];
const hills = (y: number, h: number, waves: number, c: string) => fill(`M0 46${range(41).map((i) => `L${i * 20} ${(y - h * (0.5 + 0.5 * Math.sin((i / 40) * Math.PI * 2 * waves))).toFixed(1)}`).join("")}L${T} 46Z`, c);
const SKY = linear("sky", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#0f1636"], [0.7, "#3a2f66"], [1, "#7a4a6e"]]);

const far = rect(0, -46, T, 92, 0, "url(#sky)") + range(26).map((i) => circle((i * 197) % T, -42 + ((i * 53) % 44), i % 4 ? 1.4 : 2.2, "#dfe6ff", `opacity="${0.4 + (i % 3) * 0.25}"`)).join("")
  + hills(26, 34, 2, "#262650") + hills(38, 26, 3, "#1c2044")
  // Dörfer mit Licht in den Fenstern
  + [120, 430, 690].map((x, k) => range(4).map((i) => fill(`M${x + i * 24} 34v-${12 + ((i + k) % 3) * 4}l10 -8l10 8V34Z`, "#12142c") + rect(x + 6 + i * 24, 23, 5, 5, 1, "#ffcf7a")).join("")).join("");

const tree = (x: number, k: number) => `<g transform="translate(${x} 38) scale(${k})">${line("M0 6V-14", "#0b1418", 8)}${circle(0, -30, 21, "#0f2a26")}${circle(-14, -20, 14, "#0f2a26")}${circle(14, -20, 14, "#0f2a26")}${circle(-6, -36, 9, "#1f4a3c")}</g>`;
const fir = (x: number, k: number) => `<g transform="translate(${x} 40) scale(${k})">${fill("M0 -62L16 -34H8L22 -14H10L26 6H-26L-10 -14H-22L-8 -34H-16Z", "#0d2422")}</g>`;
const lamp = `${circle(LAMP_X, -26, 40, "#ffd98a", 'opacity=".28"')}${circle(LAMP_X, -26, 20, "#ffe6b0", 'opacity=".45"')}${line(`M${LAMP_X + 26} 46V-20Q${LAMP_X + 24} -34 ${LAMP_X + 4} -30`, "#0a0c16", 7)}${ellipse(LAMP_X, -28, 13, 6, "#fff2cc", ink(3))}`;
const sign = (x: number, a: string, b: string) => `${line(`M${x - 44} 46V-6M${x + 44} 46V-6`, "#0a0c16", 7)}${rect(x - 78, -36, 156, 46, 6, "#1f5fae", 'stroke="#e8eefc" stroke-width="3"')}<g font-family="Arial,sans-serif" font-weight="700" text-anchor="middle" fill="#fff"><text x="${x}" y="-17" font-size="15">${a}</text><text x="${x}" y="2" font-size="15">${b}</text></g>`;
const verge = hills(40, 7, 4, "#12302a") + range(40).map((i) => line(`M${i * 20 + 6} 46l-3 -9M${i * 20 + 6} 46l4 -8`, "#2a5a44", 2.5)).join("");
const near = (body: string) => sprite(verge + body + lamp, STRIP, 1);

/** Straße auf der anderen Seite des Busses */
const road = rect(0, -46, T, 92, 0, "#1b1d2b") + range(60).map((i) => circle((i * 131) % T, -40 + ((i * 37) % 80), 1.6, "#34384c")).join("") + range(8).map((i) => rect(i * 100 + 18, 2, 58, 6, 2, "#d8dcec", 'opacity=".75"')).join("")
  + rect(0, -40, T, 5, 0, "#d8dcec", 'opacity=".5"') + rect(0, 36, T, 10, 0, "#12302a") + line(`M0 34H${T}`, "#8a93ad", 5) + range(8).map((i) => rect(i * 100 + 46, 30, 8, 14, 2, "#5a6280")).join("");
/** Auto von oben, fährt nach rechts */
const car = (c: string, dark: string) => fill("M44 -10L190 -34V30L44 8Z", "url(#beam)") + rect(-46, -21, 92, 42, 13, c, ink(5)) + rect(-14, -17, 36, 34, 7, dark, ink(4)) + fill("M22 -15L32 -12V12L22 15Z", "#9ad8ff", ink(3)) + rect(40, -17, 6, 9, 2, "#fff2c0") + rect(40, 8, 6, 9, 2, "#fff2c0") + rect(-47, -17, 5, 9, 2, "#ff4d5e") + rect(-47, 8, 5, 9, 2, "#ff4d5e");
const BEAM = linear("beam", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#ffe9b0aa"], [1, "#ffe9b000"]]), CAR_BOX: [number, number, number, number] = [-52, -38, 246, 76];

const SHADE = ellipse(0, 13, 20, 6, "#05060e", 'opacity=".5"');
export const COACH_SPRITES = {
  viewFar: sprite(far, STRIP, 1, SKY),
  viewNear0: near(tree(90, 1) + tree(170, 0.75) + fir(660, 1) + fir(715, 0.8) + sign(340, "Ausfahrt", "leider ausverkauft")),
  viewNear1: near(fir(70, 0.9) + fir(120, 1.1) + fir(180, 0.8) + tree(690, 1.05) + sign(370, "Nächster Halt:", "Heizdecken")),
  viewRoad: sprite(road, STRIP, 1),
  car0: sprite(car("#c23a4e", "#5a1522"), CAR_BOX, 0.8, BEAM),
  car1: sprite(car("#2f8f8a", "#12403e"), CAR_BOX, 0.8, BEAM),
  busPost: sprite(rect(-24, -50, 48, 100, 4, "url(#post)", ink(5)) + line("M-12 -44V44", "#e8ecf8", 3, 'opacity=".5"') + circle(0, 0, 5, "#2a2f45"), [-28, -54, 56, 108], 1, linear("post", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#a8adc4"], [1, "#4a5070"]])),
  litter0: sprite(SHADE + rect(-17, -10, 34, 20, 5, "url(#can)", ink(4)) + rect(-6, -10, 12, 20, 0, "#e8dcc0"), [-26, -20, 52, 42], 0.8, linear("can", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#d06a74"], [1, "#6a1f30"]])),
  litter1: sprite(SHADE + rect(-20, -8, 28, 16, 6, "#3f8f6a", ink(4)) + rect(8, -4, 12, 8, 2, "#3f8f6a", ink(3)) + rect(-14, -5, 14, 10, 1, "#d8ccb0"), [-28, -20, 56, 42], 0.85),
  litter2: sprite(SHADE + fill("M-13 -6L-6 -13L5 -11L14 -4L11 8L0 13L-11 9Z", "#b8b4c4", ink(4)) + line("M-6 -5L2 0L-3 7M4 -7L8 2", "#6a6680", 2.5), [-24, -20, 48, 42], 0.85),
  litter3: sprite(SHADE + circle(0, 0, 13, "url(#ball)", ink(4)) + line("M-11 -5Q0 2 -4 12M11 -6Q2 -2 5 -12", "#f0f4d8", 2.5), [-24, -20, 48, 42], 0.8, radial("ball", 'cx=".35" cy=".3" r=".8"', [[0, "#c8d06a"], [1, "#6f7a2a"]])),
};
/** Pfosten zwischen den Fenstern, passend zum Licht auf dem Boden (rooms.ts) */
export const POST_EVERY = 320, POST_FROM = -5;
