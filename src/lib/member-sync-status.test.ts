import assert from "node:assert/strict";
import { test } from "node:test";
import { memberSyncSummary, parseMemberSyncRun, suspiciousLeave } from "./member-sync-status";

const counts = { total: 120, created: 2, updated: 118, merged: 0, fixed: 0, markedLeft: 1, markedReturned: 0 };

test("einzelne Austritte gehen durch, ein plötzlicher Schwund nicht", () => {
  assert.equal(suspiciousLeave(120, 0), false);
  assert.equal(suspiciousLeave(20, 10), false);
  assert.equal(suspiciousLeave(120, 24), false);
  assert.equal(suspiciousLeave(120, 25), true);
  assert.equal(suspiciousLeave(120, 120), true);
});

test("Zusammenfassung nennt nur, was vorkam", () => {
  assert.equal(memberSyncSummary(counts), "120 Mitglieder · 2 neu · 1 als ausgetreten markiert");
});

test("gespeicherter Lauf wird gelesen, Kaputtes ignoriert", () => {
  const ok = { at: "2026-12-30T04:15:00.000Z", source: "auto", ok: true, counts };
  assert.deepEqual(parseMemberSyncRun(JSON.stringify(ok)), ok);
  assert.equal(parseMemberSyncRun(null), null);
  assert.equal(parseMemberSyncRun("{"), null);
  assert.equal(parseMemberSyncRun('{"at":"x","ok":true}'), null);
});
