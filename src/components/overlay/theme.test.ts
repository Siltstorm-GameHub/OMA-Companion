import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_THEME, hexToRgb, isDefaultTheme, resolveTheme, sanitizeTheme, themeCssVars, themeSkin, THEME_PRESET_KEYS } from "./theme";
import { parseStreamerConfig } from "./layout";

describe("Overlay-Design", () => {
  test("hexToRgb liest #rgb und #rrggbb, lehnt Unsinn ab", () => {
    assert.equal(hexToRgb("#5eead4"), "94,234,212");
    assert.equal(hexToRgb("#fff"), "255,255,255");
    assert.equal(hexToRgb("red"), null);
    assert.equal(hexToRgb("#12345"), null);
  });

  test("sanitizeTheme lässt nur Bekanntes durch", () => {
    const t = sanitizeTheme({ preset: "neon", accent: "#ABCDEF", accent2: "url(x)", font: "comic", corners: "cut", opacity: 12 });
    assert.deepEqual(t, { preset: "neon", accent: "#abcdef", accent2: null, font: null, corners: "cut", opacity: 50 });
    assert.deepEqual(sanitizeTheme("kaputt"), DEFAULT_THEME);
    assert.equal(sanitizeTheme({ preset: "gibtsnicht" }).preset, "glass");
  });

  test("Standard-Look setzt keine Variablen — das Overlay bleibt wie vorher", () => {
    assert.deepEqual(themeCssVars(DEFAULT_THEME), {});
    assert.ok(isDefaultTheme({ ...DEFAULT_THEME, accent: "#5eead4" }));
    assert.ok(!isDefaultTheme({ ...DEFAULT_THEME, accent: "#ff0000" }));
  });

  test("Jede Vorlage liefert alle Variablen, eigene Regler gewinnen", () => {
    for (const preset of THEME_PRESET_KEYS.filter(p => p !== "glass")) {
      const vars = themeCssVars({ ...DEFAULT_THEME, preset });
      assert.ok(vars["--oma-accent"] && vars["--oma-surface"] && vars["--oma-font"], preset);
    }
    const vars = themeCssVars({ ...DEFAULT_THEME, preset: "arena", accent: "#ff0000", opacity: 60, corners: "round" });
    assert.equal(vars["--oma-accent-rgb"], "255,0,0");
    assert.equal(vars["--oma-surface"], "rgba(10,12,18,0.60)");
    assert.equal(vars["--oma-clip"], "none");
    assert.equal(resolveTheme({ ...DEFAULT_THEME, preset: "arena" }).corners, "cut");
  });

  test("Gespeicherte Einstellungen ohne Design bekommen den Standard", () => {
    assert.deepEqual(parseStreamerConfig(JSON.stringify({ lite: true })).theme, DEFAULT_THEME);
    assert.equal(parseStreamerConfig(JSON.stringify({ theme: { preset: "retro" } })).theme.preset, "retro");
  });

  test("Effekt-Stile: Muster unter der Fläche, eigene Titel-Leiste, Skin an der Wurzel", () => {
    const glitch = themeCssVars(sanitizeTheme({ preset: "glitch", font: "impact" }));
    assert.match(glitch["--oma-surface"], /^repeating-linear-gradient\(.*, rgba\(8,8,12,0\.90\)$/);
    assert.equal(themeSkin(sanitizeTheme({ preset: "glitch" })), "glitch");
    assert.equal(themeSkin(DEFAULT_THEME), undefined);
    assert.match(themeCssVars(sanitizeTheme({ preset: "synthwave" }))["--oma-title-bg"], /^linear-gradient/);
    // Eigene Akzentfarbe gilt auch im Effekt-Stil
    assert.equal(themeCssVars(sanitizeTheme({ preset: "brutal", accent: "#00ff00" }))["--oma-accent-rgb"], "0,255,0");
    assert.equal(themeCssVars(sanitizeTheme({ preset: "brutal" }))["--oma-font"].startsWith("'Arial Black'"), true);
  });
});
