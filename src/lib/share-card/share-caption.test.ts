import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { eventCaption, gameTag, personalCaption, resultCaption, seriesCaption } from "./share-caption";
import { shareUsage } from "./share-usage";

describe("Beitragstext", () => {
  test("Ergebnis: ausgeblendete Personen werden nicht genannt", () => {
    const t = resultCaption({
      title: "Kartabend", players: 8,
      ranking: [{ place: 1, name: "Anna", value: "24 Pkt." }, { place: 2, name: null, value: "20 Pkt." }, { place: 3, name: "Ben" }],
      highlights: [{ label: "MVP", names: "Ben", value: "" }, { label: "Bestwert", names: null, value: "9" }],
    });
    assert.equal(t, "Kartabend: Das war’s!\n\n1. Anna (24 Pkt.)\n2. Mitglied (20 Pkt.)\n3. Ben\n\n• MVP: Ben\n\nDanke an alle 8, die dabei waren.");
  });
  test("Reihe: laufend mit nächstem Termin, beendet ohne", () => {
    const base = { name: "Liga", season: 2, table: [{ place: 1, name: "Anna" }], highlights: [] };
    assert.equal(seriesCaption({ ...base, archived: false, terms: 1, next: "Fr., 2. Januar, 20:00 Uhr" }), "Liga, Saison 2: So steht es nach 1 Termin.\n\n1. Anna\n\nNächster Termin: Fr., 2. Januar, 20:00 Uhr");
    assert.equal(seriesCaption({ ...base, archived: true, terms: 5, next: null }), "Liga, Saison 2: Die Saison ist entschieden!\n\n1. Anna");
    assert.match(seriesCaption({ ...base, table: [], archived: false, terms: 0, next: null }), /^Liga, Saison 2: Spiel mit!$/);
  });
  test("Einladung und eigener Weg lassen Fehlendes weg", () => {
    assert.equal(eventCaption({ title: "X", game: null, infos: [{ label: "WANN", text: "heute" }] }), "X: Sei dabei!\n\nWann: heute\n\nNeue Gesichter sind willkommen.");
    assert.equal(personalCaption({ title: "X", place: null, total: 4, tiles: [], moments: [{ label: "Größter Sprung", value: "+2 Plätze" }] }), "X: Das war mein Weg.\n\n• Größter Sprung: +2 Plätze");
  });
  test("Hashtag aus dem Spielnamen", () => {
    assert.deepEqual(["Overwatch 2", "Pokémon", "Die Säulen", "1942", null].map(gameTag), ["#overwatch2", "#pokemon", "#diesaeulen", "", ""]);
  });
});

test("Auswertung zählt Folien je Teilen und lässt alte Einträge weg", () => {
  const u = shareUsage([{ variant: null, pages: null }, { variant: "reel", pages: "verlauf,zahlen" }, { variant: "bilder", pages: "haupt,zahlen,quatsch" }]);
  assert.deepEqual(u.variants, [{ key: "bilder", count: 1 }, { key: "reel", count: 1 }, { key: "mein", count: 0 }]);
  assert.deepEqual(u.pages[0], { label: "Zahlen", count: 2 });
  assert.equal(u.pages.length, 3);
});
