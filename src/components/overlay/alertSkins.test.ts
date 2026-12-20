import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_ALERT_CONFIG, resolveAlertSound, sanitizeAlertConfig } from "./twitchTypes";
import { THEME_PRESET_KEYS } from "./theme";
import { ALERT_SKIN_CSS } from "./alertSkins";

describe("Alerts „Wie Stil“", () => {
  test("Standard folgt dem Stil, eine feste Wahl bleibt erhalten", () => {
    assert.equal(DEFAULT_ALERT_CONFIG.style, "theme");
    assert.equal(DEFAULT_ALERT_CONFIG.sound, "theme");
    const kept = sanitizeAlertConfig({ style: "banner", sound: "coin" });
    assert.equal(kept.style, "banner");
    assert.equal(kept.sound, "coin");
    assert.equal(sanitizeAlertConfig({ style: "theme", sound: "theme" }).style, "theme");
  });

  test("jeder Stil hat einen Ton, „Wie Stil“ wechselt mit", () => {
    for (const key of THEME_PRESET_KEYS) assert.notEqual(resolveAlertSound("theme", key), "theme", key);
    assert.equal(resolveAlertSound("theme", "xmas"), "bells");
    assert.equal(resolveAlertSound("theme", "synthwave"), "synth");
    assert.equal(resolveAlertSound("theme", null), "chime");
    assert.equal(resolveAlertSound("pop", "xmas"), "pop");
  });

  test("jeder Stil hat einen eigenen Alert-Auftritt", () => {
    for (const skin of ["glass", "neon", "flat", "arena", "retro", "brutal", "glitch", "synthwave", "leaderboard", "levelup", "blocks", "xmas", "birthday", "jubilee", "charity"]) {
      assert.ok(ALERT_SKIN_CSS.includes(`[data-oma-skin="${skin}"]`), skin);
    }
  });
});
