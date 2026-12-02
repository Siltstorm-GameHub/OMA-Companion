import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { countNewCards, planDeck, type DiscoverItem, type PlanInput } from "./deck-plan";
import { nextCursor } from "./discover-pool";
import { keptTrends, KEEP_DAYS, type SteamTrend } from "./steam-trends";
import { affinityScore, becauseOf, buildTasteProfile, personalize } from "./swipe-affinity";
import { matchesTheme, type ThemeFields } from "./swipe-themes";

const NOW = new Date("2026-11-29T12:00:00Z");
const DAY = 86_400_000;
const ago = (days: number) => new Date(NOW.getTime() - days * DAY);

function item(name: string, over: Partial<DiscoverItem> = {}): DiscoverItem {
  return {
    source: "pool", steamAppId: null, igdbId: null, name, coverUrl: null, releaseYear: null, releaseDate: null,
    description: null, genres: [], modes: ["coop"], platforms: [], crossplay: false, isFree: null, minPlayers: null, maxPlayers: null,
    sessionLength: null, priceCents: null, priceInitialCents: null, discountPercent: 0, priceCurrency: null,
    freeUntil: null, store: null, storeUrl: null, subscriptions: [], addedAt: ago(1).toISOString(), ...over,
  };
}

function input(over: Partial<PlanInput> = {}): PlanInput {
  return { now: NOW, games: [], nextEventAt: new Map(), discover: [], drop: null, reactions: [], steamSwiped: new Set(), igdbSwiped: new Set(), ...over };
}

describe("GameSwipe: mehr Karten", () => {
  test("Pool blättert weiter und fängt am Ende bzw. bei leerer Seite von vorn an", () => {
    assert.equal(nextCursor(0, 100, 50, 2, 1000), 100);
    assert.equal(nextCursor(900, 100, 50, 2, 1000), 0);
    assert.equal(nextCursor(300, 0, 50, 2, 1000), 0);
  });

  test("Steam-Trends bleiben bis zu 30 Tage, aber nicht, wenn sie inzwischen in der Liste stehen", () => {
    const t = (id: number, days: number) => ({ steamAppId: id, firstSeenAt: ago(days).toISOString() }) as SteamTrend;
    const prev = [t(1, 5), t(2, KEEP_DAYS + 1), t(3, 2), t(4, 1)];
    const kept = keptTrends(prev, new Set([3]), new Set([4]), NOW).map(x => x.steamAppId);
    assert.deepEqual(kept, [1]); // 2 zu alt, 3 noch gelistet (kommt ohnehin), 4 schon in der Spieleliste
  });

  test("Pool-Karten stehen im Stapel, zählen aber nicht als neue Karten", () => {
    const plan = planDeck(input({ discover: [item("Pool-Spiel", { steamAppId: 10 }), item("Trend", { steamAppId: 11, source: "steam_top" })] }));
    assert.equal(plan.length, 2);
    assert.equal(countNewCards(plan, ago(3)), 1);
  });

  test("Geschmacksprofil: passende Karten rücken nach vorn, mit Begründung", () => {
    const taste = buildTasteProfile([{ name: "Valheim", genres: ["survival", "sandbox"], modes: ["coop"] }]);
    const a = item("Shooter", { steamAppId: 1, genres: ["shooter"], modes: ["pvp"] });
    const b = item("Survival-Spiel", { steamAppId: 2, genres: ["survival", "sandbox"], modes: ["coop"] });
    assert.ok(affinityScore(taste, b) > affinityScore(taste, a));
    assert.deepEqual(personalize([a, b], taste, i => i).map(i => i.name), ["Survival-Spiel", "Shooter"]);
    assert.equal(becauseOf(taste, b), "Valheim");
    assert.equal(becauseOf(taste, a), null);

    const plan = planDeck(input({ discover: [a, b], taste }));
    assert.equal(plan[0].kind === "discover" && plan[0].item.name, "Survival-Spiel");
    assert.equal(plan[0].kind === "discover" && plan[0].because, "Valheim");
  });

  test("ohne Profil bleibt die Reihenfolge", () => {
    const empty = buildTasteProfile([]);
    const list = [item("x"), item("y")];
    assert.equal(personalize(list, empty, i => i), list);
  });

  test("Themen-Stapel", () => {
    const f = (over: Partial<ThemeFields>): ThemeFields => ({ modes: [], genres: [], isFree: null, priceCents: null, maxPlayers: null, ...over });
    assert.equal(matchesTheme("coop", f({ modes: ["coop"] })), true);
    assert.equal(matchesTheme("free", f({ freePromo: true, priceCents: 2999 })), true);
    assert.equal(matchesTheme("cheap", f({ priceCents: 999 })), true);
    assert.equal(matchesTheme("cheap", f({ priceCents: 1999 })), false);
    assert.equal(matchesTheme("cheap", f({ isFree: true, priceCents: null })), false);
    assert.equal(matchesTheme("survival", f({ serverCapable: true })), true);
    assert.equal(matchesTheme("big", f({ maxPlayers: 16 })), true);
    assert.equal(matchesTheme("big", f({ maxPlayers: null })), false);
    assert.equal(matchesTheme("sale", f({ discountPercent: 40 })), true);
    assert.equal(matchesTheme("sale", f({ freePromo: true })), true);
    assert.equal(matchesTheme("sale", f({ discountPercent: 0, priceCents: 999 })), false);
  });
});
