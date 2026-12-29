// Endlos-Modus: wild gemischte Wellen aus allen Szenarien, kein Sieg, immer irgendwann zu Ende, auf dem Server nachspielbar

import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { ENDLESS, ENEMIES, endlessWave, isStoryKind, ROOMS, STORY_ROOMS, SCENARIO_IDS, SCENARIOS, type EnemyKind } from "./data";
import { OmageddonEngine } from "./engine";
import { addRun, EMPTY_PROGRESS } from "./unlocks";
import { verifyRun } from "./verify";

const SETUP = { hero: "oma" as const, unlocked: [], danger: ENDLESS.danger, endless: true };
const waves = (seed: number, to = ENDLESS.maxWave) => Array.from({ length: to }, (_, i) => endlessWave(seed, i + 1));

test("Wellen: gleich je Startwert, aus allen Szenarien gemischt, alle fünf Wellen ein Endgegner", () => {
  for (const seed of [1, 77, 2 ** 31 - 2]) {
    const list = waves(seed);
    assert.deepEqual(waves(seed), list);
    list.forEach((def, i) => {
      assert.equal(!!def.boss, (i + 1) % 5 === 0);
      assert.ok(Object.keys(def.mix).every((k) => !ENEMIES[k as EnemyKind].boss) && def.line && def.by);
      if (i > 0) assert.notEqual(def.room, list[i - 1].room, `Welle ${i + 1}: jede an einem anderen Ort`);
    });
    assert.equal(new Set(list.map((d) => d.room)).size, Object.keys(ROOMS).length - STORY_ROOMS.length);
    assert.ok(list.every((d) => !STORY_ROOMS.includes(d.room) && !(Object.keys(d.mix) as EnemyKind[]).some(isStoryKind)), "Neues aus der Werkstatt bleibt draußen");
    const bosses = list.flatMap((d) => d.boss ?? []);
    assert.equal(new Set(bosses.slice(2, 6)).size, 4, "alle vier, bevor sich einer wiederholt");
    assert.ok(bosses.every((b, i) => b !== bosses[i - 1]));
    const kinds = new Set(SCENARIO_IDS.flatMap((id) => SCENARIOS[id].waves.flatMap((w) => Object.keys(w.mix))));
    assert.deepEqual(new Set(list.flatMap((d) => Object.keys(d.mix))), kinds);
  }
  assert.notDeepEqual(waves(78, 10), waves(77, 10));
});

test("Der Einstieg überfordert nicht: anfangs nur frühe Gegner, zuerst ein kleiner Endgegner", () => {
  for (let seed = 1; seed < 60; seed++) {
    assert.ok(!("washer" in endlessWave(seed, 1).mix) && Object.keys(endlessWave(seed, 1).mix).length <= 2);
    assert.ok(["mixer", "barista"].includes(endlessWave(seed, 5).boss!) && ["helfi", "rabatto"].includes(endlessWave(seed, 10).boss!));
  }
});

test("Kein Sieg: Nach Welle 10 geht es weiter, in der Kampagne ist dort Schluss", () => {
  const end = (endless: boolean) => {
    const g = new OmageddonEngine(3, "needles", { ...SETUP, endless });
    g.wave = 10;
    (g as unknown as { endWave(): void }).endWave();
    return g;
  };
  assert.ok(["shop", "levelup"].includes(end(true).phase) && !end(true).win);
  assert.ok(end(false).phase === "won" && end(false).win);
  assert.equal(end(false).waveDef(11), end(false).waveDef(10), "die Anzeige fragt im Finale schon nach dem nächsten Ort");
});

test("Jeder Lauf endet irgendwann, auch mit viel Rüstung, und der Server kommt auf dasselbe Ergebnis", () => {
  const { game, inputs } = playBot(23, "pan", 8, { ...SETUP, unlocked: ["pan"] });
  assert.ok(game.phase === "lost" && game.wave < ENDLESS.maxWave, `Welle ${game.wave}`);
  const c = { seed: 23, hero: "oma" as const, weapon: "pan" as const, unlocked: ["pan"], danger: ENDLESS.danger, inputs, frames: game.frame, elapsedMs: 1e9 };
  const g = verifyRun({ ...c, endless: true });
  assert.deepEqual([g?.score, g?.wave, g?.kills], [game.score, game.wave, game.kills]);
  // Mit 61 Rüstung darf ein später Treffer nicht verpuffen
  const late = new OmageddonEngine(1, "needles", SETUP) as unknown as { wave: number; enemies: { damage: number }[]; addEnemy(k: EnemyKind, x: number, y: number): void };
  late.wave = 32;
  late.addEnemy("bug", 0, 0);
  assert.ok(late.enemies.at(-1)!.damage / (1 + 61 / 12) > 60);
  const p = addRun(EMPTY_PROGRESS, game);
  assert.deepEqual([p.wins, p.wonDanger, p.wonIn, p.runs], [0, 0, {}, 1]);
});
