import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  CAPTAIN_REWARD_LIMITS, TEAM_EVENT_REWARD_LIMITS, capCaptainRewardFields, capPlacements, minRewardLimits, withTeamLimits,
} from "./captain-reward-limits";

describe("Team-Events: Belohnungsgrenzen", () => {
  test("ohne Team-Bindung bleiben die Grenzen unverändert (auch null = Mod)", () => {
    assert.equal(withTeamLimits(null, false), null);
    assert.equal(withTeamLimits(CAPTAIN_REWARD_LIMITS, false), CAPTAIN_REWARD_LIMITS);
  });

  test("Mods bekommen bei Team-Events die Team-Grenzen", () => {
    assert.deepEqual(withTeamLimits(null, true), TEAM_EVENT_REWARD_LIMITS);
  });

  test("Mitglieder: jeweils die strengere Grenze", () => {
    const L = withTeamLimits(CAPTAIN_REWARD_LIMITS, true)!;
    assert.equal(L.participationCoins, 10);
    assert.equal(L.participationRankPts, 0);
    assert.deepEqual(L.placementCoins, [0, 0, 0]);
    assert.deepEqual(L.placementRankPoints, [0, 0, 0]);
    assert.equal(L.placementCoinsOther, 0);
    assert.equal(L.goalRewardCoins, 0);
  });

  test("minRewardLimits nimmt je Platz das Minimum, fehlende Plätze über placementCoinsOther", () => {
    const a = { ...CAPTAIN_REWARD_LIMITS, placementCoins: [500], placementCoinsOther: 50, placementRankPoints: [3] };
    const b = { ...CAPTAIN_REWARD_LIMITS, placementCoins: [100, 80], placementCoinsOther: 70, placementRankPoints: [5, 2] };
    const m = minRewardLimits(a, b);
    assert.deepEqual(m.placementCoins, [100, 50]);
    assert.deepEqual(m.placementRankPoints, [3, 0]);
    assert.equal(m.placementCoinsOther, 50);
  });

  test("keine Siegerbelohnungen, höchstens 10 Münzen fürs Mitmachen", () => {
    const out = capCaptainRewardFields({
      placementRewardsJson: { participationCoins: 50, participationRankPts: 2, placements: [{ place: 1, coins: 500, rankPoints: 3 }] },
      spectatorRewardJson: { coins: 30, rankPoints: 1 },
    }, TEAM_EVENT_REWARD_LIMITS);
    assert.deepEqual(out.placementRewardsJson, { participationCoins: 10, participationRankPts: 0, placements: [{ place: 1, coins: 0, rankPoints: 0 }] });
    assert.deepEqual(out.spectatorRewardJson, { coins: 10, rankPoints: 0 });
    assert.deepEqual(capPlacements([{ place: 4, coins: 20, rankPoints: 1 }], TEAM_EVENT_REWARD_LIMITS), [{ place: 4, coins: 0, rankPoints: 0 }]);
  });
});
