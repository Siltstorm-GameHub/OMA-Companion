"use client";

import { useEffect, useRef, useState } from "react";
import { Heart, Star, Gift, Gem, Rocket } from "@/components/icons";
import {
  ALERT_TYPE_LABELS, ALERT_WINDOW_MS, alertDetail, alertText, alertWanted, resolveAlertSound,
  type AlertConfig, type AlertSound, type OverlayTwitch, type OverlayTwitchEvent, type TwitchEventType,
} from "./twitchTypes";
import { TopEdge, tileChrome } from "./tiles";
import { THEME_VARS, type ThemePresetKey } from "./theme";
import { ALERT_SKIN_CSS } from "./alertSkins";
import AllyFigure from "./AllyFigure";
import { allyComes } from "./allyRules";

/**
 * Alerts im OMA-Design — „Wie Stil“ (folgt dem Overlay-Stil) und fünf feste Designs (Glas, Banner, Neon, Pokal, Dezent), je Streamer
 * mit eigener Farbe, Position, Dauer, Ton und Texten (AlertConfig). AlertCard zeichnet einen
 * einzelnen Alert (auch für die Vorschau in den Einstellungen), AlertLayer spielt neue
 * Twitch-Ereignisse im Overlay nacheinander ab.
 */

const EXIT_MS = 650;
const FONT = "var(--oma-font, var(--font-display, 'Space Grotesk', sans-serif))";

const TYPE_ICON: Record<TwitchEventType, typeof Heart> = { follow: Heart, sub: Star, gift: Gift, cheer: Gem, raid: Rocket };

/** "#14b8a6" + Deckkraft → rgba(...) */
function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export type AlertPhase = "in" | "out";

type CardProps = { event: OverlayTwitchEvent; config: AlertConfig; phase: AlertPhase; /** ALLY schaut über der Meldung ins Bild */ ally?: boolean };

function useParts({ event, config }: Pick<CardProps, "event" | "config">) {
  const accent = config.types[event.type]?.accent ?? config.accent;
  const Icon = TYPE_ICON[event.type];
  const headline = alertText(config.types[event.type]?.text ?? "{name}", event);
  const detail = alertDetail(event);
  const message = config.showMessage && event.message ? event.message : null;
  const eyebrow = ALERT_TYPE_LABELS[event.type].eyebrow;
  return { accent, Icon, headline, detail, message, eyebrow };
}

function Avatar({ event, accent, size }: { event: OverlayTwitchEvent; accent: string; size: number }) {
  const [failed, setFailed] = useState(false);
  const Icon = TYPE_ICON[event.type];
  const ring: React.CSSProperties = {
    width: size, height: size, borderRadius: 999, flexShrink: 0, position: "relative",
    boxShadow: `0 0 0 3px ${accent}, 0 0 28px ${rgba(accent, 0.65)}`, overflow: "hidden",
    display: "flex", alignItems: "center", justifyContent: "center", background: rgba(accent, 0.18), color: accent,
  };
  if (event.image && !failed) {
    // eslint-disable-next-line @next/next/no-img-element -- OBS-Browserquelle, Twitch-CDN
    return <span style={ring}><img src={event.image} alt="" onError={() => setFailed(true)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></span>;
  }
  return <span style={ring}><Icon size={Math.round(size * 0.46)} /></span>;
}

/** Zeit-Leiste: läuft über die Anzeigedauer ab. */
function Timer({ accent, durationSec, style }: { accent: string; durationSec: number; style?: React.CSSProperties }) {
  return (
    <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 3, background: "rgba(255,255,255,0.06)", ...style }}>
      <span className="oma-al-timer" style={{ position: "absolute", inset: 0, background: accent, boxShadow: `0 0 10px ${accent}`, animationDuration: `${durationSec}s` }} />
    </span>
  );
}

