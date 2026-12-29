// Szenario „Das Haus spielt verrückt“: Räume, Gegner und Endgegner einzeln geprüft

import { test } from "node:test";
import assert from "node:assert/strict";
import { ARENA_H, ARENA_W, CRASH, ENEMIES, FIRST_BOSS_WAVE, GLITCH, ALLY, ROOMS, type EnemyKind, type HeroId, SCENARIOS, VICTORY, WASHER } from "./data";
import { blockGap, Cmd, OmageddonEngine, PLAYER_RADIUS, type Enemy, type GameEvent } from "./engine";
import { dist } from "./math";

const WAVES = SCENARIOS.haus.waves;

/** Lauf in einer bestimmten Welle, ohne eigene Waffen und ohne Nachschub */
function at(wave: number, hero: HeroId = "oma"): OmageddonEngine {
  const g = new OmageddonEngine(5, "needles", { hero, unlocked: [] });
  g.wave = wave - 1;
  g.phase = "shop";
  assert.ok(g.apply(Cmd.NextWave));
  assert.equal(g.wave, wave);
  g.weapons.length = 0;
  g.marks.length = 0;
  g.drainEvents();
  return g;
}
function put(g: OmageddonEngine, kind: EnemyKind, x: number, y: number, hp = 500): Enemy {
  const d = ENEMIES[kind];
  const e: Enemy = { id: 9000 + g.enemies.length, kind, x, y, px: x, py: y, hp, maxHp: hp, damage: 2, radius: d.radius, speed: d.speed, kx: 0, ky: 0, t: 0, flash: 99, windup: 0, tangle: 0, rammed: -99, mode: 0, wait: 0, ax: 1, ay: 0, loot: 0, elite: false, haste: 0, twin: false, pair: 0, patched: false };
  g.enemies.push(e);
  return e;
}
/** Tickt, bis `stop` zutrifft; nur `keep` bleibt im Raum. Liefert alle Ereignisse. */
function run(g: OmageddonEngine, ticks: number, keep: Enemy | null, stop?: () => boolean): GameEvent[] {
  const all: GameEvent[] = [];
  for (let i = 0; i < ticks && g.phase === "wave"; i++) {
    g.hp = Math.max(g.hp, 10);
    g.marks.length = 0;
    for (let k = g.enemies.length - 1; k >= 0; k--) if (g.enemies[k] !== keep) g.enemies.splice(k, 1);
    g.tick();
    all.push(...g.drainEvents());
    if (stop?.()) break;
  }
  return all;
}

test("Szenario: jede Welle hat einen Raum, Endgegner in Welle 5 und 10", () => {
  assert.deepEqual(WAVES.map((w, i) => (w.boss ? i + 1 : 0)).filter(Boolean), [5, 10]);
  assert.equal(FIRST_BOSS_WAVE, 5);
  assert.deepEqual([...new Set(WAVES.map((w) => w.room))], ["wohnzimmer", "kueche", "garten", "keller"]);
  for (const [id, room] of Object.entries(ROOMS)) {
    for (const b of room.blocks) {
      assert.ok(blockGap(b, room.start?.x ?? ARENA_W / 2, room.start?.y ?? ARENA_H / 2) > 80, `${id}: Start ist frei`);
      assert.ok(Math.min(b.x - (b.hx ?? 0), b.y - (b.hy ?? 0), ARENA_W - b.x - (b.hx ?? 0), ARENA_H - b.y - (b.hy ?? 0)) > b.r + 2 * PLAYER_RADIUS, `${id}: Weg am Rand ist frei`);
    }
  }
});

test("Hindernisse halten Figur und Schüsse auf", () => {
  const g = at(6), b = g.room.blocks[0];
  g.x = b.x - b.r - 60;
  g.y = b.y;
  g.apply(1);
  run(g, 60, null);
  assert.ok(dist(g.x - b.x, g.y - b.y) >= b.r + PLAYER_RADIUS * 0.7 - 0.01);
  g.shots.push({ id: 1, x: b.x - b.r - 20, y: b.y, px: 0, py: 0, vx: 5, vy: 0, damage: 1 } as OmageddonEngine["shots"][number]);
  run(g, 20, null);
  assert.equal(g.shots.length, 0);
});

