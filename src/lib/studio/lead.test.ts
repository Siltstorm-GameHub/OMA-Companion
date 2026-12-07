import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRoundEntries, cleanLeadPlayers, resultsBlockedReason } from "./lead";

const entries = [
  { id: "e1", userId: "a", stats: null },
  { id: "e2", userId: "b", stats: { Kills: 3 } },
  { id: "e3", userId: "c", stats: { Kills: 1, _team: "B" } },
];
const stats = (r: ReturnType<typeof buildRoundEntries>, id: string) => r.find((x) => x.id === id)?.statsJson;

test("Teams: eigenes Team = A, Gegner = B, Sieger bekommen Match Win 1", () => {
  const r = buildRoundEntries({
    entries, trackMatchWin: true, winner: "own",
    players: [{ userId: "a", stats: { Kills: 10 }, team: "own" }, { userId: "b", stats: { Kills: 17 }, team: "enemy" }],
  });
  assert.deepEqual(stats(r, "e1"), { Kills: 10, _team: "A", "Match Win": 1 });
  assert.deepEqual(stats(r, "e2"), { Kills: 17, _team: "B", "Match Win": 0 });
  // nicht im Bild, aber schon Team B: verliert ebenfalls
  assert.deepEqual(stats(r, "e3"), { Kills: 1, _team: "B", "Match Win": 0 });
});

test("ohne Teams: alle zusammen gewonnen", () => {
  const r = buildRoundEntries({ entries: entries.slice(0, 2), trackMatchWin: true, winner: "own", players: [{ userId: "a", stats: { Kills: 2 } }] });
  assert.deepEqual(stats(r, "e1"), { Kills: 2, "Match Win": 1 });
  assert.deepEqual(stats(r, "e2"), { Kills: 3, "Match Win": 1 });
});

test("Unentschieden: niemand bekommt einen Match Win; ohne Match Win-Erfassung nur Werte", () => {
  const r = buildRoundEntries({ entries, trackMatchWin: true, winner: "draw", players: [{ userId: "a", stats: {}, team: "own" }] });
  assert.equal(stats(r, "e1")?.["Match Win"], 0);
  const r2 = buildRoundEntries({ entries, trackMatchWin: false, winner: "own", players: [{ userId: "a", stats: { Kills: 4 }, team: "own" }] });
  assert.deepEqual(stats(r2, "e1"), { Kills: 4 });
});

test("Eingaben säubern: Team/Match Win aus den Werten ignoriert, Zahlen gerundet", () => {
  assert.deepEqual(cleanLeadPlayers([{ userId: "a", stats: { Kills: "7", "Match Win": 1, _team: "A", x: -1 }, team: "own" }, { stats: {} }]),
    [{ userId: "a", stats: { Kills: 7 }, team: "own" }]);
});

test("resultsBlockedReason: ab Starttermin bis zum Abschluss, ohne Turnierstart", () => {
  const now = new Date("2026-12-07T20:00:00Z");
  const base = { status: "open", tournamentStatus: null as string | null, startAt: new Date("2026-12-07T19:00:00Z") };
  assert.equal(resultsBlockedReason(base, now), null);
  assert.equal(resultsBlockedReason({ ...base, tournamentStatus: "pending" }, now), null);
  assert.equal(resultsBlockedReason({ ...base, tournamentStatus: "active" }, now), null);
  assert.match(resultsBlockedReason({ ...base, startAt: new Date("2026-12-07T21:00:00Z") }, now) ?? "", /noch nicht begonnen/);
  assert.match(resultsBlockedReason({ ...base, status: "finished" }, now) ?? "", /abgeschlossen/);
  assert.match(resultsBlockedReason({ ...base, tournamentStatus: "finalized" }, now) ?? "", /abgeschlossen/);
  assert.match(resultsBlockedReason({ ...base, completionData: JSON.stringify({ gamePhaseComplete: true }) }, now) ?? "", /Eventphase/);
});