// ── 1. Glas: die klassische OMA-Kachel, nur größer und mit Akzent-Glanz ─────────
function GlassAlert({ event, config, phase }: CardProps) {
  const { accent, headline, detail, message, eyebrow } = useParts({ event, config });
  return (
    <div className={phase === "in" ? "oma-al-glass-in" : "oma-al-glass-out"}
      style={{
        position: "relative", width: 660, padding: "24px 30px", borderRadius: 22, overflow: "hidden",
        background: "rgba(9,9,14,0.86)", backdropFilter: "blur(20px) saturate(1.4)", WebkitBackdropFilter: "blur(20px) saturate(1.4)",
        border: `1px solid ${rgba(accent, 0.35)}`, boxShadow: `0 30px 80px rgba(0,0,0,0.6), 0 0 60px ${rgba(accent, 0.25)}`,
        display: "flex", alignItems: "center", gap: 24,
      }}>
      <span style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: `linear-gradient(90deg, ${accent}, #5eead4 30%, ${accent} 55%, #9f2b52)` }} />
      <span className="oma-al-shine" style={{ position: "absolute", top: 0, bottom: 0, width: 160, background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.14), transparent)" }} />
      {config.showAvatar && <Avatar event={event} accent={accent} size={88} />}
      <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0, flex: 1 }}>
        <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase", color: accent }}>{eyebrow}</span>
        <span style={{ fontSize: 32, fontWeight: 700, color: "#fff", lineHeight: 1.15 }}>{headline}</span>
        {(detail || message) && (
          <span style={{ fontSize: 17, color: "rgba(255,255,255,0.65)" }}>{[detail, message && `„${message}“`].filter(Boolean).join(" · ")}</span>
        )}
      </div>
      <Timer accent={accent} durationSec={config.durationSec} />
    </div>
  );
}

// ── 2. Banner: breites Lower-Third mit schrägem Farbblock ──────────────────────
function BannerAlert({ event, config, phase }: CardProps) {
  const { accent, Icon, headline, detail, message, eyebrow } = useParts({ event, config });
  return (
    <div className={phase === "in" ? "oma-al-banner-in" : "oma-al-banner-out"}
      style={{ position: "relative", width: 1120, minHeight: 132, display: "flex", alignItems: "stretch", filter: `drop-shadow(0 24px 50px rgba(0,0,0,0.55))` }}>
      <div style={{
        position: "relative", zIndex: 1, width: 170, marginRight: -34, transform: "skewX(-14deg)", borderRadius: "16px 6px 6px 16px",
        background: `linear-gradient(135deg, ${accent}, ${rgba(accent, 0.75)})`, display: "flex", alignItems: "center", justifyContent: "center",
        boxShadow: `0 0 40px ${rgba(accent, 0.5)}`,
      }}>
        <span className="oma-al-icon-pop" style={{ transform: "skewX(14deg)", color: "#fff", display: "flex" }}><Icon size={60} /></span>
      </div>
      <div style={{
        position: "relative", flex: 1, display: "flex", alignItems: "center", gap: 22, padding: "0 40px 0 62px", overflow: "hidden",
        background: "rgba(9,9,14,0.9)", backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)",
        borderRadius: "6px 18px 18px 6px", border: "1px solid rgba(255,255,255,0.08)",
      }}>
        {config.showAvatar && <Avatar event={event} accent={accent} size={70} />}
        <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0, flex: 1 }}>
          <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: accent }}>{eyebrow}</span>
          <span style={{ fontSize: 34, fontWeight: 800, color: "#fff", lineHeight: 1.12, padding: "2px 0", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{headline}</span>
        </div>
        {(detail || message) && (
          <span style={{ fontSize: 18, color: "rgba(255,255,255,0.6)", maxWidth: 300, textAlign: "right", flexShrink: 0 }}>
            {[detail, message && `„${message}“`].filter(Boolean).join(" · ")}
          </span>
        )}
        <Timer accent={accent} durationSec={config.durationSec} />
      </div>
    </div>
  );
}