test("Auf Pfützen rutscht die Figur weiter, sonst bleibt sie sofort stehen", () => {
  const slide = (wave: number) => {
    const g = at(wave), p = ROOMS.kueche.slick[0];
    g.x = p.x - 60;
    g.y = p.y - 20;
    g.apply(1);
    run(g, 25, null);
    g.apply(0);
    const x = g.x;
    run(g, 10, null);
    return g.x - x;
  };
  assert.ok(slide(4) > 5);
  assert.equal(slide(1), 0);
});

test("Saugroboter zielt, rast geradeaus und ist nach dem Aufprall benommen", () => {
  const g = at(2), e = put(g, "vacuum", 250, 300);
  g.x = 500;
  g.y = 300;
  run(g, 300, e, () => e.mode === 1);
  assert.equal(e.mode, 1);
  g.y = 800; // Ausgewichen: die Richtung steht schon fest
  const ev = run(g, 300, e, () => e.mode === 3);
  assert.ok(ev.some((x) => x.type === "charge") && ev.some((x) => x.type === "bump"));
  assert.ok(Math.abs(e.y - 300) < 20 && e.x > 500);
});

test("Toaster wirft zwei Toasts, die erst beim Aufprall treffen", () => {
  const g = at(4), e = put(g, "toaster", 750, 250);
  run(g, 400, e, () => g.bombs.length > 0);
  assert.equal(g.bombs.length, 2);
  const hp = (g.hp = g.stats.maxHp);
  g.hurtCd = 0;
  run(g, 40, e);
  assert.equal(g.hp, hp);
  const ev = run(g, 60, e);
  assert.ok(ev.some((x) => x.type === "splat") && ev.some((x) => x.type === "hurt"));
});

test("Falscher Enkel klaut Münzen, gibt sie zurück oder entkommt damit", () => {
  for (const caught of [true, false]) {
    const g = at(3, caught ? "kleinholz" : "oma"), e = put(g, "phone", g.x + 60, g.y, caught ? 1 : 500);
    g.coins = 50;
    run(g, 120, e, () => e.loot > 0);
    assert.equal(g.coins, 50 - e.loot);
    assert.ok(e.loot > 0);
    const total = g.coinsTotal;
    if (caught) {
      g.turrets.push({ id: 1, x: e.x, y: e.y, cd: 0, since: 0, dx: 1, dy: 0 } as OmageddonEngine["turrets"][number]);
      const ev = run(g, 200, e, () => g.kills > 0);
      assert.ok(ev.some((x) => x.type === "refund"));
      assert.equal(g.coins - (g.coinsTotal - total), 50, "Beute zählt nicht als neu verdient");
    } else {
      const ev = run(g, 600, e);
      assert.ok(ev.some((x) => x.type === "escape"));
      assert.equal(g.kills, 0);
      assert.ok(g.coins < 50 && !g.enemies.includes(e));
    }
  }
});

test("Lautsprecher ruft Bugs", () => {
  const g = at(7), e = put(g, "speaker", 750, 200);
  let called = 0;
  for (let i = 0; i < 400 && !called; i++) {
    g.hp = 15;
    g.marks.length = 0;
    g.enemies.splice(0, g.enemies.length, e);
    g.tick();
    if (g.drainEvents().some((x) => x.type === "call")) called = g.marks.filter((m) => m.kind === "bug").length;
  }
  assert.ok(called >= 3);
});

test("Küchenwunder 3000 saugt die Figur an und wirft dann Zutaten", () => {
  const g = at(5);
  const mark = { id: 1, x: 750, y: 190, t: 1, kind: "mixer" as const };
  g.marks.push(mark);
  g.tick();
  g.tick();
  const boss = g.bossEnemy!;
  assert.equal(boss.kind, "mixer");
  run(g, 400, boss, () => boss.mode === 1);
  const d = dist(boss.x - g.x, boss.y - g.y);
  run(g, 30, boss);
  assert.ok(dist(boss.x - g.x, boss.y - g.y) < d - 20);
  run(g, 200, boss, () => g.bombs.length > 0);
  assert.ok(g.bombs.length >= 3 && g.bombs.every((b) => b.food > 0));
});

