import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fitsSeries } from "@/lib/game-vote/rules";
import { sanitizeGameFields } from "./draft";
import { OWN_GAMES, ownGameOf } from "./own-games";
import { playGenresOf } from "./play-genres";

const term = { format: null, platform: null };

describe("Eigene Spiele", () => {
  test("Angaben sind gültig und das Titelbild liegt in public", () => {
    for (const g of OWN_GAMES) {
      assert.deepEqual(sanitizeGameFields(g.fields), g.fields, g.name);
      assert.ok(existsSync(`public${g.coverUrl}`), g.coverUrl);
      assert.ok(playGenresOf(g.fields).length > 0, g.name);
    }
  });
  test("wird am Namen erkannt", () => {
    assert.equal(ownGameOf("oma blocks")?.href, "/games/blocks");
    assert.equal(ownGameOf("OMAgeddon")?.href, "/games/omageddon");
    assert.equal(ownGameOf("Armageddon"), null);
    assert.equal(ownGameOf(null), null);
  });
  test("OMA Blocks kann gewählt werden, aber nicht bei Teams; OMAgeddon ist ein Solospiel", () => {
    const blocks = { name: "OMA Blocks", ...ownGameOf("OMA Blocks")!.fields };
    const omageddon = { name: "OMAgeddon", ...ownGameOf("OMAgeddon")!.fields };
    assert.equal(fitsSeries(blocks, term), true);
    assert.equal(fitsSeries(blocks, { ...term, format: "single_elimination", platform: "PC" }), true);
    assert.equal(fitsSeries(blocks, { ...term, teamMode: true }), false);
    assert.equal(fitsSeries(omageddon, term), false);
  });
});
