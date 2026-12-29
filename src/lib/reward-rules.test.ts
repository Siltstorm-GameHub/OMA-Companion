import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  BLOCKS_MONTH_PARTICIPATION_COINS, blocksMonthPlaceReward,
  computeEventRewards, normalizeSeasonBonus, normalizeSpecialRewards, parseSpecialRewards, placementRankPoints,
  placesFromGroups, pollWinnerRewardFor, rewardEventTypeOf, seriesCompletionRewards, voteRewardFor, rewardEventTypeOfEvent,
} from "./reward-rules";

const g = (...ids: string[]) => ({ userIds: ids, units: ids.length });

describe("Eventtyp", () => {
  test("aus der Kategorie, Team-Events immer Training", () => {
    assert.equal(rewardEventTypeOf({ category: "competitive" }), "turnier");
    assert.equal(rewardEventTypeOf({ category: "fun" }), "spieleabend");
    assert.equal(rewardEventTypeOf({ category: "casual" }), "spieleabend");
    assert.equal(rewardEventTypeOf({ category: "training" }), "training");
    assert.equal(rewardEventTypeOf({ category: "special" }), "special");
    assert.equal(rewardEventTypeOf({ category: "competitive", teamBound: true }), "training");
  });
});

describe("Plätze", () => {
  test("10 bis 1 Rang-Punkte, ab Platz 11 nichts", () => {
    assert.equal(placementRankPoints(1), 10);
    assert.equal(placementRankPoints(10), 1);
    assert.equal(placementRankPoints(11), 0);
    assert.equal(placementRankPoints(0), 0);
  });
  test("geteilte Plätze: beide den besseren Platz, danach wird nachgerückt", () => {
    const p = placesFromGroups([g("a"), g("b"), g("c", "d"), g("e")]);
    assert.deepEqual([...p], [["a", 1], ["b", 2], ["c", 3], ["d", 3], ["e", 5]]);
  });
  test("Team-Modus: ein Team zählt als ein Platz", () => {
    const p = placesFromGroups([{ userIds: ["a1", "a2", "a3"], units: 1 }, { userIds: ["b1", "b2"], units: 1 }]);
    assert.equal(p.get("a3"), 1);
    assert.equal(p.get("b1"), 2);
  });
});

describe("Event-Belohnungen", () => {
  test("Turnier: Teilnahme, Podium-Münzen, Rang-Punkte 10…1", () => {
    const r = computeEventRewards({
      type: "turnier", hasWinner: false, players: ["a", "b", "c", "d"], spectators: ["s"],
      ranking: [g("a"), g("b"), g("c"), g("d")],
    });
    assert.equal(r.participationCoins.a, 20);
    assert.deepEqual(r.participationRankPoints, {}, "Turnier hat immer Sieger → kein Teilnahme-Rang-Punkt");
    assert.deepEqual(r.placementRewards.a, { coins: 150, rankPoints: 10 });
    assert.deepEqual(r.placementRewards.c, { coins: 50, rankPoints: 8 });
    assert.deepEqual(r.placementRewards.d, { coins: 0, rankPoints: 7 });
    assert.deepEqual(r.spectatorRewards, {}, "Zuschauer nur bei Specials");
  });
  test("Spieleabend ohne Sieger: 20 Münzen + 1 Rang-Punkt, keine Platzierung", () => {
    const r = computeEventRewards({ type: "spieleabend", hasWinner: false, players: ["a", "b"], spectators: [], ranking: [g("a")] });
    assert.deepEqual(r.participationRankPoints, { a: 1, b: 1 });
    assert.deepEqual(r.placementRewards, {});
  });
  test("Spieleabend mit Sieger: wie Training, nur 1 Rang-Punkt fürs Mitmachen", () => {
    const r = computeEventRewards({ type: "spieleabend", hasWinner: true, players: ["a", "b"], spectators: [], ranking: [g("a"), g("b")] });
    assert.deepEqual(r.participationCoins, { a: 20, b: 20 });
    assert.deepEqual(r.participationRankPoints, { a: 1, b: 1 });
    assert.deepEqual(r.placementRewards, {});
    assert.equal(r.places.a, 1, "Sieger wird trotzdem angezeigt");
  });
  test("Training mit Sieger: nur 1 Rang-Punkt fürs Mitmachen", () => {
    const r = computeEventRewards({ type: "training", hasWinner: true, players: ["a", "b"], spectators: [], ranking: [g("a"), g("b")] });
    assert.deepEqual(r.participationRankPoints, { a: 1, b: 1 });
    assert.deepEqual(r.placementRewards, {});
    assert.equal(r.places.a, 1);
  });
  test("Ausgeschlossene bleiben im Ranking, bekommen aber nichts", () => {
    const r = computeEventRewards({
      type: "turnier", hasWinner: true, players: ["b"], spectators: [],
      ranking: [g("a"), g("b")], ineligible: new Set(["a"]),
    });
    assert.equal(r.placementRewards.a, undefined);
    assert.deepEqual(r.placementRewards.b, { coins: 100, rankPoints: 9 });
  });
  test("Special: alles ×2 — Zuschauer 40 Münzen + 2 RP, eingestellte Podium-Münzen ×2", () => {
    const special = normalizeSpecialRewards({ podiumCoins: [300, 0, 10] });
    const r = computeEventRewards({
      type: "special", hasWinner: true, players: ["a", "b"], spectators: ["s", "a"],
      ranking: [g("a"), g("b")], special,
    });
    assert.deepEqual(r.spectatorRewards, { s: { coins: 40, rankPoints: 2 } }, "Zuschauer: Münzen und Rang-Punkt fürs Mitmachen, auch mit Sieger");
    assert.deepEqual(r.participationCoins, { a: 40, b: 40 });
    assert.deepEqual(r.participationRankPoints, {}, "Spieler mit Sieger: kein Rang-Punkt fürs Mitmachen");
    assert.deepEqual(r.placementRewards.a, { coins: 600, rankPoints: 20 });
    assert.deepEqual(r.placementRewards.b, { coins: 0, rankPoints: 18 });
  });
  test("Special ohne Sieger: 40 Münzen + 2 Rang-Punkte fürs Mitmachen", () => {
    const r = computeEventRewards({ type: "special", hasWinner: false, players: ["a"], spectators: ["s"], ranking: [] });
    assert.deepEqual(r.participationCoins, { a: 40 });
    assert.deepEqual(r.participationRankPoints, { a: 2 });
    assert.deepEqual(r.spectatorRewards, { s: { coins: 40, rankPoints: 2 } });
  });
});

