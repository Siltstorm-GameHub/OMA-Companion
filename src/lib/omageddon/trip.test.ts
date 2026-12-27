// Szenario „Kaffeefahrt“: Kurven, Gegner und Vollautomat einzeln geprüft

import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { ARENA_H, ARENA_W, BARISTA, BLANKET, CURVE, ENEMIES, GIFT, ITEMS, SCENARIOS, SUITCASE, type EnemyKind } from "./data";
import { Cmd, OmageddonEngine, replay, type Enemy, type GameEvent } from "./engine";
import { dist } from "./math";

/** Lauf in einer bestimmten Welle, ohne eigene Waffen und ohne Nachschub */
function at(wave: number, seed = 5): OmageddonEngine {
  const g = new OmageddonEngine(seed, "needles", { hero: "oma", unlocked: [], scenario: "kaffeefahrt" });
  g.wave = wave - 1;
  g.phase = "shop";
  assert.ok(g.apply(Cmd.NextWave));
  g.weapons.length = g.marks.length = 0;
  g.drainEvents();
  return g;
}
function put(g: OmageddonEngine, kind: EnemyKind, x: number, y: number): Enemy {
  (g as unknown as { addEnemy(k: EnemyKind, x: number, y: number): void }).addEnemy(kind, x, y);
  const e = g.enemies.at(-1)!;
  e.t = 0;
  return e;
}
/** Tickt, bis `stop` zutrifft; nur `keep` bleibt im Raum. Liefert alle Ereignisse. */
function run(g: OmageddonEngine, ticks: number, keep: Enemy[], stop?: () => boolean): GameEvent[] {
  const all: GameEvent[] = [];
  for (let i = 0; i < ticks && g.phase === "wave"; i++) {
    g.hp = Math.max(g.hp, 10);
    g.marks.length = 0;
    for (let k = g.enemies.length - 1; k >= 0; k--) if (!keep.includes(g.enemies[k])) g.enemies.splice(k, 1);
    g.tick();
    all.push(...g.drainEvents());
    if (stop?.()) break;
  }
  return all;
}

test("Kurve: erst Warnung ohne Wirkung, dann rutschen Figur, Gegner und Münzen in dieselbe Richtung", () => {
  const g = at(2), e = put(g, "bug", 200, 550);
  e.speed = 0;
  g.drops.push({ id: 1, x: 1400, y: 550, px: 1400, py: 550, value: 1, pulled: false, v: 0, soup: false });
  assert.ok(run(g, CURVE.first + 1, [e], () => !!g.curve).some((x) => x.type === "curve"));
  const y = [g.y, e.y, g.drops[0].y];
  run(g, CURVE.warn - 1, [e]);
  assert.deepEqual([g.y, e.y, g.drops[0].y], y);
  const { dir } = g.curve!;
  run(g, CURVE.hold + 5, [e]);
  assert.equal(g.curve, null);
  const moved = [g.y, e.y, g.drops[0].y].map((v, i) => (v - y[i]) * dir);
  assert.ok(moved.every((m) => m > 90 && m < 190), String(moved));
  // Gegenhalten reicht aus
  const h = at(2);
  run(h, CURVE.first + 1, [], () => !!h.curve);
  run(h, CURVE.warn, []);
  h.apply(h.curve!.dir > 0 ? 49 : 17);
  const before = h.y;
  run(h, CURVE.hold, []);
  assert.ok((h.y - before) * dir <= 0 || h.curve === null);
  // Nur im Bus
  const rest = at(4);
  run(rest, 1200, []);
  assert.equal(rest.curve, null);
});

test("Heizdecke springt dorthin, wo die Figur beim Absprung stand, und wickelt sie beim Treffer ein", () => {
  const g = at(4), e = put(g, "blanket", 520, 550);
  run(g, 300, [e], () => e.mode === 2);
  g.y = 900; // rechtzeitig weg
  run(g, 200, [e], () => e.mode === 3);
  assert.ok(Math.abs(e.y - 550) < 15 && g.wrapped === 0);
  g.x = e.x + 160;
  g.y = e.y;
  g.hurtCd = 0;
  run(g, 400, [e], () => g.wrapped > 0);
  assert.equal(g.wrapped, BLANKET.wrap);
  const walk = () => { const x = g.x; g.apply(33); run(g, 1, []); return x - g.x; };
  const slow = walk();
  g.wrapped = 0;
  assert.ok(slow < walk() * 0.7);
});

