import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { buildEventScoringSummary } from "./event-scoring-summary";

const payout = { participationCoins: 10, participationRankPoints: 0, placements: [{ place: 1, coins: 50, rankPoints: 5 }], seriesFinal: null };

describe("buildEventScoringSummary", () => {
  test("Eventpunkte je Stat und Platz, ohne Sieger-Stat und 0-Werte", () => {
    const s = buildEventScoringSummary(
      { participationPoints: 0, stats: [{ field: "Kills", pointsPer: 2 }, { field: "Tode", pointsPer: 0 }, { field: "Sieg", pointsPer: 5 }], winnerStatKeys: ["Sieg"], placementPoints: { "2": 3, "1": 5, "3": 0 } },
      null, payout, true,
    );
    assert.deepEqual(s.eventStats, [{ label: "Kills", value: 2 }]);
    assert.deepEqual(s.roundPlacement, [{ label: "1. Platz", value: 5 }, { label: "2. Platz", value: 3 }]);
    assert.equal(s.table, null);
    assert.deepEqual(s.rewards, [
      { label: "Teilnahme", coins: 10, rankPoints: 0 },
      { label: "1. Platz", coins: 50, rankPoints: 5 },
    ]);
  });

  test("Sieger-Stat entscheidet: keine Eventpunkte", () => {
    const s = buildEventScoringSummary({ participationPoints: 0, stats: [{ field: "Kills", pointsPer: 2 }] }, null, payout, false);
    assert.deepEqual(s.eventStats, []);
  });

  test("Tabellenpunkte der Reihe", () => {
    const cfg = {
      participationPoints: 1, spectatorParticipationPoints: 0.5,
      stats: [{ field: "Sieg", pointsPer: 3 }, { field: "MVP", pointsPer: 1 }, { field: "Tore", pointsPer: 0.5 }],
      winnerStatKeys: ["Sieg"], mvpStatField: "MVP",
      eventPlacementPoints: [{ place: 2, points: 2 }, { place: 1, points: 4 }],
      dominionBonus: { enabled: true, triggerStats: ["Sieg"], threshold: 3, coins: 0, seriesPoints: 2 },
    };
    const s = buildEventScoringSummary(cfg, cfg, { participationCoins: 0, participationRankPoints: 0, placements: [], seriesFinal: null }, true);
    assert.deepEqual(s.table, [
      { label: "Teilnahme", value: 1 }, { label: "Zuschauen", value: 0.5 },
      { label: "1. Platz", value: 4 }, { label: "2. Platz", value: 2 },
      { label: "Event-Sieg", value: 3 }, { label: "MVP", value: 1 }, { label: "je Tore", value: 0.5 },
      { label: "Serie: 3× in Folge", value: 2 },
    ]);
  });
});
