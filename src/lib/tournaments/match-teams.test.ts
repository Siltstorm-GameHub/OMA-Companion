import { test } from "node:test";
import assert from "node:assert/strict";
import { teamForReport } from "./match-teams";

const e = (userId: string, stats: Record<string, unknown> | null = null) => ({ userId, stats });

test("erste Meldung: eigenes Team A, Gegner B", () => {
  const entries = [e("me"), e("x"), e("y")];
  assert.equal(teamForReport({ entries, submitterId: "me", relation: "own", matchWin: 1 }), "A");
  assert.equal(teamForReport({ entries, submitterId: "me", relation: "enemy", matchWin: 0 }), "B");
});

test("Melder hat schon ein Team: daran ausrichten", () => {
  const entries = [e("me", { _team: "B", "Match Win": 0 }), e("x")];
  assert.equal(teamForReport({ entries, submitterId: "me", relation: "own", matchWin: 0 }), "B");
  assert.equal(teamForReport({ entries, submitterId: "me", relation: "enemy", matchWin: 1 }), "A");
});

test("Melder aus dem anderen Team: am bekannten Siegerteam ausrichten", () => {
  // Spieler 1 hat gemeldet: er und x (Sieger) = A. Jetzt meldet y aus dem Verliererteam sich selbst.
  const entries = [e("p1", { _team: "A", "Match Win": 1 }), e("x", { _team: "A", "Match Win": 1 }), e("y")];
  assert.equal(teamForReport({ entries, submitterId: "y", relation: "own", matchWin: 0 }), "B");
  assert.equal(teamForReport({ entries, submitterId: "y", relation: "enemy", matchWin: 1 }), "A");
});

test("Unentschieden ohne Bezug: aus Sicht des Melders", () => {
  const entries = [e("p1", { _team: "A", "Match Win": 0 }), e("y")];
  assert.equal(teamForReport({ entries, submitterId: "y", relation: "own", matchWin: 0 }), "A");
});
