import assert from "node:assert/strict";
import { test } from "node:test";
import { loadChoice, saveChoice } from "./choice";
import { EMPTY_PROGRESS } from "./unlocks";
import { weekDaysLeft } from "./weekly";

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

test("Letzte Auswahl: gemerkt je Mitglied, Gesperrtes und Unsinn fallen weg", () => {
  const store = memory(), far = { ...EMPTY_PROGRESS, bestWave: 6, kills: 5000, wonDanger: 2, community: ["scenario:haus"] };
  const first = { mode: "campaign" as const, hero: "oma" as const, weapon: "needles" as const, danger: 1, scenario: "kaffeefahrt" as const };
  assert.deepEqual(loadChoice(store, "a", EMPTY_PROGRESS), first);
  saveChoice(store, "a", { mode: "campaign", hero: "hilde", weapon: "pan", danger: 2, scenario: "haus" });
  assert.deepEqual(loadChoice(store, "a", far), { mode: "campaign", hero: "hilde", weapon: "pan", danger: 2, scenario: "haus" });
  assert.deepEqual(loadChoice(store, "b", EMPTY_PROGRESS), first);
  assert.deepEqual(loadChoice(store, "a", EMPTY_PROGRESS), first, "nicht mehr freigeschaltet");
  saveChoice(store, "a", { mode: "campaign", hero: "oma", weapon: "yarn", danger: 5, scenario: "haus" });
  assert.equal(loadChoice(store, "a", far).danger, 3);
  saveChoice(store, "a", { mode: "campaign", hero: "oma", weapon: "yarn", danger: 3, scenario: "haus" });
  assert.deepEqual([loadChoice(store, "a", EMPTY_PROGRESS).scenario, loadChoice(store, "a", far).scenario], ["kaffeefahrt", "haus"], "erst nach dem Sieg in der Kaffeefahrt");
  saveChoice(store, "a", { ...first, mode: "endless" });
  assert.deepEqual([loadChoice(store, "a", far).mode, loadChoice(store, "a", { ...far, wonIn: { kaffeefahrt: 1 } }).mode], ["campaign", "endless"], "erst nach dem ersten Sieg");
});

test("Wochenlauf: Tage bis Sonntagabend in deutscher Zeit", () => {
  assert.equal(weekDaysLeft("2026-12-21", new Date("2026-12-21T10:00:00Z")), 7);
  assert.equal(weekDaysLeft("2026-12-21", new Date("2026-12-27T10:00:00Z")), 1);
  assert.equal(weekDaysLeft("2026-12-21", new Date("2026-12-27T23:30:00Z")), 0);
});
