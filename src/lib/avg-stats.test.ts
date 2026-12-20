import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { bestAvgIds, bestAvgTotalsIds, compareAvg, compareAvgTotals, computeAvgTotals, entryAvg, resolveAvgDirection, roundPlacements, roundWinnerIds } from "./avg-stats";

const entry = (userId: string, stats: Record<string, unknown> | null) => ({ userId, statsJson: stats ? JSON.stringify(stats) : null });
const played = new Date("2026-01-01");

describe("resolveAvgDirection", () => {
  test("Abschluss vor Event-Einstellung, sonst high", () => {
    assert.equal(resolveAvgDirection(JSON.stringify({ avgWinnerDirection: "low" }), JSON.stringify({ avgDirection: "high" })), "low");
    assert.equal(resolveAvgDirection(JSON.stringify({ avgWinnerDirection: null }), JSON.stringify({ avgDirection: "low" })), "low");
    assert.equal(resolveAvgDirection(null, "{kaputt"), "high");
  });
});

describe("entryAvg", () => {
  test("ignoriert nicht eingetragene Felder statt sie als 0 zu zählen", () => {
    assert.equal(entryAvg(JSON.stringify({ A: 4, B: "" }), ["A", "B"]), 4);
    assert.equal(entryAvg(JSON.stringify({ A: 0, B: 2 }), ["A", "B"]), 1);
    assert.equal(entryAvg(JSON.stringify({ _team: "A" }), ["A"]), null);
    assert.equal(entryAvg(null, ["A"]), null);
  });
});

describe("computeAvgTotals", () => {
  test("nur gespielte Runden, Ø je Feld über die eingetragenen Runden", () => {
    const totals = computeAvgTotals([
      { playedAt: played, entries: [entry("a", { A: 2, B: 10 }), entry("b", { A: 4 })] },
      { playedAt: played, entries: [entry("a", { A: 4 }), entry("b", null)] },
      { playedAt: null, entries: [entry("a", { A: 100 })] },
    ], ["A", "B"]);
    assert.deepEqual(totals.get("a"), { rounds: 2, fieldAvgs: { A: 3, B: 10 }, combined: 6.5, placement: null, placementRounds: 0 });
    assert.deepEqual(totals.get("b"), { rounds: 1, fieldAvgs: { A: 4, B: null }, combined: 4, placement: null, placementRounds: 0 });
  });
});

describe("Endplatzierung bei Durchschnittswerten", () => {
  const P = "Platzierung";
  test("leere Plätze bekommen den nächsten Platz nach dem schlechtesten eingetragenen", () => {
    const places = roundPlacements([entry("a", { [P]: 1 }), entry("b", { [P]: 3 }), entry("c", null), entry("d", { K: 5 })]);
    assert.deepEqual([...places], [["a", 1], ["b", 3], ["c", 4], ["d", 4]]);
  });
  test("Runde ganz ohne Platz zählt nicht", () => {
    assert.equal(roundPlacements([entry("a", { K: 1 }), entry("b", null)]).size, 0);
  });
  test("Ø Platz über alle Runden mit Platz, Runde ohne Platz drückt den Ø", () => {
    const totals = computeAvgTotals([
      { playedAt: played, entries: [entry("a", { [P]: 1 }), entry("b", null), entry("c", { [P]: 2 })] },
      { playedAt: played, entries: [entry("a", null), entry("b", { [P]: 1 })] },
      { playedAt: played, entries: [entry("a", null), entry("b", null)] }, // ohne Platz: zählt nicht
    ], [], true);
    assert.equal(totals.get("a")?.placement, 1.5);       // 1 und 2
    assert.equal(totals.get("b")?.placement, 2);         // 3 und 1
    assert.equal(totals.get("c")?.placement, 2);
    assert.equal(totals.get("a")?.placementRounds, 2);
  });
  test("Wertung: Ø Platz zuerst, Stat-Ø nur bei Gleichstand", () => {
    const ranking = { direction: "high" as const, placement: true };
    const totals = computeAvgTotals([
      { playedAt: played, entries: [entry("a", { [P]: 1, K: 1 }), entry("b", { [P]: 2, K: 9 }), entry("c", { K: 50 })] },
      { playedAt: played, entries: [entry("a", { [P]: 2, K: 1 }), entry("b", { [P]: 1, K: 3 }), entry("c", { K: 50 })] },
    ], ["K"], true);
    assert.ok(compareAvgTotals(totals.get("b"), totals.get("a"), ranking) < 0); // gleicher Ø Platz, b hat mehr K
    assert.ok(compareAvgTotals(totals.get("a"), totals.get("c"), ranking) < 0); // c immer Platz 3
    assert.deepEqual(bestAvgTotalsIds(totals, ranking), ["b"]);
    assert.deepEqual(roundWinnerIds([entry("a", { [P]: 2 }), entry("b", { [P]: 1 })], ["K"], "high", true), ["b"]);
  });
});

describe("Vergleich und Sieger", () => {
  test("Richtung, Gleichstand, fehlende Werte hinten", () => {
    assert.ok(compareAvg(1, 2, "low") < 0);
    assert.ok(compareAvg(1, 2, "high") > 0);
    assert.ok(compareAvg(null, 0, "low") > 0);
    assert.equal(compareAvg(0.1 + 0.2, 0.3, "high"), 0);
    assert.deepEqual(bestAvgIds([["a", 2], ["b", 1], ["c", 1], ["d", null]], "low"), ["b", "c"]);
  });

  test("Rundensieger bei niedrigster-gewinnt, leerer Eintrag gewinnt nicht", () => {
    const entries = [entry("a", { A: 5 }), entry("b", { A: 3 }), entry("c", null), entry("d", { A: 3 })];
    assert.deepEqual(roundWinnerIds(entries, ["A"], "low"), ["b", "d"]);
    assert.deepEqual(roundWinnerIds(entries, ["A"], "high"), ["a"]);
  });
});
