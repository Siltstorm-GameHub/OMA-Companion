// Schwierigkeit, Festhalten, Gegenstände mit Wirkung, Auswertung und Wochenlauf

import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { DANGERS, ITEM_FX, ITEMS, MAX_DANGER } from "./data";
import { Cmd, OmageddonEngine, replay } from "./engine";
import { openDanger, parseProgress } from "./unlocks";
import { weeklyRun } from "./weekly";

const wave = (own: Record<string, number> = {}, danger = 1) => {
  const g = new OmageddonEngine(3, "needles", { hero: "oma", unlocked: [], danger });
  Object.assign((g as unknown as { own: Record<string, number> }).own, own);
  g.phase = "shop";
  assert.ok(g.apply(Cmd.NextWave));
  return g;
};

test("Höhere Stufen sind schwerer und geben mehr Punkte", () => {
  assert.equal(DANGERS.length, MAX_DANGER);
  for (let i = 1; i < DANGERS.length; i++) {
    for (const k of ["hp", "damage", "size", "boss", "score"] as const) assert.ok(DANGERS[i][k] >= DANGERS[i - 1][k], `Stufe ${i + 1}: ${k}`);
  }
  const wins = (danger: number) => Array.from({ length: 20 }, (_, s) => playBot(s + 1, "needles", 20, { hero: "oma", unlocked: [], danger }).game.win).filter(Boolean).length;
  const easy = wins(1), hard = wins(5);
  assert.ok(easy >= 13, `Stufe 1 ist leicht (${easy} von 20)`);
  assert.ok(hard <= easy - 6, `Stufe 5 ist deutlich schwerer (${hard} gegen ${easy})`);
});

test("Nachspielen stimmt auf jeder Stufe", () => {
  for (let danger = 1; danger <= MAX_DANGER; danger++) {
    const setup = { hero: "rosi" as const, unlocked: ITEMS.map((i) => i.id), danger };
    const { game, inputs } = playBot(70 + danger, "yarn", 14, setup);
    const again = replay(70 + danger, "yarn", inputs, game.frame, setup);
    assert.deepEqual([again?.score, again?.dealt, again?.hitBy], [game.score, game.dealt, game.hitBy]);
  }
});

test("Freischalten: alte Stände mit Sieg beginnen bei Stufe 3, neue bei 1", () => {
  assert.equal(openDanger(parseProgress(null), "haus"), 1);
  assert.equal(openDanger(parseProgress(JSON.stringify({ wins: 2 })), "haus"), 3);
  assert.equal(openDanger(parseProgress(JSON.stringify({ wins: 9, wonDanger: 5 })), "haus"), 5);
});

test("Festgehaltene Angebote bleiben beim Neumischen und im nächsten Laden", () => {
  const g = wave();
  g.coins = 500;
  (g as unknown as { endWave(): void }).endWave();
  while ((g.phase as string) === "levelup") g.apply(Cmd.Upgrade);
  assert.equal(g.phase as string, "shop");
  assert.ok(g.apply(Cmd.Lock + 1));
  const kept = { id: g.offers[1].id, price: g.offers[1].price };
  const same = () => g.offers.some((o) => o.locked && o.id === kept.id && o.price === kept.price);
  assert.ok(g.apply(Cmd.Reroll) && same());
  assert.ok(g.apply(Cmd.NextWave));
  (g as unknown as { endWave(): void }).endWave();
  while ((g.phase as string) === "levelup") g.apply(Cmd.Upgrade);
  assert.ok(same());
});

test("Dauerwelle blitzt und steht in der Auswertung, Sofakissen fängt einen Treffer ab", () => {
  const g = wave({ dauerwelle: 1, kissen: 1 });
  g.weapons.length = 0;
  assert.equal(g.shield, 1);
  const seen = new Set<string>();
  for (let i = 0; i < 1500 && g.phase === "wave"; i++) {
    g.tick();
    for (const e of g.drainEvents()) {
      if (e.type === "hurt") assert.ok(seen.has("block"), "erst das Kissen, dann das Leben");
      seen.add(e.type);
    }
  }
  assert.ok(seen.has("zap") && seen.has("block"));
  assert.ok((g.dealt.dauerwelle ?? 0) > 0);
  assert.ok(ITEM_FX.zapTargets > 1);
});

test("Wochenlauf: Montag bis Sonntag gleich, danach neu", () => {
  const mon = weeklyRun(new Date("2026-12-21T00:30:00+01:00")), sun = weeklyRun(new Date("2026-12-27T23:30:00+01:00")), next = weeklyRun(new Date("2026-12-28T00:30:00+01:00"));
  assert.deepEqual(mon, sun);
  assert.equal(mon.key, "2026-12-21");
  assert.equal(next.key, "2026-12-28");
  assert.ok(next.seed !== mon.seed && next.hero !== mon.hero);
});
