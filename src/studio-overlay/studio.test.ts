import { test } from "node:test";
import assert from "node:assert/strict";
import { parseStreamerConfig, defaultProfileLayout, defaultStreamerEventLayout } from "@/components/overlay/layout";
import { PAUSE_WIDGET_KEYS, defaultCameraScene, defaultClipLayout, defaultPauseLayout } from "@/components/overlay/sceneLayouts";
import { defaultTwitchLayout } from "@/components/overlay/twitchTypes";
import { emptyFrameLayout } from "@/components/overlay/frames";
import { OVERLAY_SCENES } from "@/components/overlay/types";
import { changedFields, draftFrom, shownPayload, type Draft, type PreviewSeed } from "./draft";
import { CHAT_FRAME, PAUSE_TITLE, elementsOf, regionsOf, cycleOf, setCycle, setElement, setSlot, stackOf, type Parked } from "./elements";
import { allTargets, search } from "./search";
import { NO_INFO, NO_STUDIO, applyPack, baseText, lookOf, packActive, patchScene, sceneChanged, setBackground, setBaseText, setSceneElement, setTheme, studioPatch, type StudioPart } from "./studio";

const c = parseStreamerConfig(null);
const settings = {
  initialLayouts: { event: defaultStreamerEventLayout(), profile: defaultProfileLayout(), pause: defaultPauseLayout(), clips: defaultClipLayout(), camera: defaultCameraScene(), twitch: defaultTwitchLayout(), frames: emptyFrameLayout(), pauseFrames: emptyFrameLayout() },
  initialPauseText: "Am Konto", initialLite: false, initialSceneTransitions: true, initialTogetherHint: false, initialPauseBackground: c.pauseBackground, initialClips: c.clips,
  initialAlerts: c.alerts, initialTheme: c.theme, initialEventLook: c.eventLook, initialThemeRules: [], initialFrames: c.frames, initialFollowGoal: null,
} as unknown as Parameters<typeof draftFrom>[0];
const scene = (id: string, oma: StudioPart["scenes"][number]["oma"]) => ({ id, name: id, oma, look: { preset: "", background: "" }, text: "", els: {} });
const part = (p: Partial<StudioPart> = {}): StudioPart => ({ ...NO_STUDIO, scenes: [scene("spiel", "gameplay"), scene("pause", "pause")], ...p });
const draft = (p: Partial<StudioPart> = {}) => draftFrom(settings, part(p));
const streamer = { id: "u1", name: "Test", username: "test", image: null, twitchLogin: "test", rankPoints: 10 };
const seed = { payload: { mode: "event", streamer, raidTips: [], communityChat: [], chatLogos: {} }, profile: null } as unknown as PreviewSeed;
const find = (d: Draft, s: Parameters<typeof elementsOf>[1], key: string) => elementsOf(d, s, "profile").find(e => e.key === key)!;
const shown = (d: Draft, sceneId: string | null, s: "gameplay" | "pause" | "camera") => shownPayload(seed, { draft: d, info: NO_INFO, sceneId }, { mode: "profile", demo: "liga", scene: s });

test("Look des Setups gilt weiter, bis man genau dieses Feld ändert – dann gilt das Konto", () => {
  const d = draft({ look: { preset: "neon", background: "cozy" }, texts: { pause: "Im Setup", intro: "", outro: "" } });
  assert.equal(lookOf(d, null).theme.preset, "neon");
  assert.equal(baseText(d, "pause"), "Im Setup");
  const t = setTheme(d, { ...lookOf(d, null).theme, preset: "retro" });
  assert.deepEqual(t.studio.look, { preset: "", background: "cozy" });
  assert.equal(lookOf(t, null).theme.preset, "retro");
  assert.deepEqual(Object.keys(changedFields(d, t)).sort(), ["studio", "theme"]);
  assert.deepEqual(studioPatch(d.studio, t.studio), { look: { preset: "", background: "cozy" } });
  assert.equal(setBackground(d, "racing").studio.look.background, "");
  const x = setBaseText(d, "pause", "Neu");
  assert.equal(x.pauseText, "Neu");
  assert.equal(x.studio.texts.pause, "");
});

test("Szene: eigener Look und Text nur dort, wie überall ist keine Abweichung", () => {
  let d = patchScene(draft(), "pause", { look: { preset: "neon", background: "" }, text: "Nur hier" });
  const s = () => d.studio.scenes[1];
  assert.equal(shown(d, "pause", "pause").pauseText, "Nur hier");
  assert.equal(shown(d, "pause", "pause").theme.preset, "neon");
  assert.equal(shown(d, null, "pause").pauseText, "Am Konto");
  assert.equal(shown(d, null, "pause").theme.preset, c.theme.preset);
  assert.ok(sceneChanged(s()));
  d = setSceneElement(d, s(), "footer", false, true);
  assert.deepEqual(s().els, { footer: false });
  assert.equal(shown(d, "pause", "pause").pauseLayout.footer, false);
  d = setSceneElement(d, s(), "footer", true, true);
  assert.deepEqual(s().els, {});
  assert.deepEqual(studioPatch(draft().studio, d.studio)?.scenes?.map(x => x.id), ["pause"]);
});

test("Fertiger Look: Stil, Hintergrund und Übergang zusammen", () => {
  const p = { id: "neon", name: "Neon-Nacht", preset: "neon", background: "neonalley", trans: "streak", accent: "#ff00aa" };
  const d = draft();
  assert.ok(!packActive(d, p));
  const n = applyPack(d, p);
  assert.ok(packActive(n, p));
  assert.deepEqual(n.studio.transition, { type: "streak", accent: "#ff00aa" });
});

