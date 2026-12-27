// Balancing-Lauf für OMAgeddon, rein lokal: npx tsx scripts/omageddon-balance.ts [Läufe je Startwaffe] [Reaktion in Ticks] [Figur] [alles freigeschaltet: ja/nein]
import { ITEMS, WAVES, WEAPON_IDS, WEAPONS, type HeroId } from "../src/lib/omageddon/data";
import { playBot } from "../src/lib/omageddon/bot";
import { replay, type RunSetup } from "../src/lib/omageddon/engine";

const runs = Number(process.argv[2] ?? 100);
const reaction = Number(process.argv[3] ?? 10);
const hero = (process.argv[4] ?? "oma") as HeroId;
const all = process.argv[5] !== "nein";
const setup: RunSetup = { hero, unlocked: all ? [...WEAPON_IDS.filter((w) => WEAPONS[w].locked), ...ITEMS.filter((i) => i.locked).map((i) => i.id)] : [] };
console.log(`Figur ${hero}, Reaktion ${reaction}, ${all ? "alles freigeschaltet" : "nur Grundausstattung"}`);
const avg = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
let frames = 0, ms = 0, inputs = 0, peak = 0;
for (const id of WEAPON_IDS) {
  const lostIn = WAVES.map(() => 0);
  const hp: number[][] = WAVES.map(() => []);
  const coins: number[][] = WAVES.map(() => []);
  const scores: number[] = [], levels: number[] = [], bossSec: number[] = [];
  let won = 0;
  for (let s = 0; s < runs; s++) {
    const r = playBot(s * 7919 + 17, id, reaction, setup);
    if (r.game.phase === "won") { won++; bossSec.push(r.game.waveLength / 60 - r.game.waveTicks / 60); } else lostIn[r.game.wave - 1]++;
    r.hpAtWaveEnd.forEach((h, i) => hp[i].push(h));
    r.coinsAtShop.forEach((c, i) => coins[i].push(c));
    scores.push(r.game.score); levels.push(r.game.level);
    peak = Math.max(peak, r.maxEnemies); inputs += r.inputs.length; frames += r.game.frame;
    const t = performance.now();
    replay(s * 7919 + 17, id, r.inputs, r.game.frame, setup);
    ms += performance.now() - t;
  }
  console.log(`${id.padEnd(8)} gewonnen ${Math.round((won / runs) * 100)} % | verloren in Welle ${lostIn.join("/")} | Leben am Ende ${hp.map((h) => avg(h).toFixed(0)).join("/")}`
    + ` | Münzen im Laden ${coins.slice(0, 4).map((c) => avg(c).toFixed(0)).join("/")} | Level ${avg(levels).toFixed(1)} | Sieg nach ${avg(bossSec).toFixed(0)} s Endwelle | Punkte ${avg(scores).toFixed(0)}`);
}
const n = runs * WEAPON_IDS.length;
console.log(`Nachspielen: ${(ms / n).toFixed(1)} ms je Lauf, ${((ms * 1000) / frames).toFixed(1)} µs je Tick | ${(inputs / n).toFixed(0)} Eingaben je Lauf | höchstens ${peak} Gegner`);
