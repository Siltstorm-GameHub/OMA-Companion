import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { freezeStatConfig, renameStreakKeys, toTableScoring } from "./table-scoring";
import { computeEventPoints, computeStatStandings, EVENT_WINS_FIELD, tableConfigForEvent, type StatConfig } from "./series-event-points";

const old = {
  participationPoints: 1,
  stats: [{ field: "Most Kills", pointsPer: 3, isWinnerStat: true }, { field: "Match Wins", pointsPer: 2 }, { field: "Kills", pointsPer: 0, eventPointsPer: 1 }],
  winnerStatKeys: ["Most Kills"], matchWinStatKeys: ["Match Wins"], winnerStatField: "Kills",
  eventPlacementPoints: [{ place: 1, points: 2 }, { place: 2, points: 1 }],
  dominionBonus: { enabled: true, triggerStats: ["Most Kills"], threshold: 3, coins: 1, seriesPoints: 1 },
};
const entry = (userId: string, stats: Record<string, number>) => ({ userId, statsJson: JSON.stringify(stats) });
const event = (cd: object, matches: { entries: { userId: string; statsJson: string }[] }[] = []) => ({
  id: "e", completionData: JSON.stringify({ gamePhaseComplete: true, ...cd }),
  registrations: [{ userId: "a", role: "player" }, { userId: "b", role: "player" }], matches,
}) as unknown as Parameters<typeof computeEventPoints>[0];

describe("toTableScoring", () => {
  test("Siegeszähler entfällt, seine Punkte wandern auf den 1. Platz", () => {
    const cfg = toTableScoring(old);
    assert.deepEqual(cfg.stats.map(s => s.field), ["Match Wins", "Kills"]);
    assert.equal("eventPointsPer" in cfg.stats[1], false);
    assert.deepEqual(cfg.eventPlacementPoints, [{ place: 1, points: 5 }, { place: 2, points: 1 }]);
    assert.equal(cfg.winnerStatField, "Kills");
    assert.deepEqual(cfg.dominionBonus.triggerStats, ["Eventsieg"]);
  });
  test("zweimal angewendet ändert nichts mehr", () => {
    const once = toTableScoring(old);
    assert.deepEqual(toTableScoring(once), once);
  });
  test("Summe als Entscheider wird nicht gespeichert", () => {
    assert.equal(toTableScoring({ ...old, winnerStatField: "Turnierpunkte" }).winnerStatField, undefined);
  });
});

describe("Umstellung laufender Reihen", () => {
  test("Streak-Schlüssel wandert mit", () => {
    const out = JSON.parse(renameStreakKeys(JSON.stringify({ raw: { a: { "_streak_[Most Kills]": 2 } } }), ["Most Kills"], ["Eventsieg"])!);
    assert.deepEqual(out.raw.a, { "_streak_[Eventsieg]": 2 });
  });
  test("friert nur abgeschlossene Termine ohne Wertung ein", () => {
    assert.equal(freezeStatConfig(null, old), null);
    assert.equal(freezeStatConfig("{}", old), null);
    assert.equal(freezeStatConfig(JSON.stringify({ gamePhaseComplete: true, frozenStatConfig: {} }), old), null);
    assert.deepEqual(JSON.parse(freezeStatConfig(JSON.stringify({ gamePhaseComplete: true }), old)!).frozenStatConfig, old);
  });
  test("abgeschlossener Termin behält seine Punkte und zählt als Event-Sieg", () => {
    const cd = { eventWinnerIds: ["a"] };
    const before = computeEventPoints(event(cd), old as StatConfig);
    const after = computeEventPoints(event({ ...cd, frozenStatConfig: old }), toTableScoring(old) as StatConfig);
    assert.deepEqual(after.pointsByUser, before.pointsByUser);
    assert.equal(after.statsByUser.a[EVENT_WINS_FIELD], 1);
    assert.equal(after.statsByUser.b?.[EVENT_WINS_FIELD], undefined);
  });
  test("Altstand des Siegeszählers zählt vor und nach der Umstellung gleich", () => {
    const legacy = [{ userId: "a", points: 9, participations: 3, stats: { "Most Kills": 3 } }];
    for (const cfg of [old, toTableScoring(old)]) {
      assert.equal(computeStatStandings([], cfg as StatConfig, legacy as never).rows[0].stats[EVENT_WINS_FIELD], 3);
    }
  });
});

describe("Tabellenpunkte bei festem Spiel", () => {
  const cfg = { tableScoring: true, participationPoints: 0, stats: [{ field: "Kills", pointsPer: 2 }], matchParticipationPoints: 1 } as StatConfig;
  const matches = [{ entries: [entry("a", { Kills: 3 }), entry("b", { Kills: 1 })] }, { entries: [entry("a", { Kills: 1 })] }];
  test("Punkte je gespieltem Match fließen ein", () => {
    const { pointsByUser } = computeEventPoints(event({}, matches), cfg);
    assert.equal(pointsByUser.a, 8 + 2);
    assert.equal(pointsByUser.b, 2 + 1);
  });
  test("ohne festes Spiel nicht", () => {
    assert.equal(computeEventPoints(event({}, matches), { ...cfg, tableScoring: undefined }).pointsByUser.a, 8);
  });
  test("Event-eigene Punkte gelten nur bei festem Spiel auch für die Tabelle", () => {
    const own = JSON.stringify({ stats: [{ field: "Kills", pointsPer: 5 }] });
    assert.equal(tableConfigForEvent(cfg, own, "ffa").stats[0].pointsPer, 5);
    assert.equal(tableConfigForEvent({ ...cfg, tableScoring: undefined }, own, "ffa").stats[0].pointsPer, 2);
  });
});
