import { test } from "node:test";
import assert from "node:assert/strict";
import { drivenByStudio, TRANSITION_BY_PRESET, TRANSITION_TIMING, transitionVariant } from "./sceneTransition";
import { THEME_PRESET_KEYS } from "./theme";

test("Übergänge: jeder Stil (auch Originals) hat eine Blende, Leicht-Modus blendet nur ab", () => {
  for (const key of THEME_PRESET_KEYS) assert.ok(TRANSITION_BY_PRESET[key], key);
  assert.equal(transitionVariant("glitch", false), "glitch");
  assert.equal(transitionVariant("glitch", true), "fade");
  assert.equal(transitionVariant(undefined, false), "wipe");
});

test("Übergänge: nur mit studio=1 blendet das Studio selbst über, OBS-Quellen behalten die Blende", () => {
  assert.equal(drivenByStudio("?token=abc&studio=1"), true);
  for (const s of ["", "?token=abc", "?token=abc&scene=pause", "?studio=0"]) assert.equal(drivenByStudio(s), false, s);
});

test("Übergänge: getauscht wird, solange die Blende abdeckt — vor ihrem Ende", () => {
  for (const [v, t] of Object.entries(TRANSITION_TIMING)) {
    assert.ok(t.swap > 0 && t.swap < t.total, v);
    assert.ok(t.total <= 1200, `${v} bleibt kurz`);
  }
});
