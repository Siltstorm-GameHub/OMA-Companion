"use client";

import { formatBerlinDate, formatBerlinTime } from "@/lib/time";
import { OverlayStage } from "./EventOverlayView";
import { LiveMembersTile } from "./ProfileOverlayView";
import { TwitchGlyph } from "./tiles";
import PauseBackground from "./PauseBackground";
import { resolvePauseBackground } from "./pauseBackgrounds";
import SceneLayout from "./SceneLayout";
import { ClipCaption, ClipScreen, Countdown, useClipLoop } from "./ClipPlayer";
import { CLIP_ELEMENT_KEYS, CLIP_ELEMENT_SIZE, type ClipElementKey } from "./sceneLayouts";
import {
  DEFAULT_INTRO_TEXT, DEFAULT_OUTRO_TEXT, DEFAULT_PAUSE_TEXT, displayName, TILE_WIDTH,
  type StreamerOverlayPayload,
} from "./types";

type Variant = "intro" | "clips" | "outro";

/**
 * Community-Clip-Loop (Szenen `&scene=intro|clips|outro` des festen Streamer-Links): spielt Clips
 * der Community-Kanäle über den offiziellen Twitch-Clip-Player ab, dazwischen Logo- bzw.
 * Überleitungskarten (siehe ClipPlayer.tsx). Intro zeigt zusätzlich einen per Live-Steuerung
 * gestarteten Countdown, Outro die Raid-Tipps. Ohne freigegebene Clips bleibt die Logo-Karte
 * stehen — die Szene ist also nie leer.
 */
export default function ClipLoopView({
  variant, userId, token, payload,
}: { variant: Variant; userId: string; token: string; payload: StreamerOverlayPayload }) {
  const { streamer, lite, clips: config } = payload;
  // Im Outro jede Zwischenkarte groß: kurz vor Schluss zählt der Hinweis auf die App mehr als Tempo.
  const loop = useClipLoop({ userId, token, clipSkip: payload.clipSkip, alwaysFullCard: variant === "outro" });
  const countdownUntil = variant === "intro" ? payload.countdownUntil : null;

  const headline = variant === "intro" ? config.introText ?? DEFAULT_INTRO_TEXT
    : variant === "outro" ? config.outroText ?? DEFAULT_OUTRO_TEXT
    : payload.pauseText ?? DEFAULT_PAUSE_TEXT;

  const hasPlayer = !!payload.clipLayout.elements.player;
  const render = (key: ClipElementKey): React.ReactNode => {
    const { width, height } = CLIP_ELEMENT_SIZE[key];
    switch (key) {
      case "title":
        return (
          <div style={{ width, height, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 }}>
            {countdownUntil ? (
              // Intro mit Countdown: Restzeit gleichrangig neben dem Text statt als kleine Unterzeile.
              <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
                <h1 style={{ margin: 0, fontSize: 52, fontWeight: 700, letterSpacing: "-0.01em", color: "#fff", textShadow: "0 2px 18px rgba(0,0,0,0.6)" }}>
                  {headline}
                </h1>
                <span style={{ padding: "6px 22px", borderRadius: 16, background: "rgba(var(--oma-accent-rgb, 20,184,166),0.14)", border: "1px solid rgba(var(--oma-accent-rgb, 94,234,212),0.4)" }}>
                  <Countdown until={countdownUntil} size={64} />
                </span>
              </div>
            ) : (
              <>
                <h1 style={{ margin: 0, fontSize: 52, fontWeight: 700, letterSpacing: "-0.01em", color: "#fff", textAlign: "center", textShadow: "0 2px 18px rgba(0,0,0,0.6)" }}>
                  {headline}
                </h1>
                <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 22, color: "var(--oma-accent2, #c4a3ff)", fontWeight: 600 }}>
                  {streamer.twitchLogin && <TwitchGlyph size={20} />}
                  {streamer.twitchLogin ?? displayName(streamer)}
                </span>
              </>
            )}
          </div>
        );
      case "player":
        return <ClipScreen loop={loop} width={width} height={height} muted={config.muted} countdownUntil={countdownUntil} />;
      case "caption":
        // Bildunterschrift nur, solange ein Clip läuft und der Player überhaupt zu sehen ist.
        return hasPlayer ? <ClipCaption loop={loop} width={width} height={height} /> : null;
      case "live":
        // Raid-Tipps gehören ans Stream-Ende.
        return variant === "outro" && payload.raidTips.length > 0
          ? <div style={{ width: TILE_WIDTH }}><LiveMembersTile members={payload.raidTips} /></div>
          : null;
      case "footer":
        return (
          <div style={{ width, textAlign: "center", fontSize: 18, fontWeight: 600, letterSpacing: "0.08em", color: "var(--oma-accent, #5eead4)", textTransform: "uppercase", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {footerText(payload)}
          </div>
        );
    }
  };

  return (
    <OverlayStage lite={lite}>
      <PauseBackground backgroundKey={resolvePauseBackground(payload.pauseBackground, payload.theme?.preset)} lite={lite} />
      <SceneLayout layout={payload.clipLayout} order={CLIP_ELEMENT_KEYS} render={render} />
    </OverlayStage>
  );
}

/** Fußzeile der Clip-Szenen: Die Webadresse steht schon auf der Logo-Karte — hier lieber etwas,
 *  das Zuschauer nicht schon kennen. Gemeinsames Streamen > nächstes Event > Link zur App. */
function footerText(payload: StreamerOverlayPayload): string {
  const together = payload.togetherHint && payload.together?.partners.length ? payload.together : null;
  if (together) return `Gemeinsam mit ${together.partners.join(" & ")} · alle Streams auf ${together.link}`;
  if (payload.mode === "event") {
    const { title, game } = payload.event;
    return `Live-Event: ${title}${game ? ` · ${game}` : ""} · www.oma-app.de`;
  }
  const next = [...payload.profile.upcomingEvents].sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
  if (next) {
    const d = new Date(next.startAt);
    const when = `${formatBerlinDate(d, { weekday: "short", day: "2-digit", month: "2-digit" })} · ${formatBerlinTime(d, { hour: "2-digit", minute: "2-digit" })} Uhr`;
    return `Nächstes Community-Event: ${next.title} · ${when}`;
  }
  return "Old Masters Ally · www.oma-app.de";
}
