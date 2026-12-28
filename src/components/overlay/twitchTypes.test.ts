import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  sanitizeAlertConfig, DEFAULT_ALERT_CONFIG, alertText, alertDetail, alertWanted, sanitizeFollowGoal, defaultTwitchLayout,
} from "./twitchTypes";
import { parseStreamerConfig, sanitizeControl } from "./layout";

describe("Twitch-Alerts", () => {
  test("Ohne Angaben gelten die Standardwerte", () => {
    assert.deepEqual(sanitizeAlertConfig(undefined), DEFAULT_ALERT_CONFIG);
    assert.deepEqual(sanitizeAlertConfig("Unsinn"), DEFAULT_ALERT_CONFIG);
  });

  test("Werte werden geprüft und begrenzt", () => {
    const c = sanitizeAlertConfig({
      style: "neon", accent: "#FF00AA", position: "bottom", durationSec: 99, volume: -5, sound: "laut",
      types: { cheer: { min: 100, text: "  {name}   gibt {amount} Bits  ", accent: "rot" }, raid: { enabled: false } },
    });
    assert.equal(c.style, "neon");
    assert.equal(c.accent, "#ff00aa");
    assert.equal(c.position, "bottom");
    assert.equal(c.durationSec, 20);
    assert.equal(c.volume, 0);
    assert.equal(c.sound, DEFAULT_ALERT_CONFIG.sound);
    assert.equal(c.types.cheer.min, 100);
    assert.equal(c.types.cheer.text, "{name} gibt {amount} Bits");
    assert.equal(c.types.cheer.accent, null);
    assert.equal(c.types.raid.enabled, false);
    assert.equal(c.types.follow.text, DEFAULT_ALERT_CONFIG.types.follow.text);
  });

  test("Teil-Update behält die übrigen Felder", () => {
    const base = sanitizeAlertConfig({ style: "trophy", types: { follow: { text: "Hallo {name}" } } });
    const next = sanitizeAlertConfig({ accent: "#123456" }, base);
    assert.equal(next.style, "trophy");
    assert.equal(next.accent, "#123456");
    assert.equal(next.types.follow.text, "Hallo {name}");
    // Leerer Text → Standardtext statt leerem Alert
    assert.equal(sanitizeAlertConfig({ types: { follow: { text: "   " } } }).types.follow.text, DEFAULT_ALERT_CONFIG.types.follow.text);
  });

  test("ALLY ist anfangs aus und bleibt bei Teil-Updates, wie er ist", () => {
    assert.equal(sanitizeAlertConfig({ ally: "ja" }).ally, false);
    const on = sanitizeAlertConfig({ ally: true });
    assert.equal(on.ally, true);
    assert.equal(sanitizeAlertConfig({ volume: 10 }, on).ally, true);
  });

  test("Platzhalter und Zusatzzeile", () => {
    assert.equal(alertText("{name} cheert {amount} Bits!", { name: "Bit", amount: 1500, tier: null }), "Bit cheert 1.500 Bits!");
    assert.equal(alertText("{name} ({tier})", { name: "A", amount: null, tier: "2000" }), "A (Stufe 2)");
    assert.equal(alertDetail({ type: "sub", amount: 7, tier: "1000" }), "7 Monate · Stufe 1");
    assert.equal(alertDetail({ type: "sub", amount: 1, tier: null }), null);
    assert.equal(alertDetail({ type: "follow", amount: null, tier: null }), null);
  });

  test("Mindestmengen und Abschalten", () => {
    const c = sanitizeAlertConfig({ types: { cheer: { min: 100 } } });
    assert.equal(alertWanted(c, { type: "cheer", amount: 99 }), false);
    assert.equal(alertWanted(c, { type: "cheer", amount: 100 }), true);
    assert.equal(alertWanted(c, { type: "follow", amount: null }), true);
    assert.equal(alertWanted({ ...c, enabled: false }, { type: "follow", amount: null }), false);
  });

  test("Follower-Ziel", () => {
    assert.equal(sanitizeFollowGoal("1000"), 1000);
    assert.equal(sanitizeFollowGoal(0), null);
    assert.equal(sanitizeFollowGoal("abc"), null);
    assert.equal(sanitizeFollowGoal(1e12), 10_000_000);
  });

  test("Gespeicherte Overlay-Einstellungen: Twitch-Teil übersteht die Rundreise", () => {
    const json = JSON.stringify({ alerts: { style: "banner" }, followGoal: 500, twitchLayout: { elements: { lastSub: { x: 10, y: 20 } }, rotateSeconds: 14 } });
    const c = parseStreamerConfig(json);
    assert.equal(c.alerts.style, "banner");
    assert.equal(c.followGoal, 500);
    assert.deepEqual(c.twitchLayout?.elements, { lastSub: { x: 10, y: 20 } });
    const again = parseStreamerConfig(JSON.stringify(c));
    assert.deepEqual(again, c);
    // Ältere Einstellungen ohne Twitch-Teil
    const old = parseStreamerConfig(JSON.stringify({ lite: true }));
    assert.equal(old.twitchLayout, null);
    assert.deepEqual(old.alerts, DEFAULT_ALERT_CONFIG);
    assert.ok(Object.keys(defaultTwitchLayout().elements).length === 3);
  });

  test("Live-Steuerung kann Twitch-Kacheln ausblenden", () => {
    assert.deepEqual(sanitizeControl({ hidden: ["lastFollower", "followGoal", "quatsch"] }).hidden, ["lastFollower", "followGoal"]);
  });
});
