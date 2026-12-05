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

describe("GameSwipe-Serie", () => {
  test("Tages-Schlüssel in Berliner Zeit, Vortag über Monats-/Jahresgrenzen und Zeitumstellung", async () => {
    const { berlinDayKey, previousDayKey } = await import("./swipe-streak");
    assert.equal(berlinDayKey(new Date("2026-12-02T23:30:00Z")), "2026-12-03"); // 00:30 in Berlin
    assert.equal(previousDayKey("2026-03-01"), "2026-02-28");
    assert.equal(previousDayKey("2027-01-01"), "2026-12-31");
    assert.equal(previousDayKey("2026-03-30"), "2026-03-29"); // Tag nach der Sommerzeit-Umstellung
  });

  test("Serie: gestern → +1, Lücke → 1, heute schon → unverändert", async () => {
    const { nextStreak } = await import("./swipe-streak");
    assert.equal(nextStreak("2026-12-01", 4, "2026-12-02"), 5);
    assert.equal(nextStreak("2026-11-29", 4, "2026-12-02"), 1);
    assert.equal(nextStreak(null, 0, "2026-12-02"), 1);
    assert.equal(nextStreak("2026-12-02", 5, "2026-12-02"), 5);
  });

  test("Meilensteine: 3, 7, 14, 30 und danach alle 30 Tage", async () => {
    const { streakRule } = await import("./swipe-streak");
    assert.deepEqual([1, 2, 3, 4, 7, 14, 15, 30, 31, 60, 90].map(streakRule), [
      null, null, "GAMESWIPE_STREAK_3", null, "GAMESWIPE_STREAK_7", "GAMESWIPE_STREAK_14", null,
      "GAMESWIPE_STREAK_30", null, "GAMESWIPE_STREAK_30", "GAMESWIPE_STREAK_30",
    ]);
  });
});

describe("GameSwipe-Tagesbonus", () => {
  test("verschiedene Spiele zählen, gleiches Spiel einmal, Rückgängig zieht ab, neuer Tag von vorn", async () => {
    const { nextDayGames, DAILY_GOAL } = await import("./swipe-streak");
    assert.equal(DAILY_GOAL, 15);
    let g = nextDayGames(null, [], "2026-12-03", "a", true);
    g = nextDayGames("2026-12-03", g, "2026-12-03", "b", true);
    g = nextDayGames("2026-12-03", g, "2026-12-03", "a", true);
    assert.deepEqual(g, ["a", "b"]);
    assert.deepEqual(nextDayGames("2026-12-03", g, "2026-12-03", "a", false), ["b"]);
    assert.deepEqual(nextDayGames("2026-12-02", g, "2026-12-03", "c", true), ["c"]);
  });
});

describe("Karten erst nach dem IGDB-Abgleich", () => {
  test("igdbReady: wartet nur, wenn Abgleich nötig, IGDB an und noch keine 3 Tage um", async () => {
    const { igdbReady } = await import("./options");
    const coop = { modes: ["solo"], minPlayers: 1, maxPlayers: null }; // Steam: nur "Mehrspieler"
    const now = new Date("2026-12-04T12:00:00Z");
    assert.equal(igdbReady({ modes: ["solo", "coop"], minPlayers: 1, maxPlayers: null }, false, "2026-12-04T08:00:00Z", true, now), true,
      "nur Höchstzahl fehlt → sofort (Spielerzahl lädt die Karte nach)");
    assert.equal(igdbReady(coop, false, "2026-12-04T08:00:00Z", true, now), false, "neu, ungeprüft → wartet");
    assert.equal(igdbReady(coop, true, "2026-12-04T08:00:00Z", true, now), true, "geprüft");
    assert.equal(igdbReady(coop, false, "2026-12-04T08:00:00Z", false, now), true, "IGDB nicht eingerichtet");
    assert.equal(igdbReady({ modes: ["coop"], minPlayers: 1, maxPlayers: 4 }, false, null, true, now), true, "braucht nichts");
    assert.equal(igdbReady(coop, false, "2025-01-01T00:00:00Z", true, now), false, "alter Rückstand wartet ab Einführung");
    assert.equal(igdbReady(coop, false, "2026-12-04T08:00:00Z", true, new Date("2026-12-08T12:00:00Z")), true, "nach 3 Tagen trotzdem");
  });
});
