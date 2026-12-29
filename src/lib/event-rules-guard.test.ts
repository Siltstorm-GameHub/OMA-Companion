import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  applyGoalAllowance, buildPlacementRewardsJson, eventRuleCategory, eventTypeFor, goalAllowance, mayUseCategory, ruleCategory,
  sanitizePollsForRules, sanitizeStatConfigForRules, spectatorModeFor,
} from "./event-rules-guard";

describe("Eventtyp und Kategorie", () => {
  test("Kategorie aus der Eingabe, Team-Events immer Training", () => {
    assert.equal(ruleCategory("competitive", false), "competitive");
    assert.equal(ruleCategory("casual", false), "fun");
    assert.equal(ruleCategory(undefined, false), "fun");
    assert.equal(ruleCategory("special", true), "training");
  });
  test("Special nur für Mods und Admins", () => {
    assert.equal(mayUseCategory("special", "user"), false);
    assert.equal(mayUseCategory("special", "moderator"), true);
    assert.equal(mayUseCategory("competitive", "user"), true);
  });
  test("Turnier immer mit Sieger, Zuschauer nur bei Special", () => {
    assert.equal(eventTypeFor("competitive", "community"), "tournament");
    assert.equal(eventTypeFor("fun", "tournament"), "tournament");
    assert.equal(eventTypeFor("training", undefined), "community");
    assert.equal(spectatorModeFor("competitive", true), false);
    assert.equal(spectatorModeFor("special", true), true);
  });
});

describe("Umfragen", () => {
  test("höchstens 3, Münzbeträge auf 0, Tabellenpunkte bleiben, Eingabeform bleibt", () => {
    const polls = [1, 2, 3, 4].map(i => ({ label: `U${i}`, participationCoins: 99, winnerCoins: 99, winnerRankPoints: 9, participationSeriesPoints: 2 }));
    const out = sanitizePollsForRules(polls) as Record<string, unknown>[];
    assert.equal(out.length, 3);
    assert.deepEqual(out[0], { label: "U1", participationCoins: 0, winnerCoins: 0, winnerRankPoints: 9, participationSeriesPoints: 2 });
    assert.equal(typeof sanitizePollsForRules(JSON.stringify(polls)), "string");
  });
});

describe("Special-Werte", () => {
  test("Mods: nur Umfrage-Belohnungen; Admins: auch Podium-Münzen und Saisonbonus", () => {
    const input = { podiumCoins: [500, 0, 0], polls: { enabled: true, winnerCoins: 80, winnerRankPoints: 4, voteRankPoints: 1 }, seasonBonus: [{ coins: 100, rankPoints: 5 }] };
    const mod = JSON.parse(buildPlacementRewardsJson({ category: "special", role: "moderator", input, currentJson: null, isSeries: true })!);
    assert.deepEqual(mod.special.podiumCoins, [150, 100, 50]);
    assert.equal(mod.special.polls.winnerCoins, 80);
    assert.equal(mod.seasonBonus[0].coins, 0);
    const admin = JSON.parse(buildPlacementRewardsJson({ category: "special", role: "admin", input, currentJson: null, isSeries: true })!);
    assert.deepEqual(admin.special.podiumCoins, [500, 0, 0]);
    assert.deepEqual(admin.seasonBonus[0], { place: 1, coins: 100, rankPoints: 5 });
  });
  test("Turnier-Reihen: optionaler Saisonbonus, nur Admins", () => {
    const input = { podiumCoins: [500, 0, 0], seasonBonus: [{ coins: 300, rankPoints: 8 }] };
    const admin = JSON.parse(buildPlacementRewardsJson({ category: "competitive", role: "admin", input, currentJson: null, isSeries: true })!);
    assert.deepEqual(admin, { seasonBonus: [{ place: 1, coins: 300, rankPoints: 8 }, { place: 2, coins: 0, rankPoints: 0 }, { place: 3, coins: 0, rankPoints: 0 }] });
    assert.equal(buildPlacementRewardsJson({ category: "competitive", role: "moderator", input, currentJson: null, isSeries: true }), null, "Mods dürfen ihn nicht setzen");
    assert.equal(buildPlacementRewardsJson({ category: "competitive", role: "admin", input: { seasonBonus: [] }, currentJson: null, isSeries: true }), null, "alles 0 = kein Saisonbonus");
    assert.equal(buildPlacementRewardsJson({ category: "fun", role: "admin", input, currentJson: null, isSeries: true }), null, "Spieleabend-Reihen: keiner");
  });
  test("Turnier-Reihen: Umfragesieger nur senkbar, nur Mods; Termine behalten ihren Wert", () => {
    const only = { pollWinner: { coins: 0, rankPoints: 0 } };
    const build = (role: string, input: object | null, currentJson: string | null, isSeries = true) =>
      buildPlacementRewardsJson({ category: "competitive", role, input, currentJson, isSeries });
    assert.deepEqual(JSON.parse(build("moderator", only, null)!), only);
    assert.equal(build("user", only, null), null, "Mitglieder nicht");
    assert.equal(build("admin", { pollWinner: { coins: 999, rankPoints: 99 } }, null), null, "nicht über den festen Wert");
    assert.equal(build("admin", { pollWinner: { coins: 50, rankPoints: 3 } }, JSON.stringify(only)), null, "zurück auf Standard");
    assert.deepEqual(JSON.parse(build("moderator", {}, JSON.stringify(only))!), only, "ohne Eingabe bleibt es");
    assert.deepEqual(JSON.parse(build("admin", null, JSON.stringify(only), false)!), only, "Termin erbt");
    assert.equal(build("admin", only, null, false), null, "am Termin nicht einstellbar");
  });
  test("Nicht-Specials speichern keine Belohnungswerte", () => {
    assert.equal(buildPlacementRewardsJson({ category: "competitive", role: "admin", input: { podiumCoins: [1, 1, 1] }, currentJson: null, isSeries: false }), null);
  });
});

