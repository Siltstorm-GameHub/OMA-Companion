import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { autoCompleteAt, autoCompletes, busyHold, holdState, HOLD_MANUAL, reviewAnnounced, type AutoCompleteInput } from "./challenge";
import { autoCompletePlan, sortOpenReports, type AutoPlanEvent } from "./challenge-auto-plan";
import { computeEventRewards, rankPointsAllowed } from "./reward-rules";
import { defaultSchedule, sanitizeSchedule, serializeSchedule } from "./series-schedule";

const d = (s: string) => new Date(s);
const H = 3600_000;
const end = d("2026-11-08T23:00:00Z");
const single: AutoCompleteInput = {
  startAt: d("2026-11-02T00:00:00Z"), endAt: end, format: "coop_stats", game: null, teamMode: false,
  completionData: null, reportGraceHours: 24, series: null, autoComplete: true, autoCompleteNoticeAt: null,
};
const round = (series: boolean, own: boolean | null): AutoCompleteInput => ({
  ...single, autoComplete: own,
  series: { scheduleMode: "runden", fixedGame: null, scheduleJson: serializeSchedule({ ...defaultSchedule("runden", d("2026-11-01T23:00:00Z")), autoComplete: series }) },
});

describe("Automatischer Abschluss: wann", () => {
  test("Runde folgt der Reihe, eigene Angabe geht vor", () => {
    assert.equal(autoCompletes(round(true, null)), true);
    assert.equal(autoCompletes(round(true, false)), false);
    assert.equal(autoCompletes(round(false, null)), false);
    assert.equal(autoCompletes(round(false, true)), true);
    assert.equal(autoCompletes({ ...single, autoComplete: null }), false);
  });

  test("nur, wo jeder eigene Werte meldet", () => {
    assert.equal(autoCompletes({ ...single, format: null }), false);
    assert.equal(autoCompletes({ ...round(true, null), format: "single_elimination" }), false);
    assert.equal(autoCompletes({ ...round(true, null), teamMode: true }), false);
    assert.equal(autoCompletes({ ...round(true, null), game: "OMA Blocks" }), false);
    assert.equal(autoCompletes({ ...single, endAt: d("2026-11-02T03:00:00Z") }), false, "kein Zeitraum");
  });

  test("48 Stunden nach der Meldefrist, frühestens 48 Stunden nach der Benachrichtigung", () => {
    assert.equal(autoCompleteAt(single)!.getTime(), end.getTime() + (24 + 48) * H);
    const late = new Date(end.getTime() + 200 * H);
    assert.equal(autoCompleteAt({ ...single, autoCompleteNoticeAt: late })!.getTime(), late.getTime() + 48 * H);
    // Frist nach der Benachrichtigung verlängert: die alte Nachricht zählt nicht mehr
    const extended = { ...single, reportGraceHours: 120, autoCompleteNoticeAt: new Date(end.getTime() + 25 * H) };
    assert.equal(reviewAnnounced(extended), false);
    assert.equal(autoCompleteAt(extended)!.getTime(), end.getTime() + (120 + 48) * H);
  });

  test("Halt: von Hand, Fehler, läuft gerade, abgebrochen", () => {
    const now = d("2026-11-12T12:00:00Z");
    assert.equal(holdState(null, now).kind, "none");
    assert.equal(holdState(HOLD_MANUAL, now).kind, "manual");
    assert.equal(holdState(busyHold(now), now).kind, "busy");
    assert.equal(holdState(busyHold(new Date(now.getTime() - H)), now).kind, "stale");
    assert.deepEqual(holdState("Kaputt", now), { kind: "error", text: "Kaputt" });
  });

  test("Terminplanung: Schalter nur bei Runden", () => {
    const base = { ...defaultSchedule("runden", end), autoComplete: true };
    assert.equal(sanitizeSchedule(base)?.autoComplete, true);
    assert.equal(sanitizeSchedule({ ...base, mode: "termine", durationMinutes: 180 })?.autoComplete, false);
    assert.equal(sanitizeSchedule({ ...base, autoComplete: undefined })?.autoComplete, false);
  });
});

describe("Automatischer Abschluss: offene Meldungen", () => {
  const rep = (id: string, userId: string, forUserId: string, hour: number, hasProof = true) =>
    ({ id, matchId: "m", userId, forUserId, hasProof, updatedAt: new Date(end.getTime() + hour * H) });
  const ids = (r: { id: string }[]) => r.map(x => x.id);

  test("eigene vor fremder Meldung, sonst die neueste, ohne Screenshot keine", () => {
    const r = sortOpenReports([
      rep("a-own", "a", "", 1), rep("a-by-b", "b", "a", 5),
      rep("c-by-a", "a", "c", 2), rep("c-by-b", "b", "c", 3),
      rep("d-noproof", "d", "", 4, false),
    ]);
    assert.deepEqual(ids(r.apply), ["a-own", "c-by-b"]);
    assert.deepEqual(ids(r.superseded).sort(), ["a-by-b", "c-by-a"]);
    assert.deepEqual(ids(r.withoutProof), ["d-noproof"]);
  });

  test("fremde Meldung mit Screenshot zählt, wenn die eigene keinen hat", () => {
    assert.deepEqual(ids(sortOpenReports([rep("own", "a", "", 5, false), rep("other", "b", "a", 1)]).apply), ["other"]);
  });
});

