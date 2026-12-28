import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_FILTERS, type GameFilters } from "./filter";
import { DEFAULT_SORT, listQuery, parseListParams, wantsList } from "./list-url";

describe("Alle Spiele: Filter in der Adresse", () => {
  test("Hin und zurück", () => {
    const filters: GameFilters = {
      q: "Dorf & Co", players: 4, modes: ["coop", "pvp"], genre: "none", platforms: ["pc", "xbox"], sessionLength: "kurz", mine: "wish", showOut: true,
      freeOnly: true, crossplayOnly: true, onSaleOnly: true, subscriptions: ["gamepass_pc"],
    };
    const p = new URLSearchParams(listQuery(filters, "cheap"));
    assert.deepEqual(parseListParams(p), { filters, sort: "cheap" });
    assert.ok(wantsList(p));
  });
  test("Ohne Filter bleibt die Adresse kurz, Unsinn wird ignoriert", () => {
    assert.equal(listQuery(EMPTY_FILTERS, DEFAULT_SORT), "ansicht=liste");
    const p = new URLSearchParams("leute=abc&modus=x,coop,coop&genre=toString&sort=foo&wahl=out");
    assert.deepEqual(parseListParams(p), { filters: { ...EMPTY_FILTERS, modes: ["coop"] }, sort: DEFAULT_SORT });
    assert.ok(!wantsList(new URLSearchParams("")));
  });
});
