import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { defaultClipLayout, defaultPauseLayout, sanitizeClipWidgets, sanitizePauseWidgets, widgetsInSlot } from "./sceneLayouts";

describe("Feste Plätze der Pause", () => {
  test("Standard: vier Plätze, Event- und Normal-Widgets teilen sich die rechte Spalte", () => {
    const d = defaultPauseLayout();
    assert.deepEqual(widgetsInSlot(d, "lt"), ["main"]);
    assert.deepEqual(widgetsInSlot(d, "rt"), ["info", "community"]);
    assert.deepEqual(widgetsInSlot(d, "rb"), ["match", "live"]);
    assert.equal(d.footer, true);
    assert.equal(d.clips, false);
  });

  test("Unbekannte Plätze und Widgets fliegen raus, Takt wird begrenzt", () => {
    const w = sanitizePauseWidgets({ slots: { main: "rt", info: "mitte", quatsch: "lt" }, clips: true, rotateSeconds: 999 });
    assert.deepEqual(w, { slots: { main: "rt" }, clips: true, footer: true, rotateSeconds: 60 });
    assert.equal(sanitizePauseWidgets("kaputt"), null);
  });
});

describe("Feste Widgets in Intro · Clips · Outro", () => {
  test("Standard alles an, ausgeschaltetes bleibt aus", () => {
    assert.deepEqual(defaultClipLayout(), { title: true, player: true, footer: true, raid: true });
    assert.deepEqual(sanitizeClipWidgets({ title: true, player: false, footer: true, raid: false }), { title: true, player: false, footer: true, raid: false });
    assert.equal(sanitizeClipWidgets({}), null);
  });
});
