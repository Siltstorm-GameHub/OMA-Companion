import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { matchReason, mixedGames, parseGroupParam, rankForGroup, type GroupMatch } from "./group";
import type { GameListItem } from "./filter";

const game = (id: string, over: Partial<GameListItem> = {}): GameListItem => ({
  id, slug: id, name: id, coverUrl: null, genres: [], playGenres: [], tags: [], modes: ["coop"], platforms: [], crossplay: false, isFree: false,
  minPlayers: null, maxPlayers: null, sessionLength: null, ratingSum: 0, ratingCount: 0, inCount: 0, wishCount: 0, priceCents: null, discountPercent: 0,
  subscriptions: [], playingCount: 0, createdAt: "2026-01-01T00:00:00Z", myRating: null, myStatus: null, ...over,
});
/** n Entscheidungen einer Person, die letzte ist `out` */
const swipes = (userId: string, n: number, out?: string) =>
  Array.from({ length: n }, (_, i) => (i === n - 1 && out ? { userId, gameId: out, out: true } : { userId, gameId: `g${i}`, out: false }));

describe("Was zocken wir?", () => {
  test("„Nicht meins“ verrät nie, von wem es kommt", () => {
    assert.deepEqual(mixedGames([...swipes("ich", 9), ...swipes("a", 9, "x")], "ich"), [], "zu zweit wäre klar, wer");
    assert.deepEqual(mixedGames([...swipes("a", 9, "x"), ...swipes("b", 1)], "ich"), [], "b wischt kaum, also käme nur a in Frage");
    assert.deepEqual(mixedGames([...swipes("a", 9, "x"), ...swipes("b", 9)], "ich"), ["x"]);
    assert.deepEqual(mixedGames([...swipes("ich", 9, "x"), ...swipes("a", 9), ...swipes("b", 9)], "ich"), [], "das eigene zählt hier nicht");
  });

  test("weggewischte Spiele stehen unten, beliebte kostenlose oben", () => {
    const games = [game("alle"), game("weg"), game("gratis", { isFree: true })];
    const info = { alle: { owners: ["a", "b"], wanters: [] }, weg: { owners: ["a", "b"], wanters: [] } };
    const r = rankForGroup(games, info, ["a", "b"], new Set(["weg"]));
    assert.deepEqual(r.ready.map(m => m.game.id), ["alle", "gratis", "weg"]);
  });

  test("Begründung", () => {
    const m = (over: Partial<GroupMatch>): GroupMatch => ({ game: game("x"), missing: [], wanters: [], owners: [], free: false, ...over });
    const name = (id: string) => (id === "ich" ? "dir" : id);
    assert.equal(matchReason(m({}), 4, name), "Alle vier haben es");
    assert.equal(matchReason(m({}), 2, name), "Ihr habt es beide");
    assert.equal(matchReason(m({ free: true, owners: ["a"], wanters: ["a", "b"] }), 4, name), "Kostenlos, und zwei von euch haben Lust darauf");
    assert.equal(matchReason(m({ missing: ["ich"] }), 4, name), "Fehlt nur dir");
    assert.equal(matchReason(m({ missing: ["Gerda", "Erle"] }), 6, name), "Fehlt nur Gerda und Erle");
  });

  test("Teilen-Link", () => {
    assert.deepEqual(parseGroupParam("a,b,a,fremd", new Set(["a", "b", "c"]), 16), ["a", "b"]);
    assert.deepEqual(parseGroupParam("a,b,c", new Set(["a", "b", "c"]), 2), ["a", "b"]);
    assert.deepEqual(parseGroupParam(undefined, new Set(["a"]), 16), []);
  });
});
