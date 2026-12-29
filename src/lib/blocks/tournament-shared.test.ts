import { test } from "node:test";
import assert from "node:assert/strict";
import { lastRound, myStanding, type StandingRow, type TournamentPhase, type TournamentState } from "./tournament-shared";

const row = (userId: string, points: number): StandingRow => ({ userId, name: userId, image: null, points, wins: 0, rounds: 1, avgPlace: null });
const stage = (label: string, played: number, rows: StandingRow[]) => ({ label, rounds: 3, roundsPlayed: played, rows });
function state(phase: TournamentPhase, played: number, group: number | null = 0, finalist = false): TournamentState {
  return {
    eventId: "e", title: "T", startAt: "", phase, groupRounds: 3, finalRounds: 3, advancePerGroup: 2, checkInEnabled: false, eligibleCount: 9,
    groups: [stage("Gruppe A", played, [row("a", 20), row("b", 17), row("c", 10), row("d", 17)]), stage("Gruppe B", 0, [row("x", 0)])],
    final: phase === "final" || phase === "done" ? stage("Finale", played, [row("a", 10), row("b", 9)]) : null,
    ranking: phase === "done" ? [row("a", 10), row("b", 9), row("c", 10)] : [],
    me: { eligible: true, group, finalist, canPlay: false },
  };
}

test("eigener Stand in der Vorrunde", () => {
  assert.deepEqual(myStanding(state("groups", 0), "a"), { line: "Du spielst in Gruppe A", more: "Die ersten 2 kommen ins Finale." });
  assert.equal(myStanding(state("groups", 2), "b").more, "Die ersten 2 kommen ins Finale, im Moment bist du dabei. Eine Runde kommt noch.");
  assert.deepEqual(myStanding(state("groups", 1), "c"), { line: "Du bist auf Platz 3 in Gruppe A", more: "Bis Platz 2 und damit ins Finale fehlen dir 7 Punkte. 2 Runden kommen noch." });
  assert.match(myStanding(state("groups", 1), "d").more, /so viele Punkte wie Platz 2/);
  assert.match(myStanding(state("groups", 3), "a").more, /^Du bist weiter!/);
  assert.match(myStanding(state("groups", 3), "c").more, /reicht es diesmal nicht/);
  assert.match(myStanding(state("groups", 1, null), "z").more, /spielst nicht mit/);
});

test("eigener Stand im Finale und am Ende", () => {
  assert.equal(myStanding(state("final", 0, 0, true), "b").line, "Du bist im Finale!");
  assert.equal(myStanding(state("final", 1, 0, true), "b").more, "Bis Platz 1 fehlt dir 1 Punkt. 2 Runden kommen noch.");
  assert.equal(myStanding(state("final", 1, 0), "c").line, "Für dich ist das Turnier vorbei");
  assert.equal(myStanding(state("done", 3), "a").line, "Du hast gewonnen!");
  assert.equal(myStanding(state("done", 3), "c").line, "Du bist auf Platz 3 von 3");
});

test("letzte Runde", () => {
  assert.equal(lastRound(row("a", 1), 2), null);
  assert.equal(lastRound({ ...row("a", 7), gained: 7, moved: 0 }, 2), "Letzte Runde: 7 Punkte dazu.");
  assert.equal(lastRound({ ...row("a", 7), gained: 7, moved: 1 }, 2), "Letzte Runde: 7 Punkte dazu, von Platz 3 auf Platz 2 gestiegen.");
  assert.equal(lastRound({ ...row("a", 7), gained: 1, moved: -2 }, 3), "Letzte Runde: 1 Punkt dazu, von Platz 1 auf Platz 3 gefallen.");
});
