import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { similarGames, type SimilarInput } from "./similar";

const g = (id: string, over: Partial<SimilarInput> = {}): SimilarInput =>
  ({ id, name: id, playGenres: [], genres: [], modes: [], minPlayers: null, maxPlayers: null, inCount: 0, ...over });

describe("Ähnliche Spiele", () => {
  const me = g("ich", { playGenres: ["shooter"], genres: ["fps"], modes: ["coop"], maxPlayers: 4 });
  test("Genre zählt am meisten, bei Gleichstand die Beliebtheit; ohne gemeinsames Genre fehlt das Spiel", () => {
    const all = [
      me,
      g("nur-koop", { modes: ["coop"], maxPlayers: 4, inCount: 99 }),
      g("genre", { playGenres: ["shooter"] }),
      g("beliebt", { playGenres: ["shooter"], inCount: 5 }),
      g("zwilling", { playGenres: ["shooter"], genres: ["fps"], modes: ["coop"], maxPlayers: 5 }),
    ];
    assert.deepEqual(similarGames(me, all, 4).map(x => x.id), ["zwilling", "beliebt", "genre"]);
    assert.deepEqual(similarGames(me, all, 1).map(x => x.id), ["zwilling"]);
  });
});
