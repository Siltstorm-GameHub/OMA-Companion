import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { effectiveOverlayTheme, parseLookJson, pickEventLook, sanitizeEventLookPref } from "./eventLook";
import { DEFAULT_THEME, THEME_PRESETS } from "./theme";
import { parseStreamerConfig } from "./layout";

const own = { ...DEFAULT_THEME, preset: "flat" as const, font: "mono" as const };
const eventTheme = { ...DEFAULT_THEME, preset: "glitch" as const };

describe("Event-Looks", () => {
  test("Look des Events vor dem der Reihe, kaputtes JSON = keiner", () => {
    const series = JSON.stringify({ preset: "synthwave" });
    assert.equal(pickEventLook(JSON.stringify({ preset: "brutal" }), series, false)?.theme.preset, "brutal");
    const inherited = pickEventLook(null, series, false);
    assert.equal(inherited?.theme.preset, "synthwave");
    assert.equal(inherited?.fromSeries, true);
    assert.equal(pickEventLook("{kaputt", null, false), null);
    assert.equal(parseLookJson("null"), null);
  });

  test("Ohne Event-Look gilt immer der eigene Stil", () => {
    assert.deepEqual(effectiveOverlayTheme(own, null, "full"), { theme: own, source: "own", enforced: false });
  });

  test("Wahl des Streamers: ganz, nur Farben oder eigener Stil", () => {
    const look = { theme: eventTheme, original: false, fromSeries: false };
    assert.equal(effectiveOverlayTheme(own, look, "full").theme.preset, "glitch");
    const colors = effectiveOverlayTheme(own, look, "colors");
    assert.equal(colors.source, "colors");
    assert.equal(colors.theme.preset, "flat");
    assert.equal(colors.theme.font, "mono");
    assert.equal(colors.theme.accent, THEME_PRESETS.glitch.accent);
    assert.equal(colors.theme.accent2, THEME_PRESETS.glitch.accent2);
    assert.equal(effectiveOverlayTheme(own, look, "own").theme, own);
  });

  test("OMA Originals erzwingen ihren Look", () => {
    const look = { theme: eventTheme, original: true, fromSeries: true };
    const r = effectiveOverlayTheme(own, look, "own");
    assert.equal(r.theme.preset, "glitch");
    assert.equal(r.enforced, true);
  });

  test("Einstellung wird geprüft, Standard ist übernehmen", () => {
    assert.equal(sanitizeEventLookPref("colors"), "colors");
    assert.equal(sanitizeEventLookPref("egal"), "full");
    assert.equal(parseStreamerConfig(JSON.stringify({ lite: true })).eventLook, "full");
  });
});
