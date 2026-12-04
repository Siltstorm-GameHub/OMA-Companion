import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { parseCalibration } from "./calibration";

const R = { x: 0.4, y: 0.3, w: 0.05, h: 0.08 };

describe("Studio: Ergebnis-Kalibrierung", () => {
  test("Duell braucht beide Zahlen, eigene Seite ist standardmäßig links", () => {
    const d = parseCalibration({ kind: "duel", aspect: 16 / 9, regions: { scoreLeft: R, scoreRight: { ...R, x: 0.55 }, placement: R } });
    assert.equal(d.mineSide, "left");
    assert.equal(d.aspect, 1.778);
    assert.equal(d.regions.placement, undefined);
    assert.throws(() => parseCalibration({ kind: "duel", aspect: 1.78, regions: { scoreLeft: R } }), /beide Zahlen/);
  });

  test("„über Sieg/Niederlage“ geht nur mit markiertem Sieg-Bereich", () => {
    assert.throws(() => parseCalibration({ kind: "duel", aspect: 1.78, mineSide: "outcome", regions: { scoreLeft: R, scoreRight: R } }), /Sieg\/Niederlage/);
    assert.equal(parseCalibration({ kind: "duel", aspect: 1.78, mineSide: "outcome", regions: { scoreLeft: R, scoreRight: R, outcome: R } }).mineSide, "outcome");
  });

  test("Jeder gegen jeden: Platzierung oder Punkte, Bereiche müssen im Bild liegen", () => {
    assert.ok(parseCalibration({ kind: "ffa", aspect: 1.78, regions: { score: R } }).regions.score);
    assert.throws(() => parseCalibration({ kind: "ffa", aspect: 1.78, regions: {} }), /Platzierung oder Punkte/);
    assert.throws(() => parseCalibration({ kind: "ffa", aspect: 1.78, regions: { placement: { x: 0.9, y: 0.1, w: 0.2, h: 0.1 } } }), /ungültig/);
    assert.throws(() => parseCalibration({ kind: "boss", aspect: 1.78, regions: {} }), /Art fehlt/);
  });
});