test("Rollkoffer kommen als Reihe mit einer Lücke, durch die die Figur passt, und rollen hinaus", () => {
  const gaps = new Set<number>();
  for (const wave of [3, 4]) for (let seed = 1; seed <= 12; seed++) {
    const g = at(wave, seed);
    (g as unknown as { suitcaseRow(): void }).suitcaseRow();
    const ys = g.marks.map((m) => m.y);
    assert.ok(ys.length >= 5 && new Set(g.marks.map((m) => m.x)).size === 1);
    assert.ok(Math.abs(g.marks[0].x - g.x) > 330, "nie direkt neben der Figur");
    let free = 0;
    for (let y = 60; y < ARENA_H - 60; y += 2) {
      if (ys.every((m) => Math.abs(m - y) > ENEMIES.suitcase.radius * 0.85 + 26) && g.room.blocks.every((b) => Math.abs(b.y - y) > b.r + 21)) { free++; gaps.add(Math.round(y / 100)); }
    }
    assert.ok(free * 2 >= 100, `Lücke ${free * 2}`);
  }
  assert.ok(gaps.size >= 5, "die Lücke wandert");
  const g = at(3), row = [500, 576].map((y) => put(g, "suitcase", 40, y));
  g.y = 900;
  const ev = run(g, SUITCASE.aim + Math.ceil(ARENA_W / SUITCASE.roll) + 10, row);
  assert.equal(ev.filter((x) => x.type === "escape").length, 2);
  assert.equal(g.enemies.length + g.kills, 0);
});

test("Gratis-Geschenk bleibt liegen, bis jemand nahe kommt", () => {
  const g = at(4), e = put(g, "gift", 400, 550);
  run(g, 200, [e]);
  assert.deepEqual([e.x, e.y, e.mode], [400, 550, 0]);
  g.x = 400 + GIFT.range - 20;
  g.hurtCd = 0;
  assert.ok(run(g, 90, [e]).some((x) => x.type === "hurt"));
});

test("Reiseleiter treibt Gegner in der Nähe an, entfernte nicht", () => {
  const g = at(6), guide = put(g, "guide", 750, 200), near = put(g, "bug", 850, 250), far = put(g, "bug", 100, 1000);
  near.speed = far.speed = 0;
  assert.ok(run(g, 400, [guide, near, far], () => near.haste > 0).some((x) => x.type === "rally"));
  assert.ok(near.haste > 0 && far.haste === 0 && guide.haste === 0);
});

test("Vollautomat: Dampf nur in die angesagte Richtung, heißer Kaffee kühlt ab", () => {
  const g = at(5), boss = put(g, "barista", 750, 400);
  assert.equal(g.bossEnemy, boss);
  g.y = 650;
  run(g, 400, [boss], () => boss.mode === 1);
  assert.ok(!boss.twin);
  g.x = boss.x + 260; // zur Seite
  g.y = boss.y;
  g.hurtCd = 0;
  const hurts = run(g, 300, [boss], () => boss.mode === 3).filter((x) => x.type === "hurt").length;
  assert.equal(hurts, 0);
  assert.equal(g.spills.length, 3);
  const s = g.spills[0], stand = () => { g.x = s.x; g.y = s.y - 20; g.hurtCd = 0; boss.x = 100; boss.y = 100; g.bombs.length = 0; return run(g, 1, [boss]).some((x) => x.type === "hurt"); };
  assert.ok(stand());
  s.life = BARISTA.cool;
  g.spills.length = 1;
  assert.ok(!stand(), "abgekühlt harmlos");
  boss.hp = boss.maxHp * 0.4;
  run(g, 900, [boss], () => boss.mode === 1 && boss.t > 0 && boss.twin);
  assert.ok(boss.twin, "angeschlagen dampft er nach zwei Seiten");
});

test("Kaffeefahrt: Nachspielen stimmt, auch im Endlos-Modus, und Stufe 1 ist zu schaffen", () => {
  let won = 0;
  for (let i = 0; i < 6; i++) {
    const setup = { hero: "hilde" as const, unlocked: ITEMS.map((x) => x.id), danger: i < 4 ? 1 : 3 + (i % 2) * 2, scenario: "kaffeefahrt" as const };
    const { game, inputs } = playBot(40 + i, "yarn", 14, setup, i < 2);
    if (i < 4 && game.win) won++;
    const again = replay(40 + i, "yarn", inputs, game.frame, setup);
    assert.deepEqual([again?.score, again?.dealt, again?.hitBy, again?.wave], [game.score, game.dealt, game.hitBy, game.wave]);
  }
  assert.ok(won >= 2);
});

test("Eigene Räume und Gegner der ersten fünf Wellen", () => {
  const { waves } = SCENARIOS.kaffeefahrt;
  assert.deepEqual(waves.slice(0, 5).map((w) => w.room), ["reisebus", "reisebus", "reisebus", "raststaette", "raststaette"]);
  assert.equal(waves[4].boss, "barista");
  const g = at(1);
  assert.ok(g.room.blocks.every((b) => dist(b.x - g.x, b.y - g.y) > 150));
});
