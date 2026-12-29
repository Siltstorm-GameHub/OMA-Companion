import { describe, test } from "node:test";
import assert from "node:assert/strict";
import type { StatConfig } from "@/lib/series-event-points";
import {
  buildSeriesStats, eventHighlights, eventMoments, eventPersonal, eventRanking, eventSteps, eventTiles, leadChanges, seriesHighlights, seriesMoments, seriesPersonal, seriesTiles, termWinners,
  type SeriesStatsEvent, type StatsEvent, type StatsMatch,
} from "./share-stats";
import { journeyState, RACE_INTRO, raceSeconds, raceState, raceStepSeconds } from "./series-race";

const at = new Date("2026-10-01T18:00:00Z");
const match = (m: Partial<StatsMatch>): StatsMatch => ({
  id: "m", round: 1, position: 1, player1Id: null, player2Id: null, winnerId: null, score1: null, score2: null, playedAt: at, walkover: false, entries: [], ...m,
});
const event = (e: Partial<StatsEvent>): StatsEvent => ({
  type: "tournament", format: "single_elimination", seriesId: null, statFields: null, statConfigJson: null, seriesEventConfigJson: null,
  completionData: JSON.stringify({ gamePhaseComplete: true }), finalRankingJson: null, seriesStatConfig: null,
  registrations: ["a", "b", "c", "d"].map(userId => ({ userId, role: "player", teamEntryId: null })), matches: [], ...e,
});
const value = (list: { label: string; value: string }[], label: string) => list.find(x => x.label === label)?.value;

describe("Event: Duelle", () => {
  const ev = event({
    finalRankingJson: '["a","b","c","d"]',
    completionData: JSON.stringify({ gamePhaseComplete: true, mvpUserId: "b", finalRankingGroups: [["a"], ["b"], ["c", "d"]] }),
    matches: [
      match({ player1Id: "a", player2Id: "c", winnerId: "a", score1: 3, score2: 0 }),
      match({ player1Id: "d", player2Id: "b", winnerId: "b", score1: 1, score2: 2 }),
      match({ round: 2, player1Id: "a", player2Id: "b", winnerId: "a", score1: 2, score2: 1 }),
      match({ player1Id: "a", winnerId: "a" }), // Freilos
    ],
  });

  test("Rangliste mit geteiltem Platz und Siegen", () => {
    assert.deepEqual(eventRanking(ev).map(r => [r.id, r.place, r.value]), [["a", 1, "2 Siege"], ["b", 2, "1 Sieg"], ["c", 3, "0 Siege"], ["d", 3, "0 Siege"]]);
  });
  test("Zahlen ohne Freilose", () => {
    const t = eventTiles(ev);
    assert.equal(value(t, "Matches gespielt"), "3");
    assert.equal(value(t, "Punkte in allen Matches"), "9");
    assert.equal(value(t, "Punkte pro Match"), "3");
  });
  test("Bestwerte: Ergebnis aus Sicht des Siegers", () => {
    const h = eventHighlights(ev);
    assert.deepEqual(h[0], { label: "MVP", ids: ["b"], value: "" });
    assert.equal(value(h, "Deutlichster Sieg"), "3:0");
    assert.deepEqual(h.find(x => x.label === "Meiste Punkte"), { label: "Meiste Punkte", ids: ["a"], value: "5" });
  });
  test("eigene Bilanz", () => {
    const p = eventPersonal(ev, "b")!;
    assert.equal(p.place, 2);
    assert.equal(value(p.tiles, "Sieg"), "1");
    assert.equal(value(p.tiles, "Niederlage"), "1");
    assert.equal(value(p.tiles, "Punkte geholt"), "3");
    assert.equal(eventPersonal(ev, "fremd"), null);
  });
});

