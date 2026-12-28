import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { gameNameKey, gameSlug, uniqueGameSlug } from "./slug";
import { averageRating, formatRating, isValidRating, weightedRating } from "./rating";
import { combineDrafts, computeFieldSources, emptyFields, mergeAutoFields, parseFieldSources, sanitizeGameFields } from "./draft";
import { rankForGroup } from "./group";
import { matchesGameName, sanitizeAliases } from "./match";
import { applicableFills, formatFieldValue, missingFields } from "./edits";
import { cleanStoreTitle } from "./gamepass";
import { eventGenreForGame } from "./event-genre";
import { nextPriceState, nextSubscriptions } from "./store-sync";
import { parseSteamPrice } from "./steam";
import { formatPrice, subscriptionBadges, type GameSubscription } from "./options";
import { igdbString, parseIgdbGame, steamAppIdFromUrls } from "./igdb";
import { cleanSteamText, parseSteamAppData } from "./steam";
import { EMPTY_FILTERS, filterGames, fitsPlayerCount, sortGames, type GameListItem } from "./filter";
import { formatPlayers, modeLabels, unspecifiedMultiplayer } from "./options";
import { poolModes } from "./discover-parse";
import { multiplayerRank } from "./deck-plan";

describe("slug", () => {
  test("nameKey erkennt Schreibvarianten als dasselbe Spiel", () => {
    assert.equal(gameNameKey("Counter-Strike 2"), gameNameKey("counter strike 2"));
    assert.equal(gameNameKey("Counter‑Strike™ 2"), gameNameKey("Counter-Strike 2"));
    assert.equal(gameNameKey("Pokémon"), "pokemon");
    assert.equal(gameNameKey("Mörder & Co"), "moerderandco");
  });
  test("Nummern bleiben unterscheidbar", () => {
    assert.notEqual(gameNameKey("FIFA 23"), gameNameKey("FIFA 24"));
  });
  test("Slug ist URL-tauglich und weicht vergebenen/reservierten Slugs aus", () => {
    assert.equal(gameSlug("Rocket League®"), "rocket-league");
    assert.equal(gameSlug("!!!"), "spiel");
    const taken = new Set(["rocket-league", "rocket-league-2"]);
    assert.equal(uniqueGameSlug("Rocket League", s => taken.has(s)), "rocket-league-3");
    assert.equal(uniqueGameSlug("Finde", () => false), "finde-2");
  });
});

describe("rating", () => {
  test("Schnitt und gewichteter Schnitt", () => {
    assert.equal(averageRating(0, 0), null);
    assert.equal(averageRating(9, 2), 4.5);
    // Eine einzelne 5 liegt unter 30 Bewertungen mit Schnitt 4,6
    assert.ok(weightedRating(5, 1) < weightedRating(138, 30));
    assert.equal(weightedRating(0, 0), 3);
  });
  test("Format und Validierung", () => {
    assert.equal(formatRating(4.25), "4,3");
    assert.ok(isValidRating(1) && isValidRating(5));
    assert.ok(!isValidRating(0) && !isValidRating(6) && !isValidRating(3.5) && !isValidRating("4"));
  });
});

describe("sanitizeGameFields", () => {
  test("verwirft Unbekanntes, tauscht vertauschte Spielerzahlen", () => {
    const f = sanitizeGameFields({
      genres: ["shooter", "quatsch", "shooter"], modes: ["pvp", "coop"], platforms: ["pc", 3],
      minPlayers: "8", maxPlayers: 2, sessionLength: "ewig", crossplay: "ja", isFree: true, description: "  ",
    });
    assert.deepEqual(f.genres, ["shooter"]);
    assert.deepEqual(f.modes, ["coop", "pvp"]); // Reihenfolge der Optionsliste
    assert.deepEqual(f.platforms, ["pc"]);
    assert.equal(f.minPlayers, 2);
    assert.equal(f.maxPlayers, 8);
    assert.equal(f.sessionLength, null);
    assert.equal(f.crossplay, false);
    assert.equal(f.isFree, true);
    assert.equal(f.description, null);
  });
  test("Spielerzahl wird gekappt, 0 und Negatives verworfen", () => {
    const f = sanitizeGameFields({ minPlayers: 0, maxPlayers: 5000 });
    assert.equal(f.minPlayers, null);
    assert.equal(f.maxPlayers, 100);
  });
});

