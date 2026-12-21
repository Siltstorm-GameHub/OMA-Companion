import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { CAMERA_WIDTH, DEFAULT_FRAME_CONFIG, cameraRect, cameraSize, sanitizeFrameConfig } from "./frames";
import { parseStreamerConfig, sanitizeLayout } from "./layout";
import { FRAME_ELEMENT_KEYS } from "./frames";

describe("Rahmen-Ebene", () => {
  test("Kamera-Größe folgt Breite und Seitenverhältnis", () => {
    assert.deepEqual(cameraSize({ x: 0, y: 0, w: 640 }, "16:9"), { width: 640, height: 360 });
    assert.deepEqual(cameraSize({ x: 0, y: 0, w: 300 }, "1:1"), { width: 300, height: 300 });
    assert.deepEqual(cameraSize({ x: 0, y: 0 }, "4:3"), { width: CAMERA_WIDTH.default, height: 360 });
  });

  test("cameraRect rechnet Prozent in OBS-Pixel um", () => {
    const layout = { elements: { camera: { x: 50, y: 50, w: 480 } }, rotateSeconds: 14 };
    assert.deepEqual(cameraRect(layout, "16:9"), { x: 960, y: 540, width: 480, height: 270 });
    assert.equal(cameraRect({ elements: {}, rotateSeconds: 14 }, "16:9"), null);
  });

  test("Layout behält die Kamera-Breite und begrenzt sie", () => {
    const l = sanitizeLayout({ elements: { camera: { x: 10, y: 10, w: 99999 }, socials: { x: 1, y: 1 } } }, FRAME_ELEMENT_KEYS);
    assert.equal(l?.elements.camera?.w, CAMERA_WIDTH.max);
    assert.equal(l?.elements.socials?.w, undefined);
    // Leer = keine Rahmen-Ebene
    assert.equal(sanitizeLayout({ elements: {} }, FRAME_ELEMENT_KEYS), null);
  });

  test("sanitizeFrameConfig filtert Unbekanntes und leere Einträge", () => {
    const c = sanitizeFrameConfig({
      aspect: "21:9", style: "glow", nameSub: "  Heute:   Rocket League  ",
      socials: [{ platform: "youtube", handle: "@oma" }, { platform: "myspace", handle: "x" }, { platform: "x", handle: "   " }],
    });
    assert.deepEqual(c, { aspect: "16:9", style: "glow", nameSub: "Heute: Rocket League", socials: [{ platform: "youtube", handle: "@oma" }], greenscreen: { game: false, pause: false, camera: false } });
    // Teil-Update: nicht mitgeschickte Felder bleiben
    assert.equal(sanitizeFrameConfig({ style: "clean" }, { ...DEFAULT_FRAME_CONFIG, aspect: "1:1" }).aspect, "1:1");
  });

  test("Ohne gespeicherte Rahmen bleibt die Ebene leer", () => {
    const config = parseStreamerConfig(JSON.stringify({ lite: true }));
    assert.equal(config.frameLayout, null);
    assert.equal(config.pauseFrameLayout, null);
    assert.deepEqual(config.frames, DEFAULT_FRAME_CONFIG);
  });
});
