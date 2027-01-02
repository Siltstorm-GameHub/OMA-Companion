"use client";

import { Calendar, Clock, Gamepad2 } from "@/components/icons";
import { BRAND_LOGO } from "@/lib/brand";
import { getGameFallbackGradient } from "@/lib/game-cover";
import { formatBerlinDate, formatBerlinTime } from "@/lib/time";
import { OverlayStage, ElementContent } from "./EventOverlayView";
import { CommunityTile, LiveMembersTile } from "./ProfileOverlayView";
import { PanelShell, TwitchGlyph, pickTickerMatch } from "./tiles";
import { DEFAULT_PAUSE_TEXT, displayName, type StreamerOverlayPayload, type UpcomingEvent, type OverlayUser } from "./types";
import { isEliminationFormat } from "./layout";
import { PAUSE_SLOTS, widgetsInSlot, type PauseSlot, type PauseWidgetKey } from "./sceneLayouts";
import { ClipCaption, ClipScreen, useCardSound, useClipLoop } from "./ClipPlayer";
import { cardSoundVolume } from "./sceneMusic";
import PauseBackground from "./PauseBackground";
import { resolvePauseBackground } from "./pauseBackgrounds";
import { pauseCameraHole } from "./frames";
import { useEffect, useState } from "react";
import SkinAmbient from "./SkinAmbient";
import { cameraHoleMask } from "./FrameTiles";
import { DEFAULT_THEME, themeSkin } from "./theme";

/**
 * Pausen-Szene des festen Streamer-Links — für "Gleich zurück"-/Pausen-Szenen in OBS. Deckt das Bild
 * komplett ab. Feste Plätze (sceneLayouts.ts): Titel in der Mitte, links und rechts je eine Spalte mit
 * einem Platz oben und einem unten. Mehrere Widgets auf einem Platz wechseln sich ab; Widgets ohne
 * Inhalt (z. B. Match ohne Event) werden übersprungen.
 *   - Event-Modus: Tabelle bzw. Turnierbaum, Live-Info, nächstes Match, Reihentabelle.
 *   - Profil-Modus: kommende Community-Events, Clips-Kachel, gerade live streamende Mitglieder.
 *   - Community-Clips: Clip-Loop unter dem Titel. Hat die Pause sonst nichts zu zeigen, springt er
 *     auch ohne Einschalten ein.
 */
