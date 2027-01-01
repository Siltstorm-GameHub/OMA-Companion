import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HOLD_MAX_MS, HOLD_MIN_MS, moveInConfig, NO_LIVE, placeInConfig, sanitizeStudioCamera, sanitizeStudioElements, sanitizeStudioMoves, sanitizeStudioTexts, settleStudioLive,
  studioLivePending, studioSceneElements, takeStudioCommand, withStudioCamera, withStudioElements, withStudioLive, withStudioTexts,
} from "./studioPatch";
import { defaultProfileLayout, defaultStreamerEventLayout, parseStreamerConfig, adaptEventLayout } from "./layout";
import { defaultCameraScene, defaultClipLayout, defaultPauseLayout } from "./sceneLayouts";
import { defaultTwitchLayout } from "./twitchTypes";
import { emptyFrameLayout, pauseCameraHole } from "./frames";
import { nextShown } from "./motion";
import type { StreamerOverlayPayload } from "./types";

const c = parseStreamerConfig(null);
const common = {
  pauseText: null, clips: c.clips, scene: "gameplay", countdownUntil: null, clipSkip: 100, pauseLayout: defaultPauseLayout(), clipLayout: defaultClipLayout(),
  cameraScene: defaultCameraScene(), twitch: { connected: true }, twitchLayout: defaultTwitchLayout(), twitchHidden: [], alerts: c.alerts,
  frameLayout: emptyFrameLayout(), pauseFrameLayout: emptyFrameLayout(), frames: c.frames,
};
const profile = { ...common, mode: "profile", profile: {}, layout: defaultProfileLayout(), profileControl: { hidden: ["rank"], zoom: null } } as unknown as StreamerOverlayPayload;
const league = {
  ...common, mode: "event", eventId: "e", event: { format: "league", control: { hidden: [], scene: "gameplay" } }, layout: adaptEventLayout(defaultStreamerEventLayout(), "league"),
} as unknown as StreamerOverlayPayload;
const hiddenOf = (p: StreamerOverlayPayload) => (p.mode === "event" ? p.event.control.hidden : p.profileControl.hidden) as string[];

test("Studio-Texte: nur gesetzte ersetzen die der Webseite", () => {
  assert.equal(withStudioTexts(profile, sanitizeStudioTexts({ pause: "  " })), profile);
  const p = withStudioTexts(profile, sanitizeStudioTexts({ pause: " Kurz  Kaffee holen ", outro: 5 }));
  assert.equal(p.pauseText, "Kurz Kaffee holen");
  assert.equal(p.clips.outroText, null);
});

test("Studio-Elemente: Szene blendet ein und aus, der Rest bleibt wie im Layout", () => {
  assert.deepEqual(sanitizeStudioElements({ ticker: false, "a b": true, x: 1 }), { ticker: false });
  assert.equal(withStudioElements(profile, {}), profile);
  const p = withStudioElements(profile, { rank: true, community: false, lastSub: false, camera: true, live: false, player: false, alerts: false });
  assert.deepEqual(hiddenOf(p), ["community"]);
  assert.deepEqual(p.twitchHidden, ["lastSub"]);
  assert.ok(p.frameLayout.elements.camera && p.pauseFrameLayout.elements.camera);
  assert.equal(withStudioElements(profile, { camera: true }, "gameplay").pauseFrameLayout.elements.camera, undefined, "Spiel legt in der Pause nichts frei");
  assert.equal(p.pauseLayout.slots.live, undefined);
  assert.equal(p.clipLayout.player, false);
  assert.equal(p.alerts.enabled, false);
  assert.ok(profile.pauseLayout.slots.live && profile.alerts.enabled, "Original bleibt unverändert");
  // Baum passt nicht zur Liga – auch eingeschaltet kommt er nicht
  assert.equal(withStudioElements(league, { bracket: true }).layout.elements["bracket" as never], undefined);
});

