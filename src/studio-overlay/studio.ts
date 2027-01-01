/**
 * Was der Editor in OMA Hub Studio außer den Einstellungen am Konto bearbeitet: Abweichungen einzelner Studio-Szenen und
 * das, was nur im Programm liegt. „Alle Szenen“ ist immer das Konto. Hatte das Setup im Programm noch einen eigenen Look
 * oder eigene Texte, gelten sie weiter, bis man genau dieses Feld hier ändert – dann gilt das Konto (takeover).
 * Bewusst ohne React (Tests).
 */
import { resolvePauseBackground } from "@/components/overlay/pauseBackgrounds";
import { withStudioLook } from "@/components/overlay/studioLook";
import type { StudioCamera } from "@/components/overlay/frames";
import { OVERLAY_SCENES, type OverlayScene, type StreamerOverlayPayload } from "@/components/overlay/types";
import { withStudioCamera, withStudioChat, withStudioElements, withStudioTexts } from "@/components/overlay/studioPatch";
import { DEFAULT_THEME, type OverlayTheme, type UserPresetKey } from "@/components/overlay/theme";
import type { Draft } from "./draft";

export type StudioLookFields = { preset: string; background: string };
export type TextKey = "pause" | "intro" | "outro";
export type StudioScene = { id: string; name: string; oma: OverlayScene | ""; look: StudioLookFields; text: string; els: Record<string, boolean> };
/** Veränderliches – Teil des Entwurfs, damit auch hier Rückgängig gilt. */
export type StudioPart = {
  look: StudioLookFields;
  texts: Record<TextKey, string>;
  /** Kamera-Rahmen im Spiel: "" = wie am Konto. follow = er folgt der Kamera im Programm. */
  camFrame: { show: "" | "on" | "off"; follow: boolean };
  transition: { type: string; accent: string };
  /** Live ausgeblendete Kacheln – im Editor gelten sie als ausgeschaltet. */
  hidden: string[];
  scenes: StudioScene[];
  view: { still: boolean; quick: boolean };
};
export type StudioPack = { id: string; name: string; preset: string; background: string; trans: string; accent: string };
export type StudioInfo = {
  active: string;
  locked: string[];
  packs: StudioPack[];
  /** Lage der Kamera je Szene, null = dort keine Kamera. */
  cams: Record<string, StudioCamera | null>;
  /** Gibt es überhaupt eine Kamera-Ebene? */
  camera: boolean;
};
export const NO_STUDIO: StudioPart = {
  look: { preset: "", background: "" }, texts: { pause: "", intro: "", outro: "" }, camFrame: { show: "", follow: true },
  transition: { type: "", accent: "" }, hidden: [], scenes: [], view: { still: false, quick: true },
};
export const NO_INFO: StudioInfo = { active: "", locked: [], packs: [], cams: {}, camera: false };

/** Welcher Text in einer Szene steht. Die Clip-Pause nimmt den der Pause. */
export const TEXT_OF: Partial<Record<OverlayScene, TextKey>> = { pause: "pause", clips: "pause", intro: "intro", outro: "outro" };
export const hasBackground = (s: OverlayScene) => s !== "gameplay" && s !== "rewind";
/** OMA-Szene einer Studio-Szene (ohne Zuordnung: das Spiel). */
export const sceneKind = (s: StudioScene): OverlayScene => OVERLAY_SCENES.find(k => k === s.oma) ?? "gameplay";
export const sceneChanged = (s: StudioScene) => !!(s.look.preset || s.look.background || s.text || Object.keys(s.els).length);
export const findScene = (d: Draft, id: string | null) => (id ? d.studio.scenes.find(s => s.id === id) ?? null : null);

/** Stil und Hintergrund, die gerade gelten: Szene vor Setup vor Konto. */
export function lookOf(d: Draft, scene: StudioScene | null): { theme: OverlayTheme; background: string } {
  const preset = scene?.look.preset || d.studio.look.preset;
  const background = scene?.look.background || d.studio.look.background;
  const p = withStudioLook({ mode: "profile", theme: d.theme, ownTheme: d.theme, themeSource: "own", pauseBackground: d.pauseBackground },
    preset || background ? { preset: (preset || null) as UserPresetKey | null, background: background || null, own: !!scene?.look.preset } : null);
  return { theme: p.theme, background: p.pauseBackground };
}
const accountText = (d: Draft, k: TextKey) => (k === "pause" ? d.pauseText : k === "intro" ? d.clips.introText : d.clips.outroText) ?? "";
/** Text für alle Szenen. */
export const baseText = (d: Draft, k: TextKey) => d.studio.texts[k] || accountText(d, k);