describe("fieldSources", () => {
  const steam = { ...emptyFields(), genres: ["action" as const], modes: ["coop" as const], isFree: true };
  test("übernommene Steam-Werte zählen als steam, Änderungen als user", () => {
    const final = { ...steam, modes: ["coop" as const, "pvp" as const], minPlayers: 2 };
    assert.deepEqual(computeFieldSources(final, steam), { genres: "steam", modes: "user", isFree: "steam", minPlayers: "user" });
    assert.deepEqual(computeFieldSources(final, null), { genres: "user", modes: "user", isFree: "user", minPlayers: "user" });
  });
  test("Steam-Abgleich überschreibt keine Menschen-Angaben", () => {
    const current = { ...emptyFields(), modes: ["pvp" as const], genres: ["shooter" as const] };
    const { fields, sources } = mergeAutoFields(current, { modes: "user", genres: "steam" }, steam);
    assert.deepEqual(fields.modes, ["pvp"]);
    assert.deepEqual(fields.genres, ["action"]);
    assert.equal(fields.isFree, true);
    assert.equal(sources.modes, "user");
    assert.equal(sources.isFree, "steam");
  });
  test("parseFieldSources ist defensiv", () => {
    assert.deepEqual(parseFieldSources(null), {});
    assert.deepEqual(parseFieldSources({ modes: "user", genres: "x", foo: "steam", tags: "igdb" }), { modes: "user", tags: "igdb" });
  });
});

describe("Steam-Auswertung", () => {
  test("cleanSteamText entfernt Tags und dekodiert Entities", () => {
    assert.equal(cleanSteamText("Fu&szlig;ball &quot;mit&quot;<br>Autos &amp; mehr &#8211; jetzt"), "Fu&szlig;ball \"mit\" Autos & mehr – jetzt");
  });

  test("Rocket-League-artige Daten", () => {
    const d = parseSteamAppData(252950, {
      type: "game",
      name: "Rocket League®",
      is_free: true,
      short_description: "Fußball trifft Autos &amp; Action.",
      header_image: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/252950/header.jpg",
      platforms: { windows: true, mac: false, linux: false },
      categories: [{ id: 2 }, { id: 1 }, { id: 49 }, { id: 36 }, { id: 9 }, { id: 38 }, { id: 24 }, { id: 39 }, { id: 27 }],
      genres: [{ id: "1" }, { id: "9" }, { id: "18" }, { id: "23" }, { id: "37" }],
      release_date: { coming_soon: false, date: "7. Juli 2015" },
    });
    assert.equal(d.name, "Rocket League®");
    assert.equal(d.steamAppId, 252950);
    assert.deepEqual(d.modes, ["solo", "coop", "pvp"]);
    assert.deepEqual(d.genres, ["action", "racing", "sport"]);
    assert.deepEqual(d.tags, ["couch"]);
    assert.deepEqual(d.platforms, ["pc"]);
    assert.equal(d.crossplay, true);
    assert.equal(d.isFree, true);
    assert.equal(d.minPlayers, 1);
    assert.equal(d.maxPlayers, null);
    assert.equal(d.releaseYear, 2015);
    assert.equal(d.description, "Fußball trifft Autos & Action.");
    assert.ok(d.coverUrl?.startsWith("https://"));
  });

  test("Reines Einzelspieler-Spiel → 1 Spieler, nur Solo", () => {
    const d = parseSteamAppData(1, { name: "Solo", is_free: false, categories: [{ id: 2 }], release_date: { coming_soon: true, date: "2027" } });
    assert.deepEqual(d.modes, ["solo"]);
    assert.equal(d.minPlayers, 1);
    assert.equal(d.maxPlayers, 1);
    assert.equal(d.isFree, false);
    assert.equal(d.releaseYear, null); // noch nicht erschienen
  });

  test("Nur Mehrspieler → ab 2 Spielern; unsichere Cover-URL wird verworfen", () => {
    const d = parseSteamAppData(2, { categories: [{ id: 1 }, { id: 36 }], header_image: "http://evil.example/x.jpg" });
    assert.equal(d.minPlayers, 2);
    assert.equal(d.coverUrl, null);
    assert.equal(d.name, "Steam-App 2");
    assert.equal(d.isFree, null);
  });
});

function item(over: Partial<GameListItem>): GameListItem {
  return {
    id: over.slug ?? "x", slug: "x", name: "X", coverUrl: null, genres: [], playGenres: [], tags: [], modes: [], platforms: [],
    crossplay: false, isFree: null, minPlayers: null, maxPlayers: null, sessionLength: null,
    ratingSum: 0, ratingCount: 0, inCount: 0, wishCount: 0, playingCount: 0, createdAt: "2026-01-01T00:00:00.000Z",
    priceCents: null, discountPercent: 0, subscriptions: [],
    myRating: null, myStatus: null, ...over,
  };
}