describe("Event: Statistiken", () => {
  const e = (userId: string, s: Record<string, number>) => ({ userId, statsJson: JSON.stringify(s) });
  const matches = [
    match({ entries: [e("a", { Kills: 10, Tode: 9, "Quote %": 50 }), e("b", { Kills: 4, Tode: 1, "Quote %": 80 })] }),
    match({ entries: [e("a", { Kills: 2, Tode: 9, "Quote %": 60 }), e("b", { Kills: 9, Tode: 1, "Quote %": 40 })] }),
    match({ playedAt: null, entries: [e("a", {})] }),
  ];
  const ev = event({
    format: "coop_stats", statFields: '["Kills","Tode","Quote %"]', finalRankingJson: '["b","a"]', matches,
    statConfigJson: JSON.stringify({ stats: [{ field: "Kills", pointsPer: 2 }, { field: "Tode", pointsPer: -1 }] }),
  });

  test("Eventpunkte in der Rangliste", () => {
    assert.deepEqual(eventRanking(ev).map(r => r.value), ["24 Pkt.", "6 Pkt."]);
  });
  test("Quoten werden nicht summiert, Minuspunkte sind kein Bestwert", () => {
    assert.equal(value(eventTiles(ev), "Kills insgesamt"), "25");
    assert.equal(value(eventTiles(ev), "Quote % insgesamt"), undefined);
    const h = eventHighlights(ev);
    assert.deepEqual(h.find(x => x.label === "Bestwert: Kills"), { label: "Bestwert: Kills", ids: ["b"], value: "13" });
    assert.equal(value(h, "Bestwert: Quote %"), "80");
    assert.equal(value(h, "Bestwert: Tode"), undefined);
    assert.deepEqual(h.find(x => x.label === "Kills in einem Match")?.ids, ["a"]);
  });
  test("Verlauf: Eventpunkte nach jedem Match, am Ende die Endplatzierung", () => {
    const v = eventSteps(ev)!;
    assert.equal(v.unit, "Punkte");
    assert.deepEqual(v.steps.map(s => s.rows.map(r => [r.id, r.points, r.rank])), [[["a", 11, 1], ["b", 7, 2]], [["b", 24, 1], ["a", 6, 2]]]);
    // Von Hand geänderte Endplatzierung gilt im letzten Stand
    const hand = eventSteps({ ...ev, finalRankingJson: '["a","b"]' })!;
    assert.deepEqual(hand.steps[1].rows.map(r => [r.id, r.rank]), [["a", 1], ["b", 2]]);
  });
  test("Verlauf bei Durchschnittswerten: niedriger Ø vorn", () => {
    const low = { ...ev, format: "avg_stats", statFields: '["Tode"]', statConfigJson: null, completionData: JSON.stringify({ gamePhaseComplete: true, avgDirection: "low" }) };
    const v = eventSteps(low)!;
    assert.equal(v.steps[0].rows[0].id, v.low ? "b" : "a");
  });
  test("kein Verlauf bei nur einem Match und bei K.O.", () => {
    assert.equal(eventSteps({ ...ev, matches: matches.slice(0, 1) }), null);
    assert.equal(eventSteps(event({ finalRankingJson: '["a","b"]', matches: [match({ player1Id: "a", player2Id: "b", winnerId: "a" }), match({ round: 2, player1Id: "a", player2Id: "c", winnerId: "a" })] })), null);
  });
  test("eigene Höhepunkte", () => {
    const m = eventMoments(ev, "b");
    assert.deepEqual(m.find(x => x.label === "Größter Sprung"), { label: "Größter Sprung", value: "+1 Platz", detail: "bei Match 2" });
    assert.equal(value(m, "An der Spitze"), "1 von 2 Mal");
    assert.equal(value(eventMoments(ev, "a"), "Kills in einem Match"), "10");
    assert.deepEqual(eventMoments(ev, "fremd"), []);
  });
  test("Ausgeschlossene tauchen nicht auf, „Fand nicht statt“ hat keine Statistik", () => {
    const out = { ...ev, completionData: JSON.stringify({ gamePhaseComplete: true, excludedUserIds: ["b"] }) };
    assert.deepEqual(eventRanking(out).map(r => [r.id, r.place]), [["a", 1]]);
    assert.deepEqual(eventHighlights(out).find(x => x.label === "Bestwert: Kills")?.ids, ["a"]);
    assert.deepEqual(eventTiles({ ...ev, completionData: JSON.stringify({ notHeld: true }) }), []);
  });
  test("Durchschnittswerte zeigen den Ø", () => {
    const avg = { ...ev, format: "avg_stats", statFields: '["Kills"]', statConfigJson: null };
    assert.equal(eventRanking(avg)[0].value, "Ø 6,5");
    assert.equal(value(eventHighlights(avg), "Bester Schnitt: Kills"), "Ø 6,5");
  });
});

