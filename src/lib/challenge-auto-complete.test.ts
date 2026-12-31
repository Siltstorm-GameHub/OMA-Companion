// Ablauf des automatischen Abschlusses mit einer kleinen nachgebauten Datenbank (nur die genutzten Abfragen)
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import type { CompleteCall } from "./challenge-auto-complete";

const H = 3600_000;
const end = new Date("2026-11-08T23:00:00Z");
const after = (hours: number) => new Date(end.getTime() + hours * H);

type Row = Record<string, unknown>;
let ev: Row, entries: Row[], subs: Row[], notes: Row[];

const same = (a: unknown, b: unknown) => (a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b);
const matches = (row: Row, where: Row) => Object.entries(where).every(([k, v]) => {
  if (v && typeof v === "object" && !(v instanceof Date) && "in" in v) return (v as { in: unknown[] }).in.includes(row[k]);
  return same(row[k], v);
});
const rule = (key: string) => ({ key, deleted: false, titleTemplate: key, bodyTemplate: "{reason}", pushEnabled: false, inAppEnabled: true, discordDmEnabled: false, discordChanEnabled: false });
const match = () => ({ id: "m", eventId: "e", player1Id: null, player2Id: null, position: 1, groupIndex: null, entries });

(globalThis as unknown as { prisma: unknown }).prisma = {
  $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
  event: {
    findMany: async () => (ev.completionData ? [] : [{ ...ev }]),
    findUnique: async () => ({ ...ev, matches: [match()] }),
    findUniqueOrThrow: async () => ({ ...ev, matches: [match()] }),
    updateMany: async ({ where, data }: { where: Row; data: Row }) => { if (!matches(ev, where)) return { count: 0 }; Object.assign(ev, data); return { count: 1 }; },
    update: async ({ data }: { data: Row }) => Object.assign(ev, data),
  },
  match: { findFirst: async () => match(), update: async () => ({}) },
  matchEntry: {
    findUnique: async ({ where }: { where: Row }) => entries.find(e => e.id === where.id),
    update: async ({ where, data }: { where: Row; data: Row }) => Object.assign(entries.find(e => e.id === where.id)!, data),
  },
  matchResultSubmission: {
    count: async () => subs.filter(s => s.status === "pending").length,
    findMany: async ({ where }: { where: Row }) => subs.filter(s => matches(s, where)).map(s => ({ ...s, user: { username: s.userId, name: null } })),
    update: async ({ where, data }: { where: Row; data: Row }) => Object.assign(subs.find(s => s.id === where.id)!, data),
    updateMany: async ({ where, data }: { where: Row & { id?: { in: string[] } }; data: Row }) => {
      const hit = where.id ? subs.filter(s => where.id!.in.includes(s.id as string)) : [];
      hit.forEach(s => Object.assign(s, data));
      return { count: hit.length };
    },
  },
  notificationRule: { findMany: async () => [rule("challenge_review_started"), rule("challenge_auto_held")] },
  notificationPreference: { findMany: async () => [] },
  user: { findMany: async () => [] },
  inAppNotification: { createMany: async ({ data }: { data: Row[] }) => { notes.push(...data); return { count: data.length }; } },
};

const sub = (userId: string, kills: number, proof: boolean, over: Row = {}): Row => ({
  id: `s-${userId}`, eventId: "e", matchId: "m", userId, forUserId: "", status: "pending", applied: false, score1: null, score2: null, advancerId: null,
  placement: null, score: null, statsJson: JSON.stringify({ Kills: kills }), screenshotUrls: JSON.stringify(proof ? ["https://x/y"] : []), updatedAt: after(1), ...over,
});

beforeEach(() => {
  ev = {
    id: "e", title: "Kill-Challenge", status: "active", startAt: new Date("2026-11-02T00:00:00Z"), endAt: end, format: "coop_stats", game: null, teamMode: false,
    completionData: null, reportGraceHours: 24, autoComplete: true, autoCompleteHold: null, autoCompleteNoticeAt: null, series: null, category: "competitive", squadId: null,
    type: "tournament", statFields: JSON.stringify(["Kills"]), statConfigJson: null, seriesEventConfigJson: null, pollConfigJson: null, pollsConfigJson: null,
    createdById: "boss", registrations: ["a", "b", "c"].map(userId => ({ userId, role: "player" })),
  };
  entries = ["a", "b", "c"].map(userId => ({ id: `en-${userId}`, userId, statsJson: null }));
  subs = [sub("a", 5, true), sub("b", 9, true), sub("c", 99, false)];
  notes = [];
});

