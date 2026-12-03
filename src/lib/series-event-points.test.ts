import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  applyEventStatOverride, computeEventPoints, computeLiveLigaPunkte, computeStatStandings, computeTurnierpunkte,
  eventPointsActive, extractPlacementPoints, hasEventPoints, mergeStandingRows, resolveRankStatField, type EventCompletionData, type StatConfig,
} from "./series-event-points";

const baseCfg: StatConfig = {
  participationPoints: 10,
  spectatorParticipationPoints: 2,
  stats: [{ field: "Kills", pointsPer: 1 }, { field: "Sieg", pointsPer: 25 }],
  winnerStatKeys: ["Sieg"],
};

const entry = (userId: string, stats: Record<string, number>) => ({ userId, statsJson: JSON.stringify(stats) });
const done = (cd: EventCompletionData) => JSON.stringify({ gamePhaseComplete: true, ...cd });

describe("extractPlacementPoints", () => {
  test("rechnet Platz über die Tabelle um, sonst undefined", () => {
    const table = { "1": 10, "2": 6 };
    assert.equal(extractPlacementPoints({ Platzierung: 1 }, table), 10);
    assert.equal(extractPlacementPoints({ Platzierung: 3 }, table), undefined);
    assert.equal(extractPlacementPoints({}, table), undefined);
    assert.equal(extractPlacementPoints({ Platzierung: 1 }, undefined), undefined);
  });
});

describe("applyEventStatOverride", () => {
  test("ersetzt/ergänzt nur genannte Felder, Rest bleibt", () => {
    const out = applyEventStatOverride(baseCfg, JSON.stringify({ stats: [{ field: "Kills", pointsPer: 3 }, { field: "Assists", pointsPer: 1 }] }));
    assert.deepEqual(out.stats, [{ field: "Kills", pointsPer: 3 }, { field: "Sieg", pointsPer: 25 }, { field: "Assists", pointsPer: 1 }]);
    assert.equal(out.participationPoints, 10);
  });

  test("abweichende Event-Punkte der Reihe (eventPointsPer) gelten im Event, Event-Überschreibung gewinnt", () => {
    const cfg: StatConfig = { ...baseCfg, stats: [{ field: "Kills", pointsPer: 1, eventPointsPer: 4 }, { field: "Deaths", pointsPer: -1 }] };
    assert.deepEqual(applyEventStatOverride(cfg, null).stats.map(s => [s.field, s.pointsPer]), [["Kills", 4], ["Deaths", -1]]);
    const overridden = applyEventStatOverride(cfg, JSON.stringify({ stats: [{ field: "Kills", pointsPer: 7 }] }));
    assert.deepEqual(overridden.stats.map(s => [s.field, s.pointsPer]), [["Kills", 7], ["Deaths", -1]]);
    // Reihentabelle (computeEventPoints) nutzt weiter pointsPer der Reihe — die Eingabe bleibt unverändert
    assert.equal(cfg.stats[0].pointsPer, 1);
  });

  test("leere oder kaputte Überschreibung ändert nichts", () => {
    assert.equal(applyEventStatOverride(baseCfg, null), baseCfg);
    assert.equal(applyEventStatOverride(baseCfg, "{kaputt"), baseCfg);
    assert.equal(applyEventStatOverride(baseCfg, JSON.stringify({ stats: [], placementPoints: {} })), baseCfg);
  });
});

describe("computeTurnierpunkte", () => {
  const matches = [
    { entries: [entry("a", { Kills: 4, Sieg: 1, Platzierung: 1 }), entry("b", { Kills: 2, Platzierung: 2 })] },
    { entries: [entry("a", { Kills: 2, Platzierung: 2 }), entry("b", { Kills: 6, Platzierung: 1 }), { userId: null, statsJson: "{}" }] },
  ];
  const cfg = { ...baseCfg, placementPoints: { "1": 10, "2": 5 } };

  test("Summe: Stats × Punkte + Platzierungspunkte, Sieger-Stat ausgeklammert", () => {
    assert.deepEqual(computeTurnierpunkte(matches, cfg), { a: 6 + 15, b: 8 + 15 });
  });

  test("avg_stats teilt Stats durch gespielte Runden, Platzierung bleibt additiv", () => {
    assert.deepEqual(computeTurnierpunkte(matches, cfg, "avg_stats"), { a: 3 + 15, b: 4 + 15 });
  });
});

