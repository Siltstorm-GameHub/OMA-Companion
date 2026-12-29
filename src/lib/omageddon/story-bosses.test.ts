// Der Holzwurm und der alte Server: Endgegner, die es nur in Geschichten aus der Werkstatt gibt

import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { BOSS_CHOICE, cleanCampaign, compileCampaign, newCampaign } from "./campaign";
import { ARENA_W, endlessWave, SCENARIOS, SERVER, WORM, type EnemyKind } from "./data";
import { Cmd, isHidden, OmageddonEngine, replay, type Enemy, type GameEvent } from "./engine";
import { dist } from "./math";

type Inner = { addEnemy(k: EnemyKind, x: number, y: number): void; damageEnemy(e: Enemy, n: number, crit: boolean, x: number, y: number, k: number): void };
const inner = (g: OmageddonEngine) => g as unknown as Inner;

/** Direkt vor dem Endgegner, ohne Waffen */
function at(boss: "worm" | "server", danger = 1): { g: OmageddonEngine; e: Enemy } {
  const c = newCampaign();
  c.length = "lang";
  c.bosses = ["worm", "server"];
  const g = new OmageddonEngine(5, "needles", { hero: "oma", unlocked: [], danger, custom: compileCampaign(c) });
  g.wave = boss === "worm" ? 4 : 9;
  g.phase = "shop";
  assert.ok(g.apply(Cmd.NextWave));
  g.weapons.length = g.marks.length = 0;
  inner(g).addEnemy(boss, 750, 300);
  g.drainEvents();
  return { g, e: g.bossEnemy! };
}
function run(g: OmageddonEngine, ticks: number, stop?: (all: GameEvent[]) => boolean): GameEvent[] {
  const all: GameEvent[] = [];
  for (let i = 0; i < ticks && g.phase === "wave" && !g.victory; i++) {
    g.hp = g.stats.maxHp;
    g.marks.length = 0;
    g.enemies = g.enemies.filter((e) => ["worm", "wormpart", "server"].includes(e.kind));
    g.tick();
    all.push(...g.drainEvents());
    if (stop?.(all)) break;
  }
  return all;
}
const has = (type: GameEvent["type"]) => (all: GameEvent[]) => all.some((e) => e.type === type);

test("Beide stehen nur in der Werkstatt zur Wahl, jeder an seinem Platz", () => {
  assert.ok(BOSS_CHOICE[0].includes("worm") && BOSS_CHOICE[1].includes("server"));
  assert.deepEqual(cleanCampaign({ bosses: ["worm", "server"] }).bosses, ["worm", "server"]);
  assert.deepEqual(cleanCampaign({ bosses: ["server", "worm"] }).bosses, ["barista", "rabatto"]);
  assert.deepEqual(cleanCampaign({ bosses: ["wormpart", "wormpart"] }).bosses, ["barista", "rabatto"]);
  const seen = [...Object.values(SCENARIOS).flatMap((s) => s.waves), ...Array.from({ length: 300 }, (_, i) => endlessWave(1 + (i % 15), 5 * (1 + Math.floor(i / 15))))].map((w) => w.boss);
  assert.ok(!seen.includes("worm") && !seen.includes("server"));
});

test("Holzwurm: Unter dem Boden ist er weder zu treffen noch gefährlich, dann bricht er hervor", () => {
  const { g, e } = at("worm");
  assert.ok(isHidden(e) && g.enemies.every(isHidden));
  g.x = 200; g.y = 900;
  run(g, WORM.rise + 5, has("burst"));
  assert.ok(!isHidden(e));
  run(g, WORM.crawl + WORM.dig + 5, has("dig"));
  assert.ok(isHidden(e));
  const hp = e.hp;
  inner(g).damageEnemy(e, 50, false, 1, 0, 0);
  assert.equal(e.hp, hp);
  g.hurtCd = 0;
  const all = run(g, WORM.hunt + WORM.rise + 5, has("burst"));
  assert.ok(has("burst")(all) && has("hurt")(all), "wer stehen bleibt, wird getroffen");
});

test("Holzwurm: Der Körper folgt dem Kopf und gibt nur einen Teil des Schadens weiter", () => {
  const { g, e } = at("worm");
  g.x = 200; g.y = 900;
  run(g, WORM.rise + 260);
  const parts = g.enemies.filter((o) => o.kind === "wormpart").sort((a, b) => a.place! - b.place!);
  assert.equal(parts.length, WORM.parts);
  assert.ok(parts.every((p) => !isHidden(p)));
  for (const [i, p] of parts.entries()) { const o = i ? parts[i - 1] : e; assert.ok(dist(p.x - o.x, p.y - o.y) < p.radius + o.radius, `Lücke vor Stück ${i + 1}`); }
  const hp = e.hp;
  inner(g).damageEnemy(parts[3], 100, false, 1, 0, 0);
  assert.equal(hp - e.hp, 100 * WORM.share);
  inner(g).damageEnemy(e, 100, false, 1, 0, 0);
  assert.equal(hp - e.hp, 100 * WORM.share + 100);
});

