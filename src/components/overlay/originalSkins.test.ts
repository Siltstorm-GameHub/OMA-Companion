import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_THEME, ORIGINAL_PRESET_KEYS, SKIN_CSS, THEME_PRESETS, isOriginalPreset, sanitizeTheme, themeSkin } from "./theme";
import { parseLookJson, effectiveOverlayTheme } from "./eventLook";
import { sanitizeThemeRules } from "./themeRules";
import { parseStreamerConfig } from "./layout";
import { hasAmbient } from "./SkinAmbient";
import { BLOCK_PIECES } from "./originalSkins";

describe("Original-Designs", () => {
  test("Nur als Look eines Events oder einer Reihe – nie als eigener Stil", () => {
    assert.equal(sanitizeTheme({ preset: "xmas" }).preset, "glass");
    assert.equal(sanitizeTheme({ preset: "xmas" }, { originals: true }).preset, "xmas");
    assert.equal(parseLookJson(JSON.stringify({ preset: "blocks", accent: "#ff0000" }))?.preset, "blocks");
    assert.equal(parseStreamerConfig(JSON.stringify({ theme: { preset: "jubilee" } })).theme.preset, "glass");
    assert.equal(sanitizeThemeRules([{ kind: "game", key: "Rocket League", theme: { preset: "leaderboard" } }])[0].theme.preset, "glass");
  });

  test("Jedes Original-Design hat eigene Verzierungen, Titel und Pausen-Partikel", () => {
    for (const key of ORIGINAL_PRESET_KEYS) {
      assert.ok(isOriginalPreset(key), key);
      assert.equal(themeSkin({ ...DEFAULT_THEME, preset: key }), key);
      assert.ok(SKIN_CSS.includes(`[data-oma-skin="${key}"] [data-oma-orn="a"]`), `${key}: Verzierung`);
      assert.ok(SKIN_CSS.includes(`[data-oma-skin="${key}"] [data-oma-pause-title]`), `${key}: Pausentitel`);
      assert.ok(hasAmbient(key), `${key}: Partikel`);
      assert.ok(THEME_PRESETS[key].label && THEME_PRESETS[key].hint, key);
    }
    assert.ok(!isOriginalPreset("glass"));
    assert.ok(!hasAmbient("glitch"));
  });

  test("Leaderboard: eigene Saisonfarbe bleibt, das Design wird erzwungen", () => {
    const look = { theme: { ...DEFAULT_THEME, preset: "leaderboard" as const, accent: "#f5c518" }, original: true, fromSeries: true };
    const t = effectiveOverlayTheme({ ...DEFAULT_THEME, preset: "neon" }, look, "own").theme;
    assert.equal(t.preset, "leaderboard");
    assert.equal(t.accent, "#f5c518");
  });

  test("Blocksteine kommen als gültige SVG-Grafik", () => {
    assert.equal(BLOCK_PIECES.length, 7);
    for (const p of BLOCK_PIECES) {
      assert.ok(p.url.startsWith('url("data:image/svg+xml,'));
      assert.ok(p.w * p.h >= 4);
    }
  });
});