describe("Filter & Sortierung", () => {
  test("Spieleranzahl: unbekannte Grenzen passen, Solo-Spiele nicht für Gruppen", () => {
    assert.ok(fitsPlayerCount(item({}), 5));
    assert.ok(!fitsPlayerCount(item({ minPlayers: 1, maxPlayers: 4 }), 5));
    assert.ok(!fitsPlayerCount(item({ minPlayers: 6 }), 5));
    assert.ok(!fitsPlayerCount(item({ modes: ["solo"] }), 2));
    assert.ok(fitsPlayerCount(item({ modes: ["solo"] }), 1));
  });

  const games = [
    item({ slug: "rl", name: "Rocket League", modes: ["pvp"], isFree: true, ratingSum: 46, ratingCount: 10, inCount: 1, platforms: ["pc"] }),
    item({ slug: "cs", name: "Counter-Strike 2", modes: ["pvp"], genres: ["shooter"], ratingSum: 5, ratingCount: 1, inCount: 5, createdAt: "2026-03-01T00:00:00.000Z" }),
    item({ slug: "ow", name: "Overcooked 2", modes: ["coop"], tags: ["couch"], minPlayers: 1, maxPlayers: 4, myStatus: "in" }),
  ];

  test("Suche ignoriert Schreibweise", () => {
    assert.deepEqual(filterGames(games, { ...EMPTY_FILTERS, q: "counter strike" }).map(g => g.slug), ["cs"]);
  });
  test("Filter kombinieren", () => {
    assert.deepEqual(filterGames(games, { ...EMPTY_FILTERS, modes: ["coop"] }).map(g => g.slug), ["ow"]);
    assert.deepEqual(filterGames(games, { ...EMPTY_FILTERS, freeOnly: true }).map(g => g.slug), ["rl"]);
    assert.deepEqual(filterGames(games, { ...EMPTY_FILTERS, players: 6 }).map(g => g.slug), ["rl", "cs"]);
    assert.deepEqual(filterGames(games, { ...EMPTY_FILTERS, mine: "in" }).map(g => g.slug), ["ow"]);
    assert.deepEqual(filterGames(games, { ...EMPTY_FILTERS, genre: "shooter", platforms: ["pc"] }).map(g => g.slug), []);
  });
  test("Eigene Wahl: Nicht meins fehlt, außer man sucht danach oder blendet es ein", () => {
    const own = [item({ slug: "in", name: "Alpha", myStatus: "in" }), item({ slug: "out", name: "Beta", myStatus: "out" }), item({ slug: "open", name: "Gamma" })];
    const slugs = (f: object) => filterGames(own, { ...EMPTY_FILTERS, ...f }).map(g => g.slug);
    assert.deepEqual(slugs({}), ["in", "open"]);
    assert.deepEqual(slugs({ mine: "open" }), ["open"]);
    assert.deepEqual(slugs({ showOut: true }), ["in", "out", "open"]);
    assert.deepEqual(slugs({ q: "beta" }), ["out"]);
  });
  test("Günstigste zuerst: kostenlos vorn, ohne Preis hinten", () => {
    const p = [item({ slug: "ohne" }), item({ slug: "teuer", priceCents: 1999 }), item({ slug: "frei", isFree: true }), item({ slug: "billig", priceCents: 499 })];
    assert.deepEqual(sortGames(p, "cheap").map(g => g.slug), ["frei", "billig", "teuer", "ohne"]);
    assert.deepEqual(sortGames(games, "in").map(g => g.slug), ["cs", "rl", "ow"]);
  });
  test("Sortierungen", () => {
    assert.deepEqual(sortGames(games, "rating").map(g => g.slug), ["rl", "cs", "ow"]);
    // rl: 10 Bewertungen + 1×Würde-ich-zocken (12) vor cs: 5×Würde-ich-zocken + 1 Bewertung (11)
    assert.deepEqual(sortGames(games, "popular").map(g => g.slug), ["rl", "cs", "ow"]);
    assert.deepEqual(sortGames(games, "new").map(g => g.slug), ["cs", "ow", "rl"]);
    assert.deepEqual(sortGames(games, "name").map(g => g.slug), ["cs", "ow", "rl"]);
  });
});

describe("formatPlayers", () => {
  test("Varianten", () => {
    assert.equal(formatPlayers(null, null), null);
    assert.equal(formatPlayers(2, 8), "2–8 Spieler");
    assert.equal(formatPlayers(1, 1), "1 Spieler");
    assert.equal(formatPlayers(2, null), "ab 2 Spielern");
    assert.equal(formatPlayers(1, null), null, "ab 1 Spieler sagt nichts");
    assert.equal(formatPlayers(null, 100), "bis 100+ Spieler");
  });
});

