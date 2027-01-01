/**
 * Alles, was in einer Szene zu sehen sein kann: Name, Gruppe, ob es an ist, wie man es schaltet und wo es im Bild liegt.
 * Daraus entstehen die Liste rechts, die anfassbaren Flächen in der Vorschau und die Schalter einzelner Studio-Szenen.
 * Bewusst ohne React (Tests).
 */
import type { LucideIcon } from "lucide-react";
import { Bell, Clapperboard, Link2, Megaphone, AtSign, Heart, MessageSquare } from "@/components/icons";
import { EVENT_EDITOR_OPTIONS, FRAME_EDITOR_OPTIONS, GAME_FRAME_OPTIONS, PROFILE_EDITOR_OPTIONS, TWITCH_EDITOR_OPTIONS } from "@/components/overlay/editorOptions";
import { DEFAULT_FRAME_POSITIONS, DEFAULT_PAUSE_FRAME_POSITIONS, frameElementSize } from "@/components/overlay/frames";
import { DEFAULT_EVENT_POSITIONS, DEFAULT_PROFILE_POSITIONS } from "@/components/overlay/layout";
import { CLIP_WIDGET_META, PAUSE_WIDGET_META } from "@/components/overlay/SceneWidgetsEditor";
import {
  CAMERA_SIDE, DEFAULT_CAMERA_SLOTS, DEFAULT_PAUSE_SLOTS, PAUSE_WIDGET_KEYS, cameraSceneRect, type CameraSlot, type ClipWidgetKey, type PauseSlot, type PauseWidgetKey,
} from "@/components/overlay/sceneLayouts";
import { DEFAULT_TWITCH_POSITIONS, TWITCH_ELEMENT_SIZE } from "@/components/overlay/twitchTypes";
import { ELEMENT_SIZE, PROFILE_ELEMENT_SIZE, type LayoutEntry, type OverlayLayout, type OverlayScene } from "@/components/overlay/types";
import { isGreenscreen } from "@/components/overlay/frames";
import type { Draft } from "./draft";
import { gameFrameOn } from "./studio";

export type View = "profile" | "event";
export type Rect = { x: number; y: number; w: number; h: number };
/** Layout-Feld des Entwurfs, in dem ein frei platzierbares Element steht. */
export type LayoutField = "profile" | "event" | "twitchLayout" | "frameLayout" | "pauseFrameLayout";
export type Elem = {
  key: string; label: string; icon: LucideIcon; hint?: string; group: string;
  /** An für alle Szenen. */
  on: boolean;
  /** Frei platzierbar: in diesem Layout. */
  field?: LayoutField;
  /** Platz in der Pause bzw. rechts neben der Kamera. */
  slot?: PauseSlot | CameraSlot | null;
};

type AnyLayout = OverlayLayout<string>;
export const layoutOf = (d: Draft, f: LayoutField) => d[f] as AnyLayout;
const withLayout = (d: Draft, f: LayoutField, l: AnyLayout): Draft => ({ ...d, [f]: l });
export const entryOf = (d: Draft, f: LayoutField, key: string): LayoutEntry | undefined => layoutOf(d, f).elements[key];
const PLACES: Record<LayoutField, Record<string, LayoutEntry>> = {
  profile: DEFAULT_PROFILE_POSITIONS, event: DEFAULT_EVENT_POSITIONS, twitchLayout: DEFAULT_TWITCH_POSITIONS,
  frameLayout: DEFAULT_FRAME_POSITIONS, pauseFrameLayout: DEFAULT_PAUSE_FRAME_POSITIONS,
};
export function sizeOf(d: Draft, f: LayoutField, key: string): { width: number; height: number } {
  const all: Record<string, { width: number; height: number }> = f === "profile" ? PROFILE_ELEMENT_SIZE : f === "event" ? ELEMENT_SIZE : f === "twitchLayout" ? TWITCH_ELEMENT_SIZE : frameElementSize(d.frames.aspect);
  return all[key];
}

const LOGO_HINT = "OMA-Logo und dein Kanal im Wechsel";
const FRAME_HINT: Record<string, string | undefined> = { camera: undefined, nameplate: LOGO_HINT, socials: "deine Kanäle im Wechsel" };
const CAMERA = "Kamera & Kanäle";

