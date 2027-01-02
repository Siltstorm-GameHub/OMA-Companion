"use client";

import { useEffect, useMemo, useRef } from "react";
import { SceneTransitionLayer, SceneTransitionStyles, transitionVariant, useSceneSwitch, useTileEntrance } from "./sceneTransition";
import EventOverlayView from "./EventOverlayView";
import ProfileOverlayView from "./ProfileOverlayView";
import PauseView from "./PauseView";
import ClipLoopView from "./ClipLoopView";
import CameraSceneView from "./CameraSceneView";
import NewsOverlayView from "@/components/news/NewsOverlayView";
import { AnnouncementBanner, TopCenterStack, useActiveUntil } from "./EventMoments";
import { useOverlayStream } from "./useOverlayStream";
import { TwitchLayer } from "./TwitchTiles";
import { AlertLayer } from "./AlertCard";
import { CEREMONY_MS, type OverlayLayout, type OverlayScene, type StreamerOverlayPayload } from "./types";
import { useLoopMusic } from "@/lib/music/useLoopMusic";
import { sceneMusic } from "./sceneMusic";
import { FrameLayer } from "./FrameTiles";
import type { FrameElementKey } from "./frames";
import { themeCssVars, themeSkin, SKIN_CSS, DEFAULT_THEME } from "./theme";
import { studioLookKey } from "./studioLook";
import { useStudioBridge } from "./studioBridge";
import { withOneLogoTile } from "./studioPatch";
import { useLogoInfo } from "./logoInfo";

/**
 * Fester Streamer-Link (/overlay/streamer/[userId]?token=…[&scene=pause|camera|intro|clips|outro|rewind]): einmal in OBS
 * eingerichtet, zeigt er automatisch das Event, das der Streamer gerade streamt, und dazwischen
 * sein Profil-Overlay. Layout, Inhalte und Leicht-Modus kommen live vom Server; die Szene legt
 * die URL fest (je OBS-Szene eine eigene Browser-Quelle).
 */