describe("IGDB-Auswertung", () => {
  test("Valorant-artig: nur PvP, Plattformen, Spieleranzahl aus multiplayer_modes", () => {
    const d = parseIgdbGame({
      id: 126459,
      name: "Valorant",
      summary: "A 5v5 character-based tactical shooter.",
      first_release_date: 1590710400, // 2020-05-29
      artworks: [{ image_id: "ar123" }],
      cover: { image_id: "co2mvt" },
      platforms: [{ name: "PC (Microsoft Windows)" }, { name: "PlayStation 5" }, { name: "Xbox Series X|S" }],
      game_modes: [2],
      genres: [5, 24],
      multiplayer_modes: [{ onlinemax: 10, onlinecoopmax: 0 }],
      websites: [{ url: "https://playvalorant.com" }],
    });
    assert.equal(d.igdbId, 126459);
    assert.equal(d.steamAppId, null);
    assert.deepEqual(d.modes, ["pvp"]);
    assert.deepEqual(d.platforms, ["pc", "playstation", "xbox"]);
    assert.deepEqual(d.genres, ["shooter", "strategy"]);
    assert.equal(d.minPlayers, 2);
    assert.equal(d.maxPlayers, 10);
    assert.equal(d.releaseYear, 2020);
    assert.equal(d.coverUrl, "https://images.igdb.com/igdb/image/upload/t_screenshot_big/ar123.jpg");
  });

  test("Koop + Splitscreen + Switch/Handy, Steam-ID aus dem Link", () => {
    const d = parseIgdbGame({
      id: 1,
      name: "Overcooked! 2",
      cover: { image_id: "c1" },
      platforms: [{ name: "Nintendo Switch" }, { name: "iOS" }, { name: "Android" }, { name: "Mac" }],
      game_modes: [1, 2, 3, 4],
      themes: [27],
      multiplayer_modes: [{ offlinecoopmax: 4, onlinecoopmax: 4, splitscreen: true }],
      websites: [{ url: "https://store.steampowered.com/app/728880/Overcooked_2/" }],
    });
    assert.deepEqual(d.modes, ["solo", "coop"]);
    assert.deepEqual(d.platforms, ["switch", "mobile", "pc"]);
    assert.deepEqual(d.tags, ["couch", "funny"]);
    assert.equal(d.minPlayers, 1);
    assert.equal(d.maxPlayers, 4);
    assert.equal(d.steamAppId, 728880);
    assert.equal(d.coverUrl, "https://images.igdb.com/igdb/image/upload/t_cover_big/c1.jpg");
  });

  test("Steam-Link exakt, Abfrage-Strings sicher", () => {
    assert.equal(steamAppIdFromUrls(["https://x.de", "https://store.steampowered.com/app/7301/"]), 7301);
    assert.equal(steamAppIdFromUrls([undefined]), null);
    assert.equal(igdbString('Bad "Game"; fields *;'), '"Bad \\"Game\\"; fields *;"');
  });
});

describe("combineDrafts", () => {
  const base = { name: "X", steamAppId: null, igdbId: null, coverUrl: null, releaseYear: null };
  const steam = { ...emptyFields(), ...base, name: "Rocket League", steamAppId: 252950, coverUrl: "https://steam/c.jpg",
    description: "Deutsch", genres: ["sport" as const], modes: ["solo" as const, "pvp" as const], platforms: ["pc" as const],
    isFree: true, minPlayers: 1 };
  const igdb = { ...emptyFields(), ...base, name: "Rocket League", igdbId: 11198, coverUrl: "https://igdb/c.jpg",
    description: "English", genres: ["racing" as const], modes: ["coop" as const, "pvp" as const],
    platforms: ["pc" as const, "playstation" as const, "switch" as const], tags: ["couch" as const], minPlayers: 1, maxPlayers: 8, crossplay: false };

  test("Steam gewinnt bei Text/Cover, Genres vereinigt, IGDB liefert Konsolen und Spieleranzahl", () => {
    const r = combineDrafts(steam, igdb)!;
    assert.equal(r.draft.description, "Deutsch");
    assert.deepEqual(r.draft.genres, ["racing", "sport"]);
    assert.equal(r.sources.genres, "igdb");
    assert.equal(r.draft.coverUrl, "https://steam/c.jpg");
    assert.equal(r.draft.steamAppId, 252950);
    assert.equal(r.draft.igdbId, 11198);
    assert.deepEqual(r.draft.modes, ["solo", "coop", "pvp"]);
    assert.deepEqual(r.draft.platforms, ["pc", "playstation", "switch"]);
    assert.equal(r.draft.maxPlayers, 8);
    assert.equal(r.sources.description, "steam");
    assert.equal(r.sources.platforms, "igdb");
    assert.equal(r.sources.maxPlayers, "igdb");
    assert.equal(r.sources.isFree, "steam");
  });

  test("Nur eine Quelle / keine Quelle", () => {
    const r = combineDrafts(null, igdb)!;
    assert.equal(r.draft.name, "Rocket League");
    assert.equal(r.sources.platforms, "igdb");
    assert.equal(r.sources.isFree, undefined);
    assert.equal(combineDrafts(null, null), null);
  });

  test("computeFieldSources übernimmt die Quelle des Vorschlags", () => {
    const r = combineDrafts(steam, igdb)!;
    const final = { ...r.draft, sessionLength: "kurz" as const };
    const src = computeFieldSources(final, r.draft, r.sources);
    assert.equal(src.platforms, "igdb");
    assert.equal(src.genres, "igdb");
    assert.equal(src.sessionLength, "user");
  });
});