test("Kacheln: aus und wieder ein behält den Platz, live Ausgeblendetes gilt als aus", () => {
  const parked: Parked = new Map();
  const d = draft();
  const key = Object.keys(d.profile.elements).find(k => k !== "brand")!;
  const at = { ...d.profile.elements[key as never] as object, x: 12.5, y: 33 };
  const moved = { ...d, profile: { ...d.profile, elements: { ...d.profile.elements, [key]: at } } } as Draft;
  const off = setElement(moved, "gameplay", find(moved, "gameplay", key), false, parked);
  assert.equal(find(off, "gameplay", key).on, false);
  const on = setElement(off, "gameplay", find(off, "gameplay", key), true, parked);
  assert.deepEqual((on.profile.elements as Record<string, unknown>)[key], at);
  const h = draft({ hidden: [key, "ticker"] });
  assert.equal(find(h, "gameplay", key).on, false);
  assert.deepEqual(setElement(h, "gameplay", find(h, "gameplay", key), true).studio.hidden, ["ticker"]);
});

test("Kacheln: die letzte bleibt im Layout und wird nur ausgeblendet", () => {
  const d = draft();
  const one = { ...d, profile: { ...d.profile, elements: { brand: d.profile.elements.brand } } } as Draft;
  const off = setElement(one, "gameplay", find(one, "gameplay", "brand"), false);
  assert.ok(off.profile.elements.brand);
  assert.equal(find(off, "gameplay", "brand").on, false);
});

test("Kamera-Rahmen: Schalter am Konto, der frühere des Setups entfällt", () => {
  const d = draft({ camFrame: { show: "on", follow: true } });
  assert.equal(find(d, "gameplay", "camera").on, true);
  const off = setElement(d, "gameplay", find(d, "gameplay", "camera"), false);
  assert.equal(off.studio.camFrame.show, "");
  assert.equal(find(off, "gameplay", "camera").on, false);
  const on = setElement(off, "gameplay", find(off, "gameplay", "camera"), true);
  assert.ok(on.frameLayout.elements.camera);
});

test("Pause und Kamera: Plätze belegen und freigeben", () => {
  const key = PAUSE_WIDGET_KEYS[0];
  const d = setSlot(draft(), "pause", key, "rb");
  assert.equal(find(d, "pause", key).slot, "rb");
  assert.equal(find(setSlot(d, "pause", key, null), "pause", key).on, false);
});

test("Kamera + Chat: im Studio nur der Rahmen für den Multichat", () => {
  const d = draft();
  const chat = { ...d, cameraScene: { ...d.cameraScene, variant: "chat" } } as Draft;
  assert.equal(shown(chat, null, "camera").studioChat, true);
  assert.ok(regionsOf(chat, "camera", () => true).some(r => r.key === CHAT_FRAME.key));
});

test("Flächen in der Vorschau gehören zu einem Element und bleiben im Bild", () => {
  for (const s of OVERLAY_SCENES) {
    const d = draft();
    const keys = new Set([...elementsOf(d, s, "profile").map(e => e.key), PAUSE_TITLE.key, CHAT_FRAME.key, "camera"]);
    for (const r of regionsOf(d, s, () => true)) {
      assert.ok(keys.has(r.key), `${s}: ${r.key}`);
      assert.ok(r.rect.x >= 0 && r.rect.y >= 0 && r.rect.x + r.rect.w <= 1920 && r.rect.y + r.rect.h <= 1080, `${s}: ${r.key}`);
    }
  }
  assert.deepEqual(stackOf(draft(), "profile", "brand"), ["brand"]);
});

test("Suche: findet auch ohne Umlaut und führt nur zu Elementen, die es gibt", () => {
  assert.equal(search("lautstärke")[0].to.area, "alerts");
  assert.ok(search("ubergang").length > 0);
  assert.equal(search("greenscreen")[0].to.select, "camera");
  assert.equal(search("  ").length, 0);
  const d = draft();
  for (const t of allTargets()) if (t.select && t.scene) assert.ok([...elementsOf(d, t.scene, t.view ?? "profile").map(e => e.key), PAUSE_TITLE.key, "camera"].includes(t.select), `${t.scene}: ${t.select}`);
});

test("Logo & Kanal: Ein/Aus und „Nur zeitweise“ gelten mit und ohne Turnier", () => {
  const cycle = { onSec: 10, offSec: 30 };
  const d = draft();
  // Auf der Webseite nur fürs Turnier eingeschaltet: Der Editor zeigt es auch in „Normal“ und schaltet es überall aus
  const web = { ...d, event: { ...d.event, elements: { ...d.event.elements, brand: { ...d.event.elements.brand!, cycle } } } } as Draft;
  assert.deepEqual(cycleOf(web, "profile", "brand"), cycle);
  const off = setCycle(web, "profile", "brand", undefined);
  assert.equal(off.event.elements.brand!.cycle, undefined);
  assert.equal(off.profile.elements.brand!.cycle, undefined);
  const both = setCycle(off, "event", "brand", cycle);
  assert.deepEqual([both.profile.elements.brand!.cycle, both.event.elements.brand!.cycle], [cycle, cycle]);
  const gone = setElement(d, "gameplay", find(d, "gameplay", "brand"), false);
  assert.ok(!gone.profile.elements.brand && !gone.event.elements.brand);
});

test("Im Spiel gibt es nur eine Kachel für Logo und Kanal", () => {
  const keys = elementsOf(draft(), "gameplay", "profile").filter(e => e.label === "Logo & Kanal").map(e => e.key);
  assert.deepEqual(keys, ["brand"]);
  assert.ok(find(draft(), "pause", "nameplate"));
});