/** Elemente einer Szene in der Reihenfolge der Liste. */
export function elementsOf(d: Draft, scene: OverlayScene, view: View): Elem[] {
  const frames = (f: "frameLayout" | "pauseFrameLayout"): Elem[] => (f === "frameLayout" ? GAME_FRAME_OPTIONS : FRAME_EDITOR_OPTIONS).map(o => ({
    key: o.key, label: o.label, icon: o.icon, hint: FRAME_HINT[o.key], group: CAMERA, field: f,
    on: f === "frameLayout" && o.key === "camera" ? gameFrameOn(d) : !!d[f].elements[o.key],
  }));
  const widgets = (slots: Partial<Record<PauseWidgetKey, PauseSlot | CameraSlot>>, group: string): Elem[] => PAUSE_WIDGET_KEYS.map(key => ({
    key, ...PAUSE_WIDGET_META[key], group, on: !!slots[key], slot: slots[key] ?? null,
  }));
  const clip = (...keys: ClipWidgetKey[]): Elem[] => keys.map(key => ({ key, ...CLIP_WIDGET_META[key], group: "Im Bild", on: d.clipLayout[key] }));
  switch (scene) {
    case "pause": return [
      ...widgets(d.pauseLayout.slots, "Auf den vier Plätzen"),
      { key: "clips", label: "Community-Clips", icon: Clapperboard, hint: "unter dem Titel; laufen von selbst, wenn sonst nichts zu sehen ist", group: "In der Mitte", on: d.pauseLayout.clips },
      { key: "footer", label: "Fußzeile", icon: Link2, hint: "Link zur App oder mit wem du streamst", group: "In der Mitte", on: d.pauseLayout.footer },
      ...frames("pauseFrameLayout"),
    ];
    case "camera": return [
      { key: "nameplate", label: "Logo & Kanal", icon: Megaphone, hint: LOGO_HINT, group: "An der Kamera", on: d.cameraScene.nameplate },
      { key: "twitch", label: "Follower & Subs", icon: Heart, hint: "letzter Follower, letzter Sub und Ziel im Wechsel", group: "An der Kamera", on: d.cameraScene.twitch },
      { key: "socials", label: "Social-Leiste", icon: AtSign, hint: "deine Kanäle im Wechsel", group: "An der Kamera", on: d.cameraScene.socials },
      ...(d.cameraScene.variant === "info" ? widgets(d.cameraScene.slots, "Rechts neben der Kamera") : []),
    ];
    case "intro": case "clips": return clip("title", "player", "footer");
    case "outro": return clip("title", "player", "raid", "footer");
    case "rewind": return [];
    default: {
      const shown = (f: "profile" | "event" | "twitchLayout", key: string) => !!layoutOf(d, f).elements[key] && !d.studio.hidden.includes(key);
      return [
        ...(view === "event" ? EVENT_EDITOR_OPTIONS : PROFILE_EDITOR_OPTIONS).map((o): Elem => ({ key: o.key, label: o.label, icon: o.icon, hint: o.key === "brand" ? LOGO_HINT : o.hint, group: "Kacheln", field: view, on: shown(view, o.key) })),
        ...TWITCH_EDITOR_OPTIONS.map((o): Elem => ({ key: o.key, label: o.label, icon: o.icon, hint: o.key === "followGoal" ? undefined : o.hint, group: "Twitch", field: "twitchLayout", on: shown("twitchLayout", o.key) })),
        ...frames("frameLayout"),
      ];
    }
  }
}
/** Alerts laufen in jeder Szene – schalten lassen sie sich hier nur für einzelne Studio-Szenen. */
export const alertElement = (d: Draft): Elem => ({ key: "alerts", label: "Alerts", icon: Bell, hint: "Follower, Subs, Bits und Raids", group: "Alerts", on: d.alerts.enabled });
/** Titel der Pause: immer da, nur der Text lässt sich ändern. */
export const PAUSE_TITLE: Elem = { key: "pausetitle", label: "Titel", icon: Megaphone, hint: "dein Text in der Pause", group: "In der Mitte", on: true };
export const CHAT_FRAME: Elem = { key: "chatframe", label: "Multichat", icon: MessageSquare, group: "Rechts neben der Kamera", on: true };

/** Zuletzt benutzter Platz ausgeschalteter Elemente, damit Aus- und Einschalten ihn nicht verliert. */
export type Parked = Map<string, LayoutEntry>;

