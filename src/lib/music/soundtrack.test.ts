import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { SONGS } from "./event-song";
import { fadeAt, formatTime, songSeconds, SOUNDTRACK } from "./soundtrack";
import { TRACKS } from "./tracks";

test("Soundtrack: jedes Lied der App ist genau einmal dabei, Musik und Bild gibt es", () => {
  assert.deepEqual(SOUNDTRACK.map(s => s.key).sort(), SONGS.map(s => s.key).sort());
  for (const s of SOUNDTRACK) {
    assert.ok(existsSync(`public${TRACKS[s.key].src}`), s.key);
    assert.ok(existsSync(`public/overlay/pause/${s.image}.jpg`) && existsSync(`public/overlay/pause/thumbs/${s.image}.jpg`), s.image);
  }
});

test("Soundtrack: Download führt immer zum Original, nie auf eine eigene Datei", () => {
  for (const s of SOUNDTRACK) if (s.original?.url) assert.match(s.original.url, /^https:\/\/pixabay\.com\/music\/[a-z0-9-]+-\d+\/$/);
});

test("Soundtrack: Zeit und Ausblenden", () => {
  assert.deepEqual([0, 9.9, 83.4].map(formatTime), ["0:00", "0:09", "1:23"]);
  const end = songSeconds(SOUNDTRACK[0]);
  assert.deepEqual([fadeAt(0, end), fadeAt(end - 2, end), fadeAt(end + 1, end)], [1, 0.5, 0]);
});