test("Studio-Befehle: gelten sofort und weichen dem Server erst, wenn er nachgezogen hat", () => {
  const at = 1_000_000;
  const live = takeStudioCommand(NO_LIVE, { scene: "pause", countdownUntil: at + 60_000, shown: { rank: true, ticker: false } }, at);
  const p = withStudioLive(profile, live);
  assert.equal(p.countdownUntil, at + 60_000);
  assert.deepEqual(hiddenOf(p), []);
  assert.deepEqual(hiddenOf(withStudioLive(league, live)), ["ticker"]);
  assert.equal(settleStudioLive(live, profile, at, at + 60_000), live, "ohne neue Daten (offline) bleibt es dabei");
  const known = { ...profile, scene: "pause", countdownUntil: at + 60_400, profileControl: { hidden: ["ticker"], zoom: null } } as unknown as StreamerOverlayPayload;
  assert.equal(settleStudioLive(live, known, at + 900, at + 1000), live, "alte Antworten schalten nicht zurück");
  assert.equal(studioLivePending(settleStudioLive(live, known, at + 900, at + HOLD_MIN_MS)), false);
  const refused = settleStudioLive(live, profile, at + HOLD_MAX_MS, at + HOLD_MAX_MS);
  assert.equal(refused.scene, undefined);
});

test("Studio-Befehle: nächster Clip springt genau einmal", () => {
  const live = takeStudioCommand(NO_LIVE, { clipSkip: 500 }, 0);
  assert.equal(withStudioLive(profile, live).clipSkip, 500);
  assert.equal(withStudioLive({ ...profile, clipSkip: 500 }, live).clipSkip, 500);
  assert.equal(withStudioLive({ ...profile, clipSkip: 700 }, live).clipSkip, 700, "vom Handy aus geht es weiter");
});

test("Verschieben: Stapel bleibt zusammen, auch mit gerade nicht gezeigten Kacheln", () => {
  const [m] = sanitizeStudioMoves([{ layer: "event", key: "table", x: 10.04, y: 200, w: 900 }, { layer: "event", key: "rank", x: 1, y: 1 }, { layer: "constructor", key: "x" }]);
  assert.deepEqual(m, { layer: "event", key: "table", x: 10, y: 100 });
  const { event } = moveInConfig(c, [m]);
  for (const k of ["table", "bracket", "seriesTable", "participants"] as const) assert.deepEqual([event!.elements[k]!.x, event!.elements[k]!.y], [10, 100], k);
  assert.equal(event!.elements.ticker!.x, 51);
  assert.equal(c.event, null);
  const shown = withStudioLive(league, takeStudioCommand(NO_LIVE, { moves: [m] }, 0));
  assert.equal((shown.layout.elements as Record<string, { x: number }>).participants.x, 10);
});

test("Verschieben: ausgeschalteter Rahmen kommt nicht ins Layout, Alerts kennen drei Plätze", () => {
  const moves = sanitizeStudioMoves([{ layer: "frames", key: "camera", x: 5, y: 5, w: 700 }, { layer: "alerts", key: "alerts", position: "bottom" }, { layer: "alerts", key: "alerts", position: "links" }]);
  assert.equal(moves.length, 2);
  const r = moveInConfig(c, moves);
  assert.equal(r.frameLayout, null);
  assert.equal(r.alerts.position, "bottom");
});

test("Auswahl je Szene: an/aus wie im Layout", () => {
  const s = studioSceneElements(profile, [{ key: "rank", label: "Rang", available: true }]);
  assert.deepEqual(s.gameplay[0], { key: "rank", label: "Rang", available: true, on: true });
  assert.equal(s.gameplay.find(e => e.key === "camera")!.on, false);
  assert.equal(s.pause.find(e => e.key === "match")!.available, false);
  assert.ok(s.outro.some(e => e.key === "raid") && !s.intro.some(e => e.key === "raid"));
});

