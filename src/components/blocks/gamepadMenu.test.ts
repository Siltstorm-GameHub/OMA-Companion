import { test } from "node:test";
import assert from "node:assert/strict";
import { nextBox } from "./gamepadMenu";

const box = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height });

test("Controller-Menü: ein breiter Knopf direkt darunter geht vor einem schmalen weiter weg", () => {
  // Waffenkachel, darunter breit „Verkaufen“, noch weiter unten kleine Gegenstände
  assert.equal(nextBox(box(0, 0, 80, 80), [box(0, 200, 300, 44), box(10, 300, 40, 40)], "down"), 0);
});

test("Controller-Menü: nebeneinander liegende Knöpfe verschiedener Breite bleiben einzeln erreichbar", () => {
  const row = [box(0, 0, 100, 44), box(110, 0, 300, 44), box(420, 0, 44, 44)];
  assert.equal(nextBox(row[0], row.slice(1), "right"), 0);
  assert.equal(nextBox(row[2], row.slice(0, 2), "left"), 1);
});

test("Controller-Menü: in Gegenrichtung liegt nichts", () => {
  assert.equal(nextBox(box(0, 0, 100, 44), [box(0, 60, 100, 44)], "up"), -1);
});

test("Controller-Menü: springt nicht quer über den Bildschirm", () => {
  // Nach oben gibt es nur etwas weit rechts in der Seitenleiste
  assert.equal(nextBox(box(0, 300, 200, 44), [box(1400, 200, 120, 30)], "up"), -1);
});
