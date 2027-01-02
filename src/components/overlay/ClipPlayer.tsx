"use client";

import { useEffect, useRef, useState } from "react";
import { BRAND_LOGO } from "@/lib/brand";
import { CARD_SOUNDS } from "@/lib/music/tracks";
import { TwitchGlyph } from "./tiles";
import { mergeClips, resumeIndex } from "./clip-order";
import type { OverlayClip } from "./types";

/**
 * Community-Clip-Loop zum Einbauen: Takt (Karte → Clip → Karte …), Player, Zwischenkarten und
 * Clip-Info. Genutzt von den Clip-Szenen (Intro/Clips/Outro) und vom Baustein "Community-Clips"
 * der Pausen-Szene. Die Clips bleiben bei Twitch und laufen über den offiziellen Clip-Player — außer
 * `direct`-Clips (Spiele ab 18): die spielt das Overlay als Video ab, die Adresse kommt kurz vorher.
 */

/** Große Logo-Karte — nur vor jedem FULL_CARD_EVERY-ten Clip, sonst eine kurze Überleitung. */
const CARD_MS = 7000;
const SHORT_CARD_MS = 2500;
export const FULL_CARD_EVERY = 3;
/** Puffer, bis der Twitch-Player geladen hat und losspielt — sonst wird das Clip-Ende abgeschnitten. */
const CLIP_LOAD_BUFFER_MS = 2500;
/** So lange darf ein direkt abgespieltes Video hängen, bis der Loop weitergeht (normal endet es selbst). */
const VIDEO_SLACK_MS = 8000;
/** Video-Adresse kommt nicht: danach Clip überspringen. */
const VIDEO_WAIT_MS = 10_000;
/** Clip-Liste regelmäßig neu holen (neue Clips, Sperren, geänderte Quelle). */
const REFRESH_MS = 15 * 60_000;

export type ClipLoop = {
  clips: OverlayClip[];
  current: OverlayClip | null;
  phase: "card" | "clip";
  index: number;
  /** Nummer des laufenden Durchgangs (siehe useClipLoop). */
  run: number;
  host: string | null;
  /** Diese Karte ist die große Logo-Karte (sonst die kurze Überleitung). */
  fullCard: boolean;
  /** Video-Adresse des aktuellen Clips, wenn er direkt abgespielt wird — sonst null (Twitch-Player). */
  videoUrl: string | null;
  /** Direkt abgespieltes Video ist zu Ende oder lädt nicht. */
  next: () => void;
};