describe("computeTurnierpunkte – Punkte je Match", () => {
  // Zwei Runden: a gewinnt Runde 1, b gewinnt Runde 2, c spielt nur Runde 1 (verliert)
  const matches = [
    { entries: [entry("a", { "Match Win": 1 }), entry("b", { "Match Win": 0 }), entry("c", { "Match Win": 0 })] },
    { entries: [entry("a", { "Match Win": 0 }), entry("b", { "Match Win": 1 }), { userId: "c", statsJson: null }] },
  ];

  test("Teilnahme je Match + Match Win (Einzelevent ohne ⚔️-Stat)", () => {
    const cfg = applyEventStatOverride({ participationPoints: 0, stats: [] } as StatConfig,
      JSON.stringify({ matchParticipationPoints: 1, matchWinPoints: 2 }));
    // c steht in Runde 2 ohne Werte: Runde ist gespielt, also trotzdem Teilnahme
    assert.deepEqual(computeTurnierpunkte(matches, cfg), { a: 2 + 2, b: 2 + 2, c: 2 });
    assert.equal(hasEventPoints(cfg), true);
  });

  test("Match-Win-Punkte des Events werden mit ⚔️-Stat der Reihe nicht doppelt gezählt", () => {
    const series: StatConfig = { participationPoints: 0, stats: [{ field: "Siege", pointsPer: 3 }], matchWinStatKeys: ["Siege"] };
    const cfg = applyEventStatOverride(series, JSON.stringify({ matchParticipationPoints: 1, matchWinPoints: 5 }));
    assert.deepEqual(computeTurnierpunkte(matches, cfg), { a: 2 + 3, b: 2 + 3, c: 2 });
  });

  test("Standard der Reihe gilt, Event kann ihn ersetzen oder mit 0 abschalten", () => {
    const series: StatConfig = { participationPoints: 0, stats: [], matchParticipationPoints: 1 };
    assert.deepEqual(computeTurnierpunkte(matches, applyEventStatOverride(series, null)), { a: 2, b: 2, c: 2 });
    assert.deepEqual(computeTurnierpunkte(matches, applyEventStatOverride(series, JSON.stringify({ matchParticipationPoints: 2 }))), { a: 4, b: 4, c: 4 });
    const off = applyEventStatOverride(series, JSON.stringify({ matchParticipationPoints: 0 }));
    assert.deepEqual(computeTurnierpunkte(matches, off), {});
    assert.equal(hasEventPoints(off), false);
  });

  test("Team A gegen B und alle zusammen, so wie TournamentManager speichert", () => {
    const cfg = applyEventStatOverride({ participationPoints: 0, stats: [] } as StatConfig,
      JSON.stringify({ matchParticipationPoints: 1, matchWinPoints: 2 }));
    const rounds = [
      // Team A (a, b) schlägt Team B (c, d)
      { entries: [entry("a", { _team: "A" as unknown as number, "Match Win": 1 }), entry("b", { _team: "A" as unknown as number, "Match Win": 1 }),
                  entry("c", { _team: "B" as unknown as number, "Match Win": 0 }), entry("d", { _team: "B" as unknown as number, "Match Win": 0 })] },
      // Alle zusammen verloren
      { entries: [entry("a", { "Match Win": 0 }), entry("b", { "Match Win": 0 }), entry("c", { "Match Win": 0 }), entry("d", { "Match Win": 0 })] },
      // Alle zusammen gewonnen
      { entries: [entry("a", { "Match Win": 1 }), entry("b", { "Match Win": 1 }), entry("c", { "Match Win": 1 }), entry("d", { "Match Win": 1 })] },
    ];
    assert.deepEqual(computeTurnierpunkte(rounds, cfg), { a: 3 + 1 + 3, b: 3 + 1 + 3, c: 1 + 1 + 3, d: 1 + 1 + 3 });
  });

  test("avg_stats: Match Win als Siegquote wie ein ⚔️-Stat, Teilnahme je Runde additiv", () => {
    const cfg = applyEventStatOverride({ participationPoints: 0, stats: [] } as StatConfig,
      JSON.stringify({ matchParticipationPoints: 1, matchWinPoints: 2 }));
    // a: 1 von 2 gewonnen (Quote 0,5), b: 1 von 2, c: 0 von 1 (+ Teilnahme in beiden Runden)
    assert.deepEqual(computeTurnierpunkte(matches, cfg, "avg_stats"), { a: 0.5 * 2 + 2, b: 0.5 * 2 + 2, c: 2 });
  });

  test("Teilnahme: lauter Nullen oder leer zählt, nie gespielte Runde nicht", () => {
    const cfg = { participationPoints: 0, stats: [{ field: "Kills", pointsPer: 1 }], matchParticipationPoints: 1 };
    const rounds = [
      { entries: [entry("a", { Kills: 0 }), { userId: "b", statsJson: null }, entry("c", { Kills: 3 })] },
      { entries: [{ userId: "a", statsJson: null }, { userId: "b", statsJson: "{}" }] }, // nur angelegt
    ];
    assert.deepEqual(computeTurnierpunkte(rounds, cfg), { a: 1, b: 1, c: 3 + 1 });
  });

  test("Nur Teilnahme reicht für Eventpunkte", () => {
    assert.equal(hasEventPoints({ stats: [], matchParticipationPoints: 1 }), true);
    assert.equal(hasEventPoints({ stats: [], matchWinPoints: 2, matchWinStatKeys: ["Siege"] }), false);
  });
});

