import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { REEL_FADE, reelAt, reelSeconds, reelSegments } from "./reel";

describe("Reel-Ablauf", () => {
  const segs = reelSegments(["opener", "race", "slide", "slide"], 10);

  test("Teile folgen lückenlos aufeinander", () => {
    assert.deepEqual(segs.map(s => s.start), [0, 2.5, 12.5, 16]);
    assert.equal(reelSeconds(segs), 19.5);
    assert.equal(reelSeconds([]), 0);
  });
  test("Überblendung nur am Ende eines Teils", () => {
    assert.deepEqual(reelAt(segs, 0), { index: 0, local: 0, next: null, mix: 0 });
    const fade = reelAt(segs, 12.5 - REEL_FADE / 2);
    assert.deepEqual([fade.index, fade.next, fade.mix], [1, 2, 0.5]);
    assert.deepEqual(reelAt(segs, 12.5), { index: 2, local: 0, next: null, mix: 0 });
  });
  test("Tempo staucht und dehnt Folien und Animation", () => {
    const kurz = reelSeconds(reelSegments(["opener", "journey", "slide"], 10, "kurz"));
    const lang = reelSeconds(reelSegments(["opener", "journey", "slide"], 10, "lang"));
    assert.ok(kurz < 12 && lang > 20);
  });
  test("am Ende bleibt die letzte Folie stehen", () => {
    assert.deepEqual(reelAt(segs, 99), { index: 3, local: 3.5, next: null, mix: 0 });
  });
});
