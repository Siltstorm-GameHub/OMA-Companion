import test from "node:test";
import assert from "node:assert/strict";
import { DragTracker } from "./gesture-axis";

const STEP = 17;
const FLICK = 0.9;

/** Spielt Wegstücke [dx, dy, Dauer in ms] in 16-ms-Takten ab und liefert die Summe der Felder. */
function play(...legs: [number, number, number][]): number {
  let t = 0, x = 200, y = 200, cells = 0;
  const d = new DragTracker({ t, x, y });
  for (const [dx, dy, ms] of legs) {
    const n = Math.max(1, Math.round(ms / 16));
    for (let i = 0; i < n; i++) {
      t += 16; x += dx / n; y += dy / n;
      cells += d.move({ t, x, y }, STEP, FLICK);
    }
  }
  return cells;
}

test("schräger Wisch nach unten verschiebt nicht", () => {
  for (const drift of [-110, -55, -20, 20, 55, 110]) assert.equal(play([drift, 200, 110]), 0, `Drift ${drift}`);
});

test("seitlicher Haken am Ende des Wischs verschiebt nicht", () => {
  assert.equal(play([10, 200, 110], [30, 10, 48]), 0);
});

test("Ziehen verschiebt zellgenau, auch mit etwas Höhenversatz", () => {
  assert.equal(play([STEP * 3 + 2, 0, 250]), 3);
  assert.equal(play([-(STEP * 4 + 2), 20, 300]), -4);
  assert.equal(play([STEP * 5 + 2, 12, 90]), 5);
});

test("erst schieben, dann in derselben Berührung wischen: nur das Schieben zählt", () => {
  assert.equal(play([STEP * 3 + 2, 0, 250], [45, 200, 110]), 3);
  assert.equal(play([STEP * 3 + 2, 0, 250], [0, 0, 100], [-45, 200, 110]), 3);
});

test("beim langsamen Runterziehen lässt sich weiter lenken", () => {
  assert.equal(play([0, 80, 500], [STEP * 2 + 24, 0, 300]) >= 2, true);
});
