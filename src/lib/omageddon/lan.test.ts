// Räume und Gegner, die es nur in Geschichten aus der Werkstatt gibt, einzeln geprüft

import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { compileCampaign, newCampaign } from "./campaign";
import { ARENA_H, ARENA_W, BALL, CAMPER, HEADSET, OUTAGE, ROOMS, SCENARIOS, STORY_KINDS, STORY_ROOMS, UPDATE, type EnemyKind, type RoomId } from "./data";
import { blockGap, Cmd, isHidden, OmageddonEngine, replay, type Enemy, type GameEvent } from "./engine";
import { DIR_X, DIR_Y, dist } from "./math";

/** Welle 3 im gewünschten Raum, ohne eigene Waffen und ohne Nachschub */
function at(room: RoomId, seed = 5): OmageddonEngine {
  const c = newCampaign();
  c.rooms = c.rooms.map(() => room);
  const g = new OmageddonEngine(seed, "needles", { hero: "oma", unlocked: [], custom: compileCampaign(c) });
  g.wave = 2;
  g.phase = "shop";
  assert.ok(g.apply(Cmd.NextWave));
  g.weapons.length = g.marks.length = 0;
  g.drainEvents();
  return g;
}
function put(g: OmageddonEngine, kind: EnemyKind, x: number, y: number, pair = 0): Enemy {
  (g as unknown as { addEnemy(k: EnemyKind, x: number, y: number, p: number): void }).addEnemy(kind, x, y, pair);
  const e = g.enemies.at(-1)!;
  e.t = 0;
  return e;
}
const hit = (g: OmageddonEngine, e: Enemy, n: number) => (g as unknown as { damageEnemy(e: Enemy, n: number, crit: boolean, x: number, y: number, k: number): void }).damageEnemy(e, n, false, 1, 0, 0);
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
const count = (list: GameEvent[], type: GameEvent["type"]) => list.filter((e) => e.type === type).length;

test("Neue Räume und Gegner kommen in keiner fertigen Kampagne vor", () => {
  for (const s of Object.values(SCENARIOS)) for (const w of s.waves) {
    assert.ok(!STORY_ROOMS.includes(w.room));
    assert.ok(Object.keys(w.mix).every((k) => !(k in STORY_KINDS)));
  }
});

test("Räume: Startplatz ist frei, alle Hindernisse stehen im Raum", () => {
  for (const id of STORY_ROOMS) {
    const g = at(id);
    for (const b of g.room.blocks) {
      assert.ok(blockGap(b, g.x, g.y) > 30, `${id}: Start`);
      assert.ok(b.x - (b.hx ?? 0) - b.r > 60 && b.x + (b.hx ?? 0) + b.r < ARENA_W - 60 && b.y - b.r > 60 && b.y + b.r < ARENA_H - 60, `${id}: ${b.kind}`);
    }
  }
});

test("Kabelsalat: Das Kabel warnt erst, trifft dann einmal und ist danach kurz aus; ohne Partner ist es weg", () => {
  const g = at("bolzplatz"), a = put(g, "plug", g.x - 120, g.y, 77), b = put(g, "plug", g.x + 120, g.y, 77);
  g.ball = null;
  a.speed = b.speed = 0;
  run(g, 20, [a, b]);
  assert.equal(g.cables.length, 1);
  assert.equal(g.cables[0].live, false);
  const before = g.hp;
  const list = run(g, 60, [a, b]);
  assert.equal(count(list, "hurt"), 1);
  assert.ok(g.hp < before);
  assert.equal(g.cables[0].live, false, "nach dem Schlag aus");
  hit(g, a, 9999);
  assert.equal(count(run(g, 3, [a, b]), "unplug"), 1);
  assert.equal(g.cables.length, 0);
});

test("Offenes Mikro: durch die Lücke passiert nichts, sonst trifft der Ring genau einmal", () => {
  for (const inGap of [true, false]) {
    const g = at("bolzplatz"), e = put(g, "headset", 400, 550);
    g.ball = null;
    e.speed = 0;
    e.t = HEADSET.every;
    const seen = run(g, 200, [e], () => g.rings.length > 0);
    assert.equal(count(seen, "bark"), 1);
    const o = g.rings[0], k = inGap ? o.gap : (o.gap + 32) % 64;
    // Weit genug weg, damit der Hund selbst nicht zubeißt
    g.x = o.x + DIR_X[k] * 240;
    g.y = o.y + DIR_Y[k] * 240;
    assert.equal(count(run(g, 130, [e]), "hurt"), inGap ? 0 : 1, inGap ? "Lücke" : "Ring");
  }
});

test("Offenes Mikro: Die Lücke ist immer zu erreichen", () => {
  for (let seed = 1; seed < 30; seed++) {
    const g = at("bolzplatz", seed), e = put(g, "headset", 400, 550);
    g.ball = null;
    e.t = HEADSET.every;
    run(g, 200, [e], () => g.rings.length > 0);
    const o = g.rings[0], dx = g.x - o.x, dy = g.y - o.y, d = dist(dx, dy);
    assert.ok((dx * DIR_X[o.gap] + dy * DIR_Y[o.gap]) / d > 0.3, `Seed ${seed}`);
  }
});

