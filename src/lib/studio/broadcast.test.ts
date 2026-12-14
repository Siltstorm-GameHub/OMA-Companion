import test from "node:test";
import assert from "node:assert/strict";
import { parseBroadcastPatch, mapCategories, cleanQuery } from "./broadcast";

test("Titel und Kategorie werden geprüft", () => {
  assert.deepEqual(parseBroadcastPatch({ title: "  Elden Ring\n– Teil 3  ", gameId: "512953" }), { patch: { title: "Elden Ring – Teil 3", gameId: "512953" } });
  assert.deepEqual(parseBroadcastPatch({ gameId: "33214" }), { patch: { gameId: "33214" } });
  assert.ok("error" in parseBroadcastPatch({ title: "   " }));
  assert.ok("error" in parseBroadcastPatch({ title: "x".repeat(141) }));
  assert.deepEqual(parseBroadcastPatch({ title: "😀".repeat(140) }), { patch: { title: "😀".repeat(140) } });
  assert.ok("error" in parseBroadcastPatch({ gameId: "abc" }));
  assert.ok("error" in parseBroadcastPatch({}));
  assert.ok("error" in parseBroadcastPatch(null));
});

test("Kategorien von Twitch werden umgeformt", () => {
  const list = mapCategories({ data: [
    { id: "512953", name: "ELDEN RING", box_art_url: "https://static-cdn.jtvnw.net/ttv-boxart/512953_IGDB-52x72.jpg" },
    { id: "33214", name: "Fortnite", box_art_url: "https://static-cdn.jtvnw.net/ttv-boxart/33214-{width}x{height}.jpg" },
    { id: 5, name: "kaputt" },
    { id: "1", name: "Ohne Bild", box_art_url: "http://unsicher" },
  ] });
  assert.deepEqual(list.map(c => c.id), ["512953", "33214", "1"]);
  assert.equal(list[1].boxArt, "https://static-cdn.jtvnw.net/ttv-boxart/33214-52x72.jpg");
  assert.equal(list[2].boxArt, null);
  assert.deepEqual(mapCategories(null), []);
  assert.equal(cleanQuery("  elden\u0000 "), "elden");
});