describe("computeEventPoints", () => {
  const ev = {
    registrations: [{ userId: "a" }, { userId: "b" }, { userId: "c", role: "spectator" }],
    matches: [{ entries: [entry("a", { Kills: 5 }), entry("b", { Kills: 3 })] }],
  };

  test("vor Abschluss der Spielphase keine Punkte", () => {
    assert.deepEqual(computeEventPoints({ ...ev, completionData: null }, baseCfg).pointsByUser, {});
    assert.deepEqual(computeEventPoints({ ...ev, completionData: JSON.stringify({}) }, baseCfg).pointsByUser, {});
  });

  test("Teilnahme + Stats + Sieger-Zielfeld; Zuschauer nur bei Anwesenheit", () => {
    const r = computeEventPoints({ ...ev, completionData: done({ eventWinnerId: "a", spectatorAttendedIds: ["c"] }) }, baseCfg);
    assert.deepEqual(r.pointsByUser, { a: 10 + 5 + 25, b: 10 + 3, c: 2 });
    assert.deepEqual(r.participationsByUser, { a: 1, b: 1 });
    assert.deepEqual(r.spectatorParticipationsByUser, { c: 1 });
  });

  test("ausgeschlossene User: Stats sichtbar, aber 0 Punkte und kein Sieger-Bonus", () => {
    const r = computeEventPoints({ ...ev, completionData: done({ eventWinnerId: "a", excludedUserIds: ["a"] }) }, baseCfg);
    assert.equal(r.pointsByUser.a, 0);
    assert.equal(r.statsByUser.a.Kills, 5);
    assert.equal(r.statsByUser.a.Sieg, undefined);
    assert.deepEqual(r.excludedFromPointsUserIds, ["a"]);
  });

  test("eingefrorene Konfiguration hat Vorrang vor der aktuellen", () => {
    const frozen: StatConfig = { ...baseCfg, participationPoints: 1, stats: [{ field: "Kills", pointsPer: 0 }] };
    const r = computeEventPoints({ ...ev, completionData: done({ frozenStatConfig: frozen }) }, baseCfg);
    assert.deepEqual(r.pointsByUser, { a: 1, b: 1 });
  });

  test("Umfrage-Teilnahmepunkte nur einmal pro Event (höchster Betrag), Siegerpunkte je Sieg", () => {
    const r = computeEventPoints({ ...ev, completionData: done({
      eventPollRewards: [
        { label: "MVP", voterIds: ["b"], winnerIds: ["a"], participationSeriesPoints: 2, winnerRankPoints: 5 },
        { label: "Clip", voterIds: ["b"], winnerIds: ["a"], participationSeriesPoints: 3, winnerRankPoints: 4 },
      ],
    }) }, baseCfg);
    assert.equal(r.pointsByUser.a, 10 + 5 + 5 + 4);
    assert.equal(r.pointsByUser.b, 10 + 3 + 3);
    assert.equal(r.statsByUser.b["Umfrage-Teilnahmen"], 1);
  });

  test("Dominion-Bonus zählt nur bei ausgelöstem Bonus", () => {
    const r = computeEventPoints({ ...ev, completionData: done({ dominionChanges: {
      a: { streakBefore: 2, streakAfter: 3, bonusAwarded: true, coins: 50, seriesPoints: 7 },
      b: { streakBefore: 0, streakAfter: 1, bonusAwarded: false, coins: 0, seriesPoints: 7 },
    } }) }, baseCfg);
    assert.equal(r.pointsByUser.a, 10 + 5 + 7);
    assert.equal(r.pointsByUser.b, 10 + 3);
  });
});

