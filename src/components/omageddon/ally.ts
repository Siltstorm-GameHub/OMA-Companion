// ============================================
// OMAgeddon — ALLY als Vektorgrafik: Röhrenfernseher mit Geweih, wie im Community-Logo
// ============================================
// Bausteine für den Endgegner (bosses.ts) und die Figur nach dem Neustart: am Küchentisch und auf dem Endbildschirm.
// 0/0 ist die Mitte der Figur, der Kopf sitzt darüber.

import { blur, circle, ellipse, fill, INK, ink, line, linear, mirror, rect, sprite } from "./svg";

const both = (s: string) => s + mirror(s);
export const LIGHT = "#eafffb", TEAL = "#16908d", WINE = "#a3262f";
export const ALLY_DEFS = blur("aGlow", 4) + linear("aTv", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#ffffff"], [0.6, "#eef0f4"], [1, "#b9bfcc"]])
  + linear("aScr", 'x1="0" y1="0" x2=".4" y2="1"', [[0, "#25aaa5"], [0.55, "#12797a"], [1, "#084a50"]]) + linear("aTeal", 'x1="0" y1="0" x2=".5" y2="1"', [[0, "#2bb5ae"], [0.5, "#16908d"], [1, "#0a5558"]])
  + linear("aWine", 'x1="0" y1="0" x2=".5" y2="1"', [[0, "#c8353f"], [0.5, "#9b222b"], [1, "#5c1118"]]);

/** Setzt eine Zeichnung aus Kopf-Maßen auf den Rumpf, `tilt` in Grad */
export const onHead = (s: string, tilt = 0) => `<g transform="translate(0 10) scale(.88) translate(0 -14) rotate(${tilt} 0 10)">${s}</g>`;
export const glow = (s: string) => `<g opacity=".75" filter="url(#aGlow)">${s}</g>${s}`;
export const GLASS = "M-74 -126Q-18 -132 38 -126Q58 -124 60 -104Q64 -62 60 -20Q58 2 38 4Q-18 10 -74 4Q-94 2 -96 -20Q-100 -62 -96 -104Q-94 -124 -74 -126Z";
export const GLINT = fill("M-78 -116Q-30 -122 0 -118L-44 -4Q-84 0 -87 -22Q-90 -62 -86 -104Z", "#fff", 'opacity=".09"');
export const antler = (k: number) => `<g transform="scale(${k} 1)">${([[INK, 17], ["#fff", 7]] as const).map(([c, w]) => line("M16 -138Q22 -158 42 -166Q66 -174 64 -204M42 -166Q42 -184 32 -196M60 -178Q76 -180 84 -194", c, w)).join("")}</g>`;
export const CASE = fill("M-78 -142Q0 -152 78 -142Q108 -138 110 -108Q116 -60 110 -14Q106 14 78 18Q0 28 -78 18Q-106 14 -110 -14Q-116 -60 -110 -108Q-108 -138 -78 -142Z", "url(#aTv)", ink(10)) + line("M-86 -130Q-40 -138 10 -138", "#fff", 5);
export const LOWER_KNOB = circle(85, -50, 11, TEAL, ink(5)) + line("M85 -50L91 -55", "#fff", 3.5) + [-26, -17, -8].map((y) => line(`M77 ${y}H93`, "#5b6276", 4)).join("");
export const KNOBS = circle(85, -84, 11, TEAL, ink(5)) + line("M85 -84V-92", "#fff", 3.5) + LOWER_KNOB;

/** Hände: Handgelenk bei 0/0, Finger nach oben */
export const HAND = {
  offen: [-17, -4, 9].map((x, i) => rect(x - 3, -52 - (i === 1 ? 5 : 0), 13, 34, 6.5, "#fff", ink(5))).join("") + rect(12, -26, 23, 13, 6.5, "#fff", ink(5)) + rect(-22, -32, 41, 31, 14, "#fff", ink(5)) + fill("M-16 -30H13V-20H-16Z", "#fff"),
  ruhig: rect(-19, -32, 36, 31, 14, "#fff", ink(5)) + line("M-6 -30V-20M5 -30V-20", "#b9b3c4", 3),
  faust: rect(-20, -36, 38, 36, 13, "#fff", ink(5)) + line("M-9 -34V-22M1 -34V-22M10 -34V-22", "#b9b3c4", 3) + rect(-12, -21, 27, 12, 6, "#fff", ink(4)),
  daumen: rect(10, -31, 34, 15, 7.5, "#fff", ink(5)) + rect(-20, -38, 38, 38, 13, "#fff", ink(5)) + line("M-18 -27H-6M-18 -18H-6M-17 -9H-6", "#b9b3c4", 3),
  zeigt: rect(-3, -70, 15, 46, 7.5, "#fff", ink(5)) + rect(-20, -36, 38, 36, 13, "#fff", ink(5)) + line("M-10 -34V-22M-1 -34V-22", "#b9b3c4", 3) + rect(-14, -21, 27, 12, 6, "#fff", ink(4)),
};

// ── Nach dem Neustart: im Hoodie ──

const FACES = {
  froh: both(line("M-52 -62Q-36 -88 -20 -62", LIGHT, 9)) + fill("M-24 -44Q0 -36 24 -44Q18 -20 0 -20Q-18 -20 -24 -44Z", LIGHT),
  offen: both(ellipse(-35, -70, 13, 17, LIGHT)) + circle(-31, -76, 5, "#fff") + circle(39, -76, 5, "#fff") + line("M-14 -38Q0 -28 14 -38", LIGHT, 7),
  jubel: both(line("M-54 -66Q-37 -94 -20 -66", LIGHT, 9)) + fill("M-30 -50Q0 -42 30 -50Q26 -12 0 -12Q-26 -12 -30 -50Z", LIGHT) + fill("M-15 -22Q0 -34 15 -22Q8 -14 0 -14Q-8 -14 -15 -22Z", "#ff8fa6"),
  staunt: both(circle(-37, -70, 18, LIGHT) + line("M-52 -100Q-38 -109 -25 -102", LIGHT, 6)) + circle(-31, -77, 6, "#fff") + circle(43, -77, 6, "#fff") + ellipse(0, -28, 11, 14, LIGHT),
  schaut: ellipse(-48, -62, 13, 17, LIGHT) + ellipse(20, -62, 13, 17, LIGHT) + circle(-53, -55, 5, "#fff") + circle(15, -55, 5, "#fff") + line("M-28 -32Q-12 -20 4 -32", LIGHT, 7),
  zwinkert: ellipse(-35, -70, 13, 17, LIGHT) + circle(-31, -76, 5, "#fff") + line("M20 -64Q36 -80 52 -64", LIGHT, 9) + line("M-22 -42Q2 -18 24 -44", LIGHT, 8),
};
type Hand = [pose: keyof typeof HAND, x: number, y: number, turn: number];
interface AllyPose { face?: keyof typeof FACES; left?: Hand; right?: Hand; /** Am Tisch sind die Beine nicht zu sehen */ legs?: boolean; /** Ärmel vor dem Bauch, zum Klatschen */ front?: boolean; /** Liegt über dem Gesicht auf dem Bildschirm (Klasse ally-sign, das Gesicht hat ally-face), Mitte bei 0/-60 */ sign?: string }

const TORSO = "M-38 8Q-60 14 -64 44L-68 106Q-68 128 -46 128H46Q68 128 68 106L64 44Q60 14 38 8Z";
const HOODIE = `<clipPath id="aTorso"><path d="${TORSO}"/></clipPath><g clip-path="url(#aTorso)">${rect(-72, 0, 144, 132, 0, "url(#aTeal)")}${fill("M30 0Q58 50 44 130H80V0Z", "#000", 'opacity=".16"')}${fill("M-36 78H36L52 116H-52Z", "#0f7674", ink(5))}${line("M-34 81L-48 113M34 81L48 113", "#4fd0c8", 3)}${rect(-72, 115, 144, 16, 0, "url(#aWine)")}${line("M-72 115H72", INK, 5)}${line("M-72 122H72", "#d9606a", 3.5)}</g>`
  + fill(TORSO, "none", ink(9)) + fill("M-62 10Q-66 36 -40 40Q0 52 40 40Q66 36 62 10Z", "url(#aWine)", ink(7)) + fill("M-44 12Q-40 32 0 34Q40 32 44 12Z", "#3d0b11")
  + both(line("M-37 40V66", INK, 10) + line("M-37 40V65", "#fff", 4.5) + circle(-37, 69, 4.5, "#fff", ink(3)));
const leg = (k: number, shoe: string) => {
  const x = k * 31;
  return line(`M${x} 118V148`, INK, 37) + line(`M${x} 118V148`, "#2b3350", 25) + fill(`M${x - 21 * k} 164V148Q${x - 20 * k} 138 ${x - 4 * k} 140L${x + 10 * k} 146Q${x + 33 * k} 149 ${x + 33 * k} 164Z`, shoe, ink(6)) + line(`M${x - 2 * k} 147L${x + 7 * k} 151`, "#fff", 4) + rect(k > 0 ? x - 25 : x - 37, 160, 62, 12, 6, "#fff", ink(5));
};
const arm = (k: number, [pose, x, y, turn]: Hand) => {
  const d = `M${k * 50} 40Q${(k * 50 + x) / 2 + k * 16} ${(40 + y) / 2 + 20} ${x} ${y}`;
  return { sleeve: line(d, INK, 37) + line(d, "#189490", 25), hand: `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k > 0 ? -1 : 1} 1)">${HAND[pose]}${rect(-18, -6, 36, 13, 5, WINE, ink(5))}</g>` };
};
/** Drehpunkt für Bewegungen per CSS (Klassen ally-l, ally-r, ally-head) */
const joint = (name: string, x: number, y: number, s: string) => `<g transform="translate(${x} ${y})"><g class="ally-${name}"><g transform="translate(${-x} ${-y})">${s}</g></g></g>`;
/** ALLY im Hoodie, ohne ALLY_DEFS */
export function allyArt({ face = "froh", left = ["ruhig", -94, 106, 190], right = ["ruhig", 94, 106, -190], legs = true, front = false, sign }: AllyPose = {}): string {
  const l = arm(-1, left), r = arm(1, right), sleeves = joint("l", -50, 40, l.sleeve) + joint("r", 50, 40, r.sleeve);
  return (legs ? ellipse(0, 170, 92, 10, "#000", 'opacity=".28"') + leg(-1, TEAL) + leg(1, WINE) : "") + (front ? HOODIE + sleeves : sleeves + HOODIE)
    + joint("head", 0, 14, onHead(antler(1) + antler(-1) + CASE + fill(GLASS, "url(#aScr)", ink(7)) + GLINT + KNOBS + `<g transform="translate(-18 0)"><g class="ally-face${sign ? " ally-face-late" : ""}">${glow(FACES[face])}${both(ellipse(-60, -46, 10, 7, "#ff8fa6", 'opacity=".75"'))}</g>${sign ? `<g class="ally-sign">${sign}</g>` : ""}</g>`)) + joint("l ally-hand", -50, 40, l.hand) + joint("r ally-hand", 50, 40, r.hand);
}
/** Winkt: für den Endbildschirm */
export const ALLY_WAVES = `data:image/svg+xml,${encodeURIComponent(sprite(allyArt({ left: ["offen", -122, 14, -14] }), [-188, -196, 376, 388], 1, ALLY_DEFS).svg)}`;