export function useClipLoop({
  userId, token, clipSkip, mature = true, enabled = true, alwaysFullCard = false,
}: {
  userId: string; token: string; clipSkip: number | null;
  /** false = keine Clips mit Alters-Hinweis. Umschalten lädt die Liste sofort neu. */
  mature?: boolean;
  /** false = nichts laden (Baustein ist in der Szene gerade nicht zu sehen). */
  enabled?: boolean;
  /** Jede Zwischenkarte groß (z.B. im Outro). */
  alwaysFullCard?: boolean;
}): ClipLoop {
  const [clips, setClips] = useState<OverlayClip[]>([]);
  const [host, setHost] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  /** Zählt jedes Weiterspringen. Anders als `index` bleibt er beim Neuladen der Liste gleich — ein laufendes Video läuft weiter. */
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<"card" | "clip">("card");
  const clipsRef = useRef<OverlayClip[]>([]);
  const currentIdRef = useRef<string | null>(null);

  // Clip-Liste laden und regelmäßig abgleichen. Gemischt wird nur, was neu ist — die laufende
  // Reihenfolge bleibt, und der Loop macht beim gerade gezeigten Clip weiter (siehe mergeClips).
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(`/api/overlay/streamer/${userId}/clips?token=${encodeURIComponent(token)}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { clips: OverlayClip[] };
        if (cancelled) return;
        const merged = mergeClips(clipsRef.current, mature ? data.clips : data.clips.filter(c => !c.direct));
        clipsRef.current = merged;
        setHost(window.location.hostname);
        setClips(merged);
        setIndex(i => resumeIndex(merged, currentIdRef.current, i));
      } catch { /* nächster Versuch beim nächsten Intervall */ }
    };
    void load();
    const t = setInterval(load, REFRESH_MS);
    return () => { cancelled = true; clearInterval(t); };
  }, [userId, token, enabled, mature]);

  const current = clips.length ? clips[index % clips.length] : null;
  useEffect(() => { currentIdRef.current = current?.id ?? null; }, [current?.id]);

  // "Nächster Clip" aus der Live-Steuerung, z.B. wenn ein Clip nur Twitchs Alters-Hinweis zeigt.
  // Den Stand beim Laden merken, damit ein alter Klick nicht sofort weiterspringt.
  const [seenSkip, setSeenSkip] = useState(clipSkip);
  if (clipSkip !== seenSkip) {
    setSeenSkip(clipSkip);
    setIndex(i => i + 1);
    setRun(r => r + 1);
    setPhase("card");
  }

  const fullCard = alwaysFullCard || index % FULL_CARD_EVERY === 0;

  // Direkt abgespielte Clips: Video-Adresse während der Zwischenkarte holen (je Durchlauf neu, sie läuft ab).
  const directId = current?.direct ? current.id : null;
  const [video, setVideo] = useState<{ run: number; id: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!directId) return;
    let cancelled = false;
    const q = new URLSearchParams({ token, clip: directId });
    fetch(`/api/overlay/streamer/${userId}/clips/video?${q}`, { cache: "no-store" })
      .then(r => (r.ok ? r.json() as Promise<{ url: string }> : null))
      .catch(() => null)
      .then(data => { if (!cancelled) setVideo({ run, id: directId, url: data?.url ?? null }); });
    return () => { cancelled = true; };
  }, [directId, run, userId, token]);
  const loaded = video && video.id === directId && video.run === run ? video : null;
  const videoState = !directId ? "none" : !loaded ? "pending" : loaded.url ? "ready" : "failed";

  // Taktgeber. Abhängig von ID/Dauer statt vom Objekt: ein Abgleich der Liste startet den
  // laufenden Takt nicht neu.
  const currentId = current?.id;
  const currentDuration = current?.durationSec ?? 0;
  useEffect(() => {
    if (!currentId) return;
    const playable = videoState === "none" || videoState === "ready";
    const ms = phase === "clip" ? currentDuration * 1000 + (videoState === "none" ? CLIP_LOAD_BUFFER_MS : VIDEO_SLACK_MS)
      : videoState === "pending" ? VIDEO_WAIT_MS
      : fullCard ? CARD_MS : SHORT_CARD_MS;
    const t = setTimeout(() => {
      // Ohne Video-Adresse gar nicht erst starten — weiter mit dem nächsten Clip.
      if (phase === "card" && playable) setPhase("clip");
      else { setIndex(i => i + 1); setRun(r => r + 1); setPhase("card"); }
    }, ms);
    return () => clearTimeout(t);
  }, [phase, currentId, currentDuration, fullCard, videoState, run]);

  const next = () => { setIndex(i => i + 1); setRun(r => r + 1); setPhase("card"); };
  return { clips, current, phase, index, run, host, fullCard, videoUrl: loaded?.url ?? null, next };
}

/** Kurzer Klang zu jeder Zwischenkarte: Schlussakkord zur großen Logo-Karte, sonst ein knapper Einsatz. `volume` 0 = still. */
export function useCardSound({ current, phase, run, fullCard }: ClipLoop, volume: number): void {
  const played = useRef(-1);
  const audio = useRef<HTMLAudioElement | null>(null);
  const due = volume > 0 && phase === "card" && !!current;
  useEffect(() => {
    if (!due || played.current === run) return;
    played.current = run;
    audio.current?.pause();
    const a = new Audio(fullCard ? CARD_SOUNDS.logo : CARD_SOUNDS.short);
    a.volume = volume;
    audio.current = a;
    a.play().catch(() => { /* ohne Ton-Erlaubnis im Browser bleibt es still, in OBS gibt es sie immer */ });
  }, [due, run, fullCard, volume]);
  useEffect(() => () => audio.current?.pause(), []);
}

/** Player-Fläche: läuft ein Clip, der Twitch-Player — sonst die Zwischenkarte. */
export function ClipScreen({
  loop, width, height, muted, countdownUntil = null, compactText = false,
}: {
  loop: ClipLoop; width: number; height: number; muted: boolean;
  /** Intro-Countdown: steht dann groß auf jeder Zwischenkarte. */
  countdownUntil?: number | null;
  /** Kleinere Schrift für kleinere Player (Pausen-Baustein). */
  compactText?: boolean;
}) {
  const { phase, current, host, index, clips, fullCard } = loop;
  const k = compactText ? 0.72 : 1;
  return (
    <div
      style={{
        width, height, borderRadius: 18, overflow: "hidden", background: "rgba(6,6,9,0.72)",
        border: "1px solid rgba(var(--oma-accent-rgb, 94,234,212),0.28)", boxShadow: "0 0 60px rgba(var(--oma-accent-rgb, 20,184,166),0.18), 0 20px 60px rgba(0,0,0,0.55)",
      }}
    >
      {phase === "clip" && current?.direct && loop.videoUrl ? (
        <DirectVideo key={`${current.id}-${loop.run}`} url={loop.videoUrl} muted={muted} width={width} height={height} onDone={loop.next} />
      ) : phase === "clip" && current && host && !current.direct ? (
        <iframe
          key={current.id}
          title={current.title}
          src={`https://clips.twitch.tv/embed?clip=${encodeURIComponent(current.id)}&parent=${encodeURIComponent(host)}&autoplay=true&muted=${muted}&preload=auto`}
          width={width}
          height={height}
          allow="autoplay; fullscreen"
          style={{ display: "block", border: 0 }}
        />
      ) : fullCard || clips.length === 0 ? (
        <BrandCard key={`card-${index}`} next={current} empty={clips.length === 0} countdownUntil={countdownUntil} k={k} />
      ) : (
        <NextCard key={`next-${index}`} next={current} countdownUntil={countdownUntil} k={k} />
      )}
    </div>
  );
}

