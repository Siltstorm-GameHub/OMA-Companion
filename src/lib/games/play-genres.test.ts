import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { GAME_GENRES } from "./options";
import { GENRE_TO_PLAY, PLAY_GENRES, cleanPlayGenres, derivePlayGenres, playGenresOf } from "./play-genres";
import { addGenres } from "./genre-refine";

describe("Spielgenres", () => {
  test("jedes feine Genre hat ein Spielgenre", () => {
    for (const g of Object.keys(GAME_GENRES)) assert.ok(GENRE_TO_PLAY[g as keyof typeof GENRE_TO_PLAY] in PLAY_GENRES, g);
  });

  test("Zuordnung nach Vorgabe", () => {
    assert.deepEqual(derivePlayGenres(["action", "adventure"]), ["action_adventure"]);
    assert.deepEqual(derivePlayGenres(["survival", "mmo", "sandbox", "rpg"]), ["rpg"]);
    assert.deepEqual(derivePlayGenres(["simulation"]), ["strategy"]);
    assert.deepEqual(derivePlayGenres(["shooter", "action"]), ["action_adventure", "shooter"]);
    assert.deepEqual(derivePlayGenres(["party", "puzzle", "fighting"]), ["beat_em_up", "community", "arcade"]);
    assert.deepEqual(derivePlayGenres([]), []);
    assert.deepEqual(derivePlayGenres(["quatsch"]), []);
  });

  test("von Hand gesetzt gewinnt, leer = automatisch", () => {
    assert.deepEqual(playGenresOf({ genres: ["action"], playGenresManual: ["racing"] }), ["racing"]);
    assert.deepEqual(playGenresOf({ genres: ["action"], playGenresManual: [] }), ["action_adventure"]);
    assert.deepEqual(playGenresOf({ genres: ["action"], playGenresManual: ["quatsch"] }), ["action_adventure"]);
    assert.deepEqual(cleanPlayGenres(["sport", "sport", "rpg", 3]), ["rpg", "sport"]);
  });

  test("IGDB-Genres ergänzen, nie entfernen", () => {
    assert.deepEqual(addGenres(["sport"], ["racing"]), ["racing", "sport"]);
    assert.equal(addGenres(["sport"], ["sport"]), null);
    assert.equal(addGenres(["sport"], []), null);
  });
});