describe("Gruppen-Finder", () => {
  const games = [
    item({ id: "rl", slug: "rl", name: "Rocket League", isFree: true, maxPlayers: 8 }),
    item({ id: "oc", slug: "oc", name: "Overcooked 2", maxPlayers: 4, modes: ["coop"] }),
    item({ id: "cs", slug: "cs", name: "CS2", maxPlayers: 10 }),
    item({ id: "solo", slug: "solo", name: "Solo", modes: ["solo"] }),
    item({ id: "none", slug: "none", name: "Keiner hat's" }),
  ];
  const info = {
    oc: { owners: ["a", "b", "c"], wanters: ["a"] },
    cs: { owners: ["a", "b"], wanters: ["c", "x"] },
  };

  test("kostenlos und von allen besessen → bereit; einem fehlt's → fast", () => {
    const r = rankForGroup(games, info, ["a", "b", "c"]);
    assert.deepEqual(r.ready.map(m => m.game.slug), ["oc", "rl"]);
    assert.deepEqual(r.almost.map(m => m.game.slug), ["cs"]);
    assert.deepEqual(r.almost[0].missing, ["c"]);
    assert.deepEqual(r.almost[0].wanters, ["c"]); // "x" ist nicht in der Gruppe
  });

  test("zu viele Leute → Spiel fällt raus; Solo-Spiele nie für Gruppen", () => {
    const r = rankForGroup(games, info, ["a", "b", "c", "d", "e"]);
    assert.ok(!r.ready.some(m => m.game.slug === "oc")); // max. 4
    assert.ok(![...r.ready, ...r.almost].some(m => m.game.slug === "solo" || m.game.slug === "none"));
  });

  test("leere Gruppe", () => {
    assert.deepEqual(rankForGroup(games, info, []), { ready: [], almost: [] });
  });
});

describe("Ergänzungen durch Mitglieder", () => {
  test("nur leere Felder, nie überschreiben", () => {
    const current = { ...emptyFields(), modes: ["pvp" as const], minPlayers: 2 };
    assert.deepEqual(missingFields(current), ["maxPlayers", "platforms", "sessionLength", "genres", "isFree"]);
    const proposed = { ...emptyFields(), modes: ["coop" as const], maxPlayers: 8, platforms: ["pc" as const], isFree: false };
    assert.deepEqual(applicableFills(current, proposed), { maxPlayers: 8, platforms: ["pc"], isFree: false });
  });
  test("Korrekturen: Spielerzahl, Rundenlänge, Plattformen und Crossplay überschreibbar, Rest nicht", () => {
    const current = { ...emptyFields(), modes: ["pvp" as const], minPlayers: 2, maxPlayers: 4, platforms: ["pc" as const], sessionLength: "kurz" as const, genres: ["shooter" as const] };
    const proposed = { ...current, modes: ["coop" as const], maxPlayers: 8, platforms: ["pc" as const, "playstation" as const], crossplay: true, sessionLength: "lang" as const, genres: ["rpg" as const] };
    assert.deepEqual(applicableFills(current, proposed), { maxPlayers: 8, platforms: ["pc", "playstation"], crossplay: true, sessionLength: "lang" });
    // Leeren geht nicht, gleiche Werte zählen nicht als Änderung
    assert.deepEqual(applicableFills(current, { ...current, maxPlayers: null }), {});
  });
  test("Spieleranzahl darf der bekannten nicht widersprechen", () => {
    const current = { ...emptyFields(), minPlayers: 4 };
    assert.deepEqual(applicableFills(current, { ...emptyFields(), maxPlayers: 2 }), {});
  });
  test("Anzeige", () => {
    assert.equal(formatFieldValue("modes", ["coop", "pvp"]), "Koop, Gegeneinander");
    assert.equal(formatFieldValue("isFree", true), "Kostenlos");
    assert.equal(formatFieldValue("sessionLength", "kurz"), "Kurze Runden (< 20 Min.)");
    assert.equal(formatFieldValue("maxPlayers", null), "–");
  });
});

describe("Abgleich mit anderen Schreibweisen", () => {
  const cs = { name: "Counter-Strike 2", nameKey: "counterstrike2", aliases: ["CS2", "CS 2"] };
  test("Name und Aliase passen exakt, fuzzy nur auf Wunsch", () => {
    assert.ok(matchesGameName(cs, "counter strike 2"));
    assert.ok(matchesGameName(cs, "cs2"));
    assert.ok(!matchesGameName(cs, "Counter-Strike"));
    assert.ok(matchesGameName(cs, "Counter-Strike", true)); // grob ähnlich (wie bisher bei Events)
    assert.ok(!matchesGameName(cs, null, true));
  });
  test("sanitizeAliases: trimmen, Dubletten und eigener Name raus, Komma-Text erlaubt", () => {
    assert.deepEqual(sanitizeAliases(" CS2 , cs 2, Counter Strike 2,,  CSGO2 ", "Counter-Strike 2"), ["CS2", "CSGO2"]);
    assert.deepEqual(sanitizeAliases(["A", 3, "a"], "B"), ["A"]);
    assert.equal(sanitizeAliases(Array.from({ length: 20 }, (_, i) => `Alias ${i}`), "X").length, 10);
  });
});

