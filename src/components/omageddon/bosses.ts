// ============================================
// OMAgeddon — Endgegner aus beweglichen Teilen
// ============================================
// Jeder Endgegner besteht aus Einzelteilen (Kopf, Arme, Augen …) mit einem Drehpunkt. `pose` sagt für jeden Moment, wie
// sie stehen; der Renderer setzt sie zusammen. Das bewegt sich flüssig und braucht weniger Speicher als Einzelbilder.

import type { EnemyKind } from "@/lib/omageddon/data";
import { ALLY_DEFS, antler, CASE, GLASS, GLINT, glow, HAND, KNOBS, LIGHT, LOWER_KNOB, onHead, TEAL, WINE } from "./ally";
import { radial, blur, circle, ellipse, fill, GOLD, INK, ink, line, linear, mirror, range, rect, RED, sprite, type SpriteDef } from "./svg";

export type BossKind = Extract<EnemyKind, "mixer" | "helfi" | "boss" | "barista" | "rabatto" | "sellout" | "server" | "worm">;
type PartName = `boss_${string}`;

/** Was der Endgegner gerade tut */
export interface BossState {
  /** Laufende Zeit in Ticks */
  t: number;
  /** 0 = steht, 1 = läuft */
  walk: number;
  /** Blickrichtung zur Figur, Länge 1 */
  lx: number; ly: number;
  /** 0 bis 1: holt aus */
  wind: number;
  /** 1 im Moment des Angriffs, klingt ab */
  kick: number;
  mode: number;
  /** Wütend: spätere Phase oder wenig Leben */
  mad: boolean;
  /** Glücksrad dreht sich */
  cheer: boolean;
}
/** Verschiebung in Zeichnungs-Einheiten, Drehung im Bogenmaß */
export interface Move { x?: number; y?: number; r?: number; sx?: number; sy?: number; hide?: boolean }
export interface BossPart { name: PartName; at: [number, number]; /** Hängt an diesem Teil und bewegt sich mit */ on?: string }
export interface Rig {
  scale: number;
  /** Hier steht er: Beim Stauchen bleiben die Füße am Boden */
  foot: number;
  parts: Record<string, BossPart>;
  pose(s: BossState): Record<string, Move> & { root?: Move };
}

