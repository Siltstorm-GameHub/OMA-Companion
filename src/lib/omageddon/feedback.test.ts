import { test } from "node:test";
import assert from "node:assert/strict";
import { countTopics, EMPTY_DRAFT, isEmptyDraft } from "./feedback-shared";

const saved = new Map<string, Record<string, unknown>>();
(globalThis as unknown as { prisma: unknown }).prisma = {
  omageddonPlayer: { findUnique: async ({ where }: { where: { userId: string } }) => (where.userId === "a" ? { runId: "r1", runHero: "rosi", runWeapon: "pan" } : null) },
  omageddonFeedback: {
    count: async () => saved.size,
    upsert: async ({ where, create, update }: { where: { runId: string }; create: object; update: object }) => { saved.set(where.runId, saved.has(where.runId) ? { ...saved.get(where.runId), ...update } : { ...create }); },
  },
};
const input = { ...EMPTY_DRAFT, runId: "r1", wave: 3, won: false, version: 2 };

test("Rückmeldung: nur zum eigenen letzten Lauf, erneutes Senden ersetzt", async () => {
  const { saveFeedback } = await import("./feedback");
  const status = async (r: Promise<object>) => (await r as { status?: number }).status;
  assert.equal(await status(saveFeedback("a", { ...input, liked: "   " })), 400, "leer");
  assert.equal(await status(saveFeedback("b", { ...input, ideas: "Hallo" })), 409, "fremder Lauf");
  assert.equal(await status(saveFeedback("a", { ...input, runId: "alt", ideas: "Hallo" })), 409, "alter Lauf");
  assert.deepEqual(await saveFeedback("a", { ...input, likedTopics: ["waffen", "quatsch"], ideas: " Mehr Katzen " }), { ok: true });
  assert.deepEqual(await saveFeedback("a", { ...input, dislikedTopics: ["ton"] }), { ok: true });
  assert.equal(saved.size, 1);
  const r = saved.get("r1")!;
  assert.deepEqual([r.likedTopics, r.dislikedTopics, r.ideas, r.hero, r.weapon], [[], ["ton"], "", "rosi", "pan"]);
});

test("Themen werden gezählt, meistgenannte zuerst", () => {
  assert.ok(isEmptyDraft(EMPTY_DRAFT) && !isEmptyDraft({ ...EMPTY_DRAFT, likedTopics: ["ton"] }));
  assert.deepEqual(countTopics([{ likedTopics: ["ton"], dislikedTopics: ["laden"] }, { likedTopics: [], dislikedTopics: ["laden"] }]),
    [{ id: "laden", liked: 0, disliked: 2 }, { id: "ton", liked: 1, disliked: 0 }]);
});
