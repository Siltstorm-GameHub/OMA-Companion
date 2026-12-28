// Balancing-Lauf für OMAgeddon, rein lokal: npx tsx scripts/omageddon-balance.ts [Läufe je Startwaffe] [Reaktion in Ticks] [Figur] [alles freigeschaltet: ja/nein] [endlos: ja/nein] [Stufe 1–5] [Szenario]
import { ENDLESS, ITEMS, SCENARIOS, WEAPON_IDS, WEAPONS, type HeroId, type ScenarioId } from "../src/lib/omageddon/data";
import { playBot } from "../src/lib/omageddon/bot";
import { replay, type RunSetup } from "../src/lib/omageddon/engine";

const runs = Number(process.argv[2] ?? 100);
const reaction = Number(process.argv[3] ?? 10);
const hero = (process.argv[4] ?? "oma") as HeroId;
const all = process.argv[5] !== "nein";
const endless = ["ja", "endlos"].includes(process.argv[6]);
const danger = Number(process.argv[7] ?? 1);
const scenario = (process.argv[8] ?? "haus") as ScenarioId;
const WAVES = SCENARIOS[scenario].waves;
const setup: RunSetup = { hero, danger: endless ? ENDLESS.danger : danger, scenario, endless, unlocked: all ? [...WEAPON_IDS.filter((w) => WEAPONS[w].locked), ...ITEMS.filter((i) => i.locked).map((i) => i.id)] : [] };
console.log(`Figur ${hero}, Reaktion ${reaction}, Stufe ${setup.danger}, ${all ? "alles freigeschaltet" : "nur Grundausstattung"}`);
const avg = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
let frames = 0, ms = 0, inputs = 0, peak = 0;
for (const id of WEAPON_IDS) {
  const reached: number[] = [];
  const lostIn = Array.from({ length: ENDLESS.maxWave }, () => 0);
  const hp: number[][] = Array.from({ length: ENDLESS.maxWave }, () => []);
  const coins: number[][] = Array.from({ length: ENDLESS.maxWave }, () => []);
  const scores: number[] = [], levels: number[] = [], bossSec: number[] = [];
  let won = 0;
  for (let s = 0; s < runs; s++) {
    const r = playBot(s * 7919 + 17, id, reaction, setup);
    if (r.game.endless) reached.push(r.game.wave);
    if (r.game.win) { won++; bossSec.push(r.game.waveLength / 60 - r.game.waveTicks / 60); } else lostIn[r.game.wave - 1]++;
    r.hpAtWaveEnd.forEach((h, i) => hp[i].push(h));
    r.coinsAtShop.forEach((c, i) => coins[i].push(c));
    scores.push(r.game.score); levels.push(r.game.level);
    peak = Math.max(peak, r.maxEnemies); inputs += r.inputs.length; frames += r.game.frame;
    const t = performance.now();
    replay(s * 7919 + 17, id, r.inputs, r.game.frame, setup);
    ms += performance.now() - t;
  }
  console.log(`${id.padEnd(8)} gewonnen ${Math.round((won / runs) * 100)} % | verloren in Welle ${lostIn.slice(0, WAVES.length).join("/")}${endless ? ` | Endlos bis Welle ${reached.sort((a, b) => a - b).join(" ")}` : ""} | Leben am Ende ${hp.filter((h) => h.length).map((h) => avg(h).toFixed(0)).join("/")}`
    + ` | Münzen im Laden ${coins.slice(0, 4).map((c) => avg(c).toFixed(0)).join("/")} | Level ${avg(levels).toFixed(1)} | Sieg nach ${avg(bossSec).toFixed(0)} s Endwelle | Punkte ${avg(scores).toFixed(0)}`);
}
const n = runs * WEAPON_IDS.length;
console.log(`Nachspielen: ${(ms / n).toFixed(1)} ms je Lauf, ${((ms * 1000) / frames).toFixed(1)} µs je Tick | ${(inputs / n).toFixed(0)} Eingaben je Lauf | höchstens ${peak} Gegner`);
