import assert from "node:assert/strict";
import { test } from "node:test";
import { Quality } from "@/components/omageddon/quality";
import { playBot } from "./bot";
import { Replay, replay } from "./engine";

test("In Stücken nachgespielt kommt dasselbe heraus wie am Stück", () => {
  const { inputs, game } = playBot(77, "yarn");
  const whole = replay(77, "yarn", inputs, game.frame), r = new Replay(77, "yarn", inputs, game.frame);
  let parts = 0;
  while (!r.step(500)) { parts++; assert.ok(r.progress >= 0 && r.progress <= 1); }
  assert.ok(parts > 5);
  assert.equal(r.progress, 1);
  assert.deepEqual([r.game.frame, r.game.phase, r.game.score, r.game.x, r.game.hp], [whole.frame, whole.phase, whole.score, whole.x, whole.hp]);
  // Mitten im Lauf
  const cut = Math.floor(game.frame / 2), half = new Replay(77, "yarn", inputs.filter((i) => i / 256 < cut), cut);
  while (!half.step(333));
  assert.equal(half.game.frame, cut);
});

test("Grafik: geht bei Ruckeln herunter und kommt zurück, wenn es nichts bringt", () => {
  const run = (q: Quality, fps: number, seconds: number) => { for (let i = 0; i < seconds * 20; i++) q.sample(fps, 50); };
  const good = new Quality();
  run(good, 58, 60);
  assert.equal(good.level, 0);
  const weak = new Quality();
  run(weak, 20, 2.5);
  assert.equal(weak.level, 1);
  run(weak, 57, 30);
  assert.equal(weak.level, 1);
  const saving = new Quality();
  run(saving, 30, 60);
  assert.equal(saving.level, 0, "Stromsparmodus mit 30 Bildern");
  run(saving, 15, 2.5);
  assert.equal(saving.level, 1);
});
