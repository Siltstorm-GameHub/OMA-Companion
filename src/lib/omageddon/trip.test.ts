// Szenario „Kaffeefahrt“: Kurven, Gegner und Vollautomat einzeln geprüft

import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { ARENA_H, ARENA_W, BARISTA, BLANKET, CURVE, ENEMIES, GIFT, ITEMS, RABATTO, SCENARIOS, SUITCASE, VICTORY, type EnemyKind } from "./data";
import { blockGap, Cmd, OmageddonEngine, replay, type Enemy, type GameEvent } from "./engine";
import { dist } from "./math";
import { EMPTY_PROGRESS, shownUnlocks, unlockedIds } from "./unlocks";
import { weeklyUnlocked } from "./weekly";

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
  for (const wave of [3, 4, 6, 9]) for (let seed = 1; seed <= 12; seed++) {
    const g = at(wave, seed);
    (g as unknown as { suitcaseRow(): void }).suitcaseRow();
    const ys = g.marks.map((m) => m.y);
    assert.ok(ys.length >= 5 && new Set(g.marks.map((m) => m.x)).size === 1);
    assert.ok(Math.abs(g.marks[0].x - g.x) > 330, "nie direkt neben der Figur");
    let free = 0;
    for (let y = 60; y < ARENA_H - 60; y += 2) {
      if (ys.every((m) => Math.abs(m - y) > ENEMIES.suitcase.radius * 0.85 + 26) && g.room.blocks.every((b) => Math.abs(b.y - y) > b.r + (b.hy ?? 0) + 21)) { free++; gaps.add(Math.round(y / 100)); }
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

test("Kein Gegner bleibt an Sitzen, Tischen, Brunnen oder Bänken hängen", () => {
  for (const wave of [1, 4, 6, 9]) {
    const g = at(wave), { blocks } = g.room, slow: string[] = [];
    g.hurtCd = 1e9;
    for (const b of blocks) for (const [tx, ty] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7]]) for (const off of [-60, -20, 0, 15, 45]) {
      // Figur und Gegner genau auf zwei Seiten des Hindernisses
      const far = 230, x = b.x + tx * far - ty * off, y = b.y + ty * far + tx * off, ex = b.x - tx * far - ty * off, ey = b.y - ty * far + tx * off;
      if ([x, ex].some((v) => v < 40 || v > ARENA_W - 40) || [y, ey].some((v) => v < 40 || v > ARENA_H - 40) || blocks.some((o) => blockGap(o, x, y) < 25 || blockGap(o, ex, ey) < 30)) continue;
      g.enemies.length = 0;
      const e = put(g, "bug", ex, ey);
      g.curve = null;
      let n = 0;
      for (; n < 420 && dist(e.x - x, e.y - y) > 60; n++) {
        (g as unknown as { curveIn: number }).curveIn = 999;
        g.waveTicks = 999;
        [g.x, g.y] = [x, y];
        run(g, 1, [e]);
      }
      assert.equal(g.phase, "wave");
      if (n >= 420) slow.push(`${b.kind} ${tx}/${ty}/${off} bei ${e.x.toFixed()}/${e.y.toFixed()}`);
    }
    assert.deepEqual(slow, [], `Welle ${wave}`);
  }
});

test("RABATTO: Preisschilder, Glücksrad mit angekündigtem Ergebnis, dann Alles muss raus", () => {
  const g = at(10), boss = put(g, "rabatto", 750, 200);
  g.hp = g.stats.maxHp = 1e6;
  run(g, 400, [boss], () => g.shots.length > 0);
  assert.ok(g.shots.length === 5 && g.shots.every((s) => s.by === "rabatto") && !g.wheel);
  boss.hp = boss.maxHp * (RABATTO.wheelBelow - 0.01);
  const seen = new Set<number>();
  let last = -1;
  for (let i = 0; i < 16; i++) {
    run(g, 700, [boss], () => !!g.wheel);
    const { prize } = g.wheel!, drops = g.drops.length;
    assert.notEqual(prize, last, "nie zweimal dasselbe");
    last = prize;
    const ev = run(g, RABATTO.spin, [boss], () => !g.wheel);
    assert.ok(ev.some((x) => x.type === "prize" && x.prize === prize));
    if (prize === 3) { assert.equal(g.drops.length, drops + 2); g.drops.length = 0; } else assert.ok(g.marks.length > 0 && g.marks.every((m) => m.kind === (["suitcase", "blanket", "gift"] as const)[prize]));
    seen.add(prize);
  }
  assert.equal(seen.size, 4);
  boss.hp = boss.maxHp * (RABATTO.selloutBelow - 0.01);
  assert.ok(run(g, 2, [boss]).some((x) => x.type === "phase" && x.phase === 3));
  assert.equal(g.bossEnemy?.kind, "sellout");
  boss.hp = 0;
  for (let i = 0; i <= VICTORY.ticks; i++) g.tick();
  assert.ok(g.phase === "won" && g.bossBeaten);
});

test("Kleingedrucktes trifft nur, wo Wörter stehen", () => {
  const g = at(10), word = ARENA_W / RABATTO.slots;
  for (const inGap of [true, false]) {
    g.prints.push({ id: 1, y: g.y - 60, dir: 1, gap: 5, damage: 3 });
    const pass = () => { for (let i = 0; i < 70; i++) { g.x = word * (inGap ? 6 : 3); g.y = 640; if (run(g, 1, []).some((x) => x.type === "hurt")) return true; } return false; };
    g.hurtCd = 0;
    assert.equal(pass(), !inGap);
    g.prints.length = 0;
  }
});

