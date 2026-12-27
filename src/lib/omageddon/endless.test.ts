// Endlos-Modus: gemischte Wellen, Weiterspielen nach dem Sieg und Nachspielen auf dem Server

import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { ENDLESS, ENEMIES, endlessWave, SCENARIOS } from "./data";
import { Cmd, OmageddonEngine } from "./engine";
import { addRun, EMPTY_PROGRESS } from "./unlocks";
import { verifyRun } from "./verify";

const WAVES = SCENARIOS.haus.waves;

/** Erster Lauf des Testspielers, der gewinnt und danach weitergeht */
function endlessRun() {
  for (let seed = 1; seed < 40; seed++) {
    const r = playBot(seed, "yarn", 14, { hero: "oma", unlocked: [] }, true);
    if (r.game.endless) return { seed, ...r };
  }
  throw new Error("kein Sieg");
}
const run = endlessRun();

test("Endlos-Wellen: gleich je Startwert, gemischt, mit Endgegner alle fünf Wellen", () => {
  const rooms = new Set<string>(), kinds = new Set<string>();
  for (let w = WAVES.length + 1; w <= ENDLESS.maxWave; w++) {
    const def = endlessWave(77, w);
    assert.deepEqual(endlessWave(77, w), def);
    assert.equal(!!def.boss, w % 5 === 0);
    assert.ok(Object.keys(def.mix).every((k) => !ENEMIES[k as keyof typeof ENEMIES].boss));
    rooms.add(def.room);
    Object.keys(def.mix).forEach((k) => kinds.add(k));
  }
  assert.equal(rooms.size, 4);
  assert.equal(kinds.size, 7);
  assert.notDeepEqual(endlessWave(78, 11), endlessWave(77, 11));
});

test("Weiter geht es nur nach einem Sieg und nur einmal", () => {
  const g = new OmageddonEngine(3, "needles");
  assert.equal(g.apply(Cmd.Endless), false);
  g.wave = WAVES.length;
  (g as unknown as { endWave(): void }).endWave();
  assert.equal(g.phase, "won");
  const score = g.score;
  assert.equal(g.win?.score, score);
  assert.ok(g.apply(Cmd.Endless));
  assert.ok(["shop", "levelup"].includes(g.phase));
  assert.ok(g.score >= score && g.win?.score === score, "Punkte bleiben, der Sieg ist festgehalten");
  assert.equal(g.apply(Cmd.Endless), false);
  // Selbst wer alles übersteht, kommt irgendwann ans Ende
  g.phase = "wave";
  g.wave = ENDLESS.maxWave;
  (g as unknown as { endWave(): void }).endWave();
  assert.equal(g.phase, "won");
  assert.equal(g.apply(Cmd.Endless), false);
});

test("Server spielt Endlos-Läufe bis zum gleichen Ergebnis nach", () => {
  const { seed, game, inputs } = run;
  const g = verifyRun({ seed, hero: "oma", weapon: "yarn", unlocked: [], danger: 1, inputs, frames: game.frame, elapsedMs: (game.frame / 60) * 1000 });
  assert.ok(g?.endless);
  assert.deepEqual([g.score, g.wave, g.kills, g.win], [game.score, game.wave, game.kills, game.win]);
});

test("Fortschritt: Sieg und Endlos zusammen zählen genauso viel wie ein Stück", () => {
  const { seed, game, inputs } = run;
  const shift = inputs.findIndex((i) => i % 256 === Cmd.Endless);
  const frames = Math.floor(inputs[shift] / 256);
  const won = verifyRun({ seed, hero: "oma", weapon: "yarn", unlocked: [], danger: 1, inputs: inputs.slice(0, shift), frames, elapsedMs: 1e9 });
  assert.equal(won?.phase, "won");
  assert.deepEqual(addRun(addRun(EMPTY_PROGRESS, won), game, true), addRun(EMPTY_PROGRESS, game));
  assert.equal(addRun(EMPTY_PROGRESS, game).wins, 1);
});