describe("computeStatStandings", () => {
  test("summiert Events und Legacy-Stand, sortiert nach Punkten dann Teilnahmen", () => {
    const mk = (id: string, winner: string) => ({
      id, status: "finished", finalRankingJson: null,
      completionData: done({ eventWinnerId: winner }),
      registrations: [{ userId: "a" }, { userId: "b" }],
      matches: [],
    });
    const { rows } = computeStatStandings([mk("e1", "a"), mk("e2", "b")], baseCfg, [
      { userId: "b", points: 5, participations: 1, stats: { Sieg: 1 } },
      { userId: "z", points: 70, participations: 0, stats: {} },
    ]);
    assert.deepEqual(rows.map(r => [r.userId, r.totalPoints, r.participations]), [["z", 70, 0], ["b", 50, 3], ["a", 45, 2]]);
    assert.equal(rows.find(r => r.userId === "b")!.stats.Sieg, 2);
    assert.equal(rows.find(r => r.userId === "b")!.hasLegacy, true);
  });
});

describe("computeLiveLigaPunkte", () => {
  test("Vorschau ohne Sieger-Bonus, Führende separat (Gleichstand → alle)", () => {
    const r = computeLiveLigaPunkte(
      { registrations: [{ userId: "a" }, { userId: "b" }], matches: [{ entries: [entry("a", { Kills: 2 })] }] },
      baseCfg,
      { a: 10, b: 10, c: 0 },
    );
    assert.deepEqual(r.pointsByUser, { a: 12, b: 10 });
    assert.deepEqual(r.projectedWinnerIds.sort(), ["a", "b"]);
    assert.deepEqual(r.projectedWinnerBonusByUser, { a: 25, b: 25 });
  });
});

describe("mergeStandingRows (All-Time)", () => {
  const row = (userId: string, totalPoints: number, participations: number, stats: Record<string, number>) => ({
    userId, totalPoints, participations, spectatorParticipations: 0, stats, hasLegacy: false, disqualifiedEventCount: 0,
  });
  test("summiert je User über die Saisons und sortiert nach Punkten", () => {
    const merged = mergeStandingRows([
      [row("a", 30, 2, { Kills: 3 }), row("b", 10, 1, {})],
      [row("b", 50, 3, { Siege: 2 }), row("c", 5, 1, {})],
    ]);
    assert.deepEqual(merged.map(r => [r.userId, r.totalPoints, r.participations]), [["b", 60, 4], ["a", 30, 2], ["c", 5, 1]]);
    assert.deepEqual(merged[0].stats, { Siege: 2 });
  });
  test("verändert die Saison-Zeilen nicht", () => {
    const s1 = [row("a", 1, 1, { Kills: 1 })];
    mergeStandingRows([s1, [row("a", 2, 1, { Kills: 2 })]]);
    assert.equal(s1[0].totalPoints, 1);
    assert.equal(s1[0].stats.Kills, 1);
  });
});

describe("computeEventPoints – Platzierungspunkte und gutgeschriebene Teilnahmen", () => {
  test("Platzierungspunkte fließen als Spalte und in die Tabellenpunkte ein, nicht für Ausgeschlossene", () => {
    const out = computeEventPoints({
      completionData: done({ eventPlacementPoints: { a: 10, b: 6, c: 3 }, excludedUserIds: ["c"] }),
      registrations: [{ userId: "a" }, { userId: "b" }, { userId: "c" }],
      matches: [],
    }, { participationPoints: 0, stats: [] });
    assert.equal(out.pointsByUser.a, 10);
    assert.equal(out.pointsByUser.b, 6);
    assert.equal(out.pointsByUser.c, 0);
    assert.equal(out.statsByUser.a.Platzierungspunkte, 10);
    assert.equal(out.statsByUser.c?.Platzierungspunkte, undefined);
  });

  test("nur gutgeschriebene Teilnahmen zählen (plus Ausgeschlossene), ältere Abschlüsse ohne Liste wie bisher", () => {
    const regs = [{ userId: "a" }, { userId: "b" }, { userId: "x" }];
    const withList = computeEventPoints({
      completionData: done({ seriesContrib: { participations: ["a"] }, excludedUserIds: ["x"] }),
      registrations: regs, matches: [],
    }, { participationPoints: 10, stats: [] });
    assert.deepEqual(withList.participationsByUser, { a: 1, x: 1 });
    assert.equal(withList.pointsByUser.a, 10);
    assert.equal(withList.pointsByUser.b, undefined);
    const legacy = computeEventPoints({ completionData: done({}), registrations: regs, matches: [] }, { participationPoints: 10, stats: [] });
    assert.deepEqual(legacy.participationsByUser, { a: 1, b: 1, x: 1 });
  });
});