test("Camper: im Zelt unverwundbar und harmlos, schaut heraus, zielt, schießt geradeaus", () => {
  const g = at("schreinerei"), e = put(g, "camper", g.x + 400, g.y);
  assert.ok(isHidden(e));
  hit(g, e, 9999);
  assert.ok(e.hp > 0 && g.enemies.includes(e));
  const seen = run(g, CAMPER.hide + CAMPER.aim + 80, [e], () => e.mode === 1);
  assert.equal(count(seen, "tent"), 1);
  assert.equal(count(seen, "enemyShot"), 0, "erst zielen");
  assert.ok(!isHidden(e));
  const x = e.x;
  assert.equal(count(run(g, CAMPER.aim + 2, [e]), "enemyShot"), 1);
  assert.equal(e.x, x, "bleibt sitzen");
  hit(g, e, 9999);
  assert.ok(!g.enemies.includes(e) || e.hp <= 0);
});

test("Update: Bei 100 % werden Gegner in der Nähe genau einmal stärker, vorher besiegt passiert nichts", () => {
  const g = at("schreinerei"), u = put(g, "update", 750, 300), near = put(g, "bug", 850, 300), far = put(g, "bug", 100, 1000);
  for (const e of [u, near, far]) e.speed = 0;
  const [hp, dmg, other] = [near.maxHp, near.damage, far.maxHp];
  const seen = run(g, UPDATE.load + 5, [u, near, far]);
  assert.equal(count(seen, "patch"), 1);
  assert.ok(near.patched && near.maxHp > hp && near.damage > dmg);
  assert.ok(!far.patched && far.maxHp === other);
  assert.ok(!g.enemies.includes(u), "ist danach fertig");
  const again = put(g, "update", 750, 300), top = near.maxHp;
  again.speed = 0;
  run(g, UPDATE.load + 5, [again, near]);
  assert.equal(near.maxHp, top, "kein zweites Mal");
  const h = at("schreinerei"), v = put(h, "update", 750, 300);
  hit(h, v, 9999);
  assert.equal(count(run(h, UPDATE.load + 5, []), "patch"), 0);
});

test("Bolzplatz: Der angeschubste Ball überrollt Gegner, liegt er still, bewegt ihn der Wind", () => {
  const g = at("bolzplatz"), b = g.ball!;
  const e = put(g, "snail", b.x + 260, b.y);
  e.speed = 0;
  const hp = e.hp;
  g.x = b.x - 78;
  g.y = b.y;
  assert.equal(count(run(g, 60, [e]), "kick"), 1);
  assert.ok(e.hp < hp, "überrollt");
  const h = at("bolzplatz"), x = h.ball!.x, y = h.ball!.y;
  h.x = 100; h.y = 1000;
  run(h, BALL.still + 30, []);
  assert.ok(dist(h.ball!.x - x, h.ball!.y - y) > 20);
});

test("Bolzplatz: Münzen gibt es nur für die ersten Tore, der Ball kommt zurück in die Mitte", () => {
  const g = at("bolzplatz");
  g.x = 750; g.y = 1000;
  let coins = 0;
  for (let i = 0; i < BALL.goals + 2; i++) {
    Object.assign(g.ball!, { x: 100, px: 100, y: ARENA_H / 2, py: ARENA_H / 2, vx: -9, vy: 0 });
    const n = g.drops.length;
    assert.equal(count(run(g, 20, []), "goal"), 1);
    if (g.drops.length > n) coins++;
    run(g, BALL.back + 2, []);
    assert.equal(g.ball!.out, 0);
    assert.ok(Math.abs(g.ball!.x - ARENA_W / 2) < 5);
  }
  assert.equal(coins, BALL.goals);
});

test("Schreinerei: Die Bänder schieben Figur und Gegner in ihre Richtung, daneben nicht", () => {
  for (const belt of ROOMS.schreinerei.belts!) {
    const g = at("schreinerei"), e = put(g, "bug", 750, belt.y);
    e.speed = 0;
    g.x = 500; g.y = belt.y - 20;
    run(g, 40, [e]);
    assert.ok(Math.abs(g.x - 500 - belt.push * 40) < 1, String(g.x));
    assert.ok((e.x - 750) * Math.sign(belt.push) > 40, String(e.x));
  }
  const g = at("schreinerei"), x = g.x;
  run(g, 40, []);
  assert.equal(g.x, x);
});

test("LAN-Keller: Stromausfall kündigt sich an, dauert und kommt wieder", () => {
  const g = at("lankeller"), all = run(g, OUTAGE.first + OUTAGE.warn + OUTAGE.hold + 5, []);
  assert.deepEqual(all.filter((e) => ["flicker", "dark", "lit"].includes(e.type)).map((e) => e.type), ["flicker", "dark", "lit"]);
  assert.equal(g.outage, null);
});

test("Lauf durch alle drei Räume mit allen neuen Gegnern lässt sich genau nachspielen", () => {
  const c = newCampaign("Neu");
  c.length = "lang";
  c.rooms = ["lankeller", "bolzplatz", "schreinerei", "lankeller"];
  c.waves = c.waves.map((w, i) => ({ ...w, kinds: (["camper", "headset", "plug", "update"] as const).filter((k) => STORY_KINDS[k].from <= i + 1).slice(-3), crowd: "voll" }));
  const setup = { hero: "oma" as const, unlocked: [], danger: 2, custom: compileCampaign(c) };
  for (const seed of [1, 2]) {
    const { game, inputs } = playBot(seed, "pan", 14, setup), again = replay(seed, "pan", inputs, game.frame, setup);
    assert.deepEqual([again.score, again.frame, again.win, again.x], [game.score, game.frame, game.win, game.x]);
  }
});
