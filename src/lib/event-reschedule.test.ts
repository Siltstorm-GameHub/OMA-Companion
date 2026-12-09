import { test } from "node:test";
import assert from "node:assert/strict";
import { rescheduleFields, scheduleChanged } from "./event-reschedule";

const now = new Date("2026-12-01T12:00:00Z");
const d = (s: string) => new Date(s);

test("Start verschoben: Erinnerung zurückgesetzt, Anmeldeschluss wandert mit", () => {
  const before = { startAt: d("2026-12-10T18:00:00Z"), endAt: null, registrationClosesAt: d("2026-12-10T12:00:00Z") };
  const after = { startAt: d("2026-12-12T18:00:00Z"), endAt: null };
  const out = rescheduleFields(before, after, before.registrationClosesAt, now);
  assert.equal(out.reminderSentAt, null);
  assert.deepEqual(out.registrationClosesAt, d("2026-12-12T12:00:00Z"));
});

test("Selbst geänderter Anmeldeschluss bleibt unangetastet", () => {
  const before = { startAt: d("2026-12-10T18:00:00Z"), endAt: null, registrationClosesAt: d("2026-12-10T12:00:00Z") };
  const after = { startAt: d("2026-12-12T18:00:00Z"), endAt: null };
  const out = rescheduleFields(before, after, d("2026-12-11T10:00:00Z"), now);
  assert.equal(out.registrationClosesAt, undefined);
});

test("Nur Ende verschoben: Endet-bald-Erinnerung zurückgesetzt, Start-Erinnerung nicht", () => {
  const before = { startAt: d("2026-11-20T18:00:00Z"), endAt: d("2026-12-03T18:00:00Z"), registrationClosesAt: null };
  const after = { startAt: before.startAt, endAt: d("2026-12-08T18:00:00Z") };
  assert.ok(scheduleChanged(before, after));
  const out = rescheduleFields(before, after, undefined, now);
  assert.equal(out.endingSoonSentAt, null);
  assert.equal("reminderSentAt" in out, false);
});

test("Unverändert: nichts", () => {
  const before = { startAt: d("2026-12-10T18:00:00Z"), endAt: null, registrationClosesAt: null };
  assert.equal(scheduleChanged(before, { startAt: d("2026-12-10T18:00:00Z"), endAt: null }), false);
});
