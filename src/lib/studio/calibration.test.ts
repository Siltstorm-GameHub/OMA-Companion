import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { countUse, parseCalibration, parseColumns, putColumns, putKind, readRow, removeKind, writeRow } from "./calibration";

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
  test("Stat-Werte: feste Bereiche und Scoreboard", () => {
    const d = parseCalibration({ kind: "stats", aspect: 1.78, layout: "fixed", fields: [{ name: " Kills ", region: R }, { name: "Platzierung", region: R }] });
    assert.deepEqual(d.fields?.map((f) => f.name), ["Kills", "Platzierung"]);
    assert.equal(d.layout, "fixed");
    assert.throws(() => parseCalibration({ kind: "stats", aspect: 1.78, fields: [] }), /mindestens einen/);
    assert.throws(() => parseCalibration({ kind: "stats", aspect: 1.78, fields: [{ name: "Kills", region: R }, { name: "kills", region: R }] }), /doppelt/);
    assert.throws(() => parseCalibration({ kind: "stats", aspect: 1.78, layout: "board", fields: [{ name: "Kills", region: R }] }), /Tabelle/);
    const b = parseCalibration({ kind: "stats", aspect: 1.78, layout: "board", board: { x: 0.1, y: 0.1, w: 0.8, h: 0.7 }, fields: [{ name: "Kills", region: R }] });
    assert.equal(b.board?.w, 0.8);
  });

  test("Mehrere Arten je Spiel, Verlauf und Trefferquote", () => {
    const at = { at: "2026-12-01T00:00:00.000Z", by: "u1" };
    const duel = parseCalibration({ kind: "duel", aspect: 1.78, regions: { scoreLeft: R, scoreRight: R }, anchor: "center" });
    assert.equal(duel.anchor, "center");
    const old = readRow(JSON.stringify(duel), at); // ältere Zeile: einzelne Kalibrierung
    assert.ok(old.byKind.duel);
    assert.deepEqual(old.meta.duel, at);
    const ffa = parseCalibration({ kind: "ffa", aspect: 1.78, regions: { placement: R } });
    let row = readRow(writeRow(putKind(old, ffa, "u2")), at);
    assert.ok(row.byKind.duel && row.byKind.ffa);
    row = countUse(countUse(row, "duel", false), "duel", true);
    assert.deepEqual(row.hits.duel, { used: 2, edited: 1 });
    // neue Duell-Fassung: alte kommt in den Verlauf, Zählung beginnt neu
    const duel2 = parseCalibration({ kind: "duel", aspect: 1.78, regions: { scoreLeft: R, scoreRight: { ...R, x: 0.6 } } });
    row = readRow(writeRow(putKind(row, duel2, "u3")), at);
    assert.equal(row.history.duel?.length, 1);
    assert.equal(row.history.duel?.[0].by, "u1");
    assert.equal(row.hits.duel, undefined);
    // Stat-Werte lösen Platzierung/Punkte ab
    const stats = parseCalibration({ kind: "stats", aspect: 1.78, fields: [{ name: "Kills", region: R }] });
    row = readRow(writeRow(putKind(row, stats, "u2")), at);
    assert.ok(row.byKind.stats && !row.byKind.ffa);
    assert.equal(row.history.stats?.[0].data.kind, "ffa");
    assert.ok(!removeKind(row, "stats").byKind.stats);
  });
  test("Stat-Werte: Sieg als Wert (Match Win) aus Teampunkten oder Sieg-Anzeige", () => {
    const R = { x: 0.1, y: 0.1, w: 0.05, h: 0.05 };
    const base = { kind: "stats", aspect: 1.778, layout: "board", board: { x: 0.2, y: 0.2, w: 0.6, h: 0.6 }, fields: [{ name: "Kills", region: R }] };
    const d = parseCalibration({ ...base, win: { field: "Match Win", own: R, enemy: R, team: R } });
    assert.deepEqual(d.win, { field: "Match Win", own: R, enemy: R, team: R });
    assert.equal(parseCalibration({ ...base, layout: "fixed", win: { outcome: R, team: R } }).win?.team, undefined);
    assert.throws(() => parseCalibration({ ...base, win: { field: "Match Win", own: R } }), /beider Teams/);
    assert.throws(() => parseCalibration({ ...base, win: { field: "Kills", outcome: R } }), /schon ein gelesener Wert/);
    assert.ok(parseCalibration({ ...base, fields: [], win: { outcome: R } }).win);
  });

  test("Varianten (z. B. 1v1/3v3) und Beschriftungen als Anker", () => {
    const L = { text: "ELIMS", region: { x: 0.4, y: 0.2, w: 0.05, h: 0.03 } };
    const base = { kind: "stats", aspect: 1.78, layout: "fixed", name: "1v1", players: 2, fields: [{ name: "Kills", region: R, label: L }] };
    const d = parseCalibration({ ...base, variants: [{ ...base, name: "3v3", players: 6, fields: [{ name: "Kills", region: { ...R, x: 0.6 } }] }] });
    assert.equal(d.name, "1v1");
    assert.equal(d.players, 2);
    assert.equal(d.fields?.[0].label?.text, "ELIMS");
    assert.equal(d.variants?.length, 1);
    assert.equal(d.variants?.[0].name, "3v3");
    assert.equal(d.variants?.[0].variants, undefined);
    assert.throws(() => parseCalibration({ ...base, variants: [{ ...base, kind: "duel", regions: { scoreLeft: R, scoreRight: R } }] }), /andere Art/);
    assert.throws(() => parseCalibration({ ...base, variants: [{ ...base, layout: "board", board: R }] }), /Bildschirm-Typ/);
    assert.throws(() => parseCalibration({ ...base, variants: [{ ...base }] }), /doppelt/);
    assert.throws(() => parseCalibration({ ...base, variants: Array.from({ length: 8 }, (_, i) => ({ ...base, name: "v" + i })) }), /Höchstens/);
    assert.throws(() => parseCalibration({ ...base, fields: [{ name: "Kills", region: R, label: { text: "", region: R } }] }), /Beschriftung/);
    const duel = parseCalibration({ kind: "duel", aspect: 1.78, regions: { scoreLeft: R, scoreRight: R }, labels: { scoreLeft: L, placement: L } });
    assert.deepEqual(Object.keys(duel.labels ?? {}), ["scoreLeft"]);
    // gespeichert und wieder gelesen (inkl. Verlauf)
    const row = readRow(writeRow(putKind({ byKind: {}, meta: {}, history: {}, hits: {} }, d, "u1")), { at: "", by: "" });
    assert.equal(row.byKind.stats?.variants?.[0].name, "3v3");
  });
});