const both = (s: string) => s + mirror(s);
const T = ink(5);
const G = blur("g", 5);
const glowing = (d: string, c: string) => `<g opacity=".8" filter="url(#g)">${fill(d, c)}</g>` + fill(d, c);
const tube = (d: string, w: number, c: string) => line(d, INK, w + 13) + line(d, c, w);
const STEEL = linear("steel", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#f3f6ff"], [0.35, "#aab4cf"], [0.6, "#6d7796"], [1, "#363d57"]]);
const tag = (x: number, y: number, r: number) => `<g transform="translate(${x} ${y}) rotate(${r})">${fill("M-15 -9H9L18 0L9 9H-15Z", "#ff3d4f", ink(4))}${circle(11, 0, 2.6, "#fff")}<text x="-4" y="5" font-size="14" font-weight="800" fill="#fff" text-anchor="middle" font-family="Arial,sans-serif">%</text></g>`;

/** Zeichnung, Sichtfenster, Drehpunkt, Eltern-Teil. `alt`: erscheint nur in der wütenden Fassung */
interface Draw { art: string; box: SpriteDef["box"]; at: [number, number]; on?: string; alt?: boolean }

export const BOSS_PARTS: Record<PartName, SpriteDef> = {};
export const BOSS_SPRITES = {} as Record<BossKind, SpriteDef>;

function rig(kind: BossKind, scale: number, foot: number, box: SpriteDef["box"], defs: string, draw: Record<string, Draw>, pose: Rig["pose"]): Rig {
  const parts: Rig["parts"] = {};
  for (const [id, d] of Object.entries(draw)) {
    const name: PartName = `boss_${kind}_${id}`, [x, y] = d.at;
    // Der Drehpunkt wird zum Ankerpunkt der Zeichnung
    BOSS_PARTS[name] = sprite(`<g transform="translate(${-x} ${-y})">${d.art}</g>`, [d.box[0] - x, d.box[1] - y, d.box[2], d.box[3]], scale, defs);
    parts[id] = { name, at: d.at, on: d.on };
  }
  BOSS_SPRITES[kind] = sprite(Object.values(draw).filter((d) => !d.alt).map((d) => d.art).join(""), box, scale, defs);
  return { scale, foot, parts, pose };
}

const { sin, cos, abs, max, min } = Math;
/** Alle paar Sekunden einmal zwinkern */
const blink = (t: number, off = 0) => ((t + off) % 190 < 7 ? 0.12 : 1);
/** Schritt eines Beins: `k` versetzt links und rechts */
const step = (s: BossState, k: number, high = 13): Move => ({ x: cos(s.t * 0.17 + k) * 9 * s.walk, y: -max(0, sin(s.t * 0.17 + k)) * high * s.walk });
const jitter = (t: number, k: number) => sin(t * 2.7 + k) * 0.6 + sin(t * 4.3 + k * 2) * 0.4;

// ── Küchenwunder 3000 ──

const mFoot = (x: number) => tube(`M${x} 80Q${x * 1.15} 98 ${x * 1.2} 106`, 12, "#59638c") + ellipse(x * 1.2, 111, 23, 10, "#20253f", ink(7));
const mEye = "M-52 -88L-10 -74L-14 -54Q-34 -48 -50 -62Z";
const antenna = line("M-122 -96Q-140 -112 -134 -128", INK, 14) + line("M-122 -96Q-140 -112 -134 -128", "#59638c", 6) + circle(-134, -130, 9, "#ff4d5e", ink(5));
const mixer = rig("mixer", 0.9, 112, [-156, -150, 312, 280], G + STEEL + linear("mint", 'x1="0" y1="0" x2=".4" y2="1"', [[0, "#a9f7e0"], [0.4, "#3fbf9f"], [1, "#0f5548"]]), {
  f1: { art: mFoot(-86), box: [-146, 60, 84, 70], at: [-86, 80] }, f2: { art: mFoot(-30), box: [-76, 60, 80, 70], at: [-30, 80] },
  f3: { art: mFoot(34), box: [-2, 60, 84, 70], at: [34, 80] }, f4: { art: mFoot(86), box: [58, 60, 86, 70], at: [86, 80] },
  base: {
    art: fill("M34 80V-60H96Q112 -60 112 -40V80Z", "url(#mint)", ink(11)) + line("M102 -36V60", "#fff", 6, 'opacity=".5"') + rect(-124, 66, 248, 26, 12, "url(#mint)", ink(11)) + line("M-108 74H40", "#eafff8", 5, 'opacity=".8"')
      + rect(44, 2, 60, 26, 6, "#1c2138", ink(4)) + `<text x="74" y="22" font-family="Arial Black,Arial" font-weight="900" font-size="21" text-anchor="middle" fill="${GOLD}">3000</text>`,
    box: [-134, -70, 268, 172], at: [0, 80],
  },
  whisk: { art: `<g transform="translate(-52 -8)">${[-34, 0, 34].map((x) => line(`M0 -32C${x} -14 ${x} 24 0 38`, INK, 11) + line(`M0 -32C${x} -14 ${x} 24 0 38`, "#e4e9f8", 5)).join("")}</g>`, box: [-90, -50, 76, 90], at: [-52, -36], on: "head" },
  bowl: {
    art: fill("M-116 6H12Q12 66 -22 72H-82Q-116 66 -116 6Z", "url(#steel)", ink(11)) + ellipse(-52, 6, 64, 14, "#f7d9a4", ink(8)) + ellipse(-62, 4, 20, 5, "#fff3d6") + line("M-102 24Q-100 48 -84 60", "#fff", 7, 'opacity=".8"'),
    box: [-126, -14, 148, 94], at: [-52, 72],
  },
  antL: { art: antenna, box: [-150, -146, 40, 60], at: [-120, -94], on: "head" }, antR: { art: mirror(antenna), box: [110, -146, 40, 60], at: [114, -90], on: "head" },
  head: { art: fill("M-118 -50Q-118 -112 -54 -112H70Q116 -112 116 -72Q116 -36 82 -34H-88Q-118 -34 -118 -50Z", "url(#mint)", ink(11)) + line("M-96 -86Q-84 -100 -56 -100H54", "#f2fffb", 7, 'opacity=".85"') + rect(-94, -34, 84, 11, 4, "#1c2138"), box: [-128, -122, 254, 104], at: [92, -44] },
  eyes: { art: `<g transform="translate(-22 4)">${both(glowing(mEye, "#ff4d5e") + circle(-32, -66, 6, "#fff"))}</g>`, box: [-92, -104, 140, 74], at: [-22, -64], on: "head" },
  dial: { art: circle(78, -72, 22, "url(#steel)", ink(7)) + line("M78 -72V-87", RED, 7), box: [50, -100, 56, 56], at: [78, -72], on: "head" },
}, (s) => {
  const suck = s.mode === 1, toss = s.mode === 2, spin = s.t * (suck ? 1.1 : toss ? 0.7 : 0.28);
  return {
    f1: step(s, 0), f2: step(s, 3.1), f3: step(s, 0.6), f4: step(s, 3.7),
    // Zum Saugen klappt der Kopf hoch, beim Schleudern kippt die Schüssel
    head: { r: suck ? 0.2 + jitter(s.t, 1) * 0.025 : 0.035 * sin(s.t * 0.09) + 0.2 * s.kick, y: suck ? -6 : 0 },
    whisk: { sx: 0.68 + 0.32 * cos(spin), y: suck ? jitter(s.t, 2) * 4 : 0 }, bowl: { r: 0.03 * sin(s.t * 0.17) * s.walk + 0.24 * s.kick, y: -16 * s.kick, x: suck ? jitter(s.t, 3) * 4 : 0 },
    antL: { r: 0.22 * sin(s.t * 0.13) + (suck ? 0.5 : 0) }, antR: { r: -0.22 * sin(s.t * 0.13 + 1) + (suck ? -0.4 : 0) }, dial: { r: spin * 0.4 },
    eyes: { x: s.lx * 7, y: s.ly * 4, sy: blink(s.t) * (suck ? 0.75 : 1 + 0.25 * s.kick) },
    root: suck ? { x: jitter(s.t, 4) * 3, sx: 1.04, sy: 0.97 } : {},
  };
});

// ── ALLY, der Aufpasser: glatte Hülle, Fliege, Dauerlächeln. Er schwebt, und die Hände gehören nicht richtig zu ihm ──

const HULL = "M-60 14H60Q66 66 34 116Q0 126 -34 116Q-66 66 -60 14Z";
const BOW_TIE = fill("M0 40L-40 20V60ZM0 40L40 20V60Z", "url(#aWine)", ink(7)) + circle(0, 40, 11, "#c8353f", ink(6));
/** Schwebende Hand, Handgelenk bei x/y */
const floating = (x: number, y: number, r: number) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${x > 0 ? -1 : 1} 1)">${HAND.offen}${rect(-18, -6, 36, 13, 5, "#fff", ink(5))}${circle(0, 0.5, 3, WINE)}</g>`;
const face = (s: string) => onHead(`<g transform="translate(-18 0)">${glow(s)}</g>`);
const horn = (k: number, c: string) => onHead(antler(k) + [[64, -204], [32, -196], [84, -194]].map(([x, y]) => circle(x * k, y, 6.5, c, ink(4))).join(""));
const jet = (c: string) => ellipse(0, 150, 58, 15, c, 'opacity=".55" filter="url(#g2)"') + fill("M-24 118H24L12 152H-12Z", c, 'opacity=".7" filter="url(#aGlow)"') + ellipse(0, 119, 26, 6, c, ink(5));
const teeth = (light: string, gap: string) => fill("M-42 -46Q0 -34 42 -46Q36 -10 0 -10Q-36 -10 -42 -46Z", light) + line("M-28 -41V-16M-14 -38V-11M0 -37V-10M14 -38V-11M28 -41V-16", gap, 4);
const HORN_L = { box: [-94, -200, 94, 94] as SpriteDef["box"], at: [-20, -120] as [number, number], on: "head" }, HORN_R = { ...HORN_L, box: [0, -200, 94, 94] as SpriteDef["box"], at: [20, -120] as [number, number] };
const FACE = { box: [-86, -92, 140, 102] as SpriteDef["box"], on: "head" }, JET = { box: [-104, 104, 208, 92] as SpriteDef["box"], at: [0, 116] as [number, number] };
const HEAD_AT: [number, number] = [0, 16], EYES_AT: [number, number] = [-16, -64], MOUTH_AT: [number, number] = [-16, -38];