describe("Automatischer Abschluss: Angaben", () => {
  const entry = (userId: string, stats: object | null) => ({ userId, statsJson: stats ? JSON.stringify(stats) : null });
  const event = (entries: ReturnType<typeof entry>[], over: Partial<AutoPlanEvent> = {}): AutoPlanEvent => ({
    format: "coop_stats", statFields: JSON.stringify(["Kills"]), statConfigJson: null, seriesEventConfigJson: null, completionData: null,
    matches: [{ entries }] as unknown as AutoPlanEvent["matches"],
    category: "competitive", squadId: null, type: "tournament", pollConfigJson: null, pollsConfigJson: null, series: null,
    registrations: [...entries.map(e => ({ userId: e.userId, role: "player" })), { userId: "z", role: "spectator" }], ...over,
  });
  const bodyOf = (e: AutoPlanEvent) => { const p = autoCompletePlan(e); assert.equal(p.kind, "complete"); return (p as { body: Record<string, unknown> }).body; };

  test("Rangliste nur mit Meldungen, Gleichstand teilt den Platz", () => {
    const b = bodyOf(event([entry("a", { Kills: 5 }), entry("b", { Kills: 9 }), entry("c", null), entry("e", { Kills: 5 })]));
    assert.equal(b.winnerStatField, "Kills");
    assert.deepEqual(b.finalRankingGroups, [["b"], ["a", "e"]]);
    assert.deepEqual(b.finalRanking, ["b", "a", "e"]);
    assert.deepEqual(b.spectatorAttendedIds, ["z"]);
  });

  test("Durchschnittswerte: Richtung aus den Einstellungen", () => {
    const b = bodyOf(event([entry("a", { Zeit: 5 }), entry("b", { Zeit: 9 })], {
      format: "avg_stats", statFields: JSON.stringify(["Zeit"]), statConfigJson: JSON.stringify({ avgDirection: "low" }),
    }));
    assert.equal(b.avgWinnerDirection, "low");
    assert.deepEqual(b.finalRanking, ["a", "b"]);
  });

  test("ohne Meldung: fand nicht statt; ohne Platzierung: keine Rangliste", () => {
    assert.equal(bodyOf(event([entry("a", null)])).notHeld, true);
    const free = bodyOf(event([entry("a", { Kills: 1 })], { type: "community", category: "fun" }));
    assert.equal(free.notHeld, undefined);
    assert.deepEqual(free.finalRanking, []);
  });

  test("hält an, wo ein Mensch entscheiden muss", () => {
    const e = [entry("a", { Kills: 1 })];
    assert.equal(autoCompletePlan(event(e, { pollConfigJson: JSON.stringify({ enabled: true }) })).kind, "hold");
    assert.equal(autoCompletePlan(event(e, { seriesEventConfigJson: JSON.stringify({ winnerMode: "manual" }) })).kind, "hold");
    assert.equal(autoCompletePlan(event(e, { statFields: null })).kind, "hold");
  });
});

describe("Rang-Punkte erst ab 3 Teilnehmenden", () => {
  test("Grenze", () => {
    assert.equal(rankPointsAllowed(2), false);
    assert.equal(rankPointsAllowed(3), true);
  });
  test("Münzen bleiben gleich, Rang-Punkte fallen weg", () => {
    for (const type of ["turnier", "special", "training"] as const) {
      const input = { type, hasWinner: true, players: ["a", "b"], spectators: ["z"], ranking: [{ userIds: ["a"], units: 1 }, { userIds: ["b"], units: 1 }] };
      const all = computeEventRewards(input), capped = computeEventRewards({ ...input, rankPoints: false });
      const rp = (r: typeof all) => [...Object.values(r.participationRankPoints), ...[r.placementRewards, r.spectatorRewards].flatMap(x => Object.values(x).map(v => v.rankPoints))].reduce((n, v) => n + v, 0);
      const coins = (r: typeof all) => [r.participationCoins, ...[r.placementRewards, r.spectatorRewards].map(x => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v.coins])))]
        .map(row => Object.fromEntries(Object.entries(row).filter(([, n]) => n > 0)));
      assert.ok(rp(all) > 0, type);
      assert.equal(rp(capped), 0, type);
      assert.deepEqual(coins(capped), coins(all), type);
      assert.deepEqual(capped.places, all.places, type);
    }
  });
});