const studio = (d: Draft, patch: Partial<StudioPart>): Draft => ({ ...d, studio: { ...d.studio, ...patch } });
export const patchScene = (d: Draft, id: string, patch: Partial<StudioScene>) =>
  studio(d, { scenes: d.studio.scenes.map(s => (s.id === id ? { ...s, ...patch } : s)) });

/* ── Ändern für alle Szenen: am Konto, das alte Feld des Setups entfällt ── */
export const setTheme = (d: Draft, theme: OverlayTheme): Draft => studio({ ...d, theme }, { look: { ...d.studio.look, preset: "" } });
export const setBackground = (d: Draft, pauseBackground: string): Draft => studio({ ...d, pauseBackground }, { look: { ...d.studio.look, background: "" } });
export function setBaseText(d: Draft, k: TextKey, value: string): Draft {
  const v = value || null;
  const next = k === "pause" ? { ...d, pauseText: v } : { ...d, clips: { ...d.clips, [k === "intro" ? "introText" : "outroText"]: v } };
  return studio(next, { texts: { ...d.studio.texts, [k]: "" } });
}
export const applyPack = (d: Draft, p: StudioPack): Draft => {
  const next = setBackground(setTheme(d, { ...DEFAULT_THEME, preset: p.preset as UserPresetKey }), p.background);
  return studio(next, { transition: { type: p.trans, accent: p.accent || d.studio.transition.accent } });
};
export function packActive(d: Draft, p: StudioPack): boolean {
  const l = lookOf(d, null);
  return l.theme.preset === p.preset && l.background === p.background && d.studio.transition.type === p.trans;
}

/** Element in einer Szene schalten: wie überall = keine Abweichung mehr. */
export function setSceneElement(d: Draft, scene: StudioScene, key: string, on: boolean, std: boolean): Draft {
  const els = { ...scene.els };
  if (on === std) delete els[key]; else els[key] = on;
  return patchScene(d, scene.id, { els });
}

/** Ist der Kamera-Rahmen im Spiel an? */
export const gameFrameOn = (d: Draft) => (d.studio.camFrame.show ? d.studio.camFrame.show === "on" : !!d.frameLayout.elements.camera);

/** Wo liegt die Kamera in dieser Ansicht? undefined = der Rahmen folgt ihr nicht, null = keine Kamera im Bild. */
export function cameraOf(d: Draft, info: StudioInfo, scene: StudioScene | null, kind: OverlayScene): StudioCamera | null | undefined {
  if (!d.studio.camFrame.follow) return undefined;
  const s = scene ?? d.studio.scenes.find(x => x.id === info.active && sceneKind(x) === kind && info.cams[x.id]) ?? d.studio.scenes.find(x => sceneKind(x) === kind && info.cams[x.id])
    ?? d.studio.scenes.find(x => sceneKind(x) === kind);
  return s ? info.cams[s.id] ?? null : undefined;
}

/** Overlay-Daten der Vorschau so, wie sie das Programm in dieser Szene zeigt. */
export function withStudio(payload: StreamerOverlayPayload, d: Draft, info: StudioInfo, scene: StudioScene | null, kind: OverlayScene): StreamerOverlayPayload {
  const look = lookOf(d, scene);
  const text = (k: TextKey) => (scene && TEXT_OF[kind] === k && scene.text) || baseText(d, k) || null;
  const els = {
    ...(kind === "gameplay" ? { ...Object.fromEntries(d.studio.hidden.map(k => [k, false])), ...(d.studio.camFrame.show ? { camera: d.studio.camFrame.show === "on" } : {}) } : {}),
    ...(scene?.els ?? {}),
  };
  const themed = { ...payload, theme: look.theme, ownTheme: look.theme, pauseBackground: resolvePauseBackground(look.background, look.theme.preset) };
  return withStudioChat(withStudioCamera(withStudioElements(withStudioTexts(themed, { pause: text("pause"), intro: text("intro"), outro: text("outro") }), els, kind), cameraOf(d, info, scene, kind)), true);
}

/** Geänderte Felder fürs Programm, null = nichts zu tun. Von den Szenen nur die geänderten. */
export function studioPatch(saved: StudioPart, now: StudioPart): Partial<StudioPart> | null {
  const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
  const out: Partial<StudioPart> = {};
  for (const k of ["look", "texts", "camFrame", "transition", "hidden", "view"] as const) if (!same(saved[k], now[k])) Object.assign(out, { [k]: now[k] });
  const scenes = now.scenes.filter(s => !same(saved.scenes.find(x => x.id === s.id), s));
  if (scenes.length) out.scenes = scenes;
  return Object.keys(out).length ? out : null;
}