describe("hasEventPoints / resolveRankStatField", () => {
  test("keine Eventpunkte, wenn alle Stats 0 Punkte geben und keine Rundenplatzierung zählt", () => {
    assert.equal(hasEventPoints({ stats: [{ field: "Schüsse", pointsPer: 0 }] }), false);
    assert.equal(hasEventPoints({ stats: [{ field: "Schüsse", pointsPer: 0 }], placementPoints: { "1": 0 } }), false);
    assert.equal(hasEventPoints({ stats: [{ field: "Schüsse", pointsPer: 1 }] }), true);
    assert.equal(hasEventPoints({ stats: [], placementPoints: { "1": 5 } }), true);
  });

  test("🏆 Sieger-Stats zählen nicht als Eventpunkte", () => {
    const cfg = { stats: [{ field: "Score", pointsPer: 0 }, { field: "Sieg", pointsPer: 5 }], winnerStatKeys: ["Sieg"] };
    assert.equal(hasEventPoints(cfg), false);
    assert.deepEqual(computeTurnierpunkte([{ entries: [entry("a", { Score: 50 })] }], cfg), {});
  });

  test("Sieger-Stat: Event vor Reihe vor Altfeld, nur echte Stat-Felder, sonst erstes Feld", () => {
    const fields = ["Kills", "Schüsse"];
    assert.equal(resolveRankStatField(fields, JSON.stringify({ winnerStatField: "Schüsse" }), { winnerStatField: "Kills" }), "Schüsse");
    assert.equal(resolveRankStatField(fields, null, { winnerStatField: "Turnierpunkte", defaultWinnerStatField: "Schüsse" }), "Schüsse");
    assert.equal(resolveRankStatField(fields, null, { winnerStatField: "Turnierpunkte" }), "Kills");
  });
});

describe("computeEventPoints – Aufschlüsselung", () => {
  test("Posten summieren sich zu pointsByUser, Nullposten fehlen", () => {
    const cfg: StatConfig = { ...baseCfg, eventPlacementPoints: [{ place: 1, points: 3 }] };
    const ev = {
      registrations: [{ userId: "a", role: "player" }, { userId: "b", role: "player" }],
      matches: [{ entries: [entry("a", { Kills: 2 }), entry("b", {})] }],
      completionData: done({ eventWinnerIds: ["a"], eventPlacementPoints: { a: 3 } }),
    };
    const r = computeEventPoints(ev, cfg);
    assert.deepEqual(r.breakdownByUser.a, [
      { label: "Teilnahme", points: 10 },
      { label: "Platzierungs-Bonus", points: 3 },
      { label: "Kills", points: 2 },
      { label: "Sieg", points: 25 },
    ]);
    assert.equal(r.pointsByUser.a, 40);
    assert.deepEqual(r.breakdownByUser.b, [{ label: "Teilnahme", points: 10 }]);
  });
});

describe("eventPointsActive", () => {
  const cfg = { stats: [{ field: "Kills", pointsPer: 2 }, { field: "Deaths", pointsPer: -1 }] };
  const statFields = ["Kills", "Deaths"];
  test("ohne Sieger-Einstellung oder mit Eventpunkten als Sieger: Eventpunkte", () => {
    assert.equal(eventPointsActive(cfg, { statFields }), true);
    assert.equal(eventPointsActive(cfg, { statFields, seriesCfg: { winnerStatField: "Turnierpunkte" } }), true);
  });
  test("echter Stat entscheidet (Event oder Reihe): keine Eventpunkte", () => {
    assert.equal(eventPointsActive(cfg, { statFields, seriesEventConfigJson: JSON.stringify({ winnerStatField: "Kills" }) }), false);
    assert.equal(eventPointsActive(cfg, { statFields, seriesCfg: { winnerStatField: "Kills" } }), false);
  });
  test("Event-Einstellung geht vor Reihe, unbekannte Felder zählen nicht", () => {
    assert.equal(eventPointsActive(cfg, { statFields, seriesEventConfigJson: JSON.stringify({ winnerStatField: "Turnierpunkte" }), seriesCfg: { winnerStatField: "Kills" } }), true);
    assert.equal(eventPointsActive(cfg, { statFields, seriesCfg: { winnerStatField: "Gibtsnicht" } }), true);
  });
  test("abgeschlossen: der beim Abschluss gewählte Stat zählt", () => {
    const done = (f: string) => JSON.stringify({ gamePhaseComplete: true, winnerStatField: f });
    assert.equal(eventPointsActive(cfg, { statFields, seriesCfg: { winnerStatField: "Kills" }, completionData: done("Turnierpunkte") }), true);
    assert.equal(eventPointsActive(cfg, { statFields, completionData: done("Deaths") }), false);
  });
  test("Konfiguration ohne Punkte: nie Eventpunkte", () => {
    assert.equal(eventPointsActive({ stats: [{ field: "Kills", pointsPer: 0 }] }, { statFields }), false);
  });
});