test("Liga: Tabelle nach jedem Spieltag", () => {
  const liga = event({
    format: "round_robin", finalRankingJson: '["b","a","c"]',
    matches: [
      match({ round: 1, player1Id: "a", player2Id: "b", winnerId: "a", score1: 1, score2: 0 }),
      match({ round: 2, player1Id: "b", player2Id: "c", winnerId: "b", score1: 5, score2: 0 }),
      match({ round: 3, player1Id: "a", player2Id: "c", score1: 0, score2: 0 }),
    ],
  });
  const v = eventSteps(liga)!;
  assert.deepEqual(v.steps.map(s => s.label), ["Spieltag 1", "Spieltag 2", "Spieltag 3"]);
  assert.deepEqual(v.steps[1].rows.map(r => [r.id, r.points]), [["b", 3], ["a", 3], ["c", 0]]);
  assert.deepEqual(v.steps[2].rows.map(r => [r.id, r.rank]), [["b", 1], ["a", 2], ["c", 3]]);
});

const cfg: StatConfig = { participationPoints: 1, stats: [{ field: "Kills", pointsPer: 1 }] };
const term = (nr: number, kills: Record<string, number>, winner: string, cd: object = {}): SeriesStatsEvent => ({
  id: `t${nr}`, startAt: new Date(at.getTime() + nr * 7 * 86400_000), status: "finished", type: "tournament", finalRankingJson: null,
  completionData: JSON.stringify({ gamePhaseComplete: true, eventWinnerIds: [winner], ...cd }),
  registrations: Object.keys(kills).map(userId => ({ userId, role: "player" })),
  matches: [{ playedAt: at, player1Id: null, player2Id: null, winnerId: null, entries: Object.entries(kills).map(([userId, k]) => ({ userId, statsJson: JSON.stringify({ Kills: k }) })) }],
});

describe("Reihe", () => {
  const events = [
    term(3, { a: 1, b: 2, c: 20 }, "c"), term(1, { a: 10, b: 5, c: 1 }, "a"), term(2, { a: 1, b: 9 }, "b"),
    term(4, {}, "", { notHeld: true, eventWinnerIds: [] }),
  ];
  const s = buildSeriesStats(events, cfg, []);

  test("Stand je gespieltem Termin in zeitlicher Reihenfolge", () => {
    assert.deepEqual(s.steps.map(x => x.eventId), ["t1", "t2", "t3"]);
    assert.deepEqual(s.steps.map(x => x.rows.map(r => r.id)), [["a", "b", "c"], ["b", "a", "c"], ["c", "b", "a"]]);
    assert.equal(leadChanges(s.steps), 2);
  });
  test("Zahlen, Bestwerte, Sieger", () => {
    assert.equal(value(seriesTiles(s), "Termine gespielt"), "3");
    assert.equal(value(seriesTiles(s), "Teilnahmen insgesamt"), "8");
    assert.deepEqual(seriesHighlights(s).find(h => h.label === "Größter Sprung"), { label: "Größter Sprung", ids: ["c"], value: "+2 Plätze" });
    assert.deepEqual(seriesHighlights(s).find(h => h.label === "Bester einzelner Termin"), { label: "Bester einzelner Termin", ids: ["c"], value: "21 Pkt." });
    assert.deepEqual(termWinners(events[0]), ["c"]);
  });
  test("eigene Bilanz", () => {
    const p = seriesPersonal(s, "a")!;
    assert.deepEqual([p.rank, p.ranks], [3, [1, 2, 3]]);
    assert.equal(value(p.tiles, "Bester Platz im Verlauf"), "1.");
  });
  test("eigene Höhepunkte der Saison", () => {
    const m = seriesMoments(s, "c");
    assert.deepEqual(m.find(x => x.label === "Bester Termin"), { label: "Bester Termin", value: "21 Pkt.", detail: "bei Termin 3" });
    assert.equal(value(m, "Größter Sprung"), "+2 Plätze");
    assert.equal(value(m, "Termin gewonnen"), "1 Sieg");
    assert.deepEqual(seriesMoments(s, "fremd"), []);
  });
  test("letzter Stand folgt der gespeicherten Endtabelle und Endplatzierung", () => {
    const end = buildSeriesStats(events, cfg, [], { finalRows: s.final, placements: new Map([["b", 1], ["c", 2], ["a", 3]]) });
    assert.deepEqual(end.steps[2].rows.map(r => r.id), ["b", "c", "a"]);
    assert.deepEqual(end.steps[1], s.steps[1]);
  });
  test("ohne gespielte Termine gibt es nichts", () => {
    const none = buildSeriesStats([], cfg, []);
    assert.deepEqual([none.steps, seriesTiles(none), seriesHighlights(none)], [[], [], []]);
  });
});