describe("Preise & Rabatte", () => {
  test("parseSteamPrice", () => {
    assert.deepEqual(parseSteamPrice({ currency: "EUR", initial: 1999, final: 999, discount_percent: 50 }),
      { priceCents: 999, priceInitialCents: 1999, discountPercent: 50, currency: "EUR" });
    assert.equal(parseSteamPrice(undefined), null);
    assert.equal(parseSteamPrice({ currency: "EUR" }), null);
    // kaputte Angaben werden geglättet
    assert.deepEqual(parseSteamPrice({ final: 500, initial: 100, discount_percent: 150 }),
      { priceCents: 500, priceInitialCents: 500, discountPercent: 100, currency: "EUR" });
  });

  test("nextPriceState erkennt Beginn und Ende eines Angebots", () => {
    const now = new Date("2026-11-10T05:20:00Z");
    const sale = { priceCents: 999, priceInitialCents: 1999, discountPercent: 50, currency: "EUR" };
    const started = nextPriceState({ discountPercent: 0, saleStartedAt: null }, sale, now);
    assert.equal(started.saleStarted, true);
    assert.equal(started.saleStartedAt, now);
    const later = new Date("2026-11-11T05:20:00Z");
    const running = nextPriceState({ discountPercent: 50, saleStartedAt: now }, { ...sale, discountPercent: 60 }, later);
    assert.equal(running.saleStarted, false); // kein zweiter Hinweis, nur weil der Rabatt steigt
    assert.equal(running.saleStartedAt, now);
    const ended = nextPriceState({ discountPercent: 60, saleStartedAt: now }, { ...sale, discountPercent: 0, priceCents: 1999 }, later);
    assert.equal(ended.saleStarted, false);
    assert.equal(ended.saleStartedAt, null);
    assert.equal(nextPriceState({ discountPercent: 0, saleStartedAt: null }, null, now).priceCents, null);
  });

  test("Anzeige", () => {
    assert.equal(formatPrice(1999, "EUR")?.replace(/\s/g, " "), "19,99 €");
    assert.equal(formatPrice(null), null);
  });
});

describe("Abos", () => {
  test("cleanStoreTitle kürzt Editionen und Plattform-Zusätze", () => {
    assert.equal(cleanStoreTitle("Forza Horizon 5 Standard Edition"), "Forza Horizon 5");
    assert.equal(cleanStoreTitle("Minecraft: Java & Bedrock Edition for PC"), "Minecraft");
    assert.equal(cleanStoreTitle("Sea of Thieves: 2024 Edition"), "Sea of Thieves: 2024 Edition");
    assert.equal(cleanStoreTitle("Halo Infinite (Game Preview)"), "Halo Infinite");
    assert.equal(cleanStoreTitle("Overcooked! 2 – Xbox Series X|S"), "Overcooked! 2");
    assert.equal(cleanStoreTitle("Palworld™ (Game Preview)"), "Palworld");
  });

  test("nextSubscriptions ersetzt nur automatisch gepflegte und erfolgreich geladene Abos", () => {
    const loaded = new Set<GameSubscription>(["gamepass_pc", "gamepass_xbox"]);
    assert.deepEqual(nextSubscriptions(["ea_play", "gamepass_pc"], new Set(["gamepass_xbox"]), loaded), ["gamepass_xbox", "ea_play"]);
    // Konsolen-Katalog nicht geladen → bisherige Konsolen-Angabe bleibt
    assert.deepEqual(nextSubscriptions(["gamepass_xbox"], new Set(), new Set(["gamepass_pc"])), ["gamepass_xbox"]);
    assert.deepEqual(nextSubscriptions(["quatsch"], new Set(), loaded), []);
  });

  test("Badges und Filter", () => {
    assert.deepEqual(subscriptionBadges(["gamepass_pc", "gamepass_xbox", "ea_play"]), ["Game Pass", "EA Play"]);
    const games = [
      item({ slug: "a", discountPercent: 30, subscriptions: [] }),
      item({ slug: "b", subscriptions: ["gamepass_pc"] }),
      item({ slug: "c" }),
    ];
    assert.deepEqual(filterGames(games, { ...EMPTY_FILTERS, onSaleOnly: true }).map(g => g.slug), ["a"]);
    assert.deepEqual(filterGames(games, { ...EMPTY_FILTERS, subscriptions: ["gamepass_pc", "ea_play"] }).map(g => g.slug), ["b"]);
    assert.deepEqual(sortGames(games, "sale").map(g => g.slug)[0], "a");
  });
});

