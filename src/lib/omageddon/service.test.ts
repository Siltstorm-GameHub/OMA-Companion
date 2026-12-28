import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { GAME_VERSION, type ScenarioId } from "./data";
import { Cmd } from "./engine";

// Kleine Datenbank im Speicher: nur, was service.ts benutzt
type Row = Record<string, unknown> & { userId: string };
const rows = new Map<string, Row>();
const EMPTY = { runScenario: "haus", progressJson: "{}", bestScore: 0, bestWave: 0, bestHero: null, bestWeapon: null, bestAt: null, endlessScore: 0, endlessWave: 0, endlessHero: null, endlessAt: null, runWon: false, runDanger: 1, runWeek: null, bestDanger: 0, endlessDanger: 0, weekKey: null, weekScore: 0, weekWave: 0, weekAt: null };
const want = (hero: string, weapon: string, danger = 1, weekly = false, scenario: ScenarioId = "haus") => ({ hero, weapon, danger, weekly, scenario });
(globalThis as unknown as { prisma: unknown }).prisma = {
  omageddonPlayer: {
    findUnique: async ({ where }: { where: { userId: string } }) => { const r = rows.get(where.userId); return r ? { ...r } : null; },
    upsert: async ({ where, create, update }: { where: { userId: string }; create: Row; update: object }) => {
      const old = rows.get(where.userId);
      rows.set(where.userId, old ? { ...old, ...update } : { ...EMPTY, ...create });
    },
    updateMany: async ({ where, data }: { where: { userId: string; runId: string; runWon: boolean }; data: object }) => {
      const r = rows.get(where.userId);
      if (!r || r.runId !== where.runId || r.runStartedAt === null || r.runWon !== where.runWon) return { count: 0 };
      rows.set(where.userId, { ...r, ...data });
      return { count: 1 };
    },
    count: async ({ where }: { where: { OR: [Record<string, { gt: number }>, unknown] } }) => {
      const [[key, { gt }]] = Object.entries(where.OR[0]);
      return [...rows.values()].filter((r) => (r[key] as number) > gt).length;
    },
  },
};

/** Tut so, als wäre der Lauf vor genau einer Woche gestartet: lange genug her und derselbe Wochentag, an dem der Gast hängt */
const lastWeek = () => new Date(Date.now() - 7 * 86_400_000);
const age = (userId: string) => { rows.get(userId)!.runStartedAt = lastWeek(); };

test("Ein Lauf: starten, werten, genau einmal zählen", async () => {
  const { startRun, finishRun, getPlayer, isRunOpen } = await import("./service");
  const s = await startRun("a", want("oma", "needles"), GAME_VERSION);
  assert.ok(!("error" in s));
  const { game, inputs } = playBot(s.seed, "needles", 14, { hero: "oma", unlocked: s.unlocked, guest: s.guest });
  assert.equal((await finishRun("a", s.runId, inputs, game.frame, GAME_VERSION) as { status?: number }).status, 422, "zu schnell fertig");
  age("a");
  const twice = await Promise.all([finishRun("a", s.runId, inputs, game.frame, GAME_VERSION), finishRun("a", s.runId, inputs, game.frame, GAME_VERSION)]);
  assert.equal(twice.filter((r) => !("error" in r)).length, 1, "gleichzeitig doppelt gesendet");
  const again = await finishRun("a", s.runId, inputs, game.frame, GAME_VERSION);
  assert.ok(!("error" in again) && !again.newBest && again.fresh.length === 0, "erneut gesendet: Stand ohne neue Wertung");
  assert.equal(await isRunOpen("a", s.runId), game.phase === "won", "nach einem Sieg offen für den Endlos-Modus, sonst geschlossen");
  const p = await getPlayer("a");
  assert.deepEqual([p.stands.haus!.best, p.stands.haus!.place, p.progress.kills], [game.score, 1, game.kills]);
});

test("Fremde, alte und gesperrte Läufe zählen nicht", async () => {
  const { startRun, finishRun, isRunOpen } = await import("./service");
  const status = async (r: Promise<object>) => (await r as { status?: number }).status;
  assert.equal(await status(startRun("b", want("hilde", "needles"), GAME_VERSION)), 403);
  assert.equal(await status(startRun("b", want("oma", "needles"), GAME_VERSION - 1)), 409);
  const first = await startRun("b", want("oma", "needles"), GAME_VERSION);
  assert.ok(!("error" in first));
  assert.equal(await isRunOpen("b", first.runId), true);
  assert.equal(await isRunOpen("c", first.runId), false);
  await startRun("b", want("oma", "cane"), GAME_VERSION);
  assert.equal(await isRunOpen("b", first.runId), false, "durch einen neuen ersetzt");
  assert.equal(await status(finishRun("b", first.runId, [], 0, GAME_VERSION)), 409);
  assert.equal(await status(finishRun("c", first.runId, [], 0, GAME_VERSION)), 409);
});