export default function PauseView({ payload, userId, token }: { payload: StreamerOverlayPayload; userId: string; token: string }) {
  const { streamer, lite } = payload;
  const text = payload.pauseText ?? DEFAULT_PAUSE_TEXT;
  const together = payload.togetherHint && payload.together?.partners.length ? payload.together : null;
  const widgets = payload.pauseLayout;
  const renderWidget = pauseWidgetRenderer(payload);

  // Je Platz nur Widgets mit Inhalt.
  const slotNodes = Object.fromEntries(PAUSE_SLOTS.map(slot => [
    slot, widgetsInSlot(widgets, slot).map(k => ({ key: k, node: renderWidget(k) })).filter(w => w.node != null),
  ])) as Record<PauseSlot, { key: PauseWidgetKey; node: React.ReactNode }[]>;
  // Sonst leere Pause: Clips automatisch in die Mitte, damit nicht nur der Titel steht.
  const nothingElse = PAUSE_SLOTS.every(s => slotNodes[s].length === 0);
  const showClips = widgets.clips || nothingElse;
  const loop = useClipLoop({ userId, token, mature: payload.clips.mature, clipSkip: payload.clipSkip, enabled: showClips });
  useCardSound(loop, showClips ? cardSoundVolume("pause", payload) : 0);

  const title = (
      <div style={{ width: CENTER_W, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- OBS-Browser-Source, kein Next-Image-Optimierungspfad nötig */}
        <img src={BRAND_LOGO} alt="" width={84} height={84} className="oma-anim-breathe" style={{ display: "block", filter: "drop-shadow(0 0 18px rgba(var(--oma-accent-rgb, 20,184,166),0.5))" }} />
        {/* Kein Atmen auf dem Text: abgeblendet wirkte der Pausentext auf hellen Hintergründen grau. */}
        <h1 data-oma-pause-title style={{ margin: 0, fontSize: 64, fontWeight: 700, letterSpacing: "-0.01em", color: "#fff", textAlign: "center" }}>
          {text}
        </h1>
        <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 22, color: "var(--oma-accent2, #c4a3ff)", fontWeight: 600 }}>
          {streamer.twitchLogin && <TwitchGlyph size={20} />}
          {streamer.twitchLogin ?? displayName(streamer)}
        </span>
      </div>
  );
  const clipW = CENTER_W - 30;
  const clips = showClips && (
    <div style={{ width: clipW, display: "flex", flexDirection: "column", gap: 10 }}>
      <ClipScreen loop={loop} width={clipW} height={Math.round(clipW * 9 / 16)} muted={payload.clips.muted} compactText />
      <ClipCaption loop={loop} width={clipW} height={52} small />
    </div>
  );
  const footer = widgets.footer && (
      <div style={{ width: 1200, textAlign: "center", fontSize: 18, fontWeight: 600, letterSpacing: "0.08em", color: "var(--oma-accent, #5eead4)" }}>
        {/* Gemeinsames Streamen: In der Pause lohnt der Blick zu den anderen Perspektiven. */}
        {together
          ? <>GEMEINSAM MIT {together.partners.join(" & ").toUpperCase()} · ALLE STREAMS AUF {together.link}</>
          : <>OLD MASTERS ALLY · www.oma-app.de</>}
      </div>
  );

  // Greenscreen: kein Loch — die freigestellte Kamera liegt in OBS über dem Overlay.
  const hole = pauseCameraHole(payload.pauseFrameLayout, payload.frames);
  return (
    <OverlayStage lite={lite}>
      <PauseBackground backgroundKey={resolvePauseBackground(payload.pauseBackground, payload.theme?.preset)} lite={lite} hole={hole} />
      {/* Partikel der Original-Designs (Schnee, Konfetti …) — die Kamera bleibt frei. */}
      <SkinAmbient skin={themeSkin(payload.theme ?? DEFAULT_THEME)} lite={lite} style={cameraHoleMask(hole)} />
      {/* Mitte: Titel, darunter auf Wunsch die Clips */}
      <div style={{ position: "absolute", left: (1920 - CENTER_W) / 2, width: CENTER_W, top: 0, bottom: 90, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 36 }}>
        {title}
        {clips}
      </div>
      {PAUSE_SLOTS.map(slot => <Slot key={slot} slot={slot} items={slotNodes[slot]} rotateSeconds={widgets.rotateSeconds} lite={lite} />)}
      {footer && <div style={{ position: "absolute", left: 360, bottom: 34 }}>{footer}</div>}
    </OverlayStage>
  );
}

/** Feste Maße der Pausen-Szene (px bei 1920×1080): Spalten aus Kacheln in 1,15-facher Größe. */
const TILE = 460;
const SLOT_SCALE = 1.15;
const SIDE = 56;
const COL_W = Math.round(TILE * SLOT_SCALE);
const CENTER_W = 1920 - 2 * (SIDE + COL_W + 40);

/** Ein fester Platz: oben bündig an den oberen, unten bündig an den unteren Rand. */
function Slot({ slot, items, rotateSeconds, lite }: { slot: PauseSlot; items: { key: PauseWidgetKey; node: React.ReactNode }[]; rotateSeconds: number; lite?: boolean }) {
  if (items.length === 0) return null;
  const left = slot[0] === "l";
  const top = slot[1] === "t";
  return (
    <RotatingStack items={items} rotateSeconds={rotateSeconds} lite={lite} anchor={top ? "top" : "bottom"} scale={SLOT_SCALE}
      style={{ position: "absolute", width: COL_W, height: 440, ...(left ? { left: SIDE } : { right: SIDE }), ...(top ? { top: 60 } : { bottom: 90 }) }} />
  );
}

/** Mehrere Widgets an einem Platz, die sich abwechseln (weiche Überblendung). Auch in der Kamera-Szene. */
export function RotatingStack({ items, rotateSeconds, lite, anchor, scale, style }: {
  items: { key: string; node: React.ReactNode }[]; rotateSeconds: number; lite?: boolean;
  anchor: "top" | "bottom"; scale: number; style: React.CSSProperties;
}) {
  const [tick, setTick] = useState(0);
  const count = items.length;
  useEffect(() => {
    if (count < 2) return;
    const t = setInterval(() => setTick(n => n + 1), rotateSeconds * 1000);
    return () => clearInterval(t);
  }, [count, rotateSeconds]);
  if (count === 0) return null;
  const active = tick % count;
  const top = anchor === "top";
  return (
    <div style={style}>
      {items.map((w, i) => (
        <div key={w.key} style={{
          position: "absolute", left: 0, ...(top ? { top: 0 } : { bottom: 0 }), transform: `scale(${scale})`, transformOrigin: top ? "top left" : "bottom left",
          opacity: i === active ? 1 : 0, transition: lite ? undefined : "opacity 700ms ease",
        }}>
          {w.node}
        </div>
      ))}
    </div>
  );
}

