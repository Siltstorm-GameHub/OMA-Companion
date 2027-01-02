import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { BLOCKS_GAME } from "@/lib/blocks/event-config";
import { eventSong, inheritedSong, parseSong, seriesSong, SONGS } from "./event-song";
import { TRACKS } from "./tracks";

test("Event vor Reihe vor Vorschlag", () => {
  const series = { songKey: "classicRock" };
  assert.equal(eventSong({ songKey: "extreme", category: "fun", series }), "extreme");
  assert.equal(eventSong({ songKey: null, category: "fun", series }), "classicRock");
  assert.equal(eventSong({ songKey: "gibtsnicht", category: "competitive" }), "epic");
});

test("Vorschlag nach Spiel, Look und Kategorie", () => {
  const levelup = JSON.stringify({ preset: "levelup" });
  assert.equal(inheritedSong({ game: BLOCKS_GAME, category: "competitive" }), "blocks");
  assert.equal(inheritedSong({ category: "fun", series: { overlayThemeJson: levelup } }), "punkRock");
  assert.equal(seriesSong({ overlayThemeJson: levelup, category: "fun" }), "punkRock");
  assert.deepEqual(["competitive", "fun", "training", "special", "casual"].map(category => eventSong({ category })), ["epic", "funRock", "classicRock", "extreme", "funRock"]);
});

test("Jedes Lied steht zur Wahl, und seine Datei gibt es", () => {
  assert.deepEqual(SONGS.map(s => s.key).sort(), Object.keys(TRACKS).sort());
  for (const t of Object.values(TRACKS)) { assert.ok(existsSync(`public${t.src}`), t.src); assert.ok(t.end > t.start); }
  assert.equal(parseSong("toString"), null);
});