test("Sieg zählt sofort, Endlos danach nur in der eigenen Rangliste", async () => {
  const { startRun, finishRun, getPlayer } = await import("./service");
  const s = await startRun("d", want("oma", "yarn"), GAME_VERSION);
  assert.ok(!("error" in s));
  let seed = 1, r = playBot(seed, "yarn", 14, { hero: "oma", unlocked: s.unlocked, guest: s.guest }, true);
  while (!r.game.endless) r = playBot(++seed, "yarn", 14, { hero: "oma", unlocked: s.unlocked, guest: s.guest }, true);
  Object.assign(rows.get("d")!, { runSeed: seed, runStartedAt: lastWeek() });
  const cut = r.inputs.findIndex((i) => i % 256 === Cmd.Endless), winFrame = Math.floor(r.inputs[cut] / 256);
  const sendWin = () => finishRun("d", s.runId, r.inputs.slice(0, cut), winFrame, GAME_VERSION);

  const twice = await Promise.all([sendWin(), sendWin()]);
  assert.equal(twice.filter((x) => !("error" in x)).length, 1);
  const again = await sendWin();
  assert.ok(!("error" in again) && !again.newBest && !again.endless && again.progress.wins === 1, "Sieg nochmal gesendet");
  // Der Sieg hat Neues freigeschaltet; im laufenden Lauf darf das nichts ändern
  assert.ok(again.progress.bestWave === 10);

  const end = await finishRun("d", s.runId, r.inputs, r.game.frame, GAME_VERSION);
  assert.ok(!("error" in end) && end.endless?.newBest);
  assert.deepEqual([end.endless.best, end.endless.wave, end.endless.place, end.best, end.newBest], [r.game.score, r.game.wave, 1, r.game.win!.score, false]);
  assert.deepEqual([end.progress.wins, end.progress.runs, end.progress.kills], [1, 1, r.game.kills]);
  const repeat = await finishRun("d", s.runId, r.inputs, r.game.frame, GAME_VERSION);
  assert.ok(!("error" in repeat) && repeat.endless && !repeat.endless.newBest && repeat.progress.kills === r.game.kills);
  assert.deepEqual((await getPlayer("d")).stands.haus!.endless, { best: r.game.score, wave: r.game.wave, place: 1 });
});

test("Stufen: gesperrte weist der Server ab, ein Sieg schaltet genau die nächste frei", async () => {
  const { startRun, finishRun, getPlayer } = await import("./service");
  const { openDanger } = await import("./unlocks");
  assert.equal((await startRun("e", want("oma", "needles", 2), GAME_VERSION) as { status?: number }).status, 403);
  const s = await startRun("e", want("oma", "needles"), GAME_VERSION);
  assert.ok(!("error" in s));
  let seed = 1, r = playBot(seed, "needles", 14, { hero: "oma", unlocked: s.unlocked, guest: s.guest, danger: 1 });
  while (!r.game.win) r = playBot(++seed, "needles", 14, { hero: "oma", unlocked: s.unlocked, guest: s.guest, danger: 1 });
  rows.get("e")!.runSeed = seed;
  age("e");
  const end = await finishRun("e", s.runId, r.inputs, r.game.frame, GAME_VERSION);
  assert.ok(!("error" in end));
  assert.deepEqual([end.newDanger, openDanger(end.progress), rows.get("e")!.bestDanger], [2, 2, 1]);
  assert.equal(openDanger((await getPlayer("e")).progress), 2);
  assert.ok(!("error" in await startRun("e", want("oma", "needles", 2), GAME_VERSION)));
});

test("Wochenlauf: gleicher Lauf für alle, zählt nur in der Wochen-Rangliste", async () => {
  const { startRun, finishRun, getPlayer } = await import("./service");
  const { weeklyRun, weeklyUnlocked } = await import("./weekly");
  const w = weeklyRun();
  const s = await startRun("f", want("quatsch", "quatsch", 5, true), GAME_VERSION);
  assert.ok(!("error" in s));
  assert.deepEqual([s.seed, s.hero, s.weapon, s.danger, s.weekly], [w.seed, w.hero, w.weapon, w.danger, true]);
  const { game, inputs } = playBot(w.seed, w.weapon, 14, { hero: w.hero, unlocked: weeklyUnlocked(w.key), danger: w.danger, guest: w.guest });
  age("f");
  const end = await finishRun("f", s.runId, inputs, game.frame, GAME_VERSION);
  assert.ok(!("error" in end));
  assert.deepEqual(end.week, { best: game.score, place: 1, newBest: true });
  assert.deepEqual([end.best, end.newBest, end.progress.runs], [0, false, 1]);
  assert.deepEqual((await getPlayer("f")).week, { best: game.score, place: 1 });
  rows.get("f")!.weekKey = "2020-01-06";
  assert.deepEqual((await getPlayer("f")).week, { best: 0, place: null }, "Vorwoche zählt nicht mehr");
});
