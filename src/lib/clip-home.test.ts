import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { yearWinnerPhase } from "./clip-home";

const end = new Date("2026-12-31T23:00:00Z");
const days = (n: number) => new Date(end.getTime() + n * 24 * 60 * 60 * 1000);

describe("yearWinnerPhase", () => {
  test("erste 14 Tage groß", () => {
    assert.equal(yearWinnerPhase(end, days(0)), "big");
    assert.equal(yearWinnerPhase(end, days(13.9)), "big");
  });
  test("vorzeitig beendet (Ende in der Zukunft) gilt als frisch", () => {
    assert.equal(yearWinnerPhase(end, days(-3)), "big");
  });
  test("danach bis Tag 45 als Zeile, dann gar nicht", () => {
    assert.equal(yearWinnerPhase(end, days(14)), "row");
    assert.equal(yearWinnerPhase(end, days(44.9)), "row");
    assert.equal(yearWinnerPhase(end, days(45)), null);
  });
});
