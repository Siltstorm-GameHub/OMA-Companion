import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { eventMedalPlaces, medalCounts } from "./event-medals";

describe("eventMedalPlaces", () => {
  test("flache Rangliste: 1, 2, 3", () => {
    assert.deepEqual([...eventMedalPlaces({ finalRanking: ["a", "b", "c", "d"] })], [["a", 1], ["b", 2], ["c", 3]]);
  });
  test("Gleichstand wie im Sport (1, 1, 3)", () => {
    const m = eventMedalPlaces({ finalRankingGroups: [["a", "b"], ["c"], ["d"]] });
    assert.deepEqual([...m], [["a", 1], ["b", 1], ["c", 3]]);
  });
  test("geteilter 2. Platz: beide Silber, kein Bronze", () => {
    const m = eventMedalPlaces({ finalRankingGroups: [["a"], ["b", "c"], ["d"]] });
    assert.deepEqual([...m], [["a", 1], ["b", 2], ["c", 2]]);
  });
  test("Sieger per Wert schlägt Platzierung; der verdrängte Erste bekommt keine Medaille", () => {
    const m = eventMedalPlaces({ eventWinnerIds: ["c"], finalRanking: ["a", "b", "c"] });
    assert.deepEqual([...m], [["c", 1], ["b", 2]]);
  });
  test("nur Sieger ohne Platzierung", () => {
    assert.deepEqual([...eventMedalPlaces({ eventWinnerId: "x" })], [["x", 1]]);
  });
});

describe("medalCounts", () => {
  test("zählt über Events, überspringt Kaputtes", () => {
    const m = medalCounts([
      JSON.stringify({ finalRanking: ["a", "b", "c"] }),
      JSON.stringify({ finalRanking: ["b", "a"] }),
      "{kaputt", null,
    ]);
    assert.deepEqual(m.get("a"), { gold: 1, silver: 1, bronze: 0 });
    assert.deepEqual(m.get("b"), { gold: 1, silver: 1, bronze: 0 });
    assert.deepEqual(m.get("c"), { gold: 0, silver: 0, bronze: 1 });
  });
});
