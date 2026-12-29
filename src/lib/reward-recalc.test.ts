import { test } from "node:test";
import assert from "node:assert/strict";
import { bookedEventRankPoints, ledgerTotals, type RecalcCompletion } from "./reward-recalc";

test("Gebuchte Rang-Punkte: Ledger plus Reihen-Übertragung", () => {
  const cd: RecalcCompletion = {
    rewardLedger: {
      participationCoins: { a: 10, b: 10, c: 10 },
      placementRewards: { a: { coins: 500, rankPoints: 100 }, b: { coins: 300, rankPoints: 50 } },
    },
    seriesContrib: { transferredParticipationPoints: { a: 5, b: 5, c: 5 } },
  };
  assert.deepEqual(bookedEventRankPoints(cd, { dominionToRanking: false }), { a: 105, b: 55, c: 5 });
  assert.deepEqual(ledgerTotals(cd), { coins: 830, rankPoints: 150, users: 3 });
});

test("Neues Ledger (Version 2): Umfragesieger und Abstimmen zählen mit", () => {
  const cd: RecalcCompletion = {
    rewardLedger: {
      version: 2,
      participationRankPoints: { a: 1 },
      pollWinnerRewards: { a: { coins: 25, rankPoints: 3 } },
      voteRewards: { b: { coins: 0, rankPoints: 1 } },
    },
  };
  assert.deepEqual(bookedEventRankPoints(cd, { dominionToRanking: false }), { a: 4, b: 1 });
});

test("Dominion-Rang-Punkte zählen nur bei Übertragung auf die Rangliste", () => {
  const cd: RecalcCompletion = { rewardLedger: {}, dominionChanges: { a: { seriesPoints: 4, coins: 0, bonusAwarded: true }, b: { seriesPoints: 4, bonusAwarded: false } } };
  // b hatte nur eine Streak-Änderung ohne Bonus → nichts gebucht
  assert.deepEqual(bookedEventRankPoints(cd, { dominionToRanking: true }), { a: 4 });
  assert.deepEqual(bookedEventRankPoints(cd, { dominionToRanking: false }), {});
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