const helfi = rig("helfi", 0.76, 118, [-188, -196, 376, 388], ALLY_DEFS + blur("g2", 9) + linear("hot", 'x1="0" y1="0" x2=".4" y2="1"', [[0, "#b8452e"], [0.55, "#7a1f24"], [1, "#3a0c18"]]), {
  hull: { art: fill(HULL, "url(#aTv)", ink(9)) + both(fill("M-54 18L-12 18L-6 66L-26 58Z", "#d5dae6", ink(5))) + [78, 96].map((y) => circle(0, y, 4.5, "#2b3350")).join(""), box: [-74, 4, 148, 126], at: [0, 20] },
  jet: { art: jet("#5ff5e2"), ...JET }, jetMad: { art: jet("#ff8a3c"), ...JET, alt: true },
  hornL: { art: horn(-1, "#5ff5e2"), ...HORN_L }, hornR: { art: horn(1, "#5ff5e2"), ...HORN_R }, hornLMad: { art: horn(-1, "#ffb04a"), ...HORN_L, alt: true }, hornRMad: { art: horn(1, "#ffb04a"), ...HORN_R, alt: true },
  head: { art: onHead(CASE + fill(GLASS, "url(#aScr)", ink(7)) + GLINT + KNOBS), box: [-112, -142, 224, 170], at: HEAD_AT },
  screenMad: { art: onHead(fill(GLASS, "url(#hot)", ink(7)) + GLINT), box: [-94, -122, 154, 132], at: [-16, -56], on: "head", alt: true },
  eyes: { art: face(both(line("M-54 -64Q-36 -90 -18 -64", LIGHT, 10))), ...FACE, at: EYES_AT }, eyesMad: { art: face(both(fill("M-56 -88L-18 -72L-22 -54Q-40 -50 -54 -64Z", "#ffb04a"))), ...FACE, at: EYES_AT, alt: true },
  smile: { art: face(teeth(LIGHT, "#0b5558")), ...FACE, at: MOUTH_AT }, smileMad: { art: face(teeth("#ffb04a", "#4a1210")), ...FACE, at: MOUTH_AT, alt: true },
  bow: { art: BOW_TIE, box: [-48, 12, 96, 56], at: [0, 40] },
  gloveL: { art: floating(-118, 66, -10), box: [-160, 0, 84, 84], at: [-118, 60] }, gloveR: { art: floating(118, 66, 10), box: [76, 0, 84, 84], at: [118, 60] },
}, (s) => {
  const f = s.mad ? 0.16 : 0.08, a = sin(s.t * f), talk = 1 + 0.12 * abs(sin(s.t * 0.23)) + 0.12 * s.kick;
  // Hände: kreisen beim Schweben, gehen beim Ausholen hoch und zeigen dann nach unten. Wütend hält er sie abwehrend oben.
  const hand = (k: number): Move => ({ x: k * (9 * cos(s.t * f) - 18 * s.wind), y: a * 12 * k - (s.mad ? 50 : 0) - 56 * s.wind + 50 * s.kick, r: k * (0.14 * a + 0.5 * s.wind - 0.6 * s.kick) + (s.mad ? jitter(s.t, k) * 0.05 : 0) });
  const ear = (k: number): Move => ({ r: k * 0.05 * sin(s.t * 0.11) - 0.12 * s.lx * s.walk + (s.mad ? jitter(s.t, 5 * k) * 0.06 : 0) - k * 0.16 * s.kick });
  const flame: Move = { sx: 0.9 + 0.12 * jitter(s.t, 1), sy: 0.9 + 0.35 * abs(sin(s.t * 0.4)) + 0.4 * s.walk }, look: Move = { x: s.lx * 9, y: s.ly * 6 }, lips: Move = { x: s.lx * 6, y: s.ly * 4, sy: talk };
  return {
    root: { r: s.lx * 0.05 * s.walk }, jet: { ...flame, hide: s.mad }, jetMad: { ...flame, hide: !s.mad }, hull: { r: -0.05 * a },
    hornL: { ...ear(-1), hide: s.mad }, hornR: { ...ear(1), hide: s.mad }, hornLMad: { ...ear(-1), hide: !s.mad }, hornRMad: { ...ear(1), hide: !s.mad },
    head: { r: 0.05 * sin(s.t * 0.07) + s.lx * 0.06, y: 3 * a - 9 * s.wind + 9 * s.kick }, screenMad: { hide: !s.mad },
    eyes: { ...look, sy: blink(s.t), hide: s.mad }, eyesMad: { ...look, sy: blink(s.t) * (1 + 0.3 * s.kick), hide: !s.mad },
    smile: { ...lips, hide: s.mad }, smileMad: { ...lips, hide: !s.mad },
    bow: { r: 0.12 * sin(s.t * 0.14), sx: 1 + 0.12 * s.kick, y: 2 * a }, gloveL: hand(1), gloveR: hand(-1),
  };
});

// ── Der Absturz: Testbild, geplatzte Hülle, darunter Holz ──

const CABLES = ([["M-30 108Q-34 136 -56 150", WINE, -58, 152], ["M-8 112Q-10 142 -14 158", TEAL, -14, 160], ["M14 112Q18 140 30 154", "#7a3a8c", 31, 156], ["M34 104Q44 128 66 138", "#3f4a72", 69, 140]] as const).map(([d, c, x, y]) => {
  const from = Number(d.slice(1).split(" ")[0]);
  return { art: line(d, INK, 14) + line(d, c, 6) + `<g transform="translate(${x} ${y})">${rect(-8, -5, 16, 14, 3, "#c9d2ea", ink(4))}${line("M-3 10V18M3 10V18", "#ffd75e", 3)}</g>`, box: [min(from, x) - 18, 94, abs(from - x) + 36, 90] as SpriteDef["box"], at: [from, 110] as [number, number] };
});
/** Kopf des Absturzes: sitzt schief */
const askew = (s: string) => onHead(s, -7);
const BARS = ["#f2f2f2", "#f0d43a", "#35c8cf", "#3fbf5a", "#c94bc0", "#d8343f", "#3a55d8"];
const SNOW = range(70).map((i) => rect(-100 + ((i * 73) % 166), -34 + ((i * 37) % 44), 5 + (i % 7), 3, 0, i % 3 ? "#fff" : "#10131c", `opacity="${0.35 + (i % 5) * 0.12}"`)).join("");
const testCard = (over = "") => askew(`<clipPath id="glass"><path d="${GLASS}"/></clipPath><g clip-path="url(#glass)">${BARS.map((c, i) => rect(-100 + i * 23.5, -134, 24, 106, 0, c)).join("")}${rect(-100, -28, 170, 40, 0, "#4a5068")}${SNOW}${rect(-104, -96, 172, 9, 0, "#fff", 'opacity=".35"')}${over}</g>` + fill(GLASS, "none", ink(7)) + ([[INK, 7], ["#fff", 3]] as const).map(([c, w]) => line("M57 -112L42 -108L36 -120M42 -108L46 -96L59 -90", c, w)).join(""));
const outlined = (d: string) => line(d, INK, 17) + line(d, "#fff", 8);
const cross = (x: number) => outlined(`M${x - 13} -91L${x + 13} -65M${x + 13} -91L${x - 13} -65`);
const bolt = (x: number, y: number, r: number) => ({ art: `<g transform="translate(${x} ${y}) rotate(${r})">${fill("M2 -20L-10 2H-1L-5 20L10 -4H1Z", "#ffd75e", ink(4))}</g>`, box: [x - 28, y - 28, 56, 56] as SpriteDef["box"], at: [x, y] as [number, number] });
const SCREEN = { box: [-102, -124, 176, 144] as SpriteDef["box"], at: [-16, -56] as [number, number], on: "head" };
const BOLTS = [bolt(-128, -108, -12), bolt(136, -20, 18), bolt(92, -176, 24)];

