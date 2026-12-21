import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { computeTeamTable, termPlaces, termRankingGroups, teamTablePoints } from "./series-team-table";
import { sanitizeTermTemplate, templateFromEvent, templateTeamFields, templateTermFields } from "./series-term-template";

const term = (groups: string[][], entries: [string, string | null, string][], teamOfUser: [string, string][] = []) => ({
  groups, entries: entries.map(([id, squadId, name]) => ({ id, squadId, name })), teamOfUser: new Map(teamOfUser),
});

describe("Team-Tabelle einer Reihe", () => {
  test("Punkte je Platz", () => {
    assert.deepEqual([1, 2, 3, 4, 5, 9].map(teamTablePoints), [10, 7, 5, 3, 1, 1]);
  });

  test("Teams werden über mehrere Termine je Team zusammengezählt", () => {
    const rows = computeTeamTable([
      term([["e1"], ["e2"], ["e3"]], [["e1", "A", "Alpha"], ["e2", "B", "Bravo"], ["e3", "C", "Charlie"]]),
      term([["f2"], ["f1"]], [["f1", "A", "Alpha"], ["f2", "B", "Bravo"]]),
    ]);
    assert.deepEqual(rows.map(r => [r.name, r.points, r.wins, r.played]), [["Bravo", 17, 1, 2], ["Alpha", 17, 1, 2], ["Charlie", 5, 0, 1]].sort((a, b) => (b[1] as number) - (a[1] as number) || (a[0] as string).localeCompare(b[0] as string)));
  });

  test("Gleichstand teilt den Platz, der nächste Platz rückt entsprechend", () => {
    const rows = computeTeamTable([term([["e1", "e2"], ["e3"]], [["e1", "A", "A"], ["e2", "B", "B"], ["e3", "C", "C"]])]);
    assert.deepEqual(rows.map(r => [r.name, r.bestPlace]), [["A", 1], ["B", 1], ["C", 3]]);
  });

  test("Spieler-Platzierung: bester Spieler bestimmt den Platz seines Teams, ungewertete Teams zählen als Teilnahme", () => {
    const rows = computeTeamTable([term([["u3"], ["u1"]], [["e1", "A", "A"], ["e2", "B", "B"], ["e3", null, "Weg"]], [["u1", "e1"], ["u3", "e2"]])]);
    assert.deepEqual(rows.map(r => [r.name, r.points]), [["B", 10], ["A", 7], ["Weg", 1]]);
  });

  test("Platz je Team: mehrere Spieler desselben Teams belegen nur einen Platz", () => {
    const places = termPlaces(term([["u1"], ["u2"], ["u3"]], [["e1", "A", "A"], ["e2", "B", "B"]], [["u1", "e1"], ["u2", "e1"], ["u3", "e2"]]));
    assert.deepEqual([...places], [["e1", 1], ["e2", 2]]);
  });

  test("Platzierung aus completionData bzw. finalRankingJson", () => {
    assert.deepEqual(termRankingGroups(JSON.stringify({ finalRankingGroups: [["a", "b"], ["c"]] }), '["x"]'), [["a", "b"], ["c"]]);
    assert.deepEqual(termRankingGroups(null, '["x","y"]'), [["x"], ["y"]]);
    assert.deepEqual(termRankingGroups("{kaputt", null), []);
  });
});

describe("Termin-Vorlage mit Team-Modus", () => {
  test("Team wird normalisiert, ungültige Größe = kein Team", () => {
    assert.deepEqual(sanitizeTermTemplate({ maxPlayers: 8, team: { size: 3, maxRoster: 2 } })!.team, { size: 3, maxRoster: null });
    assert.equal(sanitizeTermTemplate({ team: { size: 0 } })!.team, undefined);
  });

  test("maxPlayers wird im Team-Modus zu maxTeams", () => {
    const tpl = sanitizeTermTemplate({ maxPlayers: 8, team: { size: 3, maxRoster: 5 } })!;
    assert.equal(templateTermFields(tpl).maxPlayers, null);
    assert.deepEqual(templateTeamFields(tpl), { teamMode: true, teamSize: 3, teamMaxRoster: 5, maxTeams: 8 });
    assert.deepEqual(templateTeamFields(sanitizeTermTemplate({ maxPlayers: 8 })!), { teamMode: false, teamSize: null, teamMaxRoster: null, maxTeams: null });
  });

  test("Vorbelegung aus einem Team-Termin", () => {
    const ev = { maxPlayers: null, spectatorMode: false, spectatorRewardJson: null, teamMode: true, teamSize: 2, teamMaxRoster: 4, maxTeams: 6 };
    assert.deepEqual(templateFromEvent(ev).team, { size: 2, maxRoster: 4 });
    assert.equal(templateFromEvent(ev).maxPlayers, 6);
  });
});
