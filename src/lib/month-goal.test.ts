import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { goalOptions, goalPercent, goalPitch, goalTarget, monthKey, monthRange, plannedGoal, reachedSteps, shiftMonth, winningGoal } from "./month-goal";

describe("Monatsziel", () => {
  test("Monate in Berliner Zeit", () => {
    assert.equal(monthKey(new Date("2026-12-31T23:00:00Z")), "2027-01");
    assert.equal(shiftMonth("2027-01", -1), "2026-12");
    assert.equal(monthRange("2027-01").start.toISOString(), "2026-12-31T23:00:00.000Z");
  });

  test("Plan: ohne Blocks (hat ein eigenes Ziel), nie zweimal dasselbe Ziel hintereinander", () => {
    assert.equal(plannedGoal("2027-01"), "LUCKY_STREAK");
    for (let i = 0; i < 12; i++) assert.notEqual(plannedGoal(shiftMonth("2027-01", i)), "BLOCKS_LINES");
    for (let i = 0; i < 12; i++) assert.notEqual(plannedGoal(shiftMonth("2027-01", i)), plannedGoal(shiftMonth("2027-01", i + 1)));
  });

  test("drei verschiedene Vorschläge, ohne das letzte Ziel, Lagerfeuer erst mit Vergleichswerten", () => {
    for (let i = 0; i < 24; i++) {
      const key = shiftMonth("2027-01", i);
      const prev = plannedGoal(shiftMonth(key, -1));
      const o = goalOptions(key, prev);
      assert.equal(new Set(o).size, 3);
      assert.ok(!o.includes(prev));
      if (key < "2027-03") assert.ok(!o.includes("CAMPFIRE"));
    }
  });

  test("Abstimmung: meiste Stimmen, sonst der geplante", () => {
    const o = goalOptions("2027-02", "LUCKY_STREAK");
    assert.equal(winningGoal(o, []), "VOICE_OF_OMA");
    assert.equal(winningGoal(o, [o[1], o[1], o[0]]), o[1]);
    assert.equal(winningGoal(o, [o[1], o[0]]), o[0]);
  });

  test("Zielhöhe: 10 % über dem Schnitt aktiver Monate, gerundet, mit Mindestwert", () => {
    assert.equal(goalTarget("BLOCKS_LINES", [0, 0, 0]), 1500);
    assert.equal(goalTarget("BLOCKS_LINES", [3000, 0, 4000]), 3900);
    assert.equal(goalTarget("FULL_HOUSE", [50, 60, 40]), 55);
  });

  test("Prozent und Stufen: 99,9 % ist noch nicht geschafft", () => {
    assert.equal(goalPercent(999, 1000), 99);
    assert.deepEqual(reachedSteps(99).map(s => s.pct), [50, 75]);
    assert.deepEqual(reachedSteps(goalPercent(1200, 1000)).map(s => s.pct), [50, 75, 100]);
    assert.equal(goalPitch("BLOCKS_LINES", 1500), "Zusammen räumen wir 1.500 Reihen in OMA Blocks ab.");
  });
});