describe("Studio: Spalten für das KI-Modell", () => {
  const H = ["E", "A", "T", "S", "H", "RED"];
  const empty = () => ({ byKind: {}, meta: {}, history: {}, hits: {} });

  test("Eingabe wird geprüft", () => {
    assert.deepEqual(parseColumns({ headers: H, fields: { Tode: 3, Ultimates: -1 } }), { headers: H, fields: { Tode: 3, Ultimates: -1 } });
    assert.throws(() => parseColumns({ headers: H, fields: { Tode: 6 } }));
    assert.throws(() => parseColumns({ headers: H, fields: { Tode: 1.5 } }));
    assert.throws(() => parseColumns({ headers: ["E", ""], fields: { Tode: 0 } }));
    assert.throws(() => parseColumns({ headers: H, fields: {} }));
    assert.throws(() => parseColumns({ headers: H, fields: JSON.parse('{"__proto__": 1}') }));
    assert.throws(() => parseColumns(null));
  });

  test("Gleiche Überschriften werden ergänzt, die neueste Korrektur gilt", () => {
    let row = putColumns(empty(), parseColumns({ headers: H, fields: { Tode: 4, Schaden: 2 } }), "u1");
    row = putColumns(row, parseColumns({ headers: ["e", "a", "t", "s", "h", "red"], fields: { tode: 3 } }), "u2");
    row = putColumns(row, parseColumns({ headers: ["K", "D"], fields: { Kills: 1 } }), "u2");
    assert.equal(row.columns?.length, 2);
    assert.deepEqual(row.columns?.[1].fields, { tode: 3, Schaden: 2 });
    assert.deepEqual(readRow(writeRow(row), { at: "", by: "" }).columns, row.columns);
  });

  test("Spalten überleben Kalibrieren, Zählen und Entfernen – und umgekehrt", () => {
    const stats = parseCalibration({ kind: "stats", aspect: 16 / 9, layout: "fixed", fields: [{ name: "Kills", region: R }] });
    let row = putColumns(empty(), parseColumns({ headers: H, fields: { Tode: 3 } }), "u1");
    row = countUse(putKind(row, stats, "u1"), "stats", false);
    assert.equal(row.columns?.[0].fields.Tode, 3);
    row = putColumns(row, parseColumns({ headers: H, fields: { Schaden: 2 } }), "u1");
    assert.ok(row.byKind.stats);
    row = readRow(writeRow(removeKind(row, "stats")), { at: "", by: "" });
    assert.deepEqual(row.columns?.[0].fields, { Schaden: 2, Tode: 3 });
  });

  test("Höchstens 12 Tabellen je Spiel, viele Werte bleiben lesbar", () => {
    let row = empty() as ReturnType<typeof readRow>;
    for (let i = 0; i < 15; i++) row = putColumns(row, parseColumns({ headers: ["K", `X${i}`], fields: { Kills: 1 } }), "u");
    assert.equal(row.columns?.length, 12);
    for (let i = 0; i < 30; i++) row = putColumns(row, parseColumns({ headers: H, fields: { [`Wert ${i}`]: 1 } }), "u");
    assert.equal(Object.keys(readRow(writeRow(row), { at: "", by: "" }).columns![0].fields).length, 30);
  });
});