/** Inhalt eines Widgets der Pause (auch für die Kamera-Szene), null = gerade nichts zu zeigen. Breite: eine Kachel (460 px). */
export function pauseWidgetRenderer(payload: StreamerOverlayPayload): (key: PauseWidgetKey) => React.ReactNode {
  const event = payload.mode === "event" ? eventContent(payload) : null;
  const profile = payload.mode === "profile" ? payload.profile : null;
  const sized = (node: React.ReactNode) => <div style={{ width: TILE }}>{node}</div>;
  return (key: PauseWidgetKey): React.ReactNode => {
    switch (key) {
      case "main":
        if (event) return sized(event.content(event.main));
        if (profile && profile.upcomingEvents.length > 0) {
          return sized(
            <PanelShell title="Nächste Community-Events">
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {profile.upcomingEvents.map(e => <UpcomingRow key={e.id} event={e} />)}
              </div>
            </PanelShell>,
          );
        }
        return null;
      case "info":
        return event ? sized(event.content("liveinfo")) : null;
      case "match":
        return event?.hasTicker ? sized(event.content("ticker")) : null;
      case "series":
        return event?.hasSeries ? sized(event.content("seriesTable")) : null;
      case "community":
        return profile && profile.community.length > 0
          ? sized(<CommunityTile items={profile.community} rotateSeconds={payload.layout.rotateSeconds} isVisible hasCycle={false} />)
          : null;
      case "live":
        return profile && profile.liveMembers.length > 0 ? sized(<LiveMembersTile members={profile.liveMembers} />) : null;
    }
  };
}

/** Inhalte des Event-Modus — dieselben Kacheln wie im Spiel-Overlay. */
function eventContent(payload: Extract<StreamerOverlayPayload, { mode: "event" }>) {
  const { event } = payload;
  const users = new Map(event.participants.map(p => [p.userId, p.user]));
  const userOf = (id: string | null): OverlayUser | undefined => (id ? users.get(id) : undefined);
  const ticker = pickTickerMatch(event.matches);
  const isLive = ticker ? !ticker.winnerId && !ticker.playedAt : event.status === "active";
  const main = isEliminationFormat(event.format) ? "bracket" as const : event.format ? "table" as const : "participants" as const;
  const content = (key: Parameters<typeof ElementContent>[0]["elementKey"]) => (
    <ElementContent
      elementKey={key} matches={event.matches} userOf={userOf} format={event.format} statFields={event.statFields}
      avgDirection={event.avgDirection} avgPlacement={event.avgPlacement} participants={event.participants} streamer={event.streamer} eventTitle={event.title} game={event.game}
      isLive={isLive} ligaPunkteByUser={event.ligaPunkteByUser} eventPointsByUser={event.eventPointsByUser} seriesTable={event.seriesTable} compact={false}
    />
  );
  return { content, main, hasTicker: !!ticker, hasSeries: (event.seriesTable?.ranking.length ?? 0) > 0 };
}

function UpcomingRow({ event }: { event: UpcomingEvent }) {
  const date = new Date(event.startAt);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ width: 52, height: 52, borderRadius: 10, overflow: "hidden", flexShrink: 0, background: getGameFallbackGradient(event.game) }}>
        {event.coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- OBS-Browser-Source, kein Next-Image-Optimierungspfad nötig
          <img src={event.coverUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} onError={e => { e.currentTarget.style.display = "none"; }} />
        )}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
        <span style={{ fontSize: 16, fontWeight: 700, color: event.matchesCurrentGame ? "var(--oma-accent, #5eead4)" : "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {event.title}
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "rgba(255,255,255,0.65)" }}>
          <Calendar size={12} style={{ color: "var(--oma-accent, #5eead4)" }} />
          {formatBerlinDate(date, { weekday: "short", day: "2-digit", month: "2-digit" })}
          <Clock size={12} style={{ color: "var(--oma-accent, #5eead4)", marginLeft: 4 }} />
          {formatBerlinTime(date, { hour: "2-digit", minute: "2-digit" })} Uhr
          {event.game && <><Gamepad2 size={12} style={{ color: "var(--oma-accent, #5eead4)", marginLeft: 4 }} />{event.game}</>}
        </span>
      </div>
    </div>
  );
}