// ── 3. Neon: Leuchtschrift ohne Kasten, mit Funkenregen ────────────────────────
const SPARKS = Array.from({ length: 16 }, (_, i) => i);
function NeonAlert({ event, config, phase }: CardProps) {
  const { accent, Icon, headline, detail, message, eyebrow } = useParts({ event, config });
  const glow = `0 0 6px #fff, 0 0 18px ${accent}, 0 0 42px ${accent}, 0 0 90px ${rgba(accent, 0.7)}`;
  return (
    <div className={phase === "in" ? "oma-al-neon-in" : "oma-al-neon-out"}
      style={{ position: "relative", width: 1200, display: "flex", flexDirection: "column", alignItems: "center", gap: 10, textAlign: "center" }}>
      <span style={{ position: "relative", width: 110, height: 110, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {SPARKS.map(i => (
          <span key={i} className="oma-al-spark" style={{
            position: "absolute", left: "50%", top: "50%", width: 7, height: 7, borderRadius: 999, background: i % 3 ? accent : "#fff",
            boxShadow: `0 0 10px ${accent}`, ["--a" as string]: `${(360 / SPARKS.length) * i}deg`, animationDelay: `${(i % 4) * 60}ms`,
          }} />
        ))}
        {config.showAvatar && event.image
          ? <Avatar event={event} accent={accent} size={104} />
          : <span style={{ color: "#fff", filter: `drop-shadow(0 0 12px ${accent}) drop-shadow(0 0 30px ${accent})`, display: "flex" }}><Icon size={84} /></span>}
      </span>
      <span style={{ fontSize: 20, fontWeight: 700, letterSpacing: "0.42em", textTransform: "uppercase", color: "#fff", textShadow: `0 0 12px ${accent}` }}>{eyebrow}</span>
      <span className="oma-al-flicker" style={{ fontSize: 68, fontWeight: 800, color: "#fff", lineHeight: 1.05, textShadow: glow, WebkitTextStroke: `1px ${rgba(accent, 0.6)}` }}>
        {headline}
      </span>
      {(detail || message) && (
        <span style={{ fontSize: 22, color: "#fff", opacity: 0.85, textShadow: `0 0 10px ${accent}` }}>{[detail, message && `„${message}“`].filter(Boolean).join(" · ")}</span>
      )}
    </div>
  );
}

// ── 4. Pokal: Abzeichen wie ein Erfolg im Spiel, mit Konfetti ───────────────────
const CONFETTI = Array.from({ length: 26 }, (_, i) => i);
function TrophyAlert({ event, config, phase, ally }: CardProps) {
  const { accent, Icon, headline, detail, message, eyebrow } = useParts({ event, config });
  const colors = [accent, "#5eead4", "#fbbf24", "#f472b6", "#ffffff"];
  return (
    <div className={phase === "in" ? "oma-al-trophy-in" : "oma-al-trophy-out"}
      style={{ position: "relative", width: 760, display: "flex", flexDirection: "column", alignItems: "center" }}>
      {CONFETTI.map(i => (
        <span key={i} className="oma-al-confetti" style={{
          position: "absolute", top: 90, left: "50%", width: i % 2 ? 10 : 7, height: i % 2 ? 16 : 10, borderRadius: 2,
          background: colors[i % colors.length],
          ["--x" as string]: `${((i * 53) % 100) * 7 - 350}px`, ["--r" as string]: `${(i * 97) % 720}deg`,
          animationDelay: `${120 + (i % 6) * 45}ms`,
        }} />
      ))}
      <div className="oma-al-medal" style={{
        position: "relative", width: 190, height: 190, borderRadius: 999, padding: 8,
        background: `conic-gradient(from 0deg, ${accent}, #5eead4, #fbbf24, ${accent}, #9f2b52, ${accent})`,
        boxShadow: `0 0 60px ${rgba(accent, 0.55)}, 0 20px 50px rgba(0,0,0,0.5)`,
      }}>
        <div style={{
          width: "100%", height: "100%", borderRadius: 999, background: "radial-gradient(circle at 35% 30%, #23232e, #0b0b12 70%)",
          display: "flex", alignItems: "center", justifyContent: "center", color: accent, overflow: "hidden", position: "relative",
        }}>
          {config.showAvatar && event.image
            ? <Avatar event={event} accent={accent} size={150} />
            : <span style={{ filter: `drop-shadow(0 0 16px ${accent})`, display: "flex" }}><Icon size={86} /></span>}
          <span className="oma-al-shine" style={{ position: "absolute", top: 0, bottom: 0, width: 70, background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.25), transparent)" }} />
        </div>
      </div>
      <div style={{
        marginTop: -22, position: "relative", padding: "18px 44px 16px", borderRadius: 16, textAlign: "center", minWidth: ally ? 660 : 420,
        background: "rgba(9,9,14,0.9)", border: `1px solid ${rgba(accent, 0.45)}`, boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
      }}>
        <span style={{ display: "block", fontSize: 14, fontWeight: 700, letterSpacing: "0.22em", textTransform: "uppercase", color: accent }}>
          {eyebrow} freigeschaltet
        </span>
        <span style={{ display: "block", fontSize: 34, fontWeight: 800, color: "#fff", marginTop: 4 }}>{headline}</span>
        {(detail || message) && (
          <span style={{ display: "block", fontSize: 17, color: "rgba(255,255,255,0.6)", marginTop: 4 }}>{[detail, message && `„${message}“`].filter(Boolean).join(" · ")}</span>
        )}
      </div>
    </div>
  );
}

// ── 5. Dezent: kleine Einblendung am Rand ──────────────────────────────────────
function ToastAlert({ event, config, phase }: CardProps) {
  const { accent, Icon, headline, eyebrow } = useParts({ event, config });
  return (
    <div className={phase === "in" ? "oma-al-toast-in" : "oma-al-toast-out"}
      style={{
        position: "relative", width: 440, padding: "14px 18px", borderRadius: 14, overflow: "hidden",
        background: "rgba(9,9,14,0.86)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)",
        border: "1px solid rgba(255,255,255,0.08)", borderLeft: `4px solid ${accent}`, boxShadow: "0 18px 44px rgba(0,0,0,0.5)",
        display: "flex", alignItems: "center", gap: 14,
      }}>
      {config.showAvatar && event.image
        ? <Avatar event={event} accent={accent} size={46} />
        : <span style={{ width: 46, height: 46, borderRadius: 12, background: rgba(accent, 0.18), color: accent, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon size={24} /></span>}
      <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: accent }}>{eyebrow}</span>
        <span style={{ fontSize: 19, fontWeight: 700, color: "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{headline}</span>
      </div>
      <Timer accent={accent} durationSec={config.durationSec} style={{ height: 2 }} />
    </div>
  );
}

// ── 0. Wie Stil: die Kachel des Overlay-Stils, mit Partikeln und Auftritt je Stil (alertSkins.ts) ──
const BURST = Array.from({ length: 18 }, (_, i) => i);
function ThemedAlert({ event, config, phase }: CardProps) {
  const { Icon, headline, detail, message, eyebrow } = useParts({ event, config });
  // Eigene Farbe je Ereignis überschreibt die Stilfarbe — für alles darunter, auch die Verzierungen.
  const own = config.types[event.type]?.accent ?? null;
  const ownVars = own ? { "--oma-accent": own, "--oma-accent-rgb": rgba(own, 1).slice(5, -3) } as React.CSSProperties : undefined;
  const accent = "var(--oma-accent, #2dd4bf)";
  const ring: React.CSSProperties = {
    width: 88, height: 88, borderRadius: 999, flexShrink: 0, overflow: "hidden", position: "relative", zIndex: 1,
    boxShadow: `0 0 0 3px ${accent}, 0 0 28px rgba(var(--oma-accent-rgb, 45,212,191),0.6)`,
    display: "flex", alignItems: "center", justifyContent: "center",
    background: "rgba(var(--oma-accent-rgb, 45,212,191),0.18)", color: accent,
  };
  return (
    <div className={`oma-al-themed ${phase === "in" ? "oma-al-themed-in" : "oma-al-themed-out"}`} style={{ width: 700, ...ownVars }}>
      {phase === "in" && (
        <span className="oma-al-burst" aria-hidden>
          {BURST.map(i => (
            <span key={i} className="oma-al-p" style={{
              ["--a" as string]: `${(360 / BURST.length) * i + (i % 2) * 7}deg`,
              ["--d" as string]: `${200 + ((i * 37) % 5) * 34}px`,
              animationDelay: `${180 + (i % 5) * 40}ms`,
            }} />
          ))}
        </span>
      )}
      <div data-oma-tile data-oma-alert style={{
        position: "relative", ...tileChrome(0.9, "blur(20px) saturate(1.4)", THEME_VARS.radiusLg),
        padding: "26px 30px", display: "flex", alignItems: "center", gap: 24, overflow: "hidden",
      }}>
        <TopEdge radius={THEME_VARS.radiusLg} />
        {config.showAvatar && event.image
          ? <ThemedAvatar src={event.image} ring={ring} Icon={Icon} />
          : <span style={ring}><Icon size={40} /></span>}
        <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", gap: 6, minWidth: 0, flex: 1 }}>
          <span data-oma-title style={{
            fontSize: 15, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase", width: "fit-content",
            color: THEME_VARS.titleColor, background: THEME_VARS.titleBg, padding: THEME_VARS.titlePad,
          }}>{eyebrow}</span>
          <span style={{ fontSize: 32, fontWeight: 700, color: "#fff", lineHeight: 1.15 }}>{headline}</span>
          {(detail || message) && (
            <span style={{ fontSize: 17, color: "rgba(255,255,255,0.65)" }}>{[detail, message && `„${message}“`].filter(Boolean).join(" · ")}</span>
          )}
        </div>
        <Timer accent={accent} durationSec={config.durationSec} />
      </div>
    </div>
  );
}

function ThemedAvatar({ src, ring, Icon }: { src: string; ring: React.CSSProperties; Icon: typeof Heart }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span style={ring}><Icon size={40} /></span>;
  // eslint-disable-next-line @next/next/no-img-element -- OBS-Browserquelle, Twitch-CDN
  return <span style={ring}><img src={src} alt="" onError={() => setFailed(true)} style={{ width: "100%", height: "100%", objectFit: "cover" }} /></span>;
}

/**
 * Wo ALLY je Design steht (px im 1920er-Bild): Er lugt hinter der Oberkante der Meldung hervor. Neon hat keine Kante,
 * dort steht er ganz im Bild neben dem Symbol. `above`: So weit ragt er über die Meldung hinaus.
 */
const ALLY_PLACE: Record<AlertConfig["style"], { style: React.CSSProperties; above: number; full?: boolean }> = {
  theme: { style: { width: 270, right: 24 }, above: 216 },
  glass: { style: { width: 270, right: 24 }, above: 216 },
  banner: { style: { width: 270, right: 60 }, above: 216 },
  neon: { style: { width: 260, left: "calc(50% + 50px)", bottom: "calc(100% - 118px)" }, above: 150, full: true },
  trophy: { style: { width: 240, left: "calc(50% + 98px)", bottom: "calc(100% - 168px)" }, above: 24 },
  toast: { style: { width: 160, right: 6 }, above: 128 },
};

export function AlertCard(props: CardProps) {
  if (!props.ally) return <AlertBody {...props} />;
  const { event, config, phase } = props, place = ALLY_PLACE[config.style];
  return (
    <div style={{ position: "relative" }}>
      <AlertBody {...props} />
      <AllyFigure occasion={event.type} amount={event.amount} phase={phase} full={place.full} style={place.style} />
    </div>
  );
}

function AlertBody(props: CardProps) {
  switch (props.config.style) {
    case "theme": return <ThemedAlert {...props} />;
    case "banner": return <BannerAlert {...props} />;
    case "neon": return <NeonAlert {...props} />;
    case "trophy": return <TrophyAlert {...props} />;
    case "toast": return <ToastAlert {...props} />;
    default: return <GlassAlert {...props} />;
  }
}

/** Platzierung im 1920×1080-Bild je nach Position (Dezent: am rechten Rand). Oben rückt die Meldung mit ALLY so weit
 *  herunter, dass er ganz ins Bild passt — auch wenn er gerade Pause macht, damit sie nicht hin und her springt. */
export function alertSlotStyle(config: AlertConfig): React.CSSProperties {
  const base: React.CSSProperties = { position: "absolute", display: "flex", pointerEvents: "none", zIndex: 90, fontFamily: FONT, color: "#fff" };
  const room = config.ally ? ALLY_PLACE[config.style].above + 16 : 0;
  if (config.style === "toast") {
    const v = config.position === "top" ? { top: Math.max(28, room) } : config.position === "bottom" ? { bottom: 28 } : { top: 0, bottom: 0, alignItems: "center" };
    return { ...base, right: 28, ...v };
  }
  const v = config.position === "top" ? { top: Math.max(70, room), alignItems: "flex-start" } : config.position === "bottom" ? { bottom: 130, alignItems: "flex-end" } : { top: 0, bottom: 0, alignItems: "center" };
  return { ...base, left: 0, right: 0, justifyContent: "center", ...v };
}

export function AlertStyles() {
  return (
    <style>{`
      @keyframes oma-al-glass-in { 0% { opacity: 0; transform: translateY(-40px) scale(0.9); } 60% { opacity: 1; transform: translateY(6px) scale(1.02); } 100% { transform: none; } }
      @keyframes oma-al-glass-out { to { opacity: 0; transform: translateY(-24px) scale(0.96); } }
      @keyframes oma-al-shine { 0% { left: -30%; } 100% { left: 120%; } }
      @keyframes oma-al-timer { from { transform: scaleX(1); } to { transform: scaleX(0); } }
      @keyframes oma-al-banner-in { 0% { clip-path: inset(0 100% 0 0); transform: translateX(-60px); } 100% { clip-path: inset(0 0 0 0); transform: none; } }
      @keyframes oma-al-banner-out { to { clip-path: inset(0 0 0 100%); transform: translateX(60px); } }
      @keyframes oma-al-icon-pop { 0%, 35% { transform: skewX(14deg) scale(0); } 70% { transform: skewX(14deg) scale(1.25); } 100% { transform: skewX(14deg) scale(1); } }
      @keyframes oma-al-neon-in { 0% { opacity: 0; transform: scale(1.25); filter: blur(10px); } 100% { opacity: 1; transform: none; filter: none; } }
      @keyframes oma-al-neon-out { to { opacity: 0; transform: scale(0.92); filter: blur(8px); } }
      @keyframes oma-al-flicker { 0%, 18%, 22%, 25%, 53%, 57%, 100% { opacity: 1; } 20%, 24%, 55% { opacity: 0.35; } }
      @keyframes oma-al-spark { 0% { transform: translate(-50%, -50%) rotate(var(--a)) translateY(0) scale(1); opacity: 1; } 100% { transform: translate(-50%, -50%) rotate(var(--a)) translateY(-150px) scale(0.2); opacity: 0; } }
      @keyframes oma-al-trophy-in { 0% { opacity: 0; transform: scale(0.3) rotate(-10deg); } 60% { opacity: 1; transform: scale(1.08) rotate(2deg); } 100% { transform: none; } }
      @keyframes oma-al-trophy-out { to { opacity: 0; transform: scale(0.7) translateY(30px); } }
      @keyframes oma-al-medal { from { transform: rotate(-200deg); } to { transform: rotate(0deg); } }
      @keyframes oma-al-confetti { 0% { transform: translate(0, 0) rotate(0); opacity: 1; } 100% { transform: translate(var(--x), 360px) rotate(var(--r)); opacity: 0; } }
      @keyframes oma-al-toast-in { 0% { opacity: 0; transform: translateX(120%); } 100% { opacity: 1; transform: none; } }
      @keyframes oma-al-toast-out { to { opacity: 0; transform: translateX(120%); } }
      .oma-al-glass-in { animation: oma-al-glass-in 750ms cubic-bezier(0.16,1,0.3,1) both; }
      .oma-al-glass-out { animation: oma-al-glass-out ${EXIT_MS}ms ease-in both; }
      .oma-al-shine { animation: oma-al-shine 1400ms 350ms ease-in-out both; }
      .oma-al-timer { transform-origin: left; animation-name: oma-al-timer; animation-timing-function: linear; animation-fill-mode: both; }
      .oma-al-banner-in { animation: oma-al-banner-in 700ms cubic-bezier(0.16,1,0.3,1) both; }
      .oma-al-banner-out { animation: oma-al-banner-out ${EXIT_MS}ms cubic-bezier(0.7,0,0.84,0) both; }
      .oma-al-icon-pop { animation: oma-al-icon-pop 900ms cubic-bezier(0.16,1,0.3,1) both; }
      .oma-al-neon-in { animation: oma-al-neon-in 650ms cubic-bezier(0.16,1,0.3,1) both; }
      .oma-al-neon-out { animation: oma-al-neon-out ${EXIT_MS}ms ease-in both; }
      .oma-al-flicker { animation: oma-al-flicker 1200ms 200ms linear both; }
      .oma-al-spark { animation: oma-al-spark 1100ms cubic-bezier(0.16,1,0.3,1) both; }
      .oma-al-trophy-in { animation: oma-al-trophy-in 800ms cubic-bezier(0.16,1,0.3,1) both; }
      .oma-al-trophy-out { animation: oma-al-trophy-out ${EXIT_MS}ms ease-in both; }
      .oma-al-medal { animation: oma-al-medal 1100ms cubic-bezier(0.16,1,0.3,1) both; }
      .oma-al-confetti { animation: oma-al-confetti 2200ms cubic-bezier(0.2,0.6,0.4,1) both; }
      .oma-al-toast-in { animation: oma-al-toast-in 550ms cubic-bezier(0.16,1,0.3,1) both; }
      .oma-al-toast-out { animation: oma-al-toast-out ${EXIT_MS}ms ease-in both; }
      .oma-lite .oma-al-spark, .oma-lite .oma-al-confetti, .oma-lite .oma-al-shine { display: none; }
      ${ALERT_SKIN_CSS}
      @media (prefers-reduced-motion: reduce) {
        [class*="oma-al-"]:not(.oma-al-timer) { animation-duration: 1ms !important; }
      }
    `}</style>
  );
}

// ── Ton (Web Audio, ohne Sound-Dateien) ─────────────────────────────────────────

let audioCtx: AudioContext | null = null;

/** Kurzer Alert-Ton, synthetisch erzeugt. In OBS braucht die Browserquelle Ton-Ausgabe
 *  (Standard: läuft über den Desktop-Ton bzw. "Audio über OBS steuern"). */
export function playAlertSound(soundSetting: AlertSound, volume: number, preset?: ThemePresetKey | null) {
  const sound = resolveAlertSound(soundSetting, preset);
  if (sound === "none" || volume <= 0 || typeof window === "undefined") return;
  try {
    audioCtx ??= new AudioContext();
    const ctx = audioCtx;
    if (ctx.state === "suspended") void ctx.resume();
    const out = ctx.createGain();
    out.gain.value = Math.min(1, volume / 100) * 0.5;
    out.connect(ctx.destination);
    const t0 = ctx.currentTime + 0.02;
    const tone = (freq: number, start: number, dur: number, type: OscillatorType = "sine", peak = 1, endFreq?: number) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0 + start);
      if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t0 + start + dur);
      g.gain.setValueAtTime(0.0001, t0 + start);
      g.gain.exponentialRampToValueAtTime(peak, t0 + start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
      o.connect(g).connect(out);
      o.start(t0 + start);
      o.stop(t0 + start + dur + 0.05);
    };
    switch (sound) {
      case "chime": tone(880, 0, 0.9, "sine", 0.8); tone(1318.5, 0.12, 1.1, "sine", 0.6); tone(1760, 0.24, 0.9, "sine", 0.25); break;
      case "pop": tone(620, 0, 0.16, "sine", 1, 180); tone(1200, 0.02, 0.08, "triangle", 0.3); break;
      case "fanfare": [523.25, 659.25, 783.99].forEach((f, i) => tone(f, i * 0.11, 0.22, "triangle", 0.7)); tone(1046.5, 0.33, 0.8, "triangle", 0.8); tone(783.99, 0.33, 0.8, "sine", 0.35); break;
      case "coin": tone(1046.5, 0, 0.09, "square", 0.25); tone(1568, 0.08, 0.45, "square", 0.25); break;
      case "synth": [261.63, 329.63, 392, 523.25].forEach((f, i) => { tone(f, i * 0.07, 0.5, "sawtooth", 0.18); tone(f * 1.005, i * 0.07, 0.5, "sawtooth", 0.12); }); tone(1046.5, 0.3, 0.9, "triangle", 0.3); break;
      case "glitch": [0, 0.05, 0.1, 0.17, 0.22].forEach((t, i) => tone([220, 1760, 330, 2637, 440][i], t, 0.05, "square", 0.22)); tone(880, 0.3, 0.35, "square", 0.18, 440); break;
      case "bells": [1318.5, 1567.98, 1318.5, 1975.53].forEach((f, i) => { tone(f, i * 0.12, 0.9, "sine", 0.5); tone(f * 2.76, i * 0.12, 0.35, "sine", 0.08); }); break;
      case "levelup": [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.07, i === 4 ? 0.6 : 0.12, "square", 0.2)); break;
      case "sparkle": [1567.98, 2093, 2637, 3135.96, 2637].forEach((f, i) => tone(f, i * 0.06, 0.5, "sine", 0.35)); break;
      case "whoosh": {
        const len = Math.floor(ctx.sampleRate * 0.7);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass"; bp.Q.value = 1.2;
        bp.frequency.setValueAtTime(300, t0);
        bp.frequency.exponentialRampToValueAtTime(3200, t0 + 0.55);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.9, t0 + 0.25);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.68);
        src.connect(bp).connect(g).connect(out);
        src.start(t0);
        src.stop(t0 + 0.7);
        tone(1318.5, 0.45, 0.6, "sine", 0.35);
        break;
      }
    }
  } catch {
    // Kein Audio verfügbar (z.B. blockiert) — der Alert läuft trotzdem.
  }
}

