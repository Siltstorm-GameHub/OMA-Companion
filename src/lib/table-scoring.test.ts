import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { freezeStatConfig, renameStreakKeys, toTableScoring, winnerCounterFields, withWinnerColumns } from "./table-scoring";
import { foldWinColumns } from "./series-seasons";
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

describe("Siegesspalten ohne 🏆 (beim Abschluss gewählt)", () => {
  const cfg = { participationPoints: 0, stats: [{ field: "Siege", pointsPer: 3 }, { field: "Kills", pointsPer: 1 }], eventPlacementPoints: [{ place: 1, points: 2 }] };
  const cd = { eventWinnerIds: ["a"], seriesWinnerTargetField: "Siege" };
  const ev = event(cd, [{ entries: [entry("a", { Kills: 4 })] }]);

  test("werden erkannt, erfasste Statistiken und Match Wins nicht", () => {
    assert.deepEqual(winnerCounterFields(cfg, [ev]), ["Siege"]);
    assert.deepEqual(winnerCounterFields(cfg, [event({ ...cd, seriesWinnerTargetField: "Kills" }, ev.matches as never)]), []);
    assert.deepEqual(winnerCounterFields({ ...cfg, matchWinStatKeys: ["Siege"] }, [ev]), []);
  });
  test("mit 🏆 zählt die Auswahl beim Abschluss nicht", () => {
    assert.deepEqual(winnerCounterFields({ ...cfg, winnerStatKeys: ["Kills"] }, [ev]), ["Kills"]);
  });
  test("Umstellung löst sie ab und nimmt die Punkte mit", () => {
    const out = toTableScoring(withWinnerColumns(cfg, [ev]));
    assert.deepEqual(out.stats.map(s => s.field), ["Kills"]);
    assert.deepEqual(out.eventPlacementPoints, [{ place: 1, points: 5 }]);
    assert.deepEqual((out as { retiredWinnerStats?: string[] }).retiredWinnerStats, ["Siege"]);
  });
  test("schon umgestellte Reihe wird genau einmal nachgeholt", () => {
    const converted = toTableScoring(cfg);
    const frozen = event({ ...cd, frozenStatConfig: cfg }, ev.matches as never);
    const out = toTableScoring(withWinnerColumns(converted, [frozen]));
    assert.deepEqual(out.eventPlacementPoints, [{ place: 1, points: 5 }]);
    const readded = { ...out, stats: [...out.stats, { field: "Siege", pointsPer: 1 }] };
    assert.equal(withWinnerColumns(readded, [frozen]), readded);
  });
  test("wechselte die Spalte, zählen nur die Punkte der letzten", () => {
    const two = { ...cfg, stats: [...cfg.stats, { field: "Wochensieg", pointsPer: 4 }] };
    const out = toTableScoring(withWinnerColumns(two, [ev, event({ ...cd, seriesWinnerTargetField: "Wochensieg" })]));
    assert.deepEqual(out.eventPlacementPoints, [{ place: 1, points: 6 }]);
    assert.deepEqual(out.stats.map(s => s.field), ["Kills"]);
  });
  test("Altstand zählt zu den Event-Siegen", () => {
    const legacy = [{ userId: "a", points: 9, participations: 3, stats: { Siege: 3 } }];
    const row = computeStatStandings([ev] as never, cfg as StatConfig, legacy as never).rows.find(r => r.userId === "a")!;
    assert.equal(row.stats[EVENT_WINS_FIELD], 4);
    assert.equal(row.stats.Siege, 4);
  });
});

describe("All-Time: alte Siegesspalten gehen in Event-Siege auf", () => {
  const season = (cfg: object, events: unknown[] = []) => ({ status: "active", legacyStandings: null, seriesCompletionData: null, seriesStatConfig: JSON.stringify(cfg), events: events as never });
  const plain = { participationPoints: 0, stats: [{ field: "Siege", pointsPer: 1 }] };
  test("über alle Saisons, egal welche gerade offen ist", () => {
    const viaClose = season(plain, [event({ eventWinnerIds: ["a"], seriesWinnerTargetField: "Siege" })]);
    const { hidden } = foldWinColumns([season(old), season(toTableScoring(old)), viaClose], {});
    assert.deepEqual([...hidden].sort(), ["Most Kills", "Siege"]);
  });
  test("bleibt, wenn eine Saison den Namen als normale Statistik führt", () => {
    const cfg = { ...plain, stats: [{ field: "Most Kills", pointsPer: 1 }] };
    const used = season(cfg, [event({}, [{ entries: [entry("a", { "Most Kills": 4 })] }])]);
    assert.equal(foldWinColumns([season(old), used], {}).hidden.size, 0);
  });
  test("eine nur übernommene, leere Spalte in der neuen Saison stört nicht", () => {
    const cfg = { ...plain, stats: [{ field: "Most Kills", pointsPer: 1 }] };
    assert.deepEqual([...foldWinColumns([season(old), season(cfg)], {}).hidden], ["Most Kills"]);
  });
  test("mit Event-Siege zusammengeführte Zähler zählen nicht doppelt", () => {
    const r = foldWinColumns([season(old)], { "Most Kills": EVENT_WINS_FIELD, Tode: "Deaths" });
    assert.deepEqual(r.aliases, { Tode: "Deaths" });
    assert.deepEqual([...r.hidden], ["Most Kills"]);
  });
  test("mit normaler Statistik zusammengeführt bleibt es dabei", () => {
    const r = foldWinColumns([season(old)], { "Most Kills": "Kills" });
    assert.deepEqual(r.aliases, { "Most Kills": "Kills" });
    assert.equal(r.hidden.size, 0);
  });
});
