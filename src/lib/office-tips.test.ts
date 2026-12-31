import { test } from "node:test";
import assert from "node:assert/strict";
import { dayDistance, hasNewTips, monthEnd, rankTips, type OfficeTip } from "./office-tips";

const tip = (over: Partial<OfficeTip> & { key: string }): OfficeTip => ({
  group: "idea", icon: "promo", title: "T", reason: "R", action: { label: "Los" }, ...over,
});

test("rankTips: Persönliches vor Bitten vor Anregungen, Dringendes vorn", () => {
  const out = rankTips([
    tip({ key: "i" }), tip({ key: "r", group: "request" }), tip({ key: "y1", group: "you" }), tip({ key: "y2", group: "you", urgent: true }),
  ], new Set());
  assert.deepEqual(out.map(t => t.key), ["y2", "y1", "r", "i"]);
});

test("rankTips: je Event nur der wichtigste Vorschlag", () => {
  const out = rankTips([tip({ key: "a", eventId: "e1" }), tip({ key: "b", eventId: "e1", group: "you" }), tip({ key: "c", eventId: "e2" })], new Set());
  assert.deepEqual(out.map(t => t.key), ["b", "c"]);
});

test("rankTips: Ausgeblendetes fehlt, auch mit altem Schlüssel (nur Event-ID)", () => {
  const list = [tip({ key: "a", eventId: "e1" }), tip({ key: "b", eventId: "e2" }), tip({ key: "c" })];
  assert.deepEqual(rankTips(list, new Set(["a", "e2"])).map(t => t.key), ["c"]);
});

test("rankTips: ausgeblendeter Vorschlag gibt einen anderen zum selben Event frei", () => {
  const list = [tip({ key: "a", eventId: "e1", group: "you" }), tip({ key: "b", eventId: "e1" })];
  assert.deepEqual(rankTips(list, new Set(["a"])).map(t => t.key), ["b"]);
});

test("hasNewTips: nur bei unbekannten Vorschlägen", () => {
  assert.equal(hasNewTips(["a", "b"], ["a", "b", "alt"]), false);
  assert.equal(hasNewTips(["a", "neu"], ["a"]), true);
  assert.equal(hasNewTips([], []), false);
});

test("dayDistance: zählt Berliner Kalendertage, nicht 24 Stunden", () => {
  const now = new Date("2026-12-31T22:00:00Z"); // 23 Uhr in Berlin
  assert.equal(dayDistance(new Date("2026-12-31T23:30:00Z"), now).label, "Morgen");
  assert.equal(dayDistance(new Date("2026-12-31T08:00:00Z"), now).label, "Heute");
  assert.equal(dayDistance(new Date("2027-01-03T12:00:00Z"), now).label, "in 3 Tagen");
  assert.equal(dayDistance(new Date("2026-12-29T12:00:00Z"), now).label, "vor 2 Tagen");
});

test("monthEnd: die letzten drei Tage des Monats", () => {
  assert.deepEqual(monthEnd(new Date("2026-12-28T12:00:00Z")), { key: "2026-12", soon: false });
  assert.deepEqual(monthEnd(new Date("2026-12-29T12:00:00Z")), { key: "2026-12", soon: true });
  assert.equal(monthEnd(new Date("2027-02-26T12:00:00Z")).soon, true);
});
