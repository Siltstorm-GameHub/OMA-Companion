import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { eventPollRewards, eventPayout } from "./placement-rewards";

describe("Auszahlung je Event (feste Regeln)", () => {
  test("Turnier: 20 fürs Mitmachen, 150/100/50 und 10…1 Rang-Punkte — auch in Reihen", () => {
    const alt = JSON.stringify({ placements: [{ place: 1, coins: 1000, rankPoints: 3 }] });
    for (const seriesId of [null, "s1"]) {
      const p = eventPayout({
        seriesId, placementRewardsJson: alt, category: "competitive", type: "tournament",
        series: { seriesStatConfig: JSON.stringify({ participationCoins: 10, eventPlacementCoins: [{ place: 1, coins: 100 }] }), placementRewardsJson: alt },
      });
      assert.equal(p.participationCoins, 20);
      assert.equal(p.participationRankPoints, 0);
      assert.deepEqual(p.placements.slice(0, 4), [
        { place: 1, coins: 150, rankPoints: 10 }, { place: 2, coins: 100, rankPoints: 9 },
        { place: 3, coins: 50, rankPoints: 8 }, { place: 4, coins: 0, rankPoints: 7 },
      ]);
      assert.equal(p.placements.length, 10);
      assert.equal(p.seriesFinal, null);
    }
  });

  test("Ohne Sieger und Training: 1 Rang-Punkt fürs Mitmachen, keine Platzierung", () => {
    const fun = eventPayout({ seriesId: null, placementRewardsJson: null, category: "fun", type: "community" });
    assert.equal(fun.participationRankPoints, 1);
    assert.deepEqual(fun.placements, []);
    const team = eventPayout({ seriesId: null, placementRewardsJson: null, category: "competitive", type: "tournament", squadId: "t1" });
    assert.equal(team.participationRankPoints, 1); // Team-Events sind Training
    assert.deepEqual(team.placements, []);
  });

  test("Turnier-Reihe: Saisonbonus ohne Verdopplung, Spieleabend-Reihe ohne", () => {
    const json = JSON.stringify({ seasonBonus: [{ place: 1, coins: 300, rankPoints: 8 }] });
    const t = eventPayout({ seriesId: "s1", placementRewardsJson: null, category: "competitive", type: "tournament", series: { placementRewardsJson: json } });
    assert.deepEqual(t.seriesFinal, [{ place: 1, coins: 300, rankPoints: 8 }]);
    const f = eventPayout({ seriesId: "s1", placementRewardsJson: null, category: "fun", type: "tournament", series: { placementRewardsJson: json } });
    assert.equal(f.seriesFinal, null);
  });
  test("Special-Reihe: alles ×2, Saisonbonus als seriesFinal", () => {
    const json = JSON.stringify({ special: { podiumCoins: [200, 100, 50] }, seasonBonus: [{ place: 1, coins: 500, rankPoints: 5 }] });
    const p = eventPayout({ seriesId: "s1", placementRewardsJson: null, category: "special", type: "tournament", series: { placementRewardsJson: json } });
    assert.equal(p.participationCoins, 40);
    assert.deepEqual(p.placements[0], { place: 1, coins: 400, rankPoints: 20 });
    assert.deepEqual(p.seriesFinal, [{ place: 1, coins: 1000, rankPoints: 10 }]);
  });
});

test("Umfragesieger: Wert des Termins zählt, Änderungen an der Reihe wirken nicht auf ältere Termine", () => {
  const json = JSON.stringify({ pollWinner: { coins: 0, rankPoints: 0 } });
  const ev = { seriesId: "s1", category: "competitive", type: "tournament", series: { category: "competitive", placementRewardsJson: json } };
  assert.deepEqual(eventPollRewards({ ...ev, placementRewardsJson: null }).winner, { coins: 50, rankPoints: 3 });
  assert.deepEqual(eventPollRewards({ ...ev, placementRewardsJson: json }).winner, { coins: 0, rankPoints: 0 });
});
