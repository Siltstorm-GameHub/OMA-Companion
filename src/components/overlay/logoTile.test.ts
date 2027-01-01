import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDemoEventState } from "@/lib/overlay-demo";
import { mergeNameTile } from "./frames";
import { parseStreamerConfig } from "./layout";
import { combinedElementStyle } from "./motion";
import { withOneLogoTile, withStudioElements } from "./studioPatch";
import type { StreamerOverlayPayload } from "./types";

const at = (x: number, y: number) => ({ x, y });
const layout = (elements: Record<string, { x: number; y: number }>) => ({ elements, rotateSeconds: 14 });

test("Nur das Namensbanner war an: Logo & Kanal steht jetzt an dessen Platz, in beiden Ansichten", () => {
  const c = parseStreamerConfig(JSON.stringify({ profile: layout({ rank: at(1, 1) }), event: layout({ table: at(2, 2) }), frameLayout: layout({ nameplate: at(73.5, 63.5), camera: at(70, 70) }) }));
  assert.deepEqual(c.profile?.elements.brand, at(73.5, 63.5));
  assert.deepEqual(c.event?.elements.brand, at(73.5, 63.5));
  assert.deepEqual(Object.keys(c.frameLayout!.elements), ["camera"]);
  assert.deepEqual(parseStreamerConfig(JSON.stringify(c)), c);
});

test("Waren beide an, bleibt die Logo-Kachel an ihrem Platz; die Pause behält ihre", () => {
  const c = parseStreamerConfig(JSON.stringify({ profile: layout({ brand: at(1, 1) }), frameLayout: layout({ nameplate: at(73.5, 63.5) }), pauseFrameLayout: layout({ nameplate: at(4, 66) }) }));
  assert.deepEqual(c.profile?.elements.brand, at(1, 1));
  assert.equal(c.frameLayout, null);
  assert.deepEqual(c.pauseFrameLayout?.elements.nameplate, at(4, 66));
});

test("Ohne Banner bleibt alles, wie es ist", () => {
  const frames = layout({ camera: at(1, 1) });
  const l = layout({ rank: at(1, 1) });
  const m = mergeNameTile(frames, [l]);
  assert.equal(m.frames, frames);
  assert.equal(m.layouts[0], l);
});

test("Daten einer älteren Webseite und Szenen mit eigenem Namensbanner", () => {
  const p = { mode: "profile", layout: layout({ rank: at(1, 1) }), frameLayout: layout({ nameplate: at(9, 9) }) } as unknown as StreamerOverlayPayload;
  const one = withOneLogoTile(p);
  assert.deepEqual((one.layout.elements as Record<string, unknown>).brand, at(9, 9));
  assert.equal(one.frameLayout.elements.nameplate, undefined);
  assert.equal(withOneLogoTile(one), one);
  const full = { ...p, frameLayout: layout({}), twitchLayout: layout({}), pauseFrameLayout: layout({}), twitchHidden: [], pauseLayout: { slots: {} }, clipLayout: {}, cameraScene: { slots: {} }, alerts: {}, profileControl: { hidden: [], zoom: null } } as unknown as StreamerOverlayPayload;
  const shown = withStudioElements(full, { nameplate: true }, "gameplay");
  assert.ok((shown.layout.elements as Record<string, unknown>).brand);
  assert.equal(shown.frameLayout.elements.nameplate, undefined);
});

test("Turnierstand: nur wer mitspielt, und von Haus aus an", async () => {
  require.extensions[".css"] = () => undefined; // die Tabelle bringt ein Stylesheet mit
  const { streamerStatus } = await import("./logoInfo");
  const s = buildDemoEventState({ id: "x", name: "X", username: "x", image: null, twitchLogin: "x", rankPoints: 0 }, "liga");
  const me = s.participants[0];
  assert.ok(streamerStatus({ ...s, streamer: { ...s.streamer!, id: me.userId } }));
  assert.equal(streamerStatus({ ...s, streamer: { ...s.streamer!, id: "zuschauer" } }), null);
  assert.equal(parseStreamerConfig("{}").statusHint, true);
  assert.equal(parseStreamerConfig(JSON.stringify({ statusHint: false })).statusHint, false);
});

test("Ruhende Kacheln tragen weder Filter noch Transformation (sonst werden sie verkleinert unscharf)", () => {
  const still = combinedElementStyle({ opacity: 1, filter: "none", transform: "none" }, undefined, true);
  assert.equal(still.filter, "none");
  assert.equal(still.transform, "none");
  assert.equal(combinedElementStyle({ transform: "none" }, 1.3, true).transform, "scale(1.3)");
});
