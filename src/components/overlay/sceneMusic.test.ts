import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_CLIP_CONFIG } from "./layout";
import { defaultPauseLayout } from "./sceneLayouts";
import { TRACKS } from "@/lib/music/tracks";
import { cardSoundVolume, sceneMusic, sceneMusicVolume } from "./sceneMusic";

const payload = (clips: Partial<typeof DEFAULT_CLIP_CONFIG>, pauseClips = false) => ({ clips: { ...DEFAULT_CLIP_CONFIG, ...clips }, pauseLayout: { ...defaultPauseLayout(), clips: pauseClips } });

test("Musik ist ab Werk aus und läuft nur in den ruhigen Szenen", () => {
  assert.equal(sceneMusicVolume("pause", payload({})), 0);
  for (const s of ["pause", "intro", "outro", "rewind"] as const) assert.equal(sceneMusicVolume(s, payload({ music: 50 })), 0.5);
  for (const s of ["gameplay", "camera", "clips"] as const) assert.equal(sceneMusicVolume(s, payload({ music: 50 })), 0);
});

test("Clips mit Ton gehen vor", () => {
  const loud = { music: 50, muted: false };
  assert.equal(sceneMusicVolume("intro", payload(loud)), 0);
  assert.equal(sceneMusicVolume("pause", payload(loud, true)), 0);
  assert.equal(sceneMusicVolume("pause", payload(loud)), 0.5);
  assert.equal(sceneMusicVolume("rewind", payload(loud)), 0.5);
});

test("Turniermodus: Event-Song in Intro, Pause und Siegerehrung, sonst OMA Chill", () => {
  const event = { mode: "event" as const, event: { song: "epic" as const }, ...payload({ music: 50 }) };
  for (const s of ["intro", "pause"] as const) assert.deepEqual(sceneMusic(s, event, false), { track: TRACKS.epic, volume: 0.5, skipIntro: false });
  for (const s of ["outro", "rewind"] as const) assert.equal(sceneMusic(s, event, false).track, TRACKS.chill);
  assert.equal(sceneMusic("gameplay", event, false).volume, 0);
  assert.deepEqual(sceneMusic("gameplay", event, true), { track: TRACKS.epic, volume: 0.5, skipIntro: true });
  assert.equal(sceneMusic("gameplay", { ...event, ...payload({}) }, true).volume, 0);
  assert.equal(sceneMusic("pause", { mode: "profile", ...payload({ music: 50 }) }, false).track, TRACKS.chill);
  assert.equal(sceneMusic("pause", { ...event, event: {} }, false).track, TRACKS.chill);
});

test("Klänge zwischen den Clips: nur eingeschaltet und nie über ein Lied", () => {
  assert.equal(cardSoundVolume("clips", payload({})), 0);
  assert.equal(cardSoundVolume("clips", payload({ music: 50 })), 0.5);
  assert.equal(cardSoundVolume("intro", payload({ music: 50 })), 0);
  assert.equal(cardSoundVolume("intro", payload({ music: 50, muted: false })), 0.5);
  assert.equal(cardSoundVolume("pause", payload({ music: 50, muted: false }, true)), 0.5);
  assert.equal(cardSoundVolume("gameplay", payload({ music: 50 })), 0);
});
