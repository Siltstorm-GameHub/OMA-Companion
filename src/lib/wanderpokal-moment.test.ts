import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { pickWanderpokalMoments, type ReignLike } from "./wanderpokal-moment";

let n = 0;
const reign = (trophy: string, holderIds: string[], previousHolderIds: string[], day: number): ReignLike =>
  ({ trophy, holderIds, previousHolderIds, startedAt: new Date(Date.UTC(2026, 0, day)), startEventId: `e${++n}` });

describe("pickWanderpokalMoments", () => {
  test("gewonnen und verloren, neueste zuerst", () => {
    const m = pickWanderpokalMoments([reign("racing", ["u"], ["a"], 1), reign("sport", ["b"], ["u"], 3)], "u");
    assert.deepEqual(m.map(x => [x.kind, x.reign.trophy]), [["lost", "sport"], ["won", "racing"]]);
  });

  test("erste Vergabe zählt als gewonnen", () => {
    const m = pickWanderpokalMoments([reign("arcade", ["u", "p"], [], 2)], "u");
    assert.equal(m[0].kind, "won");
  });

  test("je Pokal nur die jüngste Amtszeit: gewonnen, dann verloren → nur verloren", () => {
    const m = pickWanderpokalMoments([reign("racing", ["u"], ["a"], 1), reign("racing", ["b"], ["u"], 4)], "u");
    assert.deepEqual(m.map(x => x.kind), ["lost"]);
  });

  test("verloren und zurückgeholt → nur gewonnen", () => {
    const m = pickWanderpokalMoments([reign("racing", ["b"], ["u"], 1), reign("racing", ["u"], ["b"], 4)], "u");
    assert.deepEqual(m.map(x => x.kind), ["won"]);
  });

  test("Teamwechsel, bei dem die Person Halter bleibt, ist kein Moment", () => {
    const m = pickWanderpokalMoments([reign("strategy", ["u", "c"], ["u", "a"], 2), reign("strategy", ["a"], ["u"], 1)], "u");
    assert.equal(m.length, 0);
  });

  test("fremde Übergaben werden ignoriert", () => {
    assert.equal(pickWanderpokalMoments([reign("racing", ["a"], ["b"], 1)], "u").length, 0);
  });
});
