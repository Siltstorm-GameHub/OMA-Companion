import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { ENDLESS, GAME_VERSION, type ScenarioId } from "./data";
import type { RunMode, StartedRun } from "./service";
import { testDb } from "./test-db";

const db = testDb();
const want = (hero: string, weapon: string, danger = 1, mode: RunMode = "campaign", scenario: ScenarioId = "kaffeefahrt") => ({ hero, weapon, danger, mode, scenario });
/** Endlos-Modus und Wochenlauf gibt es erst nach dem ersten Sieg */
const veteran = (userId: string) => db.omageddonPlayer.create({ data: { userId, progressJson: '{"wonIn":{"kaffeefahrt":1}}' } });
const player = (userId: string) => db.omageddonPlayer.rows.find((r) => r.userId === userId)!;
/** Tut so, als wäre der Lauf vor genau einer Woche gestartet: lange genug her und derselbe Wochentag, an dem der Gast hängt */
const age = (userId: string) => { player(userId).runStartedAt = new Date(Date.now() - 7 * 86_400_000); };
const setupOf = (s: StartedRun) => ({ hero: s.hero, unlocked: s.unlocked, guest: s.guest, danger: s.danger, scenario: s.scenario, endless: s.mode === "endless" });
const status = (r: object) => (r as { status?: number }).status;
/** Spielt mit verschiedenen Startwerten, bis das Ergebnis passt, und trägt den Startwert ein */
function play(userId: string, s: StartedRun, won: boolean) {
  for (let seed = 1; seed < 60; seed++) {
    const r = playBot(seed, s.weapon, 14, setupOf(s));
    if (r.game.win === won) { player(userId).runSeed = seed; age(userId); return r; }
  }
  throw new Error("kein passender Lauf");
}

test("Ein Lauf: starten, werten, genau einmal zählen", async () => {
  const { startRun, finishRun, getPlayer, isRunOpen } = await import("./service");
  const s = await startRun("a", want("oma", "needles"), GAME_VERSION);
  assert.ok(!("error" in s));
  const { game, inputs } = playBot(s.seed, "needles", 14, setupOf(s));
  const send = () => finishRun("a", s.runId, inputs, game.frame, GAME_VERSION);
  assert.equal(status(await send()), 422, "zu schnell fertig");
  age("a");
  assert.equal(await isRunOpen("a", s.runId), true);
  const twice = await Promise.all([send(), send()]);
  assert.equal(twice.filter((r) => !("error" in r)).length, 1, "gleichzeitig doppelt gesendet");
  const again = await send();
  assert.ok(!("error" in again) && !again.newBest && again.fresh.length === 0 && again.best === game.score, "erneut gesendet: Stand ohne neue Wertung");
  assert.equal(await isRunOpen("a", s.runId), false, "auch nach einem Sieg ist Schluss");
  const p = await getPlayer("a");
  assert.deepEqual([p.bests.kaffeefahrt, p.bests.haus, p.progress.kills, p.endless.all.place], [game.score, 0, game.kills, null]);
  assert.equal(db.omageddonBest.rows.length, 0, "Kampagnen stehen in keiner Rangliste");
});

test("Fremde, alte und gesperrte Läufe zählen nicht", async () => {
  const { startRun, finishRun, isRunOpen } = await import("./service");
  assert.equal(status(await startRun("b", want("hilde", "needles"), GAME_VERSION)), 403);
  assert.equal(status(await startRun("b", want("hilde", "needles", 1, "endless"), GAME_VERSION)), 403);
  assert.equal(status(await startRun("b", want("oma", "needles", 2), GAME_VERSION)), 403);
  assert.equal(status(await startRun("b", want("oma", "needles", 1, "campaign", "haus"), GAME_VERSION)), 403, "erst nach der Kaffeefahrt");
  assert.equal(status(await startRun("b", want("oma", "needles"), GAME_VERSION - 1)), 409);
  const first = await startRun("b", want("oma", "needles"), GAME_VERSION);
  assert.ok(!("error" in first));
  assert.deepEqual([await isRunOpen("b", first.runId), await isRunOpen("c", first.runId)], [true, false]);
  await startRun("b", want("oma", "cane"), GAME_VERSION);
  assert.equal(await isRunOpen("b", first.runId), false, "durch einen neuen ersetzt");
  assert.equal(status(await finishRun("b", first.runId, [], 0, GAME_VERSION)), 409);
  assert.equal(status(await finishRun("c", first.runId, [], 0, GAME_VERSION)), 409);
});