/** „Logo & Kanal“ gibt es mit und ohne Turnier: Nur Platz und Größe sind je Ansicht eigen, alles andere gilt für beide. */
const isLogo = (field: LayoutField | undefined, key: string) => key === "brand" && (field === "profile" || field === "event");

/** Element für alle Szenen ein- oder ausschalten. */
export function setElement(d: Draft, scene: OverlayScene, el: Elem, on: boolean, parked: Parked = new Map()): Draft {
  return isLogo(el.field, el.key)
    ? (["profile", "event"] as const).reduce((x, field) => setOne(x, scene, { ...el, field }, on, parked), d)
    : setOne(d, scene, el, on, parked);
}

/** „Nur zeitweise zeigen“: gilt für den ganzen Stapel bzw. für beide Ansichten der Logo-Kachel. */
export function cycleOf(d: Draft, field: LayoutField, key: string): LayoutEntry["cycle"] {
  return cyclePlaces(d, field, key).map(([f, k]) => entryOf(d, f, k)?.cycle).find(Boolean);
}
export function setCycle(d: Draft, field: LayoutField, key: string, cycle: LayoutEntry["cycle"]): Draft {
  return cyclePlaces(d, field, key).reduce((x, [f, k]) => patchEntry(x, f, [k], { cycle }), d);
}
function cyclePlaces(d: Draft, field: LayoutField, key: string): [LayoutField, string][] {
  if (isLogo(field, key)) return [["profile", key], ["event", key]];
  const stack = stackOf(d, field, key);
  return (stack.length ? stack : [key]).map(k => [field, k]);
}

function setOne(d: Draft, scene: OverlayScene, el: Elem, on: boolean, parked: Parked): Draft {
  const { key, field } = el;
  if (field) {
    const l = layoutOf(d, field);
    const elements = { ...l.elements };
    const tile = field !== "frameLayout" && field !== "pauseFrameLayout";
    let hidden = d.studio.hidden;
    if (on) {
      elements[key] ??= parked.get(`${field}:${key}`) ?? { ...PLACES[field][key] };
      hidden = hidden.filter(k => k !== key);
    } else if (tile && Object.keys(elements).length === 1 && elements[key]) {
      hidden = [...new Set([...hidden, key])]; // ein Layout ganz ohne Kachel gibt es am Konto nicht
    } else if (elements[key]) {
      parked.set(`${field}:${key}`, elements[key]!);
      delete elements[key];
    }
    const next = withLayout(d, field, { ...l, elements });
    if (tile) return hidden === d.studio.hidden ? next : { ...next, studio: { ...d.studio, hidden } };
    return field === "frameLayout" && key === "camera" ? { ...next, studio: { ...d.studio, camFrame: { ...d.studio.camFrame, show: "" } } } : next;
  }
  if (scene === "pause") {
    if (key === "clips" || key === "footer") return { ...d, pauseLayout: { ...d.pauseLayout, [key]: on } };
    return setSlot(d, scene, key, on ? DEFAULT_PAUSE_SLOTS[key as PauseWidgetKey] : null);
  }
  if (scene === "camera") {
    if (key === "nameplate" || key === "twitch" || key === "socials") return { ...d, cameraScene: { ...d.cameraScene, [key]: on } };
    return setSlot(d, scene, key, on ? DEFAULT_CAMERA_SLOTS[key as PauseWidgetKey] : null);
  }
  if (key === "alerts") return { ...d, alerts: { ...d.alerts, enabled: on } };
  return { ...d, clipLayout: { ...d.clipLayout, [key]: on } };
}

/** Widget der Pause oder Kamera auf einen Platz legen, null = aus. */
export function setSlot(d: Draft, scene: OverlayScene, key: string, slot: PauseSlot | CameraSlot | null): Draft {
  const was = scene === "camera" ? d.cameraScene : d.pauseLayout;
  const slots: Record<string, string> = { ...was.slots };
  if (slot) slots[key] = slot; else delete slots[key];
  return scene === "camera" ? { ...d, cameraScene: { ...d.cameraScene, slots } } : { ...d, pauseLayout: { ...d.pauseLayout, slots } } as Draft;
}

