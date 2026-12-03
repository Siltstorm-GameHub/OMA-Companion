import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { tracksMatchWin } from "./match-win-tracking";

const base = {
  format: "coop_stats", seriesId: null as string | null, statFields: JSON.stringify(["Punkte"]),
  statConfigJson: null as string | null, seriesEventConfigJson: null, completionData: null, seriesStatConfig: null as string | null,
};

describe("Match Win erfassen (wie Turnierverwaltung der Website)", () => {
  test("eigenständiges Event mit Punktewertung/Durchschnitt: immer", () => {
    assert.equal(tracksMatchWin(base), true);
    assert.equal(tracksMatchWin({ ...base, format: "avg_stats" }), true);
  });

  test("andere Formate nie", () => {
    assert.equal(tracksMatchWin({ ...base, format: "ffa" }), false);
    assert.equal(tracksMatchWin({ ...base, format: "liga" }), false);
  });

  test("Reihe ohne Match-Win-Stat und ohne Punkte je Match Win: nein", () => {
    assert.equal(tracksMatchWin({ ...base, seriesId: "s", seriesStatConfig: JSON.stringify({ stats: [{ field: "Punkte", pointsPer: 1 }] }) }), false);
  });

  test("Reihe baut einen Stat auf Match Win auf: ja", () => {
    assert.equal(tracksMatchWin({ ...base, seriesId: "s", seriesStatConfig: JSON.stringify({ stats: [], matchWinStatKeys: ["Siege"] }) }), true);
  });

  test("Event-eigene Punkte je Match Win schalten es ein", () => {
    const ev = {
      ...base, seriesId: "s",
      seriesStatConfig: JSON.stringify({ stats: [{ field: "Punkte", pointsPer: 1 }] }),
      statConfigJson: JSON.stringify({ matchWinPoints: 5 }),
    };
    assert.equal(tracksMatchWin(ev), true);
  });
});