describe("Verlaufs-Video", () => {
  const people = ["a", "b", "c", "ich"].map(name => ({ name, avatar: null, me: name === "ich" }));
  const rows = (...order: number[]) => order.map((p, i) => ({ p, points: 10 - i, rank: i + 1 }));
  const data = { people, steps: [{ label: "1", rows: rows(0, 1, 2, 3) }, { label: "2", rows: rows(1, 0, 2, 3) }] };

  test("Start, Wechsel und Endstand", () => {
    assert.deepEqual(raceState(data, 0, 4).items.map(i => i.p), [0, 1, 2, 3]);
    const mid = raceState(data, RACE_INTRO + raceStepSeconds(2) * 0.35, 4);
    assert.ok(mid.moving && mid.items.find(i => i.p === 0)!.slot > 0.4);
    const end = raceState(data, raceSeconds(2), 4);
    assert.deepEqual([end.items.map(i => i.p), end.outro, end.moving], [[1, 0, 2, 3], true, false]);
    assert.deepEqual(end.items.map(i => i.delta), [1, -1, 0, 0]);
  });
  test("die eigene Person bleibt in der letzten Zeile sichtbar", () => {
    const st = raceState(data, 0, 3);
    assert.deepEqual(st.items.map(i => [i.p, i.slot, i.rank]), [[0, 0, 1], [1, 1, 2], [3, 2, 4]]);
  });
  test("geteilte Plätze liegen in eigenen Zeilen", () => {
    const tied = { people, steps: [{ rows: [{ p: 0, points: 5, rank: 1 }, { p: 1, points: 5, rank: 1 }, { p: 2, points: 1, rank: 3 }] }] };
    assert.deepEqual(raceState(tied, 0, 4).items.map(i => [i.slot, i.rank]), [[0, 1], [1, 1], [2, 3]]);
  });
  test("eigener Weg", () => {
    const own = { people, steps: [{ total: 3, rows: rows(0, 1, 2) }, { total: 4, rows: rows(0, 1, 2, 3) }, { total: 4, rows: rows(3, 0, 1, 2) }] };
    assert.equal(journeyState(own, 0)!.rank, null);
    const end = journeyState(own, raceSeconds(3))!;
    assert.deepEqual([end.ranks, end.rank, end.delta, end.total, end.pos, end.outro], [[null, 4, 1], 1, 3, 4, 2, true]);
    assert.equal(journeyState({ people: people.slice(0, 3), steps: [{ total: 3, rows: rows(0, 1, 2) }] }, 0), null);
  });
  test("lange Reihen bleiben kurz", () => {
    assert.ok(raceSeconds(30) < 26);
  });
});
