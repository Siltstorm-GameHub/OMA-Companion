import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { dragProgress, releaseDecision, type DragSample } from "./swipe-gesture";
import { peopleLabel } from "./swipe";
import { DAILY_BONUS_COINS } from "./swipe-streak";
import { POINT_RULES } from "@/lib/points";

/** Gleichmäßige Bewegung in 10 Schritten */
const move = (dx: number, dy: number, ms: number): DragSample[] =>
  Array.from({ length: 11 }, (_, i) => ({ x: (dx * i) / 10, y: (dy * i) / 10, t: (ms * i) / 10 }));

describe("GameSwipe: Gesten", () => {
  test("Richtung und Fortschritt beim Ziehen", () => {
    assert.deepEqual(dragProgress(50, 10), { status: "in", progress: 0.5 });
    assert.deepEqual(dragProgress(-200, 10), { status: "out", progress: 1 });
    assert.deepEqual(dragProgress(20, -75), { status: "wish", progress: 0.75 });
    assert.equal(dragProgress(5, 2), null);
    assert.equal(dragProgress(10, 40), null, "nach unten ist keine Wahl");
  });

  test("weit gezogen zählt, auch langsam", () => {
    assert.equal(releaseDecision(move(120, 0, 2000), 2000), "in");
    assert.equal(releaseDecision(move(-120, 0, 2000), 2000), "out");
    assert.equal(releaseDecision(move(0, -120, 2000), 2000), "wish");
  });

  test("kurz und schnell zählt, kurz und langsam nicht", () => {
    assert.equal(releaseDecision(move(50, 0, 70), 70), "in");
    assert.equal(releaseDecision(move(-50, 5, 70), 70), "out");
    assert.equal(releaseDecision(move(5, -50, 70), 70), "wish");
    assert.equal(releaseDecision(move(50, 0, 600), 600), null);
    assert.equal(releaseDecision(move(50, 0, 280), 280), "in", "ruckeliges Gerät");
    assert.equal(releaseDecision(move(20, 0, 20), 20), null, "zu kurz");
  });

  test("anhalten oder zurückziehen bricht ab", () => {
    assert.equal(releaseDecision(move(60, 0, 80), 400), null);
    const back = [{ x: 0, y: 0, t: 0 }, { x: 90, y: 0, t: 60 }, { x: 40, y: 0, t: 120 }];
    assert.equal(releaseDecision(back, 121), null);
  });

  test("wer am Start ist, als Satz", () => {
    const p = (...names: string[]) => names.map(name => ({ name }));
    assert.equal(peopleLabel(p("Gerda"), 1), "Gerda");
    assert.equal(peopleLabel(p("Gerda", "Erle"), 2), "Gerda und Erle");
    assert.equal(peopleLabel(p("Gerda", "Erle", "Rosi"), 3), "Gerda, Erle und 1 weitere Person");
    assert.equal(peopleLabel(p("Gerda", "Erle", "Rosi"), 9), "Gerda, Erle und 7 weitere");
  });

  test("Münzen des Tagesziels stimmen mit der Punkte-Regel überein", () => {
    assert.equal(DAILY_BONUS_COINS, POINT_RULES.GAMESWIPE_DAILY.amount);
  });
});
