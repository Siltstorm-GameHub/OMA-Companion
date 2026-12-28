import { test } from "node:test";
import assert from "node:assert/strict";
import { loadChoice, saveChoice } from "./choice";
import { loadRead, saveRead } from "./codex";
import { GAME_VERSION } from "./data";
import { applyReset } from "./fresh-start";
import { loadSavedRun, saveRun } from "./saved-run";
import { loadSeen, saveSeen } from "./story";
import { testDb } from "./test-db";
import { EMPTY_PROGRESS } from "./unlocks";

const db = testDb();

test("Neustart: alle Stände weg, Belohnungen bleiben vermerkt", async () => {
  const { getResetCounts, getResetMark, resetEverything } = await import("./reset");
  const { finishRun, getPlayer, startRun } = await import("./service");
  const { weeklyRun } = await import("./weekly");
  const { key } = weeklyRun(), now = new Date();
  await db.omageddonPlayer.create({ data: { userId: "a", progressJson: '{"wonIn":{"kaffeefahrt":3},"runs":9}', bestScore: 50, weekKey: key, weekScore: 7, weekPaid: key, runId: "alt", runStartedAt: now } });
  await db.omageddonPlayer.create({ data: { userId: "b" } });
  await db.omageddonScenario.create({ data: { userId: "a", scenario: "kaffeefahrt", bestScore: 900 } });
  for (const season of ["2026-12", "all"]) await db.omageddonBest.create({ data: { userId: "a", season, score: 5, wave: 3, hero: "oma", reachedAt: now } });
  await db.omageddonTally.create({ data: { scope: "2026-12", metric: "kills", userId: "a", amount: 10 } });
  await db.user.create({ data: { id: "a", points: 100 } });
  assert.deepEqual(await getResetCounts(), { players: 1, bests: 2, endless: 2, runs: 1 });
  assert.equal(await getResetMark(), null);

  await resetEverything(now);
  assert.deepEqual(await getResetCounts(), { players: 0, bests: 0, endless: 0, runs: 0 });
  assert.equal(await getResetMark(), now.toISOString());
  const p = await getPlayer("a");
  assert.deepEqual([p.progress, p.bests, p.endless.all.place, p.week], [EMPTY_PROGRESS, { haus: 0 }, null, { best: 0, won: true }]);
  assert.deepEqual([db.user.rows[0].points, db.omageddonTally.rows.length], [100, 1]);
  const old = await finishRun("a", "alt", [], 0, GAME_VERSION);
  assert.ok("error" in old && old.status === 409 && /zurückgesetzt/.test(old.error));
  const want = { hero: "oma", weapon: "needles", danger: 1, scenario: "kaffeefahrt" as const };
  for (const mode of ["endless", "weekly"] as const) assert.equal(((await startRun("a", { ...want, mode }, GAME_VERSION)) as { status?: number }).status, 403);
  assert.ok(!("error" in await startRun("a", { ...want, mode: "campaign" }, GAME_VERSION)));
});

test("Neustart: ein abgelaufener Monat wird vorher noch ausgezahlt", async () => {
  const { resetEverything } = await import("./reset");
  await db.user.create({ data: { id: "z", points: 0 } });
  await db.omageddonBest.create({ data: { userId: "z", season: "2027-01", score: 5, wave: 3, hero: "oma", reachedAt: new Date() } });
  await resetEverything(new Date("2027-02-01T01:00:00Z"));
  assert.deepEqual([db.omageddonSeason.rows.map((r) => r.season), db.omageddonBest.rows.length], [["2027-01"], 0]);
  assert.ok((db.user.rows.find((u) => u.id === "z")!.points as number) > 0);
});

test("Neustart im Browser: vergisst alles genau einmal", () => {
  const m = new Map<string, string>([["omageddon-ton", "aus"]]);
  const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  const fill = () => {
    saveChoice(store, "a", { mode: "campaign", hero: "oma", weapon: "yarn", danger: 1, scenario: "kaffeefahrt" });
    saveSeen(store, "a", ["x"]);
    saveRead(store, "a", ["y"]);
    saveRun(store, "a", { run: { runId: "r" } as never, inputs: [], frames: 0, wave: 1, phase: "wave" });
  };
  const state = () => [loadChoice(store, "a", EMPTY_PROGRESS).weapon, loadSeen(store, "a").length, !!loadRead(store, "a")?.length, !!loadSavedRun(store, "a")];
  const full = ["yarn", 1, true, true], empty = ["needles", 0, false, false];
  fill(); applyReset(store, "a", null);
  assert.deepEqual(state(), full, "nie zurückgesetzt");
  applyReset(store, "a", "1");
  assert.deepEqual([state(), store.getItem("omageddon-ton")], [empty, "aus"]);
  fill(); applyReset(store, "a", "1");
  assert.deepEqual(state(), full, "danach bleibt Neues");
  applyReset(store, "a", "2");
  assert.deepEqual(state(), empty);
});
