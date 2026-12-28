import assert from "node:assert/strict";
import { test } from "node:test";
import { playBot } from "./bot";
import { GAME_VERSION } from "./data";
import { encodeInput, OmageddonEngine, replay } from "./engine";
import { awaitsEndless, clearSavedRun, loadSavedRun, saveRun } from "./saved-run";
import type { StartedRun } from "./service";

function memory() {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}
const run: StartedRun = { runId: "a", seed: 7, unlocked: [], hero: "oma", weapon: "yarn", danger: 1, weekly: false, scenario: "haus", guest: "mia" as const };

test("Zwischenstand gehört zu einem Mitglied und übersteht kein Spiel-Update", () => {
  const store = memory();
  saveRun(store, "u1", { run, inputs: [1], frames: 5, wave: 1, phase: "wave" });
  assert.equal(loadSavedRun(store, "u1")?.run.runId, "a");
  assert.equal(loadSavedRun(store, "u2"), null);
  clearSavedRun(store, "u1", "anderer");
  assert.ok(loadSavedRun(store, "u1"));
  const [key] = store.m.keys();
  store.m.set(key, JSON.stringify({ ...loadSavedRun(store, "u1"), version: GAME_VERSION - 1 }));
  assert.equal(loadSavedRun(store, "u1"), null);
  store.m.set(key, "{kaputt");
  assert.equal(loadSavedRun(store, "u1"), null);
});

test("Mitten in einer Welle fortgesetzt endet der Lauf genauso", () => {
  const full = playBot(7, "yarn");
  const cut = Math.floor(full.game.frame / 2);
  const before = full.inputs.filter((c) => Math.floor(c / 256) <= cut);
  const g = replay(7, "yarn", before, cut);
  assert.equal(g.frame, cut);
  const inputs = [...before];
  for (const c of full.inputs.slice(before.length)) {
    while (g.frame < Math.floor(c / 256)) g.tick();
    if (g.apply(c % 256)) inputs.push(encodeInput(g.frame, c % 256));
  }
  while (g.phase === "wave") g.tick();
  assert.ok(g instanceof OmageddonEngine);
  assert.deepEqual([g.phase, g.score, g.frame, g.hp], [full.game.phase, full.game.score, full.game.frame, full.game.hp]);
  assert.deepEqual(inputs, full.inputs);
});

test("Nur ein gewerteter Sieg lädt in den Endlos-Modus ein", () => {
  const base = { version: GAME_VERSION, run, inputs: [], frames: 1, wave: 10, phase: "won" };
  assert.ok(awaitsEndless({ ...base, scored: true }));
  // Stände von früher kennen das Feld noch nicht
  assert.ok(awaitsEndless(base));
  assert.ok(!awaitsEndless({ ...base, scored: false }));
  assert.ok(!awaitsEndless({ ...base, phase: "wave", scored: true }));
  assert.ok(!awaitsEndless({ ...base, run: { ...run, weekly: true } }));
});