const spot = (e: LayoutEntry) => `${e.x.toFixed(1)},${e.y.toFixed(1)}`;
/** Kacheln auf demselben Platz wechseln sich ab (die Logo-Kachel stapelt nicht). */
export function stackOf(d: Draft, field: LayoutField, key: string): string[] {
  const e = entryOf(d, field, key);
  if (!e || (field !== "profile" && field !== "event") || key === "brand") return e ? [key] : [];
  return Object.entries(layoutOf(d, field).elements).filter(([k, x]) => k !== "brand" && x && spot(x) === spot(e)).map(([k]) => k);
}
export function patchEntry(d: Draft, field: LayoutField, keys: string[], patch: Partial<LayoutEntry>): Draft {
  const l = layoutOf(d, field);
  const elements = { ...l.elements };
  for (const k of keys) if (elements[k]) elements[k] = { ...elements[k]!, ...patch };
  return withLayout(d, field, { ...l, elements });
}

/* ── Feste Plätze, px bei 1920×1080 (PauseView, CameraSceneView, ClipLoopView) ── */
export const PAUSE_SLOT_RECT: Record<PauseSlot, Rect> = {
  lt: { x: 56, y: 60, w: 529, h: 440 }, lb: { x: 56, y: 550, w: 529, h: 440 }, rt: { x: 1335, y: 60, w: 529, h: 440 }, rb: { x: 1335, y: 550, w: 529, h: 440 },
};
const HALF = Math.floor((CAMERA_SIDE.height - 24) / 2);
export const CAMERA_SLOT_RECT: Record<CameraSlot, Rect> = {
  t: { x: CAMERA_SIDE.x, y: CAMERA_SIDE.y, w: CAMERA_SIDE.width, h: HALF }, b: { x: CAMERA_SIDE.x, y: CAMERA_SIDE.y + CAMERA_SIDE.height - HALF, w: CAMERA_SIDE.width, h: HALF },
};

/** Flächen an festen Plätzen, die man anklicken, aber nicht verschieben kann. */
export function regionsOf(d: Draft, scene: OverlayScene, on: (key: string) => boolean): { key: string; label: string; rect: Rect }[] {
  const out: { key: string; label: string; rect: Rect }[] = [];
  const add = (key: string, label: string, x: number, y: number, w: number, h: number) => out.push({ key, label, rect: { x, y, w, h } });
  if (scene === "pause") {
    const clips = on("clips");
    add("pausetitle", "Titel", 625, clips ? 148 : 385, 670, 225);
    if (clips) add("clips", "Community-Clips", 640, 409, 640, 432);
    if (on("footer")) add("footer", "Fußzeile", 360, 1008, 1200, 46);
  }
  if (scene === "camera") {
    const free = isGreenscreen(d.frames, "camera") && d.cameraScene.greenscreenLook === "free";
    const solo = d.cameraScene.variant === "solo";
    const r = cameraSceneRect(d.cameraScene.variant, free);
    add("camera", "Kamera", r.x, r.y, r.width, r.height);
    const y = free ? (solo ? 48 : CAMERA_SIDE.y) : r.y + r.height + (solo ? 38 : 44);
    const nameW = solo ? 440 : 400;
    if (solo) {
      if (on("nameplate")) add("nameplate", "Logo & Kanal", r.x, y, nameW, 90);
      if (on("twitch")) add("twitch", "Follower & Subs", r.x + (r.width - 460) / 2, y, 460, 90);
      if (on("socials")) add("socials", "Social-Leiste", r.x + r.width - nameW, y, nameW, 90);
    } else {
      let x = r.x;
      for (const [key, label, w] of [["nameplate", "Logo & Kanal", nameW], ["twitch", "Follower & Subs", 460], ["socials", "Social-Leiste", nameW]] as const) if (on(key)) { add(key, label, x, y, w, 90); x += w + 10; }
    }
    if (d.cameraScene.variant === "chat") add("chatframe", "Multichat", CAMERA_SIDE.x, CAMERA_SIDE.y, CAMERA_SIDE.width, CAMERA_SIDE.height);
  }
  if (scene === "intro" || scene === "clips" || scene === "outro") {
    const player = on("player");
    const raid = scene === "outro" && on("raid");
    if (on("title")) add("title", "Titel", 160, player ? 36 : raid ? 250 : 430, 1600, 130);
    if (player) add("player", "Clips", raid ? 80 : 320, 180, raid ? 1200 : 1280, raid ? 751 : 796);
    if (raid) add("raid", "Raid-Tipps", player ? 1340 : 695, player ? 180 : 430, player ? 500 : 530, 400);
    if (on("footer")) add("footer", "Fußzeile", 360, 1008, 1200, 46);
  }
  return out;
}