const crash = rig("boss", 0.8, 118, [-188, -196, 376, 388], ALLY_DEFS + linear("bark", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#5a4032"], [0.5, "#33231c"], [1, "#1a110e"]]), {
  ...Object.fromEntries(CABLES.map((c, i) => [`c${i}`, c])),
  hull: {
    art: fill(HULL, "url(#bark)", ink(9)) + line("M-34 60Q-20 80 -30 104M8 74Q20 90 10 112M34 50Q24 70 30 90", "#8a6249", 3.5)
      + fill("M-60 14H60Q63 34 58 52L40 44L30 62L12 48L-2 70L-18 50L-34 66L-46 48L-62 56Q-62 34 -60 14Z", "url(#aTv)", ink(6)) + fill("M-62 72L-48 80L-46 100Q-58 86 -62 72Z", "url(#aTv)", ink(5)),
    box: [-74, 4, 148, 126], at: [0, 116],
  },
  hornR: { art: askew(antler(1)), box: [-14, -196, 100, 92], at: [6, -122], on: "head" },
  hornL: { art: askew(`<g transform="translate(-34 -152) rotate(-34) translate(20 142)">${antler(-1)}</g>` + line("M-20 -142L-14 -158M-26 -142L-28 -160", "#d8343f", 4)), box: [-140, -190, 134, 92], at: [-40, -128], on: "head" },
  head: { art: askew(CASE + line("M-104 -20L-92 6L-98 18M96 -130L84 -114L98 -106", "#6a7187", 4) + circle(85, -84, 11, "#1a1f33", ink(5)) + LOWER_KNOB), box: [-120, -152, 236, 192], at: HEAD_AT },
  screen: { art: testCard(), ...SCREEN }, screenMad: { art: testCard(rect(-104, -134, 176, 150, 0, "#c8102e", 'opacity=".55"')), ...SCREEN, alt: true },
  eyes: { art: askew(`<g transform="translate(-18 0)">${cross(-36)}${cross(36)}</g>`), box: [-92, -106, 146, 72], at: [-20, -70], on: "head" },
  mouth: { art: askew(`<g transform="translate(-18 0)">${outlined("M-34 -30L-22 -40L-10 -28L2 -40L14 -28L26 -40L36 -30")}</g>`), box: [-74, -56, 114, 52], at: [-16, -30], on: "head" },
  knob: { art: askew(line("M85 -84Q104 -92 112 -74", INK, 9) + line("M85 -84Q104 -92 112 -74", "#d8343f", 3.5) + circle(118, -66, 11, TEAL, ink(5))), box: [50, -102, 70, 56], at: [64, -86], on: "head" },
  bow: { art: `<g transform="rotate(-22 0 40)">${BOW_TIE}</g>`, box: [-52, -4, 104, 88], at: [0, 40] },
  gloveL: { art: floating(-126, 34, -46), box: [-184, -26, 90, 90], at: [-134, 22] }, gloveR: { art: floating(120, 92, 150), box: [74, 66, 90, 90], at: [128, 104] },
  ...Object.fromEntries(BOLTS.map((b, i) => [`z${i}`, b])),
}, (s) => {
  // Alle paar Augenblicke ruckt das Bild wie bei einer Störung
  const beat = floorMod(s.t, s.mad ? 26 : 43), bad = beat < 5, g = bad ? (floorMod(s.t, 86) < 43 ? 1 : -1) : 0, a = sin(s.t * 0.12);
  return {
    ...Object.fromEntries(CABLES.map((_, i) => [`c${i}`, { r: 0.3 * sin(s.t * 0.19 + i * 1.6) * (0.4 + 0.6 * s.walk), y: -9 * max(0, sin(s.t * 0.19 + i * 1.6)) * s.walk } as Move])),
    // Funken springen kurz und immer woanders
    ...Object.fromEntries(BOLTS.map((_, i) => [`z${i}`, { hide: floorMod(s.t + i * 17, 51) > 15 && s.kick < 0.3, r: 0.4 * jitter(s.t, i), sx: 1 + 0.3 * s.kick, sy: 1 + 0.3 * s.kick } as Move])),
    root: { r: 0.08 * a + g * 0.04, x: g * 5, y: -20 }, hull: { r: -0.04 * a }, head: { r: 0.07 * sin(s.t * 0.08) - 0.1 * s.kick, y: -4 * abs(a) - 6 * s.wind },
    hornL: { r: 0.22 * sin(s.t * 0.21) + g * 0.2 - 0.4 * s.kick }, hornR: { r: 0.05 * sin(s.t * 0.13) + g * 0.08 }, knob: { r: 0.45 * sin(s.t * 0.17) + g * 0.3 },
    gloveL: { x: 8 * sin(s.t * 0.09), y: 10 * a - 20 * s.wind + 16 * s.kick, r: 0.3 * a + 0.4 * s.wind - 1.1 * s.kick }, gloveR: { x: 8 * cos(s.t * 0.11), y: -10 * a - 40 * s.wind, r: 0.5 * sin(s.t * 0.1) + 0.8 * s.kick },
    screen: { x: g * 4, hide: s.mad }, screenMad: { x: g * 4, hide: !s.mad },
    eyes: { x: s.lx * 6 + g * 9, y: s.ly * 4, sy: 1 + 0.25 * s.kick - 0.35 * s.wind }, mouth: { x: s.lx * 4 - g * 7, sy: 1 + 0.7 * s.wind + 0.25 * sin(s.t * 0.5), sx: 1 + 0.15 * s.kick }, bow: { r: 0.3 * sin(s.t * 0.17) },
  };
});
function floorMod(a: number, b: number): number { return a % b; }