export default function StreamerOverlayClient({
  userId, token, scene, initial, preview, fixed = false, studio: byStudio = false,
}: {
  userId: string; token: string; scene: OverlayScene | null; initial: StreamerOverlayPayload;
  /** Layout-Vorschau in der App — eigener Stream ohne Lebenszeichen und ohne Live-Steuerung. */
  preview?: { mode: "event" | "profile"; demo: "liga" | "ko" };
  /** Kein Datenstrom: Es gilt immer `initial` (Editor in OMA Hub Studio). */
  fixed?: boolean;
  /** OMA Hub Studio lädt diese Seite: Der Strom liefert dessen Design. */
  studio?: boolean;
}) {
  const query = new URLSearchParams({ token, scene: scene ?? "auto" });
  if (byStudio) query.set("studio", "1");
  if (preview) { query.set("preview", preview.mode); query.set("demo", preview.demo); }
  const raw = useOverlayStream(fixed ? null : `/api/overlay/streamer/${userId}/stream?${query}`, initial);
  const served = useMemo(() => withOneLogoTile(raw), [raw]);
  // OMA Hub Studio gibt seiner eigenen Quelle Look, Szene, Texte und Elemente direkt vor (studioBridge.ts).
  const studio = useStudioBridge(served, !preview);
  const { payload } = studio;
  const logo = useLogoInfo(payload);

  // Feste Szene aus der URL (eigene OBS-Quelle je Szene), sonst die per Live-Steuerung gewählte —
  // so reicht EINE Browser-Quelle in OBS, und die Szene wechselt vom Handy aus.
  let target = scene ?? studio.scene ?? payload.scene;
  // "Pause für alle" (Widget des Veranstalters) schaltet die Spiel-Szene in die Pause — eigene
  // Intro-/Clip-/Outro-Szenen bleiben unberührt.
  if (target === "gameplay" && payload.mode === "event" && payload.event.control.scene === "pause") target = "pause";

  // Übergang im Stil des Overlays beim Szenenwechsel, Einflug der Kacheln (sceneTransition.tsx) — nicht in der Vorschau.
  const motionOn = !preview && payload.sceneTransitions !== false;
  const rootRef = useRef<HTMLDivElement>(null);
  const playEntrance = useTileEntrance(rootRef, motionOn);
  const { shown: active, run } = useSceneSwitch(target, motionOn, transitionVariant(payload.theme?.preset, payload.lite), playEntrance);

  // Musik in Pause, Intro, Outro, Rewind und zur Siegerehrung (Standard aus)
  const ended = payload.mode === "event" && payload.event.ceremony ? payload.event.completedAt : null;
  const ceremony = useActiveUntil(ended ? new Date(ended).getTime() + CEREMONY_MS : null);
  const music = sceneMusic(active, payload, ceremony);
  const musicVolume = preview || fixed ? 0 : music.volume;
  useLoopMusic(music.track, musicVolume > 0, musicVolume, false, music.skipIntro);

  // Gezeigte Szene am Dokument: OMA Hub Studio wartet darauf, bevor es seinen Übergang wieder öffnet.
  useEffect(() => { if (!preview) document.documentElement.dataset.omaScene = active; }, [active, preview]);
  const lookKey = studioLookKey(studio.look);
  useEffect(() => { if (!preview) document.documentElement.dataset.omaLook = lookKey; }, [lookKey, preview]);

  // Design (Stil-Vorlage + eigene Regler) als CSS-Variablen — alle Kacheln darunter lesen sie.
  const themeStyle = themeCssVars(payload.theme ?? DEFAULT_THEME) as React.CSSProperties;
  const skin = themeSkin(payload.theme ?? DEFAULT_THEME);
  // Alerts laufen in jeder Szene; die Twitch-Kacheln gehören zur Spiel-Szene. In der
  // Layout-Vorschau (Einstellungen) keine Alerts — dort gibt es eine eigene Alert-Vorschau.
  // `frames`: Rahmen-Ebene der Szene (Kamera-Rahmen, Namensbanner, Socials), null = keine.
  const withTwitch = (content: React.ReactNode, tiles: boolean, frames: OverlayLayout<FrameElementKey> | null = null) => (
    <div className={payload.lite ? "oma-lite" : undefined} data-oma-skin={skin} style={{ position: "relative", width: 1920, height: 1080, ...themeStyle }}>
      {skin && <style>{SKIN_CSS}</style>}
      {content}
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", fontFamily: "var(--oma-font, var(--font-display, 'Space Grotesk', sans-serif))", color: "#fff" }}>
        {frames && <FrameLayer layout={frames} config={payload.frames} streamer={payload.streamer} logo={logo} scene={frames === payload.pauseFrameLayout ? "pause" : "game"} />}
        {tiles && <TwitchLayer twitch={payload.twitch} layout={payload.twitchLayout} hidden={payload.twitchHidden} />}
        {!preview && payload.twitch?.connected && <AlertLayer twitch={payload.twitch} config={payload.alerts} preset={payload.theme?.preset} />}
      </div>
    </div>
  );

  const body = (() => {
  // OMA Rewind als Folien-Schleife (Intro, Pause oder Outro) — Alerts laufen weiter.
  if (active === "rewind") return withTwitch(<NewsOverlayView />, false);

  // Clip-Szenen (Community-Clip-Loop).
  if (active === "intro" || active === "clips" || active === "outro") {
    return withTwitch(<ClipLoopView key={active} variant={active} userId={userId} token={token} payload={payload} />, false);
  }
  // Kamera-Szene (Just Chatting, Begrüßung): eigene Leiste statt der Twitch-Kacheln, Alerts laufen weiter.
  if (active === "camera") return withTwitch(<CameraSceneView payload={payload} />, false);
  if (active === "pause") {
    // Durchsagen des Events laufen auch in der Pause.
    const announcement = payload.mode === "event" ? payload.event.control.announcement : null;
    return withTwitch(
      <>
        <PauseView payload={payload} userId={userId} token={token} />
        {announcement && (
          <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
            <TopCenterStack><AnnouncementBanner announcement={announcement} /></TopCenterStack>
          </div>
        )}
      </>,
      false, payload.pauseFrameLayout,
    );
  }

  // key: beim Moduswechsel (oder Wechsel auf ein anderes Event) frisch mounten — Rotation und
  // Zoom-Zustand des vorherigen Inhalts sollen nicht in den neuen hineinlaufen.
  return withTwitch(
    payload.mode === "event"
      ? <EventOverlayView key={`event:${payload.eventId}`} eventId={payload.eventId} state={payload.event} layout={payload.layout} lite={payload.lite} logo={logo} ally={!preview && payload.alerts.ally} />
      : <ProfileOverlayView key="profile" state={payload.profile} layout={payload.layout} lite={payload.lite} control={payload.profileControl} logo={logo} />,
    true, payload.frameLayout,
  );
  })();

  return (
    <div ref={rootRef} className={payload.lite ? "oma-lite" : undefined} style={{ position: "relative", width: 1920, height: 1080, ...themeStyle }}>
      {motionOn && <SceneTransitionStyles />}
      {body}
      {run && <SceneTransitionLayer key={run.id} variant={run.variant} />}
    </div>
  );
}
