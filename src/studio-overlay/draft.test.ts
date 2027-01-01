import { test } from "node:test";
import assert from "node:assert/strict";
import { parseStreamerConfig, defaultProfileLayout, defaultStreamerEventLayout } from "@/components/overlay/layout";
import { defaultCameraScene, defaultClipLayout, defaultPauseLayout } from "@/components/overlay/sceneLayouts";
import { defaultTwitchLayout } from "@/components/overlay/twitchTypes";
import { emptyFrameLayout } from "@/components/overlay/frames";
import { changedFields, draftFrom, previewPayload, type PreviewSeed } from "./draft";

const c = parseStreamerConfig(null);
const settings = {
  initialLayouts: { event: defaultStreamerEventLayout(), profile: defaultProfileLayout(), pause: defaultPauseLayout(), clips: defaultClipLayout(), camera: defaultCameraScene(), twitch: defaultTwitchLayout(), frames: emptyFrameLayout(), pauseFrames: emptyFrameLayout() },
  initialPauseText: "Gleich zurück", initialLite: false, initialSceneTransitions: true, initialTogetherHint: false, initialPauseBackground: c.pauseBackground, initialClips: c.clips,
  initialAlerts: c.alerts, initialTheme: c.theme, initialEventLook: c.eventLook, initialThemeRules: [], initialFrames: c.frames, initialFollowGoal: 500, initialCommunityChat: c.communityChat,
} as unknown as Parameters<typeof draftFrom>[0];
const streamer = { id: "u1", name: "Test", username: "test", image: null, twitchLogin: "test", rankPoints: 10 };
const seed = { payload: { mode: "event", streamer, raidTips: [], communityChat: [], chatLogos: {} }, profile: null } as unknown as PreviewSeed;

test("Entwurf: bestehende Einstellungen werden übernommen, ohne Änderung ist nichts zu speichern", () => {
  const d = draftFrom(settings);
  assert.equal(d.pauseText, "Gleich zurück");
  assert.equal(d.followGoal, 500);
  assert.deepEqual(changedFields(d, structuredClone(d)), {});
});

test("Entwurf: nur geänderte Felder werden geschickt", () => {
  const d = draftFrom(settings);
  assert.deepEqual(changedFields(d, { ...d, lite: true, pauseText: null }), { lite: true, pauseText: null });
});

test("Vorschau: zeigt den Entwurf, auch wenn gerade ein Turnier läuft, und bleibt still", () => {
  const d = { ...draftFrom(settings), pauseText: "Neu", clips: { ...c.clips, muted: false } };
  const p = previewPayload(seed, d, { mode: "profile", demo: "liga", scene: "pause" });
  assert.equal(p.mode, "profile");
  assert.equal(p.pauseText, "Neu");
  assert.equal(p.clips.muted, true);
  assert.equal(p.twitch?.followGoal, 500);
  assert.equal(p.mode === "profile" && p.profile.id, "u1");
  const e = previewPayload(seed, d, { mode: "event", demo: "ko", scene: "gameplay" });
  assert.ok(e.mode === "event" && e.layout.elements.bracket && !e.layout.elements.table);
});
