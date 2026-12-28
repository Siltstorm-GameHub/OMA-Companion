// Mehrere Szenarien: Sperren, eigene Stufen und Bestwerte, Wochenlauf, Endlos-Modus

import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { bossesOf, dangerText, endlessWave, GAME_VERSION, MAX_DANGER, SCENARIO_IDS, SCENARIOS, type ScenarioId } from "./data";
import { OmageddonEngine } from "./engine";
import { loadSavedRun } from "./saved-run";
import { addRun, EMPTY_PROGRESS, isScenarioOpen, openDanger, parseProgress, visibleScenarios } from "./unlocks";
import { verifyRun } from "./verify";
import { weeklyRun } from "./weekly";

const OTHER: ScenarioId = "kaffeefahrt";
const real = { ...SCENARIOS[OTHER] };
const set = (s: Partial<typeof real>) => Object.assign(SCENARIOS[OTHER], s);
after(() => { set(real); });

type Row = Record<string, unknown> & { userId: string };
const players = new Map<string, Row>(), results = new Map<string, Row>();
const EMPTY = { progressJson: "{}", bestScore: 0, bestAt: null, endlessScore: 0, endlessWave: 0, endlessAt: null, runWon: false, runWeek: null, weekKey: null, weekScore: 0, weekWave: 0, weekAt: null };
const ahead = (list: Iterable<Row>, where: { scenario?: string; OR: [Record<string, { gt: number }>, unknown] }) => {
  const [[key, { gt }]] = Object.entries(where.OR[0]);
  return [...list].filter((r) => (!where.scenario || r.scenario === where.scenario) && (r[key] as number) > gt).length;
};
type ResultKey = { userId_scenario: { userId: string; scenario: string } };
const keyOf = ({ userId_scenario: k }: ResultKey) => `${k.userId}/${k.scenario}`;
const db = {
  omageddonPlayer: {
    findUnique: async ({ where }: { where: { userId: string } }) => { const r = players.get(where.userId); return r ? { ...r } : null; },
    upsert: async ({ where, create, update }: { where: { userId: string }; create: Row; update: object }) => { const old = players.get(where.userId); players.set(where.userId, old ? { ...old, ...update } : { ...EMPTY, ...create }); },
    updateMany: async ({ where, data }: { where: { userId: string; runId: string; runWon: boolean }; data: object }) => {
      const r = players.get(where.userId);
      if (!r || r.runId !== where.runId || r.runStartedAt === null || r.runWon !== where.runWon) return { count: 0 };
      players.set(where.userId, { ...r, ...data });
      return { count: 1 };
    },
    count: async ({ where }: { where: Parameters<typeof ahead>[1] }) => ahead(players.values(), where),
  },
  omageddonScenario: {
    findUnique: async ({ where }: { where: ResultKey }) => results.get(keyOf(where)) ?? null,
    findMany: async ({ where }: { where: { userId: string } }) => [...results.values()].filter((r) => r.userId === where.userId),
    upsert: async ({ where, create, update }: { where: ResultKey; create: Row; update: object }) => { const old = results.get(keyOf(where)); results.set(keyOf(where), old ? { ...old, ...update } : { endlessScore: 0, endlessWave: 0, endlessAt: null, bestScore: 0, bestAt: null, ...create }); },
    count: async ({ where }: { where: Parameters<typeof ahead>[1] }) => ahead(results.values(), where),
  },
  $transaction: async (f: (tx: unknown) => unknown) => f(db),
};
before(() => { (globalThis as unknown as { prisma: unknown }).prisma = db; });

test("Jedes Szenario ist vollständig: Sprüche, Wellen, Endgegner im Finale", () => {
  for (const id of SCENARIO_IDS) {
    const s = SCENARIOS[id];
    assert.ok(s.taunts.length && s.endlessLines.length && s.waves.length === 10, id);
    assert.ok(s.waves.at(-1)!.boss && bossesOf(id).length === 2, id);
    assert.equal(dangerText(MAX_DANGER, id), s.hardest);
  }
  assert.equal(SCENARIOS.haus.needs, 0);
});

test("Sichtbar und spielbar: Entwurf nie, Vorschau nur für Admins, offen erst nach dem Sieg im Haus", () => {
  const far = { ...EMPTY_PROGRESS, wonDanger: 5 };
  set({ status: "entwurf" });
  assert.deepEqual([visibleScenarios(false), visibleScenarios(true), isScenarioOpen(OTHER, far, true)], [["haus"], ["haus"], false]);
  set({ status: "vorschau" });
  assert.deepEqual([visibleScenarios(false), isScenarioOpen(OTHER, far, false), isScenarioOpen(OTHER, EMPTY_PROGRESS, true)], [["haus"], false, true]);
  set({ status: "offen" });
  assert.deepEqual([visibleScenarios(false).length, isScenarioOpen(OTHER, { ...far, wonDanger: 2 }, true), isScenarioOpen(OTHER, { ...far, wonDanger: 3 }, false)], [2, false, true]);
});

