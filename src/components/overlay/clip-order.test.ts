import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeClips, resumeIndex, spreadChannels } from "./clip-order";

const c = (id: string, channelLogin = id) => ({ id, channelLogin });
const ids = (list: { id: string }[]) => list.map(x => x.id);

test("mergeClips: erstes Laden mischt", () => {
  const out = mergeClips([], [c("a"), c("b"), c("c")], () => 0);
  assert.equal(out.length, 3);
  assert.deepEqual(ids(out).sort(), ["a", "b", "c"]);
});

test("mergeClips: Neuladen behält die Reihenfolge, entfernt Weggefallene, hängt Neue an", () => {
  const prev = [c("c"), c("a"), c("b")];
  const out = mergeClips(prev, [c("a"), c("b"), c("d"), c("c")]);
  assert.deepEqual(ids(out).slice(0, 3), ["c", "a", "b"]);
  assert.equal(out[3].id, "d");
  assert.deepEqual(ids(mergeClips(prev, [c("b"), c("c")])), ["c", "b"]);
});

test("resumeIndex: läuft beim aktuellen Clip weiter", () => {
  const list = [c("c"), c("a"), c("b")];
  assert.equal(resumeIndex(list, "a", 0), 1);
  assert.equal(resumeIndex(list, "x", 4), 1);
  assert.equal(resumeIndex([], "a", 3), 0);
});

test("spreadChannels: gleiche Kanäle nicht direkt hintereinander", () => {
  const out = spreadChannels([c("1", "x"), c("2", "x"), c("3", "y")]);
  assert.deepEqual(out.map(o => o.channelLogin), ["x", "y", "x"]);
});
