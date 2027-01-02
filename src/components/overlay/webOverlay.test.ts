import { test } from "node:test";
import assert from "node:assert/strict";
import { parseOverlayControl, parseStreamerConfig, sanitizeClipConfig } from "./layout";
import { addedTiles, keepWeb, linkConfig, linkControl, linkScene, placeInWeb, sanitizeWebOverlay, toggleWebTile, webOverlayOf, WEB_TILES } from "./webOverlay";
import { activeSetup, applySetup, WEB_SETUPS } from "./webSetups";
import { ELEMENT_SIZE, PROFILE_ELEMENT_SIZE } from "./types";
import { TWITCH_ELEMENT_SIZE } from "./twitchTypes";

const studio = () => parseStreamerConfig(JSON.stringify({
  profile: { elements: { brand: { x: 10, y: 20, scale: 1.3 }, rank: { x: 1, y: 1 }, community: { x: 30, y: 40, cycle: { onSec: 5, offSec: 5 } } }, rotateSeconds: 30 },
  twitchLayout: { elements: { lastFollower: { x: 50, y: 50 }, lastSub: { x: 1, y: 1 } }, rotateSeconds: 14 },
  theme: { preset: "neon" }, eventLook: "off", lite: true, frameLayout: { elements: { camera: { x: 50, y: 50, w: 480 } }, rotateSeconds: 14 },
  alerts: { enabled: false, volume: 10 }, pauseText: "Kaffee", cameraScene: { variant: "chat" },
}));

test("Bestehende Overlays behalten Platz und Größe der Kacheln, die es noch gibt", () => {
  const w = webOverlayOf(studio());
  assert.deepEqual(w.profile, { brand: { x: 10, y: 20, scale: 1.3 }, community: { x: 30, y: 40 }, lastFollower: { x: 50, y: 50 } });
  assert.deepEqual(Object.keys(w.event).sort(), [...WEB_TILES.event].sort());
  assert.equal(w.lite, true);
  assert.equal(w.alerts, false);
});

test("Der OBS-Link zeigt immer OMA Glas, Event-Looks und keinen Kamera-Rahmen", () => {
  const before = studio();
  const c = linkConfig(before, "profile");
  assert.equal(c.theme.preset, "glass");
  assert.equal(c.eventLook, "full");
  assert.equal(c.frameLayout, null);
  assert.equal(c.cameraScene, null);
  assert.equal(c.pauseText, null);
  assert.deepEqual(c.themeRules, []);
  assert.deepEqual(Object.keys(c.twitchLayout!.elements), ["lastFollower"]);
  assert.equal("lastFollower" in c.profile!.elements, false);
  assert.equal("rank" in c.profile!.elements, false);
  assert.deepEqual(before, studio()); // das Design des Programms bleibt, wie es ist
});

test("Kamera-Szene fällt auf die Spiel-Szene zurück", () => {
  assert.equal(linkScene("camera"), "gameplay");
  assert.equal(linkScene("pause"), "pause");
  assert.equal(linkControl({ ...parseOverlayControl(null), scene: "camera" }).scene, "gameplay");
});

test("Gespeicherter Stand: nur erlaubte Felder, alles darf aus sein, übersteht die Rundreise", () => {
  assert.equal(sanitizeWebOverlay(null), null);
  const empty = sanitizeWebOverlay({ profile: {}, event: {} })!;
  assert.deepEqual([empty.profile, empty.event], [{}, {}]);
  const w = sanitizeWebOverlay({ profile: { rank: { x: 1, y: 1 }, nextEvent: { x: 5, y: 6, scale: 1.14, cycle: { onSec: 1, offSec: 1 } } }, event: {}, theme: "neon", lite: "ja" })!;
  assert.deepEqual(w.profile, { nextEvent: { x: 5, y: 6, scale: 1.15 } });
  assert.equal("theme" in w, false);
  assert.equal(w.lite, false);
  assert.deepEqual(parseStreamerConfig(JSON.stringify({ ...studio(), web: w })).web, w);
  assert.deepEqual(parseStreamerConfig(JSON.stringify({ web: empty })).web, empty);
});

