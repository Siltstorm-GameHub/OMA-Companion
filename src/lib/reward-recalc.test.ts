import { test } from "node:test";
import assert from "node:assert/strict";
import { bookedEventRankPoints, diffMaps, recalcEvent, unassignedRest, type RecalcCompletion } from "./reward-recalc";

test("Turnier: alte Rang-Punkte (Ledger + Reihen-Übertragung) gegen 10…1", () => {
  const cd: RecalcCompletion = {
    finalRanking: ["a", "b", "c"],
    rewardLedger: {
      participationCoins: { a: 10, b: 10, c: 10 },
      participationRankPoints: {},
      placementRewards: { a: { coins: 500, rankPoints: 100 }, b: { coins: 300, rankPoints: 50 } },
    },
    seriesContrib: { transferredParticipationPoints: { a: 5, b: 5, c: 5 } },
  };
  const old = bookedEventRankPoints(cd, { dominionToRanking: false });
  assert.deepEqual(old, { a: 105, b: 55, c: 5 });
  const res = recalcEvent(cd, { type: "turnier", hasWinner: true, playerIds: ["a", "b", "c"], noShowIds: [] });
  assert.deepEqual(res.rankPoints, { a: 10, b: 9, c: 8 });
  assert.deepEqual(diffMaps(old, res.rankPoints), { a: -95, b: -46, c: 3 });
  // Münzen im Ledger bleiben, Rang-Punkte neu
  assert.deepEqual(res.ledger.placementRewards?.a, { coins: 500, rankPoints: 10 });
  assert.deepEqual(res.ledger.placementRewards?.c, { coins: 0, rankPoints: 8 });
  assert.equal(res.ledger.version, 2);
});

test("Nach der Neuberechnung ist die Differenz 0 (idempotent)", () => {
  const cd: RecalcCompletion = {
    finalRankingGroups: [["a"], ["b", "c"]],
    rewardLedger: { participationCoins: { a: 20, b: 20, c: 20 }, placementRewards: {} },
    eventPollRewards: [{ pollId: "p", winnerIds: ["c"], voterIds: ["a", "b"], winnerCoins: 25, winnerRankPoints: 0 }],
  };
  const input = { type: "turnier" as const, hasWinner: true, playerIds: ["a", "b", "c"], noShowIds: [] };
  const first = recalcEvent(cd, input);
  assert.deepEqual(first.rankPoints, { a: 10, b: 9, c: 12 }); // c: Platz 2 geteilt (9) + Umfrage-Sieger 3
  const after = { ...cd, rewardLedger: first.ledger, seriesContrib: null };
  const old = bookedEventRankPoints(after, { dominionToRanking: false });
  assert.deepEqual(diffMaps(old, recalcEvent(after, input).rankPoints), {});
  // alte Umfrage-Münzen bleiben im Ledger
  assert.equal(first.ledger.pollWinnerRewards?.c.coins, 25);
});

test("Spieleabend ohne Sieger: 1 RP fürs Mitmachen, Ausgeschlossene und No-Shows nicht", () => {
  const cd: RecalcCompletion = {
    excludedUserIds: ["x"],
    rewardLedger: { participationCoins: { a: 20, b: 20 } },
  };
  const res = recalcEvent(cd, { type: "spieleabend", hasWinner: false, playerIds: ["a", "b", "x", "n"], noShowIds: ["n"] });
  assert.deepEqual(res.rankPoints, { a: 1, b: 1 });
});

test("Team-Modus: jeder gemeldete Spieler bekommt den Platz seines Teams", () => {
  const cd: RecalcCompletion = { finalRanking: ["t1", "t2"], rewardLedger: {} };
  const res = recalcEvent(cd, {
    type: "turnier", hasWinner: true, playerIds: ["a", "b", "c", "d"], noShowIds: [],
    teamLineups: new Map([["t1", ["a", "b"]], ["t2", ["c", "d"]]]),
  });
  assert.deepEqual(res.rankPoints, { a: 10, b: 10, c: 9, d: 9 });
});

test("Dominion-Rang-Punkte zählen nur bei Übertragung auf die Rangliste", () => {
  const cd: RecalcCompletion = { rewardLedger: {}, dominionChanges: { a: { seriesPoints: 4, coins: 0, bonusAwarded: true }, b: { seriesPoints: 4, bonusAwarded: false } } };
  // b hatte nur eine Streak-Änderung ohne Bonus → nichts gebucht
  assert.deepEqual(bookedEventRankPoints(cd, { dominionToRanking: true }), { a: 4 });
  assert.deepEqual(bookedEventRankPoints(cd, { dominionToRanking: false }), {});
});

test("Nicht zuzuordnender Rest", () => {
  assert.deepEqual(unassignedRest({ a: 50, b: 10, c: 0 }, { a: 30, b: 10, c: 5 }), { a: 20, c: -5 });
});

test("Alt-Umfragen: Abstimm-Tabellenpunkte zählen nur bei Übertragung", () => {
  const cd: RecalcCompletion = {
    rewardLedger: {},
    pollParticipationSeriesReward: [{ userId: "a", points: 2 }],
    eventPollRewards: [{ winnerIds: ["b"], winnerRankPoints: 3 }],
    pollResults: [{ winnerIds: ["c"], rankPoints: 1 }],
  };
  assert.deepEqual(bookedEventRankPoints(cd, { dominionToRanking: false }), { c: 1 });
  assert.deepEqual(bookedEventRankPoints({ ...cd, frozenStatConfig: { transferToGlobalRanking: true } }, { dominionToRanking: false }), { a: 2, b: 3, c: 1 });
});
