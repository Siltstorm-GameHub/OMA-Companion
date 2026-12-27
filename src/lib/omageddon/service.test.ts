import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { GAME_VERSION } from "./data";

// Kleine Datenbank im Speicher: nur, was service.ts benutzt
type Row = Record<string, unknown> & { userId: string };
const rows = new Map<string, Row>();
const EMPTY = { progressJson: "{}", bestScore: 0, bestWave: 0, bestHero: null, bestWeapon: null, bestAt: null };
(globalThis as unknown as { prisma: unknown }).prisma = {
  omageddonPlayer: {
    findUnique: async ({ where }: { where: { userId: string } }) => { const r = rows.get(where.userId); return r ? { ...r } : null; },
    upsert: async ({ where, create, update }: { where: { userId: string }; create: Row; update: object }) => {
      const old = rows.get(where.userId);
      rows.set(where.userId, old ? { ...old, ...update } : { ...EMPTY, ...create });
    },
    updateMany: async ({ where, data }: { where: { userId: string; runId: string }; data: object }) => {
      const r = rows.get(where.userId);
      if (!r || r.runId !== where.runId || r.runStartedAt === null) return { count: 0 };
      rows.set(where.userId, { ...r, ...data });
      return { count: 1 };
    },
    count: async ({ where }: { where: { OR: [{ bestScore: { gt: number } }, unknown] } }) => [...rows.values()].filter((r) => (r.bestScore as number) > where.OR[0].bestScore.gt).length,
  },
};

/** Tut so, als wäre der Lauf vor zehn Minuten gestartet */
const age = (userId: string) => { rows.get(userId)!.runStartedAt = new Date(Date.now() - 600_000); };

test("Ein Lauf: starten, werten, genau einmal zählen", async () => {
  const { startRun, finishRun, getPlayer } = await import("./service");
  const s = await startRun("a", "oma", "needles", GAME_VERSION);
  assert.ok(!("error" in s));
  const { game, inputs } = playBot(s.seed, "needles", 14, { hero: "oma", unlocked: s.unlocked });
  assert.equal((await finishRun("a", s.runId, inputs, game.frame, GAME_VERSION) as { status?: number }).status, 422, "zu schnell fertig");
  age("a");
  const twice = await Promise.all([finishRun("a", s.runId, inputs, game.frame, GAME_VERSION), finishRun("a", s.runId, inputs, game.frame, GAME_VERSION)]);
  assert.equal(twice.filter((r) => !("error" in r)).length, 1, "gleichzeitig doppelt gesendet");
  const again = await finishRun("a", s.runId, inputs, game.frame, GAME_VERSION);
  assert.ok(!("error" in again) && !again.newBest && again.fresh.length === 0, "erneut gesendet: Stand ohne neue Wertung");
  const p = await getPlayer("a");
  assert.deepEqual([p.best, p.place, p.progress.kills], [game.score, 1, game.kills]);
});

test("Fremde, alte und gesperrte Läufe zählen nicht", async () => {
  const { startRun, finishRun } = await import("./service");
  const status = async (r: Promise<object>) => (await r as { status?: number }).status;
  assert.equal(await status(startRun("b", "hilde", "needles", GAME_VERSION)), 403);
  assert.equal(await status(startRun("b", "oma", "needles", GAME_VERSION - 1)), 409);
  const first = await startRun("b", "oma", "needles", GAME_VERSION);
  await startRun("b", "oma", "cane", GAME_VERSION);
  assert.ok(!("error" in first));
  assert.equal(await status(finishRun("b", first.runId, [], 0, GAME_VERSION)), 409);
  assert.equal(await status(finishRun("c", first.runId, [], 0, GAME_VERSION)), 409);
});