test("Sieg in der Kaffeefahrt: nächste Stufe ist frei; das Haus erst, wenn die Community es öffnet", async () => {
  const { startRun, finishRun } = await import("./service");
  const s = await startRun("e", want("oma", "yarn"), GAME_VERSION);
  assert.ok(!("error" in s));
  const { game, inputs } = play("e", s, true);
  const end = await finishRun("e", s.runId, inputs, game.frame, GAME_VERSION);
  assert.ok(!("error" in end));
  assert.equal(end.newModes, true);
  assert.deepEqual([end.newDanger, end.newScenario, end.best, end.newBest, end.week, end.endless], [2, null, game.score, true, null, null]);
  assert.ok(!("error" in await startRun("e", want("oma", "needles", 2), GAME_VERSION)));
  const house = (tester = false) => startRun("e", want("oma", "needles", 1, "campaign", "haus"), GAME_VERSION, tester);
  assert.equal(status(await house()), 403);

  // Admins dürfen hinein, ihr Lauf zählt aber nicht für die Community
  const before = db.omageddonTally.rows.length, admin = await house(true);
  assert.ok(before > 0 && !("error" in admin));
  const trial = playBot(admin.seed, admin.weapon, 14, setupOf(admin));
  age("e");
  assert.ok(!("error" in await finishRun("e", admin.runId, trial.inputs, trial.game.frame, GAME_VERSION)));
  assert.equal(db.omageddonTally.rows.length, before);
  assert.equal(db.omageddonTally.rows.reduce((n, r) => n + (r.userId === "e" && r.metric === "kills" ? (r.amount as number) : 0), 0), game.kills);

  await db.gameGoal.create({ data: { id: "haus-auf", kind: "special", reachedAt: new Date(), unlocks: ["scenario:haus"] } });
  assert.ok(!("error" in await house()));
  db.gameGoal.rows.length = 0;
});

test("Endlos: für alle gleich schwer, zählt für Monat und All-Time, nur der beste Lauf", async () => {
  const { startRun, finishRun, getPlayer } = await import("./service");
  const { getEndlessRanking, ALL_TIME } = await import("./ranking");
  const { seasonKey } = await import("@/lib/month-season");
  const run = async (user: string, weapon: string) => {
    const s = await startRun(user, want("oma", weapon, 5, "endless"), GAME_VERSION);
    assert.ok(!("error" in s) && s.danger === ENDLESS.danger);
    const { game, inputs } = playBot(s.seed, s.weapon, 14, setupOf(s));
    age(user);
    const r = await finishRun(user, s.runId, inputs, game.frame, GAME_VERSION);
    assert.ok(!("error" in r) && r.endless && !r.newDanger);
    return { r, score: game.score };
  };
  await veteran("g");
  await veteran("h");
  const one = await run("g", "yarn"), two = await run("g", "needles");
  const best = Math.max(one.score, two.score);
  assert.ok(one.r.newBest && one.r.endless!.newMonthBest);
  assert.deepEqual([two.r.best, two.r.newBest], [best, two.score > one.score]);
  await run("h", "yarn");
  const list = await getEndlessRanking(ALL_TIME, 10), month = await getEndlessRanking(seasonKey(), 10);
  assert.equal(list.length, 2);
  assert.ok(list[0].score >= list[1].score);
  assert.deepEqual(month, list);
  const stand = (await getPlayer("g")).endless;
  assert.deepEqual([stand.all.best, stand.month.best, list[stand.all.place! - 1].userId], [best, best, "g"]);
  assert.deepEqual((await getPlayer("g")).bests, { haus: 0 }, "zählt nicht als Kampagne");
});

test("Wochenlauf: gleicher Lauf für alle, 100 Münzen nur für den ersten Sieg der Woche", async () => {
  const { startRun, finishRun, getPlayer } = await import("./service");
  const { weeklyRun } = await import("./weekly");
  await veteran("f");
  const w = weeklyRun(), coins = () => db.user.rows.find((u) => u.id === "f")?.points ?? 0;
  const run = async (won: boolean) => {
    const s = await startRun("f", want("quatsch", "quatsch", 5, "weekly"), GAME_VERSION);
    assert.ok(!("error" in s));
    assert.deepEqual([s.seed, s.hero, s.weapon, s.danger, s.mode, s.scenario], [w.seed, w.hero, w.weapon, w.danger, "weekly", w.scenario]);
    const { game, inputs } = play("f", s, won), send = () => finishRun("f", s.runId, inputs, game.frame, GAME_VERSION);
    const [r] = (await Promise.all([send(), send()])).filter((x) => !("error" in x));
    assert.ok(r && !("error" in r) && r.week);
    const repeat = await send();
    assert.ok(!("error" in repeat) && repeat.week!.coins === 0);
    return r.week;
  };
  assert.deepEqual([(await run(false)).coins, coins()], [0, 0], "verloren gibt nichts");
  const win = await run(true);
  assert.deepEqual([win.coins, win.won, coins()], [100, true, 100]);
  assert.deepEqual([(await run(true)).coins, coins()], [0, 100], "zweiter Sieg in derselben Woche");
  assert.equal(db.pointTransaction.rows.filter((t) => t.userId === "f").length, 1);
  assert.equal(db.omageddonBest.rows.some((r) => r.userId === "f"), false, "keine Rangliste");
  Object.assign(player("f"), { weekKey: "2020-01-06", weekPaid: "2020-01-06" });
  assert.deepEqual((await getPlayer("f")).week, { best: 0, won: false }, "neue Woche, neue Belohnung");
  assert.equal((await run(true)).coins, 100);
});