describe("Reihentabelle", () => {
  test("Münzen und Übertragung entfallen, Dominion als feste Regel", () => {
    const out = sanitizeStatConfigForRules({
      participationCoins: 20, eventPlacementCoins: [{ place: 1, coins: 5 }], transferToGlobalRanking: true,
      dominionBonus: { enabled: true, threshold: 4, coins: 50, seriesPoints: 10, triggerStats: ["Sieg"] },
    }, "competitive") as Record<string, unknown>;
    assert.equal(out.participationCoins, undefined);
    assert.equal(out.eventPlacementCoins, undefined);
    assert.equal(out.transferToGlobalRanking, false);
    assert.deepEqual(out.dominionBonus, { enabled: true, threshold: 3, coins: 0, seriesPoints: 3, triggerStats: ["Sieg"] });
  });
  test("laufende Reihe behält ihre Schwelle, solange sie nicht geändert wird", () => {
    const current = JSON.stringify({ dominionBonus: { enabled: true, threshold: 4, seriesPoints: 10 } });
    const out = sanitizeStatConfigForRules({ dominionBonus: { enabled: true, threshold: 4, coins: 50, seriesPoints: 10 } }, "special", current) as Record<string, unknown>;
    assert.deepEqual(out.dominionBonus, { enabled: true, threshold: 4, coins: 0, seriesPoints: 10 });
  });
  test("neue oder geänderte Schwelle wird zur festen Regel (3× in Folge → 3)", () => {
    const current = JSON.stringify({ dominionBonus: { enabled: true, threshold: 5, seriesPoints: 5 } });
    const out = sanitizeStatConfigForRules({ dominionBonus: { enabled: true, threshold: 4, seriesPoints: 5 } }, "competitive", current) as Record<string, unknown>;
    assert.deepEqual(out.dominionBonus, { enabled: true, threshold: 3, coins: 0, seriesPoints: 3 });
    const fresh = sanitizeStatConfigForRules({ dominionBonus: { enabled: true, threshold: 5, seriesPoints: 5 } }, "competitive") as Record<string, unknown>;
    assert.deepEqual(fresh.dominionBonus, { enabled: true, threshold: 3, coins: 0, seriesPoints: 3 });
  });
  test("Dominion nur bei Turnier und Special", () => {
    const out = sanitizeStatConfigForRules({ dominionBonus: { enabled: true, threshold: 5 } }, "fun") as { dominionBonus: { enabled: boolean } };
    assert.equal(out.dominionBonus.enabled, false);
  });
});

describe("Community-Ziele", () => {
  test("nur Mods; bei Training auch Captains, aber ohne Münzen", () => {
    assert.equal(goalAllowance({ role: "user", category: "competitive", isTeamCaptain: true }), "none");
    assert.equal(goalAllowance({ role: "user", category: "training", isTeamCaptain: true }), "no_coins");
    assert.equal(goalAllowance({ role: "moderator", category: "training", isTeamCaptain: false }), "no_coins");
    assert.equal(goalAllowance({ role: "moderator", category: "competitive", isTeamCaptain: false }), "free");
    const goal = { title: "x", rewardCoins: 30, streakBonus: { length: 3, coins: 50 } };
    assert.deepEqual(applyGoalAllowance(goal, "no_coins"), { title: "x", rewardCoins: 0, streakBonus: { length: 3, coins: 0 } });
    assert.equal(applyGoalAllowance(goal, "none"), null);
  });
});

test("Reihen-Termine haben immer den Eventtyp der Reihe", () => {
  assert.equal(eventRuleCategory({ requested: "fun", seriesCategory: "special", inSeries: true, teamBound: false }), "special");
  assert.equal(eventRuleCategory({ requested: "special", seriesCategory: "competitive", inSeries: true, teamBound: false }), "competitive");
  assert.equal(eventRuleCategory({ requested: "special", seriesCategory: "special", inSeries: true, teamBound: true }), "training");
  assert.equal(eventRuleCategory({ requested: "competitive", seriesCategory: null, inSeries: false, teamBound: false }), "competitive");
});
