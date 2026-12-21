import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { expandTeamRanking, parseTeamModeFields, teamModeLabel, teamModeProblem } from "./teams-shared";

describe("Team-Modus: Rangliste auf das Lineup verteilen", () => {
  const lineups = new Map([["t1", ["a", "b", "c"]], ["t2", ["d", "e"]]]);

  test("jede Team-Meldung wird zur Gruppe ihrer Spieler (alle teilen sich den Platz)", () => {
    assert.deepEqual(expandTeamRanking(["t2", "t1"], undefined, lineups), [["d", "e"], ["a", "b", "c"]]);
  });

  test("Gleichstand-Gruppen von Teams werden zu einer Gruppe aller Spieler", () => {
    assert.deepEqual(expandTeamRanking(undefined, [["t1", "t2"]], lineups), [["a", "b", "c", "d", "e"]]);
  });

  test("Spieler-IDs bleiben Einzelgruppen, leere Rangliste bleibt undefined", () => {
    assert.deepEqual(expandTeamRanking(["x", "t2"], undefined, lineups), [["x"], ["d", "e"]]);
    assert.equal(expandTeamRanking([], undefined, lineups), undefined);
  });
});

describe("Team-Modus: Eingaben", () => {
  test("ohne Team-Modus ist alles in Ordnung", () => {
    assert.equal(teamModeProblem({ teamMode: false, teamSize: null, teamMaxRoster: null, maxTeams: null }), null);
  });

  test("Spieler je Team ist Pflicht, Lineup mindestens so groß wie ein Team", () => {
    assert.ok(teamModeProblem({ teamMode: true, teamSize: null, teamMaxRoster: null, maxTeams: null }));
    assert.ok(teamModeProblem({ teamMode: true, teamSize: 3, teamMaxRoster: 2, maxTeams: null }));
    assert.equal(teamModeProblem({ teamMode: true, teamSize: 3, teamMaxRoster: 5, maxTeams: 8 }), null);
    assert.ok(teamModeProblem({ teamMode: true, teamSize: 3, teamMaxRoster: null, maxTeams: 1 }));
  });

  test("parseTeamModeFields: nur bei Turnieren, Zahlen aus dem Body", () => {
    assert.deepEqual(parseTeamModeFields({ teamMode: true, teamSize: 3 }, false), { teamMode: false, teamSize: null, teamMaxRoster: null, maxTeams: null });
    assert.deepEqual(parseTeamModeFields({ teamMode: true, teamSize: "3", teamMaxRoster: 5, maxTeams: "" }),
      { teamMode: true, teamSize: 3, teamMaxRoster: 5, maxTeams: null });
    assert.ok("error" in parseTeamModeFields({ teamMode: true }));
  });

  test("Beschreibung", () => {
    assert.equal(teamModeLabel({ teamSize: 3, teamMaxRoster: 5 }), "3 gegen 3, Lineup bis 5");
    assert.equal(teamModeLabel({ teamSize: 2, teamMaxRoster: null }), "2 gegen 2");
  });
});
