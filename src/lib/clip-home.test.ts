import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { rotateTied, yearWinnerPhase } from "./clip-home";

const end = new Date("2026-12-31T23:00:00Z");
const days = (n: number) => new Date(end.getTime() + n * 24 * 60 * 60 * 1000);

describe("rotateTied", () => {
  const at = (day: number, hour: number) => new Date(Date.UTC(2026, 11, day, hour, 30));
  test("ein oder kein Sieger bleibt unverändert", () => {
    assert.deepEqual(rotateTied([], at(29, 10)), []);
    assert.deepEqual(rotateTied(["a"], at(29, 10)), ["a"]);
  });
  for (const n of [2, 3, 5]) {
    const clips = Array.from({ length: n }, (_, i) => `c${i}`);
    test(`${n} Sieger: jeder kommt dran, stündlich und täglich zur selben Uhrzeit`, () => {
      const hourly = Array.from({ length: n }, (_, i) => rotateTied(clips, at(29, 8 + i))[0]);
      const daily = Array.from({ length: n }, (_, i) => rotateTied(clips, at(10 + i, 20))[0]);
      assert.equal(new Set(hourly).size, n);
      assert.equal(new Set(daily).size, n);
      assert.deepEqual([...rotateTied(clips, at(29, 9))].sort(), clips);
    });
  }
  test("innerhalb einer Stunde stabil", () => {
    assert.deepEqual(rotateTied(["a", "b"], new Date("2026-12-29T10:01:00Z")), rotateTied(["a", "b"], new Date("2026-12-29T10:59:00Z")));
  });
});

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
