// ALLY im Stream: Auftritte zu Alerts und OMA-Momenten. Nur der neu gestartete ALLY im Hoodie, denn in Streams
// tritt er erst nach dem Community-Ziel auf (Stufe "echt" in lib/omageddon/ally-stage.ts).
//
// Ablauf: Er lugt hinter der Oberkante der Meldung hervor, steigt hoch, zeigt auf seinem Bildschirm kurz, worum es geht,
// macht seine Geste, steht dann ruhig da und duckt sich am Ende wieder weg. Gezeichnet wird mit den Bausteinen aus dem
// Spiel, bewegt wird per CSS an Armen, Händen und Kopf.

import { ALLY_DEFS, allyArt, glow, LIGHT } from "../omageddon/ally";
import type { AllyOccasion } from "./allyRules";
import { circle, fill, line, rect, sprite } from "../omageddon/svg";

type Pose = NonNullable<Parameters<typeof allyArt>[0]>;
const POSES = {
  ruhig: { face: "froh" },
  winkt: { left: ["offen", -122, 14, -14] },
  jubelt: { face: "jubel", left: ["faust", -124, -52, -8], right: ["faust", 124, -52, 8] },
  staunt: { face: "staunt", left: ["offen", -112, 24, -20], right: ["offen", 112, 24, 20] },
  klatscht: { face: "froh", left: ["offen", -52, 74, 10], right: ["offen", 52, 74, -10], front: true },
  daumen: { face: "zwinkert", left: ["daumen", -112, 40, -82] },
  reisst: { face: "jubel", left: ["offen", -128, -66, -10], right: ["offen", 128, -66, 10] },
  zeigt: { face: "schaut", left: ["zeigt", -104, 36, -112] },
} satisfies Record<string, Pose>;
export type AllyGesture = keyof typeof POSES;
export const ALLY_GESTURES = Object.keys(POSES) as AllyGesture[];

// ── Zeichen auf seinem Bildschirm ──

const SIGNS = {
  herz: glow(fill("M0 -18C-62 -58 -44 -106 -18 -102Q-6 -100 0 -86Q6 -100 18 -102C44 -106 62 -58 0 -18Z", "#ff9db0")),
  geschenk: glow(rect(-38, -78, 76, 58, 6, "none", `stroke="${LIGHT}" stroke-width="7"`) + line("M0 -78V-20M-38 -56H38", LIGHT, 7) + line("M0 -80Q-30 -84 -24 -102Q-8 -110 0 -80Q8 -110 24 -102Q30 -84 0 -80", LIGHT, 6)),
  edelstein: glow(line("M-24 -98H24L46 -72L0 -20L-46 -72ZM-46 -72H46M-24 -98L-15 -72L0 -20L15 -72L24 -98", LIGHT, 7)),
  start: glow(fill("M-24 -98Q-24 -108 -14 -102L42 -67Q50 -60 42 -53L-14 -18Q-24 -12 -24 -22Z", LIGHT)),
  pokal: glow(fill("M-28 -104H28V-78Q28 -50 0 -48Q-28 -50 -28 -78ZM-6 -50H6V-30H-6ZM-24 -32H24V-18H-24Z", "#ffe08a") + line("M-29 -94H-46Q-48 -66 -24 -64M29 -94H46Q48 -66 24 -64", "#ffe08a", 7) + circle(-14, -86, 4, "#fff")),
};
/** Kurz genug für den kleinen Bildschirm: 42, 999, 1k, 12k */
export const signNumber = (n: number): string => (n < 1000 ? String(Math.max(0, Math.floor(n))) : `${Math.floor(n / 1000)}k`);
const numberSign = (n: number): string => {
  const t = signNumber(n), size = t.length > 3 ? 54 : t.length > 2 ? 66 : 84;
  return glow(`<text x="0" y="${-60 + size * 0.36}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="${size}" fill="${LIGHT}">${t}</text>`);
};

// ── Auftritte ──

interface Beat { gesture: AllyGesture; ms: number; sign?: keyof typeof SIGNS | "zahl" }
const ACTS: Record<AllyOccasion, Beat[]> = {
  follow: [{ gesture: "winkt", ms: 2200 }],
  sub: [{ gesture: "jubelt", ms: 3000, sign: "herz" }],
  gift: [{ gesture: "staunt", ms: 1900, sign: "geschenk" }, { gesture: "klatscht", ms: 1800 }],
  cheer: [{ gesture: "daumen", ms: 3000, sign: "edelstein" }],
  raid: [{ gesture: "reisst", ms: 3200, sign: "zahl" }],
  start: [{ gesture: "zeigt", ms: 3200, sign: "start" }],
  win: [{ gesture: "jubelt", ms: 3000, sign: "pokal" }],
  ceremony: [{ gesture: "klatscht", ms: 3200, sign: "pokal" }],
};

export const allySvg = (g: AllyGesture, sign?: string): string => sprite(allyArt({ ...POSES[g], sign }), [-188, -196, 376, 388], 1, ALLY_DEFS).svg;

