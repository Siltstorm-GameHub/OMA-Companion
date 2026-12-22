import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { countedTrophy, replayWanderpokale, type ReplayEvent, type WanderpokalRelevant } from "./wanderpokal-replay";

let n = 0;
const ev = (genre: string | null, winnerIds: string[], day: number, category = "competitive"): ReplayEvent =>
  ({ id: `e${++n}`, genre, category, winnerIds, at: new Date(Date.UTC(2026, 0, day)) });

describe("replayWanderpokale", () => {
  test("Sieger des letzten Events hält den Pokal, Historie mit Vorgänger", () => {
    const r = replayWanderpokale([ev("racing", ["a"], 1), ev("racing", ["b"], 5)]);
    const cur = r.current.get("racing")!;
    assert.deepEqual(cur.holderIds, ["b"]);
    assert.deepEqual(cur.previousHolderIds, ["a"]);
    assert.equal(r.reigns.length, 2);
    assert.equal(r.reigns[0].endedAt?.getUTCDate(), 5);
    assert.equal(r.reigns[0].endEventId, cur.startEventId);
  });

  test("Erneuter Sieg des Halters = Verteidigung, keine neue Amtszeit", () => {
    const r = replayWanderpokale([ev("sport", ["a"], 1), ev("sport", ["a"], 2), ev("sport", ["a"], 3)]);
    assert.equal(r.reigns.length, 1);
    assert.equal(r.current.get("sport")!.defenses, 2);
    assert.equal(r.current.get("sport")!.defenseEventIds.length, 2);
    assert.equal(r.wins.get("sport")!.get("a"), 3);
  });

  test("Reihenfolge nach Zeitpunkt, nicht nach Eingabe", () => {
    const late = ev("shooter", ["b"], 10);
    const early = ev("shooter", ["a"], 1);
    assert.deepEqual(replayWanderpokale([late, early]).current.get("shooter")!.holderIds, ["b"]);
  });

  test("Zusammengelegte Genres zählen für denselben Pokal", () => {
    const r = replayWanderpokale([ev("card_game", ["a"], 1), ev("board_game", ["b"], 2)]);
    assert.deepEqual(r.current.get("strategy")!.holderIds, ["b"]);
    assert.equal(r.current.size, 1);
  });

  test("Training, ohne Genre und ohne Sieger zählen nicht", () => {
    const r = replayWanderpokale([
      ev("racing", ["a"], 1, "training"), ev(null, ["a"], 2), ev("racing", [], 3),
    ]);
    assert.equal(r.reigns.length, 0);
    assert.equal(r.wins.size, 0);
  });

  test("Teamsieg: alle Sieger halten gemeinsam; gleiches Team verteidigt", () => {
    const r = replayWanderpokale([ev("community", ["b", "a"], 1), ev("community", ["a", "b"], 2), ev("community", ["a"], 3)]);
    assert.equal(r.reigns.length, 2);
    assert.equal(r.reigns[0].defenses, 1);
    assert.deepEqual(r.current.get("community")!.holderIds, ["a"]);
    assert.deepEqual(r.current.get("community")!.previousHolderIds, ["a", "b"]);
  });
});

describe("countedTrophy", () => {
  const done: WanderpokalRelevant = { status: "finished", completionData: "{}", genre: "racing", category: "competitive", hidden: false, series: null };

  test("Genre des Events, sonst das der Reihe", () => {
    assert.equal(countedTrophy(done), "racing");
    assert.equal(countedTrophy({ ...done, genre: "sport" }), "sport");
    assert.equal(countedTrophy({ ...done, genre: null, series: { genre: "shooter", hidden: false } }), "shooter");
  });

  test("Offen, versteckt, Training oder ohne Genre zählt nicht", () => {
    assert.equal(countedTrophy({ ...done, status: "umfrage" }), null);
    assert.equal(countedTrophy({ ...done, completionData: null }), null);
    assert.equal(countedTrophy({ ...done, hidden: true }), null);
    assert.equal(countedTrophy({ ...done, series: { genre: null, hidden: true } }), null);
    assert.equal(countedTrophy({ ...done, category: "training" }), null);
    assert.equal(countedTrophy({ ...done, genre: null }), null);
  });
});