test("Logo und letzter Follower gelten für beide Ansichten, Plätze bleiben beim Ausschalten erhalten", () => {
  const w = webOverlayOf(studio());
  const off = toggleWebTile(w, "event", "brand", false);
  assert.equal(off.profile.brand, undefined);
  assert.equal(off.event.brand, undefined);
  const on = toggleWebTile(off, "event", "brand", true, { profile: w.profile, event: w.event });
  assert.deepEqual(on, w);
  assert.deepEqual(addedTiles(off, on), ["brand", "brand"]);
  assert.equal(toggleWebTile(w, "event", "table", false).profile.brand, w.profile.brand);
  assert.ok(placeInWeb(off, "profile", ["nextEvent", "rank"]).profile.nextEvent);
  assert.deepEqual(w, webOverlayOf(studio()));
});

test("Änderungen im Programm lassen den OBS-Link in Ruhe", () => {
  const kept = keepWeb(studio());
  const later = { ...kept, profile: { elements: {}, rotateSeconds: 14 }, lite: false };
  assert.deepEqual(webOverlayOf(later), webOverlayOf(studio()));
});

test("Fertige Setups: eindeutig, im Bild, ohne Überlappung (außer gestapelten Turnierkacheln)", () => {
  const size = { ...PROFILE_ELEMENT_SIZE, ...ELEMENT_SIZE, ...TWITCH_ELEMENT_SIZE } as Record<string, { width: number; height: number }>;
  const w = webOverlayOf(parseStreamerConfig(null));
  for (const s of WEB_SETUPS) {
    const applied = applySetup(w, s);
    assert.equal(activeSetup(applied), s.key);
    assert.deepEqual(sanitizeWebOverlay(applied), applied, s.key);
    for (const view of ["profile", "event"] as const) {
      const boxes = Object.entries(s[view]).map(([k, e]) => ({ k, x: e!.x * 19.2, y: e!.y * 10.8, w: size[k].width * (e!.scale ?? 1), h: size[k].height * (e!.scale ?? 1) }));
      for (const b of boxes) assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1921 && b.y + b.h <= 1081, `${s.key} ${view} ${b.k}`);
      for (const a of boxes) for (const b of boxes) {
        if (a.k >= b.k || (a.x === b.x && a.y === b.y)) continue;
        assert.ok(a.x + a.w <= b.x + 1 || b.x + b.w <= a.x + 1 || a.y + a.h <= b.y + 1 || b.y + b.h <= a.y + 1, `${s.key} ${view}: ${a.k} über ${b.k}`);
      }
    }
  }
});

test("OMA-Musik: ab Werk aus, eingeschaltet kommt sie beim OBS-Link an", () => {
  const c = parseStreamerConfig(null);
  assert.equal(linkConfig(c, "profile").clips.music, 0);
  const web = sanitizeWebOverlay({ ...webOverlayOf(c), music: 40 })!;
  assert.equal(linkConfig({ ...c, web }, "event").clips.music, 40);
});

test("OMA-Musik: OBS-Link und OMA Hub Studio haben getrennte Einstellungen", () => {
  const studio = keepWeb({ ...parseStreamerConfig(null), clips: sanitizeClipConfig({ music: 80 }) });
  for (const view of ["profile", "event"] as const) assert.equal(linkConfig(studio, view).clips.music, 0); // im Programm an: OBS bleibt still
  const both = parseStreamerConfig(JSON.stringify({ ...studio, web: sanitizeWebOverlay({ ...webOverlayOf(studio), music: 40 }) }));
  assert.equal(both.clips.music, 80); // am Link geändert: das Programm behält seine
  assert.equal(linkConfig({ ...both, clips: { ...both.clips, music: 0 } }, "profile").clips.music, 40); // im Programm aus: OBS spielt weiter
});
