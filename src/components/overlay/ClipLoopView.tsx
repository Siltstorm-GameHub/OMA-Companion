"use client";

import { formatBerlinDate, formatBerlinTime } from "@/lib/time";
import { OverlayStage } from "./EventOverlayView";
import { LiveMembersTile } from "./ProfileOverlayView";
import { TwitchGlyph } from "./tiles";
import PauseBackground from "./PauseBackground";
import { resolvePauseBackground } from "./pauseBackgrounds";
import { ClipCaption, ClipScreen, Countdown, useCardSound, useClipLoop } from "./ClipPlayer";
import { cardSoundVolume } from "./sceneMusic";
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
 * stehen — die Szene ist also nie leer. Feste Plätze (sceneLayouts.ts): Titel oben, Player mit
 * Clip-Info darunter, Fußzeile unten, Raid-Tipps rechts neben dem Player; an- und ausschaltbar.
 */
export default function ClipLoopView({
  variant, userId, token, payload,
}: { variant: Variant; userId: string; token: string; payload: StreamerOverlayPayload }) {
  const { streamer, lite, clips: config } = payload;
  // Im Outro jede Zwischenkarte groß: kurz vor Schluss zählt der Hinweis auf die App mehr als Tempo.
  const loop = useClipLoop({ userId, token, mature: config.mature, clipSkip: payload.clipSkip, alwaysFullCard: variant === "outro", enabled: payload.clipLayout.player });
  useCardSound(loop, cardSoundVolume(variant, payload));
  const countdownUntil = variant === "intro" ? payload.countdownUntil : null;

  const headline = variant === "intro" ? config.introText ?? DEFAULT_INTRO_TEXT
    : variant === "outro" ? config.outroText ?? DEFAULT_OUTRO_TEXT
    : payload.pauseText ?? DEFAULT_PAUSE_TEXT;

  const w = payload.clipLayout;
  const raid = w.raid && variant === "outro" && payload.raidTips.length > 0;
  // Mit Raid-Tipps rückt der Player nach links, die Tipps stehen rechts daneben.
  const player = raid ? { left: 80, width: 1200 } : { left: 320, width: 1280 };
  const playerH = Math.round(player.width * 9 / 16);

  const title = (
  <div style={{ width: 1600, height: 130, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 }}>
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
  const footer = (
<div style={{ width: 1200, textAlign: "center", fontSize: 18, fontWeight: 600, letterSpacing: "0.08em", color: "var(--oma-accent, #5eead4)", textTransform: "uppercase", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
  {footerText(payload)}
</div>
  );
  const raidTile = raid && <div style={{ width: TILE_WIDTH }}><LiveMembersTile members={payload.raidTips} /></div>;

  return (
    <OverlayStage lite={lite}>
      <PauseBackground backgroundKey={resolvePauseBackground(payload.pauseBackground, payload.theme?.preset)} lite={lite} />
      {w.player ? (
        <>
          {w.title && <div style={{ position: "absolute", left: 160, top: 36 }}>{title}</div>}
          <div style={{ position: "absolute", left: player.left, top: 180, display: "flex", flexDirection: "column", gap: 12 }}>
            <ClipScreen loop={loop} width={player.width} height={playerH} muted={config.muted} countdownUntil={countdownUntil} />
            <ClipCaption loop={loop} width={player.width} height={64} />
          </div>
          {raidTile && <div style={{ position: "absolute", left: 1340, top: 180, transform: `scale(${500 / TILE_WIDTH})`, transformOrigin: "top left" }}>{raidTile}</div>}
        </>
      ) : (
        // Ohne Player: Titel und Raid-Tipps mittig untereinander.
        <div style={{ position: "absolute", inset: "0 0 90px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 48 }}>
          {w.title && title}
          {raidTile && <div style={{ transform: "scale(1.15)" }}>{raidTile}</div>}
        </div>
      )}
      {w.footer && <div style={{ position: "absolute", left: 360, bottom: 34 }}>{footer}</div>}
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