describe("Event aus Spiel", () => {
  test("Genre-Zuordnung: erstes passendes Genre gewinnt", () => {
    // Mehrere Pokale möglich → kein Vorschlag, wer das Event anlegt, entscheidet
    assert.equal(eventGenreForGame({ genres: ["action", "racing", "sport"] }), null);
    assert.equal(eventGenreForGame({ genres: ["action", "racing"] }), "racing");
    assert.equal(eventGenreForGame({ genres: ["fighting"] }), "beat_em_up");
    assert.equal(eventGenreForGame({ genres: ["rpg", "adventure"] }), null);
    // Kartenspiel und Brettspiel zählen beide für den Meisterstrategen → eindeutig
    assert.equal(eventGenreForGame({ genres: ["card_game", "board_game"] }), "card_game");
    assert.equal(eventGenreForGame({ genres: ["action"], playGenresManual: ["shooter"] }), "shooter");
  });
});

describe("Mehrspieler ohne Koop/PvP-Angabe (Steam-Kategorie \"Mehrspieler\")", () => {
  test("Steam: Einzelspieler + allgemein Mehrspieler → nur Solo, aber als Mehrspieler erkennbar", () => {
    // So kam "Shadowgrounds Survivor" an: Kategorien 2 (Einzelspieler) und 1 (Mehrspieler), sonst nichts
    const d = parseSteamAppData(1, { name: "X", categories: [{ id: 2 }, { id: 1 }] });
    assert.deepEqual(d.modes, ["solo"]);
    assert.equal(formatPlayers(d.minPlayers, d.maxPlayers), null);
    assert.equal(unspecifiedMultiplayer(d), true);
    assert.deepEqual(modeLabels(d), ["Solo", "Mehrspieler"]);
    assert.equal(multiplayerRank(d), 2, "zählt als Mehrspieler, nicht als Solospiel");
  });

  test("reine Solospiele und eindeutige Modi bleiben unverändert", () => {
    const solo = parseSteamAppData(1, { name: "X", categories: [{ id: 2 }] });
    assert.equal(unspecifiedMultiplayer(solo), false);
    assert.deepEqual(modeLabels(solo), ["Solo"]);
    assert.equal(multiplayerRank(solo), 0);
    const coop = parseSteamAppData(1, { name: "X", categories: [{ id: 2 }, { id: 1 }, { id: 38 }] });
    assert.equal(unspecifiedMultiplayer(coop), false);
    assert.deepEqual(modeLabels(coop), ["Solo", "Koop"]);
    assert.equal(unspecifiedMultiplayer({ modes: [], minPlayers: null, maxPlayers: null }), false);
  });

  test("Pool: Tags der Topseller-Listen ergänzen die Modi", () => {
    assert.deepEqual(poolModes(["solo"], ["local_coop", "multiplayer"]), ["solo", "coop"]);
    assert.deepEqual(poolModes(["solo"], ["online_coop", "pvp"]), ["solo", "coop", "pvp"]);
    assert.deepEqual(poolModes(["pvp"], ["coop"]), ["coop", "pvp"]);
    assert.deepEqual(poolModes(["solo"], ["multiplayer"]), ["solo"], "nur \"Mehrspieler\" sagt nichts über Koop/PvP");
    assert.deepEqual(poolModes([], []), []);
    // Human Host: Steam-Kategorien nur Einzelspieler (1/1), aber unter "Koop" gelistet → bleibt Solo
    assert.deepEqual(poolModes(["solo"], ["coop", "online_coop"], 1), ["solo"]);
    assert.deepEqual(poolModes(["solo"], ["coop"], null), ["solo", "coop"], "Mehrspieler ohne Angabe → Tag zählt");
  });
});

