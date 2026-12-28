import { test } from "node:test";
import assert from "node:assert/strict";
import { buildFirstSteps, FIRST_STEPS_TEXT, isNewMember, type FirstStepsInput } from "./first-steps";

const now = new Date("2026-12-28T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);
const base: FirstStepsInput = { userId: "ich", now, stage: "geheim", hasGames: false, hasBio: false, events: [], waitingFor: null, coins: { games: 50, bio: 50 } };
const ev = (id: string, status: string, startAt: Date, completion: object | null = null) => ({ id, status, startAt, completionData: completion && JSON.stringify(completion) });
const done = (v: ReturnType<typeof buildFirstSteps>) => v?.steps.filter((s) => s.done).map((s) => s.key);

test("neu ist man 60 Tage lang", () => {
  assert.ok(isNewMember(daysAgo(59), now));
  assert.ok(!isNewMember(daysAgo(61), now));
});

test("Schritte haken sich einzeln ab, Münzen stehen nur an offenen", () => {
  const start = buildFirstSteps(base)!;
  assert.deepEqual(done(start), []);
  assert.deepEqual(start.steps.map((s) => s.coins), [50, 50, 0, 0]);
  const some = buildFirstSteps({ ...base, hasGames: true })!;
  assert.deepEqual(done(some), ["games"]);
  assert.equal(some.steps[0].coins, 0);
});

test("Anmeldung zählt, auch mit Warteliste oder offener Bestätigung, und führt zum nächsten Event", () => {
  const v = buildFirstSteps({ ...base, events: [ev("spaet", "open", daysAgo(-9)), ev("bald", "open", daysAgo(-2))] })!;
  assert.deepEqual(done(v), ["signup"]);
  assert.equal(v.steps[3].href, "/tournament/bald");
  assert.deepEqual(done(buildFirstSteps({ ...base, waitingFor: "voll" })), ["signup"]);
});

test("gefehlt oder ausgefallen zählt nicht als mitgespielt", () => {
  for (const c of [{ absentPlayerIds: ["ich"] }, { excludedUserIds: ["ich"] }, { notHeld: true }]) {
    const v = buildFirstSteps({ ...base, events: [ev("x", "finished", daysAgo(1), c)] })!;
    assert.equal(v.finished, false);
    assert.deepEqual(done(v), []);
  }
});

test("nach dem ersten Event eine Woche lang „Geschafft“, dann nichts mehr", () => {
  const after = (n: number) => buildFirstSteps({ ...base, events: [ev("x", "finished", daysAgo(n + 5), { lockedAt: daysAgo(n).toISOString() })] });
  assert.equal(after(1)?.message, FIRST_STEPS_TEXT.geheim.done);
  assert.equal(after(8), null);
});

test("ALLY wird nicht erwähnt, solange er geheim ist", () => {
  assert.doesNotMatch(JSON.stringify(FIRST_STEPS_TEXT.geheim), /ALLY|\?\?\?/);
  assert.match(buildFirstSteps({ ...base, stage: "alt" })!.message, /ich bin ALLY/);
  assert.match(buildFirstSteps({ ...base, stage: "echt" })!.message, /ich bin ALLY/);
});