test("Stufen je Szenario getrennt, Zähler gemeinsam, Unsinn im Speicher fällt weg", () => {
  const won = new OmageddonEngine(1, "needles", { hero: "oma", unlocked: [], danger: 1, scenario: OTHER });
  won.win = { score: 1, wave: 10, kills: 0, coinsTotal: 0, flawlessWaves: 0 };
  won.wave = 10;
  const p = addRun({ ...EMPTY_PROGRESS, wonDanger: 3 }, won);
  assert.deepEqual([p.wonDanger, p.wonIn, p.wins, openDanger(p), openDanger(p, OTHER)], [3, { [OTHER]: 1 }, 1, 4, 2]);
  assert.deepEqual(parseProgress(JSON.stringify(p)), p);
  assert.deepEqual(parseProgress('{"wonIn":{"kaffeefahrt":99,"quatsch":3,"haus":4}}').wonIn, { [OTHER]: 5 });
  assert.deepEqual(parseProgress('{"wonIn":"x"}').wonIn, {});
});

test("Endlos bleibt im eigenen Szenario", () => {
  const rooms = new Set(SCENARIOS.haus.waves.map((w) => w.room));
  for (let w = 11; w <= 40; w++) {
    assert.ok(rooms.has(endlessWave(5, w).room) && SCENARIOS.haus.endlessLines.includes(endlessWave(5, w).line!));
    assert.ok(SCENARIOS[OTHER].endlessLines.includes(endlessWave(5, w, OTHER).line!));
  }
});

test("Wochenlauf: ein neues Szenario ändert nie die laufende Woche", () => {
  const wed = new Date("2026-12-23T12:00:00Z"), nextWeeks = [7, 14, 21, 28].map((d) => new Date(wed.getTime() + d * 86_400_000));
  const now = weeklyRun(wed);
  set({ weeklyFrom: "2026-12-23" });
  assert.deepEqual(weeklyRun(wed), now);
  assert.equal(nextWeeks.filter((d) => weeklyRun(d).scenario === OTHER).length, 2, "danach im Wechsel");
  set({ weeklyFrom: undefined });
});

test("Server: gesperrt abgewiesen, Bestwert nur im gespielten Szenario", async () => {
  const { startRun, finishRun, getPlayer } = await import("./service");
  const want = { hero: "oma", weapon: "yarn", danger: 1, scenario: OTHER, weekly: false };
  set({ status: "offen" });
  assert.equal((await startRun("a", want, GAME_VERSION) as { status?: number }).status, 403, "ohne Sieg im Haus");
  players.set("a", { userId: "a", ...EMPTY, bestScore: 77, bestAt: new Date(0), progressJson: JSON.stringify({ wonDanger: 3 }) });
  assert.equal((await startRun("a", { ...want, danger: 2 }, GAME_VERSION) as { status?: number }).status, 403, "beginnt bei Stufe 1");
  const s = await startRun("a", want, GAME_VERSION);
  assert.ok(!("error" in s) && s.scenario === OTHER);

  let seed = 1;
  const play = () => playBot(seed, "yarn", 14, { hero: "oma", unlocked: s.unlocked, guest: s.guest, danger: 1, scenario: OTHER });
  let r = play();
  while (!r.game.win) { seed++; r = play(); }
  Object.assign(players.get("a")!, { runSeed: seed, runStartedAt: /* derselbe Wochentag, also derselbe Gast */ new Date(Date.now() - 7 * 86_400_000) });
  const twice = await Promise.all([1, 2].map(() => finishRun("a", s.runId, r.inputs, r.game.frame, GAME_VERSION)));
  const [end] = twice.filter((x) => !("error" in x)), again = await finishRun("a", s.runId, r.inputs, r.game.frame, GAME_VERSION);
  assert.equal(twice.filter((x) => "error" in x).length, 1);
  assert.ok(!("error" in end) && !("error" in again));
  assert.deepEqual([end.scenario, end.best, end.newBest, end.place, end.newDanger, again.best, again.newBest], [OTHER, r.game.score, true, 1, 2, r.game.score, false]);
  const p = await getPlayer("a", ["haus", OTHER]);
  assert.deepEqual([p.stands.haus!.best, p.stands[OTHER]!.best, openDanger(p.progress), openDanger(p.progress, OTHER)], [77, r.game.score, 4, 2]);
  // Mit falschem Szenario nachgespielt passt der Lauf nicht
  const c = { seed, hero: "oma" as const, weapon: "yarn" as const, unlocked: s.unlocked, guest: s.guest, danger: 1, inputs: r.inputs, frames: r.game.frame, elapsedMs: 1e9 };
  assert.equal(verifyRun({ ...c, scenario: OTHER })?.score, r.game.score);
  assert.notEqual(verifyRun(c)?.score, r.game.score);
});

test("Gesicherte Läufe von früher gehören zum Haus", () => {
  const raw = JSON.stringify({ version: GAME_VERSION, run: { runId: "x" }, inputs: [], frames: 0 });
  assert.equal(loadSavedRun({ getItem: () => raw, setItem() {}, removeItem() {} }, "a")?.run.scenario, "haus");
});