test("Studio-Befehle: Einschalten holt auch eine Kachel ohne Platz im Layout", () => {
  const rest = Object.fromEntries(Object.entries(league.layout.elements).filter(([k]) => k !== "ticker"));
  const bare = { ...league, layout: { ...league.layout, elements: rest } } as unknown as StreamerOverlayPayload;
  const live = takeStudioCommand(NO_LIVE, { shown: { ticker: true, bracket: true } }, 1000);
  const p = withStudioLive(bare, live);
  assert.ok("ticker" in p.layout.elements);
  assert.ok(!("bracket" in p.layout.elements), "Baum passt nicht zur Liga");
  assert.ok(settleStudioLive(live, bare, 1000, 1000 + HOLD_MIN_MS).shown.ticker, "erst weg, wenn der Server den Platz kennt");
  assert.equal(settleStudioLive(live, league, 1000, 1000 + HOLD_MIN_MS).shown.ticker, undefined);
});

test("placeInConfig: nur fehlende Kacheln kommen dazu", () => {
  const event = defaultStreamerEventLayout();
  const rest = Object.fromEntries(Object.entries(event.elements).filter(([k]) => k !== "ticker")) as typeof event.elements;
  const moved = { ...rest, table: { x: 5, y: 5 } };
  const config = { ...c, event: { ...event, elements: moved } };
  const next = placeInConfig(config, "event", ["ticker", "table", "quatsch"]);
  assert.ok(next.event?.elements.ticker);
  assert.deepEqual(next.event?.elements.table, { x: 5, y: 5 });
  assert.equal(next.profile, config.profile);
  assert.equal(placeInConfig(config, "event", ["table"]), config);
});

test("Event-Steuerung: von der Leitung Ausgeblendetes ist gekennzeichnet", () => {
  const list = studioSceneElements(league, [{ key: "ticker", label: "Match", available: true }, { key: "table", label: "Tabelle", available: true }], ["ticker"]).gameplay;
  assert.equal((list.find(e => e.key === "ticker") as { locked?: boolean }).locked, true);
  assert.equal("locked" in list.find(e => e.key === "table")!, false);
});

test("Stapel: ausgeblendete Kacheln werden übersprungen", () => {
  const items = ["a", "b", "c"] as const;
  assert.equal(nextShown(items, "a", new Set(["b"])), "c");
  assert.equal(nextShown(items, "c", new Set([])), "a");
  assert.equal(nextShown(items, "a", new Set(["b", "c"])), "a");
  assert.equal(nextShown(items, "a", new Set(items)), null);
});

test("Kamera-Rahmen folgt der Kamera im Studio", () => {
  const on = withStudioElements(profile, { camera: true });
  const cam = sanitizeStudioCamera({ x: 960, y: 540, w: 400.4, h: 400, r: 900, over: false, cut: false })!;
  assert.deepEqual(cam, { x: 960, y: 540, w: 400, h: 400, r: 200, over: false, cut: false });
  assert.equal(sanitizeStudioCamera({ x: "1", y: 0, w: 100, h: 100 }), undefined);
  assert.equal(withStudioCamera(on, undefined), on, "ohne Angabe wie im Layout");
  assert.equal(withStudioCamera(profile, cam).frameLayout.elements.camera, undefined, "ausgeschaltet bleibt aus");
  const p = withStudioCamera(on, cam);
  assert.deepEqual(p.frameLayout.elements.camera, { x: 50, y: 50, w: 400 });
  assert.deepEqual(pauseCameraHole(p.pauseFrameLayout, p.frames), { x: 960, y: 540, width: 400, height: 400, radius: 200 });
  assert.equal(pauseCameraHole(withStudioCamera(on, { ...cam, over: true }).pauseFrameLayout, { ...p.frames, cam: { ...cam, over: true } }), null, "Kamera liegt schon oben");
  assert.equal(withStudioCamera(on, null).frameLayout.elements.camera, undefined, "keine Kamera, kein Rahmen");
  const cut = withStudioCamera(on, { ...cam, cut: true });
  assert.ok(cut.frames.greenscreen.game && cut.frameLayout.elements.camera);
  assert.equal(cut.pauseFrameLayout.elements.camera, undefined, "in der Pause verdeckt");
  assert.equal(profile.frames.cam, undefined, "Original bleibt unverändert");
});