const BOW = linear("bow", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#ff7a88"], [0.5, "#e32c40"], [1, "#7d1020"]]);

// ── Der Vollautomat ──

const bLeg = (x: number) => tube(`M${x} 74Q${x * 1.2} 94 ${x * 1.15} 104`, 12, "#717a94") + ellipse(x * 1.15, 110, 25, 11, "#20253f", ink(7));
const nozzle = tube("M-90 -8Q-128 -10 -130 18", 12, "#b9c0d2") + fill("M-146 16H-114L-120 40H-140Z", "url(#steel)", ink(7)) + ellipse(-130, 41, 9, 4, "#ffd9a0");
const bEye = "M-52 -34Q-34 -48 -14 -34L-14 -16Q-34 -8 -52 -18Z", bEyeMad = "M-52 -44L-12 -28L-15 -10Q-36 -4 -50 -20Z";
const barista = rig("barista", 0.86, 112, [-160, -164, 320, 292], G + STEEL + linear("shell", 'x1="0" y1="0" x2=".5" y2="1"', [[0, "#ff8a5c"], [0.4, "#c23428"], [1, "#4f0d1a"]]) + linear("glass", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#ffe9c888"], [0.5, "#c98f5a77"], [1, "#6b3a2099"]]), {
  legL: { art: bLeg(-52), box: [-96, 56, 72, 74], at: [-52, 76] }, legR: { art: bLeg(52), box: [24, 56, 72, 74], at: [52, 76] },
  armL: { art: nozzle, box: [-160, -30, 86, 86], at: [-92, -8] }, armR: { art: mirror(nozzle), box: [74, -30, 86, 86], at: [92, -8] },
  beans: { art: range(11).map((i) => `<g transform="translate(${-46 + (i % 6) * 18 + (i > 5 ? 9 : 0)} ${-104 - Math.floor(i / 6) * 13}) rotate(${i * 47})">${ellipse(0, 0, 9, 6.5, "#5a2f16", ink(3))}${line("M-6 0Q0 3 6 0", "#2a1208", 2)}</g>`).join(""), box: [-60, -130, 120, 40], at: [0, -104] },
  glass: { art: fill("M-54 -96L-66 -142H66L54 -96Z", "url(#glass)", ink(9)) + line("M-50 -132L-44 -106", "#fff", 6, 'opacity=".6"'), box: [-74, -150, 148, 60], at: [0, -96] },
  lid: { art: rect(-72, -152, 144, 15, 7, "#2a2f45", ink(7)) + rect(-12, -160, 24, 10, 4, "#59638c", T), box: [-80, -166, 160, 34], at: [64, -144] },
  body: {
    art: fill("M-98 78V-74Q-98 -98 -74 -98H74Q98 -98 98 -74V78Q98 88 88 88H-88Q-98 88 -98 78Z", "url(#shell)", ink(11)) + line("M-82 -66Q-82 -84 -64 -84H48", "#ffd9c0", 7, 'opacity=".85"') + line("M86 -56V64", "#ff9d7a", 4, 'opacity=".5"')
      + rect(-72, -66, 144, 66, 15, "#160a0c", ink(8)) + rect(-58, 14, 116, 62, 9, "#0e0a10", ink(7)) + rect(-20, 10, 40, 16, 5, "url(#steel)", ink(5)) + both(rect(-14, 24, 9, 9, 2, "#717a94", ink(3)) + circle(-44, 30, 6, "#6ee787", ink(3)) + circle(-44, 48, 6, GOLD, ink(3))),
    box: [-106, -106, 212, 202], at: [0, 82],
  },
  drip: { art: both(line("M-9.5 35V52", "#8a4a22", 5)), box: [-16, 30, 32, 28], at: [0, 34] },
  cup: { art: fill("M-22 48H22L17 72H-17Z", "#fff", ink(5)) + line("M22 53Q34 54 30 63Q26 68 19 66", "#fff", 5) + ellipse(0, 49, 20, 4.5, "#5a2f16"), box: [-28, 42, 66, 36], at: [0, 72] },
  eyes: { art: both(glowing(bEye, "#ffc04a") + circle(-30, -26, 6, "#2a0a08")), box: [-66, -60, 132, 66], at: [0, -26] }, eyesMad: { art: both(glowing(bEyeMad, "#ff5230") + circle(-30, -24, 6, "#2a0a08")), box: [-66, -60, 132, 66], at: [0, -26], alt: true },
  tag: { art: `<g transform="translate(78 40) rotate(-12) scale(1.5)">${tag(0, 0, 0)}</g>`, box: [44, 14, 72, 52], at: [98, 34] },
}, (s) => {
  // Druck baut sich auf (1), Dampf (2), Kaffee werfen (3)
  const load = s.mode === 1 ? s.wind : 0, steam = s.mode === 2 ? 1 : 0, shake = load + steam, pump = abs(sin(s.t * 0.17)) * s.walk;
  const arm = (k: number): Move => ({ r: k * (0.12 * sin(s.t * 0.1) + 0.75 * load + 0.95 * steam) + jitter(s.t, k) * 0.07 * shake - k * 0.7 * s.kick * (steam ? 0 : 1) });
  const swell: Move = { x: jitter(s.t, 1) * 4 * shake };
  return {
    root: { sx: 1 + 0.1 * load - 0.05 * steam, sy: 1 + 0.06 * load - 0.08 * steam }, legL: step(s, 0, 16), legR: step(s, Math.PI, 16), armL: arm(1), armR: arm(-1),
    body: { ...swell, r: 0.035 * sin(s.t * 0.17) * s.walk }, beans: { ...swell, y: -4 * abs(jitter(s.t, 3)) * (0.3 + shake) - 7 * pump - 8 * s.kick }, glass: swell,
    lid: { ...swell, r: 0.05 * pump + 0.16 * load * abs(jitter(s.t, 6)) + 0.55 * steam + 0.4 * s.kick, y: -3 * pump },
    drip: { sy: 0.4 + 0.8 * ((s.t * 0.06) % 1), hide: s.mode !== 0 }, cup: { ...swell, y: -9 * s.kick, r: 0.06 * jitter(s.t, 4) * shake },
    eyes: { x: s.lx * 7 + (swell.x ?? 0), y: s.ly * 4, sy: blink(s.t) * (1 - 0.45 * load), hide: s.mad }, eyesMad: { x: s.lx * 7 + (swell.x ?? 0), y: s.ly * 4, sy: blink(s.t) * (1 - 0.35 * load), hide: !s.mad },
    tag: { r: 0.25 * sin(s.t * 0.15) },
  };
});

// ── RABATTO: Verkaufsautomat im Goldanzug, in der letzten Phase ist der Anzug geplatzt ──

const rLeg = (x: number, burst: boolean) => tube(`M${x} 88L${x} 118`, 18, burst ? "#717a94" : "#3a2a60") + ellipse(x + 6 * Math.sign(x), 126, 28, 12, "#1a1226", ink(7)) + ellipse(x + 2 * Math.sign(x), 122, 12, 3, "#8d7ab8", 'opacity=".7"');
const rArm = (x: number, y: number, hx: number, hy: number, burst: boolean) => {
  const d = `M${x} ${y}Q${(x + hx) / 2 + (hx > 0 ? 16 : -16)} ${(y + hy) / 2 + 14} ${hx} ${hy}`;
  return tube(d, 17, burst ? "#b9c0d2" : "#e0a92e") + (burst ? "" : circle(hx, hy, 13, "#fff", ink(5))) + circle(hx + (hx > 0 ? 9 : -9), hy - 6, 15, "#f7f3ff", ink(6));
};
const GOODS = [["#e0463c", "#ffd75e"], ["#1f8f97", "#7ff0df"], ["#7b3fd6", "#ffc02e"]];
const shelf = (y: number, k: number, burst: boolean) => range(4).map((i) => {
  const c = GOODS[(i + k) % 3], fall = burst && (i + k) % 3 === 0;
  return `<g transform="translate(${-51 + i * 28} ${y + (fall ? 5 : 0)}) rotate(${fall ? 24 : 0})">${rect(0, 0, 19, 23, 3, c[0], ink(3))}${rect(3, 8, 13, 6, 1, c[1])}</g>`;
}).join("") + line(`M-58 ${y + 27}H60`, "#c8d4f0", 4);
const rBody = (burst: boolean) => rect(-92, -126, 184, 224, 24, "url(#case)", ink(11)) + line("M-76 -96Q-76 -112 -58 -112H40", "#f4e0ff", 7, 'opacity=".8"') + rect(-70, -106, 140, 62, 18, "#120a20", ink(8))
  + rect(-64, -34, 128, 96, 9, "#1a1030", ink(8)) + shelf(-30, 0, burst) + shelf(4, 1, burst) + shelf(36, 2, burst) + fill("M-58 -28H-24L-54 40H-58Z", "#fff", 'opacity=".14"') + (burst ? line("M20 -34L6 -6L24 10L4 34L18 62M6 -6L-26 6", "#dfe6ff", 4) : "") + rect(-34, 70, 68, 20, 6, "#120a20", ink(6))
  + (burst
    ? fill("M-92 -28L-74 -14L-84 6L-66 22L-82 44L-62 58L-78 96H-92Z", "url(#gold)", ink(6)) + mirror(fill("M-92 -20L-70 -6L-86 18L-68 34L-80 60L-64 74L-76 96H-92Z", "url(#gold)", ink(6)))
    : both(fill("M-92 -34L-62 -36L-22 98H-92Z", "url(#gold)", ink(7)) + fill("M-74 -35L-50 -30L-38 18L-62 0L-52 -10Z", "#fff0b0", ink(5)) + circle(-34, 78, 6, "#fff0b0", ink(3))));
const RABATTO_DEFS = G + BOW + linear("case", 'x1="0" y1="0" x2=".5" y2="1"', [[0, "#a477ff"], [0.45, "#5a2fb0"], [1, "#22104f"]]) + linear("gold", 'x1="0" y1="0" x2=".4" y2="1"', [[0, "#fff0a8"], [0.4, "#e0a92e"], [1, "#7d4c08"]]) + linear("hair", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#d98a3a"], [1, "#6e3512"]]);
const bigTag = (y: number) => `<g transform="translate(138 ${y}) rotate(-14) scale(1.9)">${tag(0, 0, 0)}</g>`;
const RABATTO_BOX: SpriteDef["box"] = [-180, -186, 360, 334];

const rabatto = rig("rabatto", 0.86, 130, RABATTO_BOX, RABATTO_DEFS, {
  legL: { art: rLeg(-44, false), box: [-90, 70, 76, 74], at: [-44, 90] }, legR: { art: rLeg(44, false), box: [14, 70, 76, 74], at: [44, 90] },
  armL: { art: rArm(-86, -6, -132, 34, false), box: [-166, -28, 102, 86], at: [-86, -6] }, armR: { art: rArm(86, -8, 128, -52, false) + bigTag(-80), box: [62, -114, 118, 132], at: [86, -8] },
  body: { art: rBody(false), box: [-100, -134, 200, 242], at: [0, 92] },
  eyes: { art: both(glowing("M-46 -84Q-30 -98 -12 -82L-14 -66Q-30 -58 -46 -68Z", "#ffe45c") + circle(-28, -74, 5, "#2a0a08")), box: [-60, -106, 120, 60], at: [0, -76], on: "body" },
  mouth: { art: fill("M-30 -60Q0 -34 30 -60Q0 -50 -30 -60Z", "#fff", ink(3)), box: [-36, -66, 72, 26], at: [0, -58], on: "body" },
  bow: { art: fill("M0 -28L-30 -42V-12Z", "url(#bow)", ink(5)) + fill("M0 -28L30 -42V-12Z", "url(#bow)", ink(5)) + circle(0, -28, 8, "#ff7a8c", ink(4)), box: [-38, -50, 76, 46], at: [0, -28], on: "body" },
  hair: { art: fill("M-66 -122Q-70 -158 -22 -156Q22 -176 58 -148Q76 -138 66 -118Q40 -136 6 -130Q-34 -126 -66 -122Z", "url(#hair)", ink(8)) + line("M-46 -138Q-10 -152 36 -146", "#ffcf8a", 5, 'opacity=".7"'), box: [-76, -174, 152, 62], at: [-52, -126], on: "body" },
}, (s) => {
  const a = sin(s.t * 0.12), bounce = abs(sin(s.t * 0.17)) * s.walk, party = s.cheer ? 1 : 0, wave = sin(s.t * 0.3);
  return {
    root: { r: 0.05 * sin(s.t * 0.17) * s.walk + 0.05 * wave * party, y: -10 * abs(wave) * party }, legL: step(s, 0, 17), legR: step(s, Math.PI, 17),
    // Wedelt mit dem Preisschild, holt damit aus und wirft; am Glücksrad reißt er beide Arme hoch
    armL: { r: 0.28 * a + party * (1.9 + 0.3 * wave) - 0.3 * s.kick }, armR: { r: 0.18 * sin(s.t * 0.2) - 0.3 * s.wind + 1.1 * s.kick - party * (0.35 + 0.2 * wave) },
    body: { r: 0.03 * a - 0.07 * s.wind + 0.09 * s.kick }, eyes: { x: s.lx * 7, y: s.ly * 4, sy: blink(s.t) }, mouth: { sy: 1 + 1.1 * abs(sin(s.t * 0.26)) * (party || s.wind > 0 ? 1 : 0.35) + s.kick, x: s.lx * 4 },
    bow: { r: 0.14 * sin(s.t * 0.17) + party * s.t * 0.25 }, hair: { r: -0.12 * bounce - 0.35 * s.kick - 0.2 * party * abs(wave), y: -11 * bounce - 14 * s.kick - 16 * party * abs(wave) },
  };
});

const SPRING = "M84 -112Q104 -132 92 -146T112 -166";
const sellout = rig("sellout", 0.86, 130, RABATTO_BOX, RABATTO_DEFS, {
  legL: { art: rLeg(-44, true), box: [-90, 70, 76, 74], at: [-44, 90] }, legR: { art: rLeg(44, true), box: [14, 70, 76, 74], at: [44, 90] },
  armL: { art: rArm(-86, -6, -132, 34, true), box: [-166, -28, 102, 86], at: [-86, -6] }, armR: { art: rArm(86, -8, 128, -66, true) + bigTag(-92), box: [62, -126, 118, 144], at: [86, -8] },
  spring: { art: line(SPRING, INK, 9) + line(SPRING, "#dfe6ff", 4) + circle(112, -168, 7, "#ff5230", ink(4)), box: [74, -184, 52, 82], at: [84, -110], on: "body" },
  body: { art: rBody(true), box: [-100, -134, 200, 242], at: [0, 92] },
  spark: { art: fill("M-104 -122l9 13h-8l7 14l-18 -17h9z", "#fff27a", ink(3)), box: [-120, -128, 34, 40], at: [-103, -108], on: "body" },
  eyes: { art: both(glowing("M-48 -92L-10 -76L-14 -60Q-34 -54 -46 -70Z", "#ff5230") + circle(-28, -74, 5, "#2a0a08")), box: [-62, -106, 124, 66], at: [0, -76], on: "body" },
  mouth: { art: line("M-30 -52L-18 -57L-6 -51L6 -57L18 -51L30 -56", "#ff5230", 6), box: [-38, -64, 76, 20], at: [0, -54], on: "body" },
}, (s) => {
  const a = sin(s.t * 0.2);
  return {
    root: { r: 0.08 * a * (0.4 + 0.6 * s.walk), x: jitter(s.t, 1) * 2 }, legL: step(s, 0, 20), legR: step(s, Math.PI, 20),
    armL: { r: 0.35 + 0.4 * a + 0.9 * s.wind - 0.5 * s.kick }, armR: { r: 0.15 + 0.35 * sin(s.t * 0.23) - 0.3 * s.wind + 1.3 * s.kick }, body: { r: 0.03 * jitter(s.t, 2) + 0.1 * s.kick, y: -5 * abs(a) },
    spring: { r: 0.35 * sin(s.t * 0.45), sy: 1 + 0.25 * sin(s.t * 0.6) + 0.5 * s.kick }, spark: { hide: sin(s.t * 0.9) < 0, x: 5 * jitter(s.t, 4), y: -8 * abs(jitter(s.t, 3)) },
    eyes: { x: s.lx * 7, y: s.ly * 4, sy: blink(s.t) * (1 + 0.3 * s.kick) }, mouth: { sy: 1 + 0.8 * abs(sin(s.t * 0.4)) + s.wind },
  };
});

// ── Der alte Server: ein vergilbter Turm-Rechner voller Aufkleber, der seit der ersten LAN-Party läuft ──

const SERVER_DEFS = G + linear("beige", 'x1="0" y1="0" x2=".6" y2="1"', [[0, "#fff6dc"], [0.45, "#dccda2"], [1, "#8d7b52"]]) + linear("side", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#a8956a"], [1, "#6d5d3c"]]) + linear("tube", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#12263a"], [1, "#071019"]]);
/** Netzwerkkabel als Arm, am Ende der Stecker */
const cableArm = (k: number) => { const d = `M${70 * k} 4C${112 * k} -8 ${128 * k} 30 ${120 * k} 54`; return tube(d, 9, k < 0 ? "#2f9fe0" : "#f0a32e") + `<g transform="translate(${120 * k} 66) rotate(${-8 * k})">${rect(-15, -12, 30, 30, 5, "#e8f1f7", ink(6))}${range(4).map((i) => line(`M${-8 + i * 5.4} 6V16`, GOLD, 3)).join("")}${rect(-7, -20, 14, 11, 3, "#b9c8d4", ink(4))}</g>`; };
const caster = (x: number) => rect(x - 9, 94, 18, 16, 4, "#6d7796", ink(5)) + ellipse(x, 116, 17, 12, "#20253f", ink(6)) + circle(x, 116, 4, "#8e98b8");
const banana = `<g transform="translate(-50 34) rotate(-16)">${fill("M-17 -8Q-4 12 18 2Q22 -2 19 -6Q2 0 -9 -13Z", "#ffd84a", ink(4))}</g>`;
const hair = "M-46 -122C-60 -160 -20 -166 -18 -136S14 -172 26 -140S66 -158 50 -122";
const pixelEye = (x: number, c: string) => rect(x - 13, -94, 26, 24, 3, c);
const server = rig("server", 0.84, 122, [-158, -176, 316, 312], SERVER_DEFS, {
  hair: { art: line(hair, INK, 16) + line(hair, "#3a4470", 8) + line("M-30 -122C-40 -150 -2 -156 2 -126M10 -124C22 -156 44 -150 40 -122", INK, 13) + line("M-30 -122C-40 -150 -2 -156 2 -126M10 -124C22 -156 44 -150 40 -122", "#c8353f", 5.5), box: [-70, -178, 140, 70], at: [0, -120], on: "body" },
  wheelL: { art: caster(-50), box: [-78, 86, 56, 50], at: [-50, 98] }, wheelR: { art: caster(50), box: [22, 86, 56, 50], at: [50, 98] },
  armL: { art: cableArm(-1), box: [-156, -18, 100, 116], at: [-72, 4] }, armR: { art: cableArm(1), box: [56, -18, 100, 116], at: [72, 4] },
  body: {
    art: fill("M70 -122L92 -106V90L70 104Z", "url(#side)", ink(9)) + rect(-80, -126, 156, 230, 13, "url(#beige)", ink(11)) + line("M-66 -112V84", "#fff", 6, 'opacity=".75"')
      + rect(-62, -106, 120, 50, 8, "url(#tube)", ink(6)) + rect(-60, -46, 116, 17, 4, "#b3a274", ink(5))
      // Lüftungsschlitze, Netzschalter, Aufkleber und Klebeband
      + range(4).map((i) => line(`M-8 ${66 + i * 8}H54`, "#7d6c44", 4)).join("") + circle(46, -14, 8, "#dccda2", ink(4)) + circle(46, -14, 3.4, "#5be08a") + banana
      + `<g transform="translate(-34 0) rotate(-7)">${rect(-28, -11, 56, 23, 4, WINE, ink(4))}<text y="6" font-family="Arial Black,Arial" font-weight="900" font-size="14" text-anchor="middle" fill="#fff">LAN 1</text></g>`
      + `<g transform="translate(-42 74) rotate(9)">${fill("M0 -15L5 -5L16 -4L8 4L10 15L0 9L-10 15L-8 4L-16 -4L-5 -5Z", TEAL, ink(4))}</g>` + `<g transform="translate(52 -124) rotate(24)">${rect(-22, -7, 44, 14, 2, "#c9ced8", 'opacity=".95" stroke="#8e96a8" stroke-width="2"')}</g>`,
    box: [-92, -146, 196, 264], at: [0, 104],
  },
  eyes: { art: ["#4affc0"].map((c) => `<g opacity=".8" filter="url(#g)">${pixelEye(-28, c)}${pixelEye(24, c)}</g>` + pixelEye(-28, c) + pixelEye(24, c)).join("") + rect(-34, -90, 8, 8, 1, "#fff") + rect(18, -90, 8, 8, 1, "#fff"), box: [-60, -106, 116, 50], at: [-2, -82], on: "body" },
  // Bluescreen
  eyesMad: { art: rect(-60, -104, 116, 46, 7, "#1f56e8") + line("M-40 -94L-16 -72M-16 -94L-40 -72M12 -94L36 -72M36 -94L12 -72", "#fff", 7), box: [-62, -106, 120, 50], at: [-2, -81], on: "body", alt: true },
  // Das Laufwerk ist der Mund, die Scheibe die Zunge
  tray: { art: ellipse(-2, -26, 40, 14, "#cfd8ea", ink(5)) + ellipse(-2, -26, 9, 4, "#5a6480") + line("M-30 -28Q-22 -36 -8 -37", "#ff9ad8", 4) + rect(-54, -45, 104, 13, 3, "#dccda2", ink(5)), box: [-62, -54, 120, 48], at: [-2, -44], on: "body" },
  fan: { art: range(5).map((i) => `<g transform="translate(22 34) rotate(${i * 72})">${fill("M0 -4Q14 -14 8 -25Q-6 -26 0 -4Z", "#59638c", ink(3))}</g>`).join("") + circle(22, 34, 6, "#20253f"), box: [-8, 4, 60, 60], at: [22, 34], on: "fanBox" },
  fanBox: { art: circle(22, 34, 28, "none", 'stroke="#6d5d3c" stroke-width="5"') + line("M22 7V61M-5 34H49", "#6d5d3c", 3), box: [-10, 2, 64, 64], at: [22, 34], on: "body" },
}, (s) => {
  const hum = jitter(s.t, 1) * (s.mad ? 2.4 : 0.8), a = sin(s.t * 0.11), out = max(s.kick, s.wind * 0.55);
  return {
    root: { r: 0.035 * sin(s.t * 0.17) * s.walk + (s.mad ? 0.03 * jitter(s.t, 3) : 0), x: hum }, wheelL: { r: 0.25 * sin(s.t * 0.3) * s.walk }, wheelR: { r: -0.25 * sin(s.t * 0.3) * s.walk },
    armL: { r: 0.16 * a + 0.5 * s.wind - 0.7 * s.kick }, armR: { r: -0.16 * a - 0.5 * s.wind + 0.7 * s.kick }, body: { r: 0.02 * a - 0.06 * s.wind + 0.08 * s.kick },
    eyes: { x: s.lx * 9, y: s.ly * 5, sy: blink(s.t), hide: s.mad }, eyesMad: { hide: !s.mad || sin(s.t * 0.11) > 0.93 }, tray: { y: 13 * out, sy: 1 + 0.35 * out }, fan: { r: s.t * (0.12 + 0.3 * s.wind + (s.mad ? 0.35 : 0)) },
    hair: { r: 0.05 * sin(s.t * 0.19), sy: 1 + 0.12 * s.kick },
  };
});

// ── Der Holzwurm: nur der Kopf, der Körper läuft als eigene Stücke hinterher (wormpart) ──

const WORM_DEFS = G + radial("larva", 'cx=".38" cy=".28" r=".85"', [[0, "#fff6df"], [0.5, "#f0cf9c"], [1, "#a8703c"]]) + radial("cap", 'cx=".4" cy=".25" r=".9"', [[0, "#d98a4a"], [0.6, "#8e4a20"], [1, "#4a2410"]]) + linear("goggle", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#e8fbff"], [1, "#6fc4e0"]]);
const jaw = fill("M-18 20Q-46 26 -44 50Q-38 70 -12 66Q-24 58 -25 49L-17 52L-18 43L-10 43Q-14 34 -12 28Z", "#8e4a20", ink(6)) + line("M-34 34Q-38 48 -28 57", "#e0a070", 4);
const worm = rig("worm", 0.74, 62, [-86, -92, 172, 178], WORM_DEFS, {
  head: {
    art: circle(0, 0, 58, "url(#larva)", ink(10)) + fill("M-57 -6Q-54 -58 0 -58Q54 -58 57 -6Q30 -24 0 -22Q-30 -24 -57 -6Z", "url(#cap)", ink(6)) + line("M-38 -34Q-22 -49 2 -49", "#ffd0a0", 6, 'opacity=".8"') + both(circle(-41, 20, 9, "#f2907a", 'opacity=".65"')),
    box: [-68, -68, 136, 136], at: [0, 40],
  },
  // Kariertes Mundtuch: Für ihn ist die Werkstatt ein Buffet
  napkin: { art: fill("M-42 42Q0 58 42 42L26 74Q0 84 -26 74Z", "#fff", ink(6)) + line("M-24 50L-17 74M0 53V79M24 50L17 74M-34 60Q0 72 34 60", "#e0463c", 4.5), box: [-52, 32, 104, 56], at: [0, 46], on: "head" },
  mouth: { art: ellipse(0, 32, 19, 11, "#4a1410", ink(5)) + rect(-9, 22, 8, 9, 2, "#fff") + rect(1, 22, 8, 9, 2, "#fff"), box: [-26, 16, 52, 34], at: [0, 28], on: "head" },
  jawL: { art: jaw, box: [-48, 14, 52, 66], at: [-20, 26], on: "head" }, jawR: { art: mirror(jaw), box: [-4, 14, 52, 66], at: [20, 26], on: "head" },
  strap: { art: line("M-58 -6H58", INK, 17) + line("M-57 -6H57", "#e0a92e", 8), box: [-70, -18, 140, 24], at: [0, -6], on: "head" },
  goggles: { art: both(circle(-24, -4, 23, "#ffd04a", ink(6)) + circle(-24, -4, 16, "url(#goggle)", ink(4))) + line("M-4 -6H4", INK, 9), box: [-54, -34, 108, 60], at: [0, -4], on: "head" },
  pupils: { art: both(circle(-24, -4, 7.5, INK) + circle(-27, -7, 2.6, "#fff")), box: [-36, -16, 72, 24], at: [0, -4], on: "head" },
  brows: { art: both(line("M-42 -32L-12 -22", INK, 8)), box: [-50, -40, 100, 26], at: [0, -28], on: "head", alt: true },
  dust: { art: [[-30, -52], [8, -62], [36, -48]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 50})">${rect(-7, -3, 14, 6, 2, "#ffe0a8", ink(3))}</g>`).join(""), box: [-44, -74, 94, 36], at: [0, -54], on: "head" },
}, (s) => {
  const chew = abs(sin(s.t * 0.16)) * 0.22 + 0.5 * s.wind + 0.4 * s.kick;
  return {
    root: { r: s.lx * 0.12 }, head: { r: 0.05 * sin(s.t * 0.14), sx: 1 + 0.03 * sin(s.t * 0.17), sy: 1 - 0.03 * sin(s.t * 0.17) }, jawL: { r: chew }, jawR: { r: -chew }, mouth: { sy: 0.7 + chew },
    pupils: { x: s.lx * 6, y: s.ly * 6 }, goggles: { y: -5 * s.kick }, brows: { hide: !s.mad }, dust: { y: -14 * s.kick, r: 0.1 * s.kick }, napkin: { r: 0.06 * sin(s.t * 0.17) },
  };
});

export const RIGS: Record<BossKind, Rig> = { mixer, helfi, boss: crash, barista, rabatto, sellout, server, worm };
/** Weitere Bilder zu diesen beiden */
export const STORY_BOSS_SPRITES = {
  wormpart: sprite(both(line("M-34 28L-46 44", INK, 14) + line("M-34 28L-46 44", "#c98a4a", 6)) + circle(0, 0, 47, "url(#larva)", ink(9)) + line("M-40 -14Q0 -34 40 -14M-44 8Q0 -10 44 8M-36 27Q0 12 36 27", "#b87a42", 5, 'opacity=".75"') + line("M-28 -27Q-14 -38 4 -38", "#fff", 6, 'opacity=".8"'), [-62, -58, 124, 118], 0.82, WORM_DEFS),
  /** Aufgeworfener Boden über dem grabenden Wurm */
  mound: sprite(ellipse(0, 6, 60, 26, "#05060e", 'opacity=".5" filter="url(#g)"') + fill("M-56 8Q-46 -16 -26 -12Q-18 -34 4 -28Q24 -34 32 -12Q52 -12 56 8Q30 24 0 22Q-34 24 -56 8Z", "#c98f50", ink(6)) + line("M-34 2Q-20 -8 -8 0M10 -12Q22 -16 28 -4M-8 -18L2 -22", "#ffe0a8", 5) + fill("M-22 -14L-14 -36L-6 -14ZM16 -10L30 -28L30 -6Z", "#8a5a30", ink(5)), [-70, -46, 140, 82], 1, G),
  /** Loch mit zersplittertem Rand */
  hole: sprite(fill("M-62 0L-50 -10L-54 -22L-34 -20L-22 -34L-8 -24L12 -36L22 -22L46 -26L46 -10L64 0L48 8L50 20L30 20L18 32L2 24L-16 32L-26 20L-48 22L-46 8Z", "#a8703c", ink(5)) + ellipse(0, -1, 42, 19, "#0a0608", ink(4)), [-72, -44, 144, 84], 1, G),
  splinter: sprite(fill("M-30 -4L-8 -9L30 0L-6 9L-26 5Z", "#e8b878", ink(6)) + line("M-18 -1H12", "#8a5a30", 3), [-38, -18, 76, 36], 0.8, G),
};
export const STORY_BOSS = /^boss_(server|worm)_/;
export const isBossKind = (k: EnemyKind): k is BossKind => k in RIGS;
/** Teile, die nur die Kaffeefahrt braucht */
export const TRIP_BOSS = /^boss_(barista|rabatto|sellout)_/;

export interface Placed { name: PartName; x: number; y: number; r: number; sx: number; sy: number }
/** Setzt die Teile zusammen: Lage relativ zur Mitte des Endgegners in Welt-Einheiten. `calm`: ruhiger für „Bewegung reduzieren“ */
export function assemble(kind: BossKind, s: BossState, squash: { sx: number; sy: number; r: number }, calm = false): Placed[] {
  const { parts, pose, scale, foot } = RIGS[kind], moves = pose(s), k = calm ? 0.3 : 1, out: Placed[] = [];
  const get = (id: string) => { const m = moves[id] ?? {}; return { x: (m.x ?? 0) * k, y: (m.y ?? 0) * k, r: (m.r ?? 0) * k, sx: m.sx ?? 1, sy: m.sy ?? 1, hide: !!m.hide }; };
  const root = get("root"), rr = root.r + squash.r * k, rc = cos(rr), rs = sin(rr), rx = root.sx * squash.sx, ry = root.sy * squash.sy;
  for (const [id, p] of Object.entries(parts)) {
    const m = get(id);
    if (m.hide) continue;
    let x = p.at[0] + m.x, y = p.at[1] + m.y, r = m.r;
    if (p.on) {
      const o = get(p.on), [ox, oy] = parts[p.on].at, c = cos(o.r), n = sin(o.r), dx = x - ox, dy = y - oy;
      x = ox + o.x + dx * c - dy * n;
      y = oy + o.y + dx * n + dy * c;
      r += o.r;
    }
    const qx = x * rx, qy = (y - foot) * ry;
    out.push({ name: p.name, x: (root.x + qx * rc - qy * rs) * scale, y: (root.y + foot + qx * rs + qy * rc) * scale, r: r + rr, sx: m.sx * rx, sy: m.sy * ry });
  }
  return out;
}