export interface AllyBeat { className: string; svg: string; /** null: bleibt so bis zum Abgang */ ms: number | null }
/** Alles, was ALLY zu einem Anlass nacheinander zeigt. Die erste Pose steht schon beim Hochklettern */
export function allyAct(occasion: AllyOccasion, amount: number | null = null): AllyBeat[] {
  const beat = (g: AllyGesture, ms: number | null, sign?: string): AllyBeat => ({ className: `ally-g-${g}`, svg: allySvg(g, sign), ms });
  return [
    beat("ruhig", ALLY_ENTER_MS),
    ...ACTS[occasion].map((b) => beat(b.gesture, b.ms, b.sign === "zahl" ? (amount == null ? undefined : numberSign(amount)) : b.sign && SIGNS[b.sign])),
    beat("ruhig", null),
  ];
}

export const ALLY_ENTER_MS = 1300, ALLY_EXIT_MS = 450;
/** So viel von der Zeichnung steht über der Meldung (Anteil der Höhe), der Rest bleibt dahinter */
const ABOVE = 0.775;

/**
 * Aufbau: `.ally-window` > `.ally-body` (zum Abgang zusätzlich `.ally-out`) > Element mit der Klasse aus allyAct und dem SVG.
 * Das Fenster steht mit seiner Unterkante auf der Oberkante der Meldung und schneidet ab, was dahinter liegt.
 */
export const ALLY_CSS = `
.ally-window { position: absolute; bottom: 100%; min-height: 0; aspect-ratio: 376 / ${Math.round(388 * ABOVE)}; clip-path: inset(-30% -20% 0 -20%); pointer-events: none; --peek: 33%; }
.ally-window.ally-full { aspect-ratio: 376 / 388; --peek: 55%; }
.oma-lite .ally-window [filter] { filter: none; }
.ally-body { animation: ally-climb ${ALLY_ENTER_MS}ms both; }
.ally-body.ally-out { animation: ally-duck ${ALLY_EXIT_MS}ms cubic-bezier(.5, -.4, .8, .6) both; }
.ally-window svg { display: block; width: 100%; height: auto; }
[class*="ally-g-"] svg { overflow: visible; transform-origin: 50% 80%; }
.ally-g-ruhig svg { animation: ally-settle .3s ease-out; }
.ally-g-ruhig .ally-head { animation: ally-swing 1.6s ease-in-out infinite alternate; --a: -1.5deg; --b: 1.5deg; }
.ally-sign { animation: ally-sign 1.5s both; }
.ally-face-late { animation: ally-face .2s 1.4s both; }
.ally-g-winkt .ally-l { animation: ally-swing .36s ease-in-out infinite alternate; --a: -5deg; --b: 13deg; }
.ally-g-winkt .ally-head, .ally-g-daumen .ally-head { animation: ally-swing 1.1s ease-in-out infinite alternate; --a: -3deg; --b: 3deg; }
.ally-g-jubelt svg { animation: ally-hop .5s ease-in-out infinite; }
.ally-g-jubelt .ally-l, .ally-g-jubelt .ally-r { animation: ally-swing .25s ease-in-out infinite alternate; --a: -7deg; --b: 7deg; }
.ally-g-staunt svg { animation: ally-gasp 1.9s ease-out; }
.ally-g-klatscht .ally-l.ally-hand { animation: ally-clap .19s ease-in infinite alternate; --x: 31px; }
.ally-g-klatscht .ally-r.ally-hand { animation: ally-clap .19s ease-in infinite alternate; --x: -31px; }
.ally-g-klatscht .ally-head { animation: ally-swing .76s ease-in-out infinite alternate; --a: -4deg; --b: 4deg; }
.ally-g-daumen .ally-l { animation: ally-swing .5s ease-in-out infinite alternate; --a: -4deg; --b: 8deg; }
.ally-g-reisst svg { animation: ally-hop .42s ease-in-out infinite; }
.ally-g-reisst .ally-l { animation: ally-swing .21s ease-in-out infinite alternate; --a: -9deg; --b: 5deg; }
.ally-g-reisst .ally-r { animation: ally-swing .21s ease-in-out infinite alternate; --a: 9deg; --b: -5deg; }
.ally-g-zeigt .ally-l { animation: ally-swing .4s ease-in-out infinite alternate; --a: -5deg; --b: 5deg; }
.ally-g-zeigt .ally-head { transform: rotate(-7deg); }
@keyframes ally-climb {
  0% { transform: translateY(100%); animation-timing-function: ease-out; }
  28%, 52% { transform: translateY(var(--peek)); animation-timing-function: cubic-bezier(.3, 1.5, .5, 1); }
  100% { transform: none; }
}
@keyframes ally-duck { to { transform: translateY(100%); } }
@keyframes ally-settle { from { transform: scale(1.05, .92); } }
@keyframes ally-sign { 0% { opacity: 0; transform: translateY(-60px) scale(.3) translateY(60px); } 14% { opacity: 1; transform: translateY(-60px) scale(1.12) translateY(60px); } 22%, 90% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@keyframes ally-face { from { opacity: 0; } }
@keyframes ally-swing { from { transform: rotate(var(--a)); } to { transform: rotate(var(--b)); } }
@keyframes ally-clap { to { transform: translateX(var(--x)); } }
@keyframes ally-hop { 0%, 100% { transform: scale(1.03, .96); } 50% { transform: translateY(-4%) scale(.98, 1.03); } }
@keyframes ally-gasp { 0%, 30%, 100% { transform: none; } 10% { transform: translateY(-4%) scale(.97, 1.05); } }
@media (prefers-reduced-motion: reduce) { [class*="ally-g-"] svg, .ally-window [class^="ally-l"], .ally-window [class^="ally-r"], .ally-window .ally-head { animation: none; } }
`;