const calls: Row[] = [];
const ok: CompleteCall = async (_id, body) => { calls.push(body); ev.completionData = "{}"; return { ok: true, status: 200 }; };
const run = async (complete: CompleteCall, hours: number) => (await import("./challenge-auto-complete")).runAutoCompletions(complete, after(hours));

test("Meldefrist → Nachricht → 48 Stunden → Abschluss, genau einmal", async () => {
  calls.length = 0;
  assert.equal((await run(ok, 23)).announced, 0, "Meldefrist läuft noch");
  assert.equal((await run(ok, 25)).announced, 1);
  assert.equal((await run(ok, 26)).announced, 0, "nur eine Nachricht");
  assert.deepEqual((await run(ok, 72)).done, [], "Prüfzeit läuft ab der Nachricht");
  assert.equal(calls.length, 0);
  assert.deepEqual((await run(ok, 73)).done, ["e"]);
  assert.deepEqual(calls[0].finalRankingGroups, [["b"], ["a"]], "ohne Screenshot kein Platz");
  assert.deepEqual(subs.map(s => s.status), ["approved", "approved", "rejected"]);
  assert.equal(ev.autoCompleteHold, null);
  assert.deepEqual((await run(ok, 80)).done, []);
  assert.equal(calls.length, 1);
});

test("Angehalten: nichts passiert, bis jemand fortsetzt", async () => {
  Object.assign(ev, { autoCompleteNoticeAt: after(25), autoCompleteHold: "manual" });
  calls.length = 0;
  await run(ok, 200);
  assert.equal(calls.length, 0);
  assert.ok(subs.every(s => s.status === "pending"));
  ev.autoCompleteHold = null;
  assert.deepEqual((await run(ok, 201)).done, ["e"]);
});

test("Fehler: hält mit Grund an, probiert nicht endlos weiter", async () => {
  ev.autoCompleteNoticeAt = after(25);
  let tries = 0;
  const bad: CompleteCall = async () => { tries++; return { ok: false, status: 500, error: "Kaputt" }; };
  assert.deepEqual((await run(bad, 73)).held, ["e"]);
  assert.equal(ev.autoCompleteHold, "Kaputt");
  await run(bad, 74);
  assert.equal(tries, 1);
});

test("Gerade von Hand in Arbeit (409): später noch einmal", async () => {
  ev.autoCompleteNoticeAt = after(25);
  const r = await run(async () => ({ ok: false, status: 409 }), 73);
  assert.deepEqual([r.done, r.held, ev.autoCompleteHold], [[], [], null]);
});

test("Abgestürzter Lauf wird gemeldet statt wiederholt; Umfrage von Hand lässt Meldungen unberührt", async () => {
  const { busyHold } = await import("./challenge");
  Object.assign(ev, { autoCompleteNoticeAt: after(25), autoCompleteHold: busyHold(after(73)) });
  assert.deepEqual((await run(ok, 73.1)).held, [], "läuft noch");
  assert.deepEqual((await run(ok, 74)).held, ["e"]);
  assert.match(String(ev.autoCompleteHold), /unterbrochen/);

  Object.assign(ev, { autoCompleteHold: null, pollConfigJson: JSON.stringify({ enabled: true }) });
  assert.deepEqual((await run(ok, 75)).held, ["e"]);
  assert.ok(subs.every(s => s.status === "pending"));
});

test("Kein einziges gültiges Ergebnis: fand nicht statt", async () => {
  ev.autoCompleteNoticeAt = after(25);
  subs = [sub("c", 99, false)];
  calls.length = 0;
  await run(ok, 73);
  assert.equal(calls[0].notHeld, true);
});