test("ALLY sperrt ab, ruft Geräte und wird zum Absturz; erst dessen Ende beendet den Lauf", () => {
  const g = at(10);
  g.marks.push({ id: 1, x: 750, y: 190, t: 1, kind: "helfi" });
  g.tick();
  g.tick();
  const boss = g.bossEnemy!;
  assert.equal(boss.kind, "helfi");
  run(g, 400, boss, () => g.fences.length > 0);
  assert.equal(g.fences.length, 2);
  // Schranken tun erst nach der Warnung weh
  const f = g.fences[0];
  g.x = f.x + f.w / 2;
  g.hurtCd = 0;
  const hp = (g.hp = g.stats.maxHp);
  run(g, 5, boss);
  assert.equal(g.hp, hp);
  g.hurtCd = 0;
  assert.ok(run(g, ALLY.fenceWarn + 20, boss, () => g.hp < hp).some((x) => x.type === "hurt"));

  boss.hp = boss.maxHp * (ALLY.callBelow - 0.01);
  assert.ok(run(g, 3, boss).some((x) => x.type === "phase" && x.phase === 2));
  assert.ok(run(g, 700, boss, () => false).some((x) => x.type === "call"));
  boss.hp = boss.maxHp * (ALLY.crashBelow - 0.01);
  assert.ok(run(g, 3, boss).some((x) => x.type === "phase" && x.phase === 3));
  assert.equal(g.bossEnemy?.kind, "boss");
  assert.equal(g.fences.length, 0);
  assert.equal(g.phase, "wave");
  boss.hp = 0;
  for (let i = 0; i <= VICTORY.ticks; i++) g.tick();
  assert.equal(g.phase, "won");
  assert.ok(g.bossBeaten);
});

test("Glitch springt mit Abstand neben Oma und schießt erst danach", () => {
  const g = at(6), e = put(g, "glitch", 750, 200);
  e.t = GLITCH.every;
  run(g, 5, e, () => e.mode === 1);
  const goal = [e.ax, e.ay];
  const ev = run(g, GLITCH.flicker + 1, e, () => e.mode === 0);
  assert.ok(ev.some((x) => x.type === "blink") && !ev.some((x) => x.type === "enemyShot"));
  assert.deepEqual([e.x, e.y], goal);
  assert.ok(dist(e.x - g.x, e.y - g.y) > GLITCH.min * 0.7);
  assert.ok(run(g, GLITCH.aim + 1, e).some((x) => x.type === "enemyShot"));
});

test("Waschmaschine: höchstens eine auf einmal, am Ende springen Socken heraus", () => {
  const g = at(7, "kleinholz"), e = put(g, "washer", g.x + 90, g.y, 1);
  g.turrets.push({ id: 1, x: e.x - 60, y: e.y, cd: 0, since: 0, dx: 1, dy: 0 } as OmageddonEngine["turrets"][number]);
  run(g, 60, e, () => g.kills > 0);
  assert.equal(g.marks.filter((m) => m.kind === "sock").length, WASHER.socks);

  for (const wave of [6, 7, 8, 9]) {
    const h = at(wave);
    let most = 0, seen = 0;
    for (let i = 0; i < 2400 && h.phase === "wave"; i++) {
      h.hp = h.stats.maxHp;
      h.x = h.y = 60;
      h.enemies = h.enemies.filter((x) => x.kind === "washer");
      h.tick();
      const n = h.enemies.filter((x) => x.kind === "washer").length + h.marks.filter((m) => m.kind === "washer").length;
      most = Math.max(most, n);
      seen += n;
    }
    assert.ok(seen > 0 && most === 1, `Welle ${wave}: ${most}`);
  }
});

test("Der Absturz: Schüsse bleiben stehen und fliegen gemeinsam weiter", () => {
  const g = at(10), e = put(g, "boss", 750, 200);
  run(g, 400, e, () => g.shots.length > 0);
  assert.ok(g.shots.length >= 5 && g.shots.every((s) => s.fly! > 0));
  g.x = g.y = 40;
  for (let i = 0; i < CRASH.fly + 2; i++) { g.hp = 99; g.tick(); }
  const s = g.shots.find((x) => x.hold)!, x = s.x;
  for (let i = 0; i < 20; i++) { g.hp = 99; g.tick(); }
  assert.equal(s.x, x);
  for (let i = 0; i < CRASH.hold; i++) { g.hp = 99; g.tick(); }
  assert.ok(s.x !== x && !s.hold);
});
