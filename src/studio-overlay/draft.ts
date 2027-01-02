/**
 * Entwurf der Overlay-Einstellungen im Editor von OMA Hub Studio: dieselben Felder wie PUT /api/profile/overlay.
 * Der Editor ändert nur den Entwurf; gespeichert werden die geänderten Felder, die Vorschau zeigt ihn sofort.
 * Bewusst ohne React (Tests).
 */
import type { loadOverlaySettings } from "@/app/(app)/(dashboard)/profile/overlay/loadSettings";
import { adaptEventLayout } from "@/components/overlay/layout";
import { resolvePauseBackground } from "@/components/overlay/pauseBackgrounds";
import { buildDemoEventState, demoTwitchOverlayState, type DemoFormat } from "@/lib/overlay-demo";
import type { AlertConfig, TwitchElementKey } from "@/components/overlay/twitchTypes";
import type { CameraScene, ClipWidgets, PauseWidgets } from "@/components/overlay/sceneLayouts";
import type { ClipSceneConfig, ElementKey, OverlayLayout, OverlayScene, ProfileElementKey, ProfileOverlayState, StreamerOverlayPayload } from "@/components/overlay/types";
import type { OverlayTheme } from "@/components/overlay/theme";
import type { EventLookPref } from "@/components/overlay/eventLook";
import type { ThemeRule } from "@/components/overlay/themeRules";
import { mergeNameTile, type FrameConfig, type FrameElementKey } from "@/components/overlay/frames";
import { NO_STUDIO, withStudio, type StudioInfo, type StudioPart } from "./studio";

export type OverlaySettings = Exclude<Awaited<ReturnType<typeof loadOverlaySettings>>, null | "no-twitch">;

export type Draft = {
  theme: OverlayTheme; eventLook: EventLookPref; themeRules: ThemeRule[]; pauseBackground: string;
  lite: boolean; sceneTransitions: boolean; togetherHint: boolean; statusHint: boolean;
  pauseText: string | null; clips: ClipSceneConfig; followGoal: number | null; alerts: AlertConfig; frames: FrameConfig;
  event: OverlayLayout<ElementKey>; profile: OverlayLayout<ProfileElementKey>; pauseLayout: PauseWidgets; clipLayout: ClipWidgets;
  cameraScene: CameraScene; twitchLayout: OverlayLayout<TwitchElementKey>; frameLayout: OverlayLayout<FrameElementKey>; pauseFrameLayout: OverlayLayout<FrameElementKey>;
  /** Liegt im Programm, nicht am Konto (studio.ts). */
  studio: StudioPart;
};

export function draftFrom(s: Omit<OverlaySettings, "overlayUrl">, studio: StudioPart = NO_STUDIO): Draft {
  const l = { ...s.initialLayouts };
  const merged = mergeNameTile(l.frames, [l.event, l.profile]); // ältere Webseite: Logo- und Namens-Kachel noch getrennt
  l.frames = merged.frames;
  [l.event, l.profile] = merged.layouts as [typeof l.event, typeof l.profile];
  return {
    theme: s.initialTheme, eventLook: s.initialEventLook, themeRules: s.initialThemeRules, pauseBackground: s.initialPauseBackground,
    lite: s.initialLite, sceneTransitions: s.initialSceneTransitions, togetherHint: s.initialTogetherHint, statusHint: s.initialStatusHint !== false,
    pauseText: s.initialPauseText, clips: s.initialClips, followGoal: s.initialFollowGoal, alerts: s.initialAlerts, frames: s.initialFrames,
    event: l.event, profile: l.profile, pauseLayout: l.pause, clipLayout: l.clips, cameraScene: l.camera, twitchLayout: l.twitch, frameLayout: l.frames, pauseFrameLayout: l.pauseFrames,
    studio,
  };
}

/** Nur die Felder, die sich gegenüber dem gespeicherten Stand geändert haben — leer = nichts zu tun. */
export function changedFields(saved: Draft, now: Draft): Partial<Draft> {
  return Object.fromEntries((Object.keys(now) as (keyof Draft)[]).filter(k => saved[k] !== now[k] && JSON.stringify(saved[k]) !== JSON.stringify(now[k])).map(k => [k, now[k]]));
}

export type PreviewView = { mode: "event" | "profile"; demo: DemoFormat; scene: OverlayScene };
/** Was die Vorschau vom Editor bekommt: den Entwurf und für welche Studio-Szene er gerade gilt. */
export type Shown = { draft: Draft; info: StudioInfo; sceneId: string | null };
/** Echte Daten für die Vorschau: letzter Stand des Overlays und der letzte ohne Turnier. */
export type PreviewSeed = { payload: StreamerOverlayPayload; profile: ProfileOverlayState | null };

/** Vorschau so, wie sie im Programm zu sehen ist. */
export function shownPayload(seed: PreviewSeed, { draft, info, sceneId }: Shown, view: PreviewView): StreamerOverlayPayload {
  return withStudio(previewPayload(seed, draft, view), draft, info, draft.studio.scenes.find(s => s.id === sceneId) ?? null, view.scene);
}

/** Overlay-Daten für die Vorschau: Entwurf über den echten Daten, das Turnier ist immer ein Beispiel. */
export function previewPayload({ payload: seed, profile }: PreviewSeed, d: Draft, view: PreviewView): StreamerOverlayPayload {
  const common = {
    streamer: seed.streamer, raidTips: seed.raidTips, communityChat: seed.communityChat, chatLogos: seed.chatLogos,
    pauseText: d.pauseText, lite: d.lite, sceneTransitions: false, scene: view.scene,
    pauseBackground: resolvePauseBackground(d.pauseBackground, d.theme.preset),
    clips: { ...d.clips, muted: true, music: 0 }, // die Vorschau bleibt still
    countdownUntil: null, clipSkip: null, pauseLayout: d.pauseLayout, clipLayout: d.clipLayout, cameraScene: d.cameraScene,
    together: d.togetherHint && (view.scene === "gameplay" || view.scene === "camera") ? { partners: ["PixelPilot"], channels: [], link: "oma-app.de/z/beispiel" } : null, togetherHint: d.togetherHint, statusHint: d.statusHint,
    twitch: demoTwitchOverlayState(d.followGoal), twitchLayout: d.twitchLayout, twitchHidden: [], alerts: d.alerts,
    theme: d.theme, ownTheme: d.theme, themeSource: "own" as const, frames: d.frames, frameLayout: d.frameLayout, pauseFrameLayout: d.pauseFrameLayout,
  };
  if (view.mode === "event") {
    const event = buildDemoEventState(seed.streamer, view.demo);
    return { mode: "event", eventId: "demo", event, layout: adaptEventLayout(d.event, event.format), ...common };
  }
  const s = seed.streamer;
  return {
    mode: "profile", layout: d.profile, profileControl: { hidden: [], zoom: null }, ...common,
    profile: (seed.mode === "profile" ? seed.profile : profile)
      ?? { id: s.id, name: s.name, username: s.username, image: s.image, twitchLogin: s.twitchLogin, rankPoints: s.rankPoints, rankLabel: "", currentGame: null, upcomingEvents: [], community: [], liveMembers: [] },
  };
}
