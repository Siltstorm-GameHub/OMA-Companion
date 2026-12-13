import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { eventMedalPlaces, medalCounts, userEventPlace, userWinCount } from "./event-medals";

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

describe("userEventPlace", () => {
  test("Gleichstand, Sieger per Wert, Team, nicht da", () => {
    assert.deepEqual(userEventPlace({ finalRankingGroups: [["a", "b"], ["c"]] }, "b"), { place: 1, total: 3 });
    assert.deepEqual(userEventPlace({ finalRankingGroups: [["a", "b"], ["c"]] }, "c"), { place: 3, total: 3 });
    assert.deepEqual(userEventPlace({ eventWinnerIds: ["c"], finalRanking: ["a", "b", "c"] }, "c"), { place: 1, total: 3 });
    assert.deepEqual(userEventPlace({ eventWinnerIds: ["c"], finalRanking: ["a", "b", "c"] }, "a"), { place: 2, total: 3 });
    // Team-Event: Platzierung je Team, Sieger je Spieler
    assert.deepEqual(userEventPlace({ finalRankingGroups: [["t1"], ["t2"]], eventWinnerIds: ["u1", "u2"] }, "u3", "t2"), { place: 2, total: 2 });
    assert.deepEqual(userEventPlace({ finalRankingGroups: [["t1"], ["t2"]], eventWinnerIds: ["u1", "u2"] }, "u1", "t1"), { place: 1, total: 2 });
    assert.equal(userEventPlace({ finalRanking: ["a"], absentPlayerIds: ["a"] }, "a"), null);
    assert.equal(userEventPlace({ finalRanking: [], notHeld: true }, "a"), null);
    assert.equal(userEventPlace({ finalRanking: ["a"] }, "z"), null);
  });
  test("Siege wie in der Rangliste: geteilter Platz 1 und Team-Sieg zählen", () => {
    const n = userWinCount([
      JSON.stringify({ finalRankingGroups: [["x", "me"]] }),
      JSON.stringify({ finalRankingGroups: [["t1"]], eventWinnerIds: ["me"] }),
      JSON.stringify({ finalRanking: ["x", "me"] }),
      null,
    ], "me");
    assert.equal(n, 2);
  });
});