describe("Umfragen", () => {
  test("Sieger nach Eventtyp", () => {
    assert.deepEqual(pollWinnerRewardFor("turnier", true), { coins: 50, rankPoints: 3 });
    assert.deepEqual(pollWinnerRewardFor("spieleabend", true), { coins: 0, rankPoints: 0 }, "Spieleabend: Umfrage-Sieger ohne Belohnung");
    assert.deepEqual(pollWinnerRewardFor("spieleabend", false), { coins: 0, rankPoints: 0 });
    assert.deepEqual(pollWinnerRewardFor("training", true), { coins: 0, rankPoints: 0 });
    assert.deepEqual(pollWinnerRewardFor("special", true), { coins: 0, rankPoints: 0 }, "Special ohne Freigabe der Umfrage-Belohnung");
    const special = normalizeSpecialRewards({ polls: { enabled: true, winnerCoins: 999, winnerRankPoints: 9, voteRankPoints: 5 } });
    assert.deepEqual(pollWinnerRewardFor("special", false, special), { coins: 300, rankPoints: 10 }, "auf die Grenzen gekappt, dann ×2");
    assert.deepEqual(voteRewardFor("special", special), { coins: 20, rankPoints: 4 });
  });
  test("Abstimmen: immer 10 Münzen", () => {
    assert.deepEqual(voteRewardFor("training"), { coins: 10, rankPoints: 0 });
  });
});

describe("Einstellungen", () => {
  test("kaputtes JSON → Standardwerte", () => {
    assert.deepEqual(parseSpecialRewards("{kaputt").podiumCoins, [150, 100, 50]);
  });
  test("Saisonbonus: drei Plätze, nie negativ", () => {
    assert.deepEqual(normalizeSeasonBonus([{ coins: -5, rankPoints: 3 }]), [
      { place: 1, coins: 0, rankPoints: 3 }, { place: 2, coins: 0, rankPoints: 0 }, { place: 3, coins: 0, rankPoints: 0 },
    ]);
  });
});

test("OMA Blocks: Monatsabschluss fest", () => {
  assert.deepEqual(blocksMonthPlaceReward(1), { coins: 150, rankPoints: 10 });
  assert.deepEqual(blocksMonthPlaceReward(3), { coins: 50, rankPoints: 8 });
  assert.deepEqual(blocksMonthPlaceReward(4), { coins: 0, rankPoints: 7 });
  assert.deepEqual(blocksMonthPlaceReward(10), { coins: 0, rankPoints: 1 });
  assert.deepEqual(blocksMonthPlaceReward(11), { coins: 0, rankPoints: 0 });
  assert.equal(BLOCKS_MONTH_PARTICIPATION_COINS, 20);
});

describe("Eventtyp eines Reihen-Termins", () => {
  test("Reihe gibt den Eventtyp vor, auch wenn der Termin noch einen alten hat", () => {
    assert.equal(rewardEventTypeOfEvent({ category: "fun", series: { category: "special" } }), "special");
    assert.equal(rewardEventTypeOfEvent({ category: "special", series: null }), "special");
    assert.equal(rewardEventTypeOfEvent({ category: "competitive", series: { category: null } }), "turnier");
    assert.equal(rewardEventTypeOfEvent({ category: "special", series: { category: "special", squadId: "t1" } }), "training");
  });
});

describe("Saisonabschluss", () => {
  test("Übersicht und Auszahlung: eingestellter Saisonbonus, keine alten Standardwerte", () => {
    const json = JSON.stringify({ seasonBonus: [{ place: 1, coins: 500, rankPoints: 10 }], pollWinner: { coins: 0, rankPoints: 0 } });
    assert.deepEqual(seriesCompletionRewards({ category: "competitive", placementRewardsJson: json }), {
      placements: [{ place: 1, coins: 500, rankPoints: 10 }], pollWinner: { coins: 0, rankPoints: 0 },
    });
    assert.deepEqual(seriesCompletionRewards({ category: "competitive", placementRewardsJson: null }), {
      placements: [], pollWinner: { coins: 50, rankPoints: 3 },
    });
    assert.equal(seriesCompletionRewards({ category: "special", placementRewardsJson: json }).placements[0].rankPoints, 20, "Special ×2");
    assert.deepEqual(seriesCompletionRewards({ category: "competitive", squadId: "t", placementRewardsJson: json }).placements, [], "Team-Reihe: Training");
  });
});