describe("IGDB ergänzt unklare Mehrspieler-Angaben", () => {
  test("Koop/PvP von IGDB werden übernommen, Spielerzahl nur mit IGDB-Höchstzahl", async () => {
    const { mergeIgdbModes } = await import("./draft");
    const steam = { modes: ["solo"], minPlayers: 1, maxPlayers: null };
    assert.deepEqual(mergeIgdbModes(steam, { modes: ["solo", "coop"], minPlayers: 1, maxPlayers: 4 }),
      { modes: ["solo", "coop"], minPlayers: 1, maxPlayers: 4 });
    assert.deepEqual(mergeIgdbModes(steam, { modes: ["pvp"], minPlayers: null, maxPlayers: null }),
      { modes: ["solo", "pvp"], minPlayers: 1, maxPlayers: null });
    assert.equal(mergeIgdbModes(steam, { modes: ["solo"], minPlayers: 1, maxPlayers: 1 }), null, "IGDB weiß auch nichts");
    assert.equal(mergeIgdbModes(steam, null), null);
  });

  test("Koop bekannt, Höchstzahl fehlt (Heroes III): Spielerzahl von IGDB", async () => {
    const { mergeIgdbModes } = await import("./draft");
    const coop = { modes: ["solo", "coop"], minPlayers: 1, maxPlayers: null };
    assert.deepEqual(mergeIgdbModes(coop, { modes: ["solo", "coop", "pvp"], minPlayers: 1, maxPlayers: 8 }),
      { modes: ["solo", "coop", "pvp"], minPlayers: 1, maxPlayers: 8 });
    assert.deepEqual(mergeIgdbModes(coop, { modes: ["coop"], minPlayers: 1, maxPlayers: 4 }),
      { modes: ["solo", "coop"], minPlayers: 1, maxPlayers: 4 });
    assert.equal(mergeIgdbModes(coop, { modes: ["coop"], minPlayers: 1, maxPlayers: null }), null, "IGDB kennt auch keine Zahl");
    assert.equal(mergeIgdbModes({ modes: ["coop"], minPlayers: 1, maxPlayers: 4 }, { modes: ["coop"], minPlayers: 1, maxPlayers: 8 }),
      null, "vorhandene Höchstzahl bleibt");
  });

  test("Wer wird bei IGDB nachgeschlagen?", async () => {
    const { needsIgdbModes } = await import("./options");
    assert.equal(needsIgdbModes({ modes: ["solo"], minPlayers: 1, maxPlayers: null }), true, "nur Mehrspieler");
    assert.equal(needsIgdbModes({ modes: ["solo", "coop"], minPlayers: 1, maxPlayers: null }), true, "Koop ohne Höchstzahl");
    assert.equal(needsIgdbModes({ modes: ["coop"], minPlayers: 1, maxPlayers: 4 }), false);
    assert.equal(needsIgdbModes({ modes: ["solo"], minPlayers: 1, maxPlayers: 1 }), false, "Solospiel");
  });
});

describe("Game Pass für Entdecken-Karten", () => {
  test("Name (auch mit Editions-Anhängsel) findet die Abo-Varianten", async () => {
    const { subscriptionsForName } = await import("./gamepass");
    const index = { outbound: ["gamepass_pc", "gamepass_xbox"] as ("gamepass_pc" | "gamepass_xbox")[] };
    assert.deepEqual(subscriptionsForName("Outbound", index), ["gamepass_pc", "gamepass_xbox"]);
    assert.deepEqual(subscriptionsForName("Outbound – Deluxe Edition", index), ["gamepass_pc", "gamepass_xbox"]);
    assert.deepEqual(subscriptionsForName("Outbound Two", index), []);
  });

  test("Index: nicht geladene Kataloge bleiben wie vorher", async () => {
    const { buildSubscriptionIndex } = await import("./gamepass");
    const catalog = {
      byKey: new Map([["outbound", new Set(["gamepass_pc" as const])]]),
      loaded: new Set(["gamepass_pc" as const]),
      titles: new Map(),
    };
    const idx = buildSubscriptionIndex(catalog, { outbound: ["gamepass_xbox"], alt: ["gamepass_pc", "gamepass_xbox"] });
    assert.deepEqual(idx.outbound.sort(), ["gamepass_pc", "gamepass_xbox"]);
    assert.deepEqual(idx.alt, ["gamepass_xbox"], "aus dem PC-Katalog verschwunden, Xbox unbekannt → bleibt");
  });
});

describe("Spielerzahl aus IGDB für die Karte", () => {
  test("Solo + Online-Koop bis 2 → 1–2, ohne Höchstzahl → null", async () => {
    const { igdbPlayers } = await import("./igdb");
    assert.deepEqual(igdbPlayers({ game_modes: [1, 3], multiplayer_modes: [{ onlinecoopmax: 2, onlinecoop: true }] }),
      { minPlayers: 1, maxPlayers: 2 });
    assert.equal(igdbPlayers({ game_modes: [1, 3], multiplayer_modes: [] }), null);
    assert.equal(igdbPlayers({ game_modes: [1] }), null, "Solospiel");
  });
});

describe("Reine Solospiele im Mehrspieler-Pool", () => {
  test("steamSoloOnly: Einzelspieler-Kategorie ohne Mehrspieler", async () => {
    const { steamSoloOnly } = await import("./discover-parse");
    assert.equal(steamSoloOnly({ modes: ["solo"], maxPlayers: 1 }), true);
    assert.equal(steamSoloOnly({ modes: ["solo"], maxPlayers: null }), false, "allgemeiner Mehrspieler");
    assert.equal(steamSoloOnly({ modes: ["solo", "coop"], maxPlayers: 1 }), false);
  });
});