test("Holzwurm: zerfällt einmal in zwei Köpfe mit gemeinsamem Leben, der Sieg nimmt beide mit", () => {
  const { g, e } = at("worm");
  g.x = 200; g.y = 900;
  run(g, WORM.rise + 200);
  e.hp = Math.floor(e.maxHp * WORM.splitBelow) - 1;
  const all = run(g, 400);
  assert.equal(all.filter((x) => x.type === "split").length, 1);
  const heads = g.enemies.filter((o) => o.kind === "worm");
  assert.deepEqual([heads.length, g.enemies.length], [2, WORM.parts + 1]);
  run(g, 900, () => heads.some((h) => h !== e && !isHidden(h)));
  inner(g).damageEnemy(heads.find((h) => h !== e)!, 99999, false, 1, 0, 0);
  run(g, 1);
  assert.ok(g.victory > 0);
  assert.deepEqual([g.bossesBeaten, g.kills, g.enemies.length], [1, 1, 0]);
});

test("Alter Server: Das Echo läuft den eigenen Weg nach und trifft, wer stehen bleibt", () => {
  const { g } = at("server");
  g.x = 300; g.y = 900; g.moveDir = 1;
  const start = run(g, SERVER.every + 5, has("echo"));
  assert.ok(has("echo")(start) && g.echoes.length === 1);
  const o = g.echoes[0], now = { x: g.x, y: g.y };
  run(g, o.delay);
  const p = g.echoAt(o);
  assert.ok(dist(p.x - now.x, p.y - now.y) < 6);
  g.moveDir = 0; g.shots.length = 0;
  let near = false;
  run(g, SERVER.delays[0] + 60, () => { g.shots.length = 0; const q = g.echoAt(o); near ||= dist(q.x - g.x, q.y - g.y) < 1; return near; });
  assert.ok(near);
});

test("Alter Server: Rücksprung führt an eine Stelle, an der die Figur schon war", () => {
  const { g, e } = at("server");
  e.hp = e.maxHp * 0.6;
  g.x = 200; g.y = 950; g.moveDir = 1;
  const seen: string[] = [];
  const all = run(g, 400, (list) => { seen.push(`${g.x} ${g.y}`); return has("snapback")(list); });
  const back = all.find((x) => x.type === "snapback");
  assert.ok(back?.type === "snapback");
  assert.deepEqual([g.x, g.y], [back.tx, back.ty]);
  assert.ok(seen.slice(0, -1).includes(`${g.x} ${g.y}`));
  assert.ok(g.hurtCd > 0, "kurz geschützt");
});

test("Alter Server: Ausgefallener Boden warnt erst, tut dann weh, daneben ist immer Platz", () => {
  const { g, e } = at("server");
  e.hp = e.maxHp * 0.3;
  e.speed = 0;
  g.x = 200; g.y = 950;
  for (let round = 0; round < 4; round++) {
    run(g, 400, () => !!g.outs);
    const { tiles } = g.outs!;
    for (let i = 0; i < tiles.length; i++) if (tiles[i]) for (const [ok, k] of [[i % SERVER.cols > 0, i - 1], [i % SERVER.cols < SERVER.cols - 1, i + 1], [i >= SERVER.cols, i - SERVER.cols], [i < tiles.length - SERVER.cols, i + SERVER.cols]] as const) assert.ok(!ok || !tiles[k]);
    run(g, 400, () => !g.outs);
  }
  run(g, 400, () => !!g.outs);
  const off = g.outs!.tiles.indexOf(true), stand = (i: number) => { g.x = ((i % SERVER.cols) + 0.5) * (ARENA_W / SERVER.cols); g.y = (Math.floor(i / SERVER.cols) + 0.5) * 275 - 20; };
  const quiet = () => { g.echoes.length = g.shots.length = 0; g.lag = null; stand(off); return false; };
  assert.ok(!has("hurt")(run(g, SERVER.dropWarn - 1, quiet)));
  g.hurtCd = 0;
  assert.ok(has("hurt")(run(g, 10, quiet)));
});

test("Läufe mit beiden Endgegnern lassen sich genau nachspielen, auch mit Helfer auf Stufe 5", () => {
  const c = newCampaign("Neu");
  c.length = "lang";
  c.bosses = ["worm", "server"];
  c.rooms = ["schreinerei", "schreinerei", "lankeller", "lankeller"];
  const met = new Set<EnemyKind>();
  for (const [seed, danger] of [[1, 1], [2, 5], [3, 5], [4, 5]]) {
    const setup = { hero: "oma" as const, unlocked: [], danger, custom: compileCampaign(c) };
    const { game, inputs } = playBot(seed, "pan", 14, setup), again = replay(seed, "pan", inputs, game.frame, setup);
    assert.deepEqual([again.score, again.frame, again.win, again.x], [game.score, game.frame, game.win, game.x]);
    for (const k of game.met) met.add(k);
  }
  assert.ok(met.has("worm") && met.has("server"));
});