/** Clip als Video statt im Twitch-Player. In OBS darf Ton sofort laufen, im normalen Browser nur stumm. */
function DirectVideo({ url, muted, width, height, onDone }: { url: string; muted: boolean; width: number; height: number; onDone: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.muted = muted;
    el.play().catch((e: unknown) => {
      if (e instanceof DOMException && e.name === "NotAllowedError") { el.muted = true; el.play().catch(() => {}); }
    });
  }, [muted, url]);
  return (
    <video ref={ref} src={url} width={width} height={height} playsInline preload="auto" onEnded={onDone} onError={onDone}
      style={{ display: "block", width, height, objectFit: "contain", background: "#000" }} />
  );
}

/** Bildunterschrift zum laufenden Clip (null, solange keiner läuft). */
export function ClipCaption({ loop, width, height, small = false }: { loop: ClipLoop; width: number; height: number; small?: boolean }) {
  const { phase, current } = loop;
  if (phase !== "clip" || !current) return null;
  return (
    <div key={`caption-${current.id}`} className="oma-anim-slidein" style={{ width, height, display: "flex", alignItems: "center", gap: small ? 10 : 14 }}>
      <TwitchGlyph size={small ? 22 : 30} />
      <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <span style={{ fontSize: small ? 18 : 24, fontWeight: 700, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {current.title}
        </span>
        <span style={{ fontSize: small ? 14 : 17, color: "rgba(255,255,255,0.7)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          Clip von <span style={{ color: "var(--oma-accent2, #c4a3ff)", fontWeight: 600 }}>twitch.tv/{current.channelLogin}</span>
          {current.game && <> · {current.game}</>}
          {current.creator && current.creator.toLowerCase() !== current.channelLogin && <> · geclippt von {current.creator}</>}
        </span>
      </div>
    </div>
  );
}

function BrandCard({ next, empty, countdownUntil, k }: { next: OverlayClip | null; empty: boolean; countdownUntil: number | null; k: number }) {
  return (
    <div className="oma-anim-pop" style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18 * k }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- OBS-Browser-Source, kein Next-Image-Optimierungspfad nötig */}
      <img src={BRAND_LOGO} alt="" width={(countdownUntil ? 120 : 170) * k} height={(countdownUntil ? 120 : 170) * k} className="oma-anim-breathe" style={{ display: "block", filter: "drop-shadow(0 0 28px rgba(var(--oma-accent-rgb, 20,184,166),0.55))" }} />
      <span style={{ fontSize: 58 * k, fontWeight: 700, letterSpacing: "0.04em", color: "#fff" }}>OLD MASTERS ALLY</span>
      {countdownUntil ? (
        <CountdownBlock until={countdownUntil} size={120 * k} />
      ) : (
        <span style={{ fontSize: 26 * k, color: "rgba(255,255,255,0.75)" }}>
          {empty ? "Gaming-Community · Events, Turniere & mehr" : "Clips aus unserer Community"}
        </span>
      )}
      <span style={{ fontSize: 34 * k, fontWeight: 700, color: "var(--oma-accent, #5eead4)" }}>www.oma-app.de</span>
      {next && !empty && <NextLine next={next} size={22 * k} />}
    </div>
  );
}

/** Kurze Überleitung zwischen zwei Clips: nur, wer als Nächstes kommt (plus Countdown im Intro). */
function NextCard({ next, countdownUntil, k }: { next: OverlayClip | null; countdownUntil: number | null; k: number }) {
  return (
    <div className="oma-anim-pop" style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 22 * k }}>
      {countdownUntil && <CountdownBlock until={countdownUntil} size={96 * k} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- OBS-Browser-Source, kein Next-Image-Optimierungspfad nötig */}
      {!countdownUntil && <img src={BRAND_LOGO} alt="" width={90 * k} height={90 * k} style={{ display: "block", filter: "drop-shadow(0 0 20px rgba(var(--oma-accent-rgb, 20,184,166),0.5))" }} />}
      {next && <NextLine next={next} size={34 * k} />}
    </div>
  );
}

function NextLine({ next, size }: { next: OverlayClip; size: number }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: size * 0.45, fontSize: size, color: "rgba(255,255,255,0.8)" }}>
      Als Nächstes: <TwitchGlyph size={size * 0.9} /> <span style={{ color: "var(--oma-accent2, #c4a3ff)", fontWeight: 700 }}>{next.channel}</span>
    </span>
  );
}

function CountdownBlock({ until, size }: { until: number; size: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
      <span style={{ fontSize: size * 0.22, fontWeight: 600, letterSpacing: "0.12em", color: "rgba(255,255,255,0.7)", textTransform: "uppercase" }}>Stream startet in</span>
      <Countdown until={until} size={size} />
    </div>
  );
}

/** Restzeit bis `until`, sekündlich aktualisiert. Nach Ablauf "Gleich geht's los!". */
export function Countdown({ until, size = 40 }: { until: number; size?: number }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, []);
  if (now == null) return null;
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  const style = {
    fontSize: size, lineHeight: 1, fontWeight: 800, color: "var(--oma-accent, #5eead4)", fontVariantNumeric: "tabular-nums" as const,
    textShadow: "0 0 24px rgba(var(--oma-accent-rgb, 20,184,166),0.5)",
  };
  if (left === 0) return <span style={{ ...style, fontSize: size * 0.6 }}>Gleich geht&apos;s los!</span>;
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return <span style={style}>{mm}:{ss}</span>;
}