// ── Abspielen im Overlay ────────────────────────────────────────────────────────

/** Neue Twitch-Ereignisse nacheinander als Alert zeigen (mit Ton). Beim Öffnen der Quelle werden
 *  nur ganz frische Ereignisse (< 15 s) noch gezeigt, ältere gelten als gesehen. */
export function AlertLayer({ twitch, config, preset }: { twitch: OverlayTwitch | null; config: AlertConfig; /** Wirksamer Overlay-Stil — für den Ton „Wie Stil“. */ preset?: ThemePresetKey | null }) {
  const seen = useRef<Set<string> | null>(null);
  // Warteschlange und Ablauf über Timer (Ref) — gerendert wird nur der aktuelle Alert.
  const queue = useRef<OverlayTwitchEvent[]>([]);
  const busy = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [current, setCurrent] = useState<{ event: OverlayTwitchEvent; phase: AlertPhase; ally: boolean } | null>(null);
  /** ALLYs letzter Auftritt zu einem Follower — danach macht er bei Followern kurz Pause. */
  const allyFollow = useRef<number | null>(null);
  const configRef = useRef(config);
  useEffect(() => { configRef.current = config; }, [config]);
  const presetRef = useRef(preset);
  useEffect(() => { presetRef.current = preset; }, [preset]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    const recent = twitch?.recent ?? [];
    if (!seen.current) {
      const cutoff = Date.now() - 15_000;
      seen.current = new Set(recent.filter(e => e.at < cutoff).map(e => e.id));
    }
    const fresh: OverlayTwitchEvent[] = [];
    for (const e of recent) {
      if (seen.current.has(e.id)) continue;
      seen.current.add(e.id);
      if (Date.now() - e.at < ALERT_WINDOW_MS && alertWanted(configRef.current, e)) fresh.push(e);
    }
    if (!fresh.length) return;
    queue.current = [...queue.current, ...fresh].slice(-20); // Flut (z.B. Follow-Bots): höchstens 20 warten

    const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, ms)); };
    const showNext = () => {
      timers.current = [];
      const next = queue.current.shift();
      if (!next) { busy.current = false; setCurrent(null); return; }
      busy.current = true;
      const durationMs = configRef.current.durationSec * 1000;
      const ally = configRef.current.ally && (next.test || allyComes(next.type, Date.now(), allyFollow.current));
      if (ally && next.type === "follow" && !next.test) allyFollow.current = Date.now();
      setCurrent({ event: next, phase: "in", ally });
      playAlertSound(configRef.current.sound, configRef.current.volume, presetRef.current);
      later(() => setCurrent(c => (c ? { ...c, phase: "out" } : c)), durationMs);
      later(showNext, durationMs + EXIT_MS + 250);
    };
    if (!busy.current) { busy.current = true; later(showNext, 0); }
  }, [twitch?.recent]);

  if (!current) return <AlertStyles />;
  return (
    <>
      <AlertStyles />
      <div style={alertSlotStyle(config)}>
        <AlertCard key={current.event.id} event={current.event} config={config} phase={current.phase} ally={current.ally} />
      </div>
    </>
  );
}