test("Gegenstand Heizdecke heilt und bremst nur im Stehen", () => {
  const g = at(6), e = put(g, "bug", g.x + 150, g.y);
  (g as unknown as { own: Record<string, number> }).own.heizdecke = 1;
  g.stats.maxHp = 60;
  g.hp = 20;
  g.hurtCd = 1e9;
  const step = () => { const x = e.x; g.tick(); return Math.abs(e.x - x); };
  const before = step();
  for (let i = 0; i < 45; i++) { e.x = g.x + 150; e.y = g.y; g.tick(); }
  assert.ok(g.cosy && g.hp > 20 && step() < before * 0.75);
  const { hp } = g;
  g.apply(17);
  g.tick();
  assert.ok(!g.cosy && g.hp === hp);
});

test("Belohnung Heizdecke: Sieg auf Stufe 4, für alle zu sehen, im Wochenlauf dabei wie die Kaffeefahrt", () => {
  const has = (danger: number) => unlockedIds({ ...EMPTY_PROGRESS, wonIn: { kaffeefahrt: danger } }).includes("heizdecke");
  assert.deepEqual([has(3), has(4)], [false, true]);
  assert.equal(shownUnlocks(true).some((u) => u.id === "heizdecke"), true);
  assert.equal(shownUnlocks(false).some((u) => u.id === "heizdecke"), true);
  assert.ok(weeklyUnlocked("2026-12-28").includes("heizdecke"));
});

test("Gratis-Geschenk bleibt liegen, bis jemand nahe kommt", () => {
  const g = at(4), e = put(g, "gift", 400, 550);
  run(g, 200, [e]);
  assert.deepEqual([e.x, e.y, g.jacks.length], [400, 550, 0]);
  g.x = 400 + GIFT.near - 20;
  assert.ok(run(g, 3, [e], () => g.jacks.length > 0).some((x) => x.type === "jack"));
  assert.ok(!g.enemies.includes(e));
});

test("Geschenke zünden sich gegenseitig, aber nur im Umkreis", () => {
  const g = at(4), next = put(g, "gift", 400 + GIFT.radius - 20, 550), third = put(g, "gift", 400 + GIFT.radius * 2 - 40, 550), far = put(g, "gift", 400, 1000);
  g.x = 1300;
  g.y = 200;
  g.jacks.push({ id: 1, x: 400, y: 550, t: 2, damage: 3, treat: false }, { id: 2, x: 400, y: 550 - GIFT.radius + 20, t: 50, damage: 3, treat: false });
  const count = (ticks: number) => run(g, ticks, [next, third, far]).filter((x) => x.type === "bang").length;
  assert.equal(count(3), 1);
  assert.ok(!g.enemies.includes(next) && g.enemies.includes(third) && g.enemies.includes(far));
  assert.ok(g.jacks.length === 2 && g.jacks.every((j) => j.t <= GIFT.chain), "auch wartende Teufel haben es eilig");
  count(GIFT.chain * 2 + 4);
  assert.ok(!g.enemies.includes(third) && g.enemies.includes(far));
});

test("Springteufel: knallt auf Oma und Gegner oder wirft Münzen, ungefähr jedes vierte Mal", () => {
  const g = at(4), bug = put(g, "bug", 460, 550);
  g.x = 400;
  g.y = 600;
  g.hurtCd = 0;
  g.jacks.push({ id: 1, x: 400, y: 550, t: 3, damage: 3, treat: false });
  const hp = bug.hp, ev = run(g, 4, [bug]);
  assert.ok(ev.some((x) => x.type === "bang") && ev.some((x) => x.type === "hurt") && bug.hp < hp);
  g.drops.length = 0;
  g.x = 1200;
  g.jacks.push({ id: 2, x: 400, y: 550, t: 3, damage: 3, treat: true });
  assert.ok(!run(g, 4, []).some((x) => x.type === "hurt"));
  assert.equal(g.drops.reduce((n, c) => n + c.value, 0), GIFT.coins + g.wave);

  let treats = 0;
  for (let i = 0; i < 400; i++) {
    const e = put(g, "gift", g.x + 40, g.y);
    g.jacks.length = 0;
    run(g, 1, [e]);
    treats += g.jacks[0].treat ? 1 : 0;
  }
  assert.ok(treats > 70 && treats < 130, String(treats));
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

test("Kaffeefahrt: Nachspielen stimmt, und Stufe 1 ist zu schaffen", () => {
  let won = 0;
  for (let i = 0; i < 6; i++) {
    const setup = { hero: "hilde" as const, unlocked: ITEMS.map((x) => x.id), danger: i < 4 ? 1 : 3 + (i % 2) * 2, scenario: "kaffeefahrt" as const };
    const { game, inputs } = playBot(40 + i, "yarn", 14, setup);
    if (i < 4 && game.win) won++;
    const again = replay(40 + i, "yarn", inputs, game.frame, setup);
    assert.deepEqual([again?.score, again?.dealt, again?.hitBy, again?.wave], [game.score, game.dealt, game.hitBy, game.wave]);
  }
  assert.ok(won >= 2);
});

test("Eigene Räume und Endgegner, nichts mehr aus dem Haus", () => {
  const { waves } = SCENARIOS.kaffeefahrt;
  assert.deepEqual(waves.map((w) => w.room), ["reisebus", "reisebus", "reisebus", "raststaette", "raststaette", "kurpark", "kurpark", "kurpark", "verkaufssaal", "verkaufssaal"]);
  assert.deepEqual([waves[4].boss, waves[9].boss], ["barista", "rabatto"]);
  const g = at(1);
  assert.ok(g.room.blocks.every((b) => dist(b.x - g.x, b.y - g.y) > 150));
});
