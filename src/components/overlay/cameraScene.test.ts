import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { cameraSceneRect, cameraWidgetsInSlot, defaultCameraScene, sanitizeCameraScene } from "./sceneLayouts";
import { DEFAULT_FRAME_CONFIG, isGreenscreen, sanitizeFrameConfig } from "./frames";

describe("Kamera-Szene", () => {
  test("Standard: nur Kamera, alle Leisten an, Rahmen mit Greenscreen", () => {
    const d = defaultCameraScene();
    assert.equal(d.variant, "solo");
    assert.equal(d.nameplate && d.socials && d.twitch, true);
    assert.equal(d.greenscreenLook, "framed");
    assert.deepEqual(cameraWidgetsInSlot(d, "t"), ["main", "info", "series"]);
    assert.deepEqual(cameraWidgetsInSlot(d, "b"), ["match", "community", "live"]);
  });

  test("sanitize übernimmt Gültiges und verwirft Unbekanntes", () => {
    const c = sanitizeCameraScene({ variant: "chat", slots: { main: "b", live: "x", foo: "t" }, rotateSeconds: 999, twitch: false, greenscreenLook: "free" })!;
    assert.equal(c.variant, "chat");
    assert.deepEqual(c.slots, { main: "b" });
    assert.equal(c.rotateSeconds, 60);
    assert.equal(c.twitch, false);
    assert.equal(c.nameplate, true);
    assert.equal(c.greenscreenLook, "free");
    assert.equal(sanitizeCameraScene({ variant: "riesig" })!.variant, "solo");
    assert.equal(sanitizeCameraScene("kaputt"), null);
  });

  test("Kamera-Fläche ist 16:9 und liegt im Bild; frei stehend unten bündig", () => {
    for (const v of ["solo", "info", "chat"] as const) {
      for (const free of [false, true]) {
        const r = cameraSceneRect(v, free);
        assert.equal(r.width * 9, r.height * 16);
        assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= 1920 && r.y + r.height <= 1080);
        if (free) assert.equal(r.y + r.height, 1080);
      }
    }
  });

  test("Freistellen gilt je Szene; der alte Schalter für alle wird übernommen", () => {
    assert.equal(isGreenscreen(DEFAULT_FRAME_CONFIG, "game"), false);
    const game = sanitizeFrameConfig({ greenscreen: { game: true } });
    assert.deepEqual(game.greenscreen, { game: true, pause: false, camera: false });
    // Teil-Update ohne Greenscreen lässt ihn stehen, einzelne Szenen lassen sich umschalten.
    assert.deepEqual(sanitizeFrameConfig({ aspect: "4:3" }, game).greenscreen, game.greenscreen);
    assert.deepEqual(sanitizeFrameConfig({ greenscreen: { camera: true } }, game).greenscreen, { game: true, pause: false, camera: true });
    // Früher: ein Schalter für alle Szenen.
    assert.deepEqual(sanitizeFrameConfig({ greenscreen: true }).greenscreen, { game: true, pause: true, camera: true });
    assert.equal(isGreenscreen(null, "camera"), false);
  });
});
