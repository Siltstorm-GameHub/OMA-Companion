import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { baseOverlayTheme, matchThemeRule, sanitizeThemeRules, THEME_RULES_MAX } from "./themeRules";
import { effectiveOverlayTheme } from "./eventLook";
import { DEFAULT_THEME } from "./theme";
import { parseStreamerConfig } from "./layout";

const own = { ...DEFAULT_THEME, preset: "flat" as const };
const rules = sanitizeThemeRules([
  { id: "g1", kind: "game", key: "Rocket League", label: "Rocket League", theme: { preset: "arena" } },
  { id: "s1", kind: "series", key: "series-42", label: "Rocket Nights", theme: { preset: "synthwave" } },
  { id: "g2", kind: "game", key: "Tom Clancy's Rainbow Six Siege", label: "R6", theme: { preset: "brutal" } },
]);

describe("Eigene Design-Regeln", () => {
  test("Prüfen: Unbekanntes, Leeres und Doppeltes fällt weg, Höchstzahl gilt", () => {
    const r = sanitizeThemeRules([
      { kind: "game", key: "Rocket League", theme: { preset: "arena" } },
      { kind: "game", key: "rocket-league", theme: { preset: "neon" } },
      { kind: "planet", key: "x" },
      { kind: "series", key: "   " },
      "kaputt",
    ]);
    assert.equal(r.length, 1);
    assert.equal(r[0].theme.preset, "arena");
    assert.equal(r[0].label, "Rocket League");
    const many = Array.from({ length: 20 }, (_, i) => ({ kind: "game", key: `Spiel ${i}` }));
    assert.equal(sanitizeThemeRules(many).length, THEME_RULES_MAX);
    assert.deepEqual(sanitizeThemeRules("nein"), []);
  });

  test("Reihe vor Spiel, Spielnamen tolerant", () => {
    assert.equal(matchThemeRule(rules, { seriesId: "series-42", game: "Rocket League" })?.id, "s1");
    assert.equal(matchThemeRule(rules, { seriesId: "andere", game: "ROCKET LEAGUE" })?.id, "g1");
    assert.equal(matchThemeRule(rules, { game: "Rainbow Six Siege" })?.id, "g2");
    assert.equal(matchThemeRule(rules, { game: "Minecraft" }), null);
    assert.equal(matchThemeRule(rules, {}), null);
  });

  test("Grundstil: Regel oder eigener Stil", () => {
    assert.equal(baseOverlayTheme(own, rules, { game: "Rocket League" }).theme.preset, "arena");
    assert.equal(baseOverlayTheme(own, rules, { game: null }).theme, own);
  });

  test("Zusammen mit Event-Looks: Regel liegt unter dem Event-Look", () => {
    const base = baseOverlayTheme(own, rules, { game: "Rocket League" }).theme;
    const look = { theme: { ...DEFAULT_THEME, preset: "glitch" as const }, original: false, fromSeries: false };
    assert.equal(effectiveOverlayTheme(base, look, "own").theme.preset, "arena");
    const colors = effectiveOverlayTheme(base, look, "colors").theme;
    assert.equal(colors.preset, "arena");
    assert.equal(colors.accent, "#00f0ff");
    assert.equal(effectiveOverlayTheme(base, { ...look, original: true }, "own").theme.preset, "glitch");
  });

  test("Ohne gespeicherte Regeln: keine", () => {
    assert.deepEqual(parseStreamerConfig(JSON.stringify({ lite: true })).themeRules, []);
  });
});
