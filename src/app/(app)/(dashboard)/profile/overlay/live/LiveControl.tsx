"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { usePolling } from "@/lib/usePolling";
import {
  Eye, EyeOff, Maximize2, X, Smartphone, Settings, Radio, Loader2, Timer, Swords, Moon, Rocket, Clapperboard, LogOut, LayoutGrid, Tv2, History,
  ArrowRight as SkipForward, Trophy, Monitor,
} from "@/components/icons";
import { SCENE_LABELS, type OverlayControl, type OverlayScene } from "@/components/overlay/types";
import { OverlayConnectionStatus, useOverlayConnection } from "@/components/overlay/OverlayConnectionStatus";
import EventModeHint from "@/components/overlay/EventModeHint";
import WatchSessionPanel from "./WatchSessionPanel";
import type { EventModeReason } from "@/lib/overlay-state";

type ElementInfo = { key: string; label: string; available: boolean; zoomable: boolean };
type ControlState = {
  /** Was gerade gesteuert wird: OMA Hub Studio oder das Overlay in OBS. */
  surface: "studio" | "web";
  mode: "event" | "profile";
  title: string | null;
  eventZoom: string | null;
  elements: ElementInfo[];
  control: OverlayControl;
  /** Anzahl Clips im Community-Clip-Loop dieses Streamers. */
  clipCount: number;
  /** Elemente je Szene: on = hat im Layout einen Platz, locked = von der Event-Steuerung ausgeblendet. */
  sceneElements?: { gameplay: { key: string; on: boolean; locked?: boolean }[] };
  /** Ohne Turniermodus: laufende Events und warum sie nicht greifen. */
  eventReason: EventModeReason | null;
  /** Laufende Events, bei denen der User dabei ist (das erste = automatische Wahl). */
  eventOptions: { id: string; title: string }[];
  /** Event, das der Turniermodus gerade zeigt (null = normales Streamen). */
  activeEventId: string | null;
};

const SCENES: { key: OverlayScene; icon: typeof Swords; hint: string }[] = [
  { key: "gameplay", icon: Swords,       hint: "Kacheln übers Spiel" },
  { key: "pause",    icon: Moon,         hint: "Vollbild-Pause" },
  { key: "intro",    icon: Rocket,       hint: "Clips + Countdown" },
  { key: "clips",    icon: Clapperboard, hint: "Community-Clips" },
  { key: "outro",    icon: LogOut,       hint: "Clips zum Schluss" },
  { key: "rewind",   icon: History,      hint: "OMA Rewind im Loop" },
];
const CLIP_SCENES: OverlayScene[] = ["intro", "clips", "outro"];

const POLL_MS = 4000;
const DURATIONS: { label: string; seconds: number | null }[] = [
  { label: "10 s", seconds: 10 },
  { label: "30 s", seconds: 30 },
  { label: "Dauerhaft", seconds: null },
];
const COUNTDOWN_MINUTES = [3, 5, 10, 15];

/**
 * Fernbedienung fürs eigene OBS-Overlay — bewusst NUR Knöpfe für den laufenden Stream: Szene
 * wechseln (Spiel, Pause, Intro, Clips, Outro — es reicht EINE Browser-Quelle in OBS), Countdown,
 * Elemente groß einblenden und ein-/ausblenden. Steht auf der Overlay-Seite (`embedded`) und allein unter
 * /profile/overlay/live. Läuft OMA Hub Studio, steuert sie dessen Overlay. Fragt den Zustand regelmäßig ab, damit ein Wechsel zwischen Event- und
 * Profil-Modus (Event startet/endet) ohne Neuladen ankommt.
 */
export default function LiveControl({ embedded = false, onCustomize }: { embedded?: boolean; /** Zum Bereich „Anpassen“ derselben Seite. */ onCustomize?: () => void }) {
  const [state, setState] = useState<ControlState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [duration, setDuration] = useState<number | null>(10);
  // Restzeit eines zeitlich begrenzten Zooms in Sekunden — kommt vom Server und wird hier nur
  // heruntergezählt (unabhängig von der Uhr des Geräts).
  const [remaining, setRemaining] = useState<number | null>(null);
  // Restzeit des Intro-Countdowns in Sekunden — ebenfalls vom Server, nur lokal heruntergezählt.
  const [countdown, setCountdown] = useState<number | null>(null);
  const busyRef = useRef(false);
  const changedAt = useRef(0);
  const applyRemaining = (ms: number | null | undefined) => setRemaining(ms == null ? null : Math.ceil(ms / 1000));
  const applyCountdown = (ms: number | null | undefined) => setCountdown(ms == null ? null : Math.ceil(ms / 1000));

  const load = useCallback(async () => {
    // keine laufende Änderung mit älterem Stand überschreiben (der Server merkt sich ihn bis zu 2 s)
    if (busyRef.current || Date.now() - changedAt.current < 2500) return;
    try {
      const res = await fetch("/api/profile/overlay/control", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Konnte nicht geladen werden"); return; }
      setState(data);
      applyRemaining(data.zoomRemainingMs);
      applyCountdown(data.countdownRemainingMs);
      setError(null);
    } catch {
      setError("Keine Verbindung – versuche es gleich erneut");
    }
  }, []);

  // Nur bei sichtbarem Tab pollen: das Handy mit der Steuerung liegt oft gesperrt/im Hintergrund
  // daneben und hätte sonst alle 4 s weiter Function-Aufrufe erzeugt. Beim Zurückkehren lädt
  // usePolling sofort nach.
  usePolling(load, POLL_MS);

  const counting = remaining != null && remaining > 0;
  useEffect(() => {
    if (!counting) return;
    const t = setInterval(() => setRemaining(r => (r != null && r > 0 ? r - 1 : r)), 1000);
    return () => clearInterval(t);
  }, [counting]);

  const countingDown = countdown != null && countdown > 0;
  useEffect(() => {
    if (!countingDown) return;
    const t = setInterval(() => setCountdown(c => (c != null && c > 0 ? c - 1 : c)), 1000);
    return () => clearInterval(t);
  }, [countingDown]);

  async function update(
    patch: Partial<{ zoom: string | null; zoomSeconds: number | null; hidden: string[]; place: { mode: string; keys: string[] }; scene: OverlayScene; countdownMinutes: number | null; skipClip: true; eventChoice: string | null }>,
    optimistic: Partial<OverlayControl>,
    optimisticRemaining?: number | null,
  ) {
    if (!state) return;
    const previous = state;
    const previousRemaining = remaining;
    const previousCountdown = countdown;
    setState(s => (s ? { ...s, control: { ...s.control, ...optimistic } } : s));
    if (optimisticRemaining !== undefined) setRemaining(optimisticRemaining);
    busyRef.current = true;
    setBusy(true);
    try {
      const res = await fetch("/api/profile/overlay/control", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Fehlgeschlagen");
      setState(s => (s ? { ...s, control: data.control } : s));
      applyRemaining(data.zoomRemainingMs);
      applyCountdown(data.countdownRemainingMs);
    } catch (e) {
      setState(previous);
      setRemaining(previousRemaining);
      setCountdown(previousCountdown);
      toast.error(e instanceof Error ? e.message : "Fehlgeschlagen");
    } finally {
      busyRef.current = false;
      changedAt.current = Date.now();
      setBusy(false);
    }
  }

  if (!state) {
    return (
      <div className={`flex items-center gap-2 text-sm text-gray-400 ${embedded ? "py-4" : "max-w-xl mx-auto w-full p-4 sm:p-8"}`}>
        {error ?? <><Loader2 className="w-4 h-4 animate-spin" /> Lade Overlay-Status …</>}
      </div>
    );
  }

  const { control } = state;
  // Abgelaufen, der nächste Abruf räumt es auf — bis dahin schon nicht mehr als aktiv anzeigen.
  const activeZoom = remaining === 0 ? null : control.zoom;
  const zoomable = state.elements.filter(e => e.zoomable);
  const labelOf = (key: string | null) => state.elements.find(e => e.key === key)?.label ?? key;

  const startZoom = (key: string) => update({ zoom: key, zoomSeconds: duration }, { zoom: key }, duration);
  const stopZoom = () => update({ zoom: null }, { zoom: null, zoomUntil: null }, null);
  const setScene = (scene: OverlayScene) => update({ scene }, { scene });
  const skipClip = () => update({ skipClip: true }, {});
  // Event-Auswahl: der nächste Abruf (POLL_MS) bringt den neuen Modus samt Elementen mit.
  const chooseEvent = (eventChoice: string | null) => update({ eventChoice }, { eventChoice }).then(() => { setTimeout(load, 2600); });
  const startCountdown = (minutes: number) => {
    setCountdown(minutes * 60);
    update({ countdownMinutes: minutes }, {});
  };
  const stopCountdown = () => {
    setCountdown(null);
    update({ countdownMinutes: null }, { countdownUntil: null });
  };
  const countdownLabel = countdown != null
    ? `${String(Math.floor(countdown / 60)).padStart(2, "0")}:${String(countdown % 60).padStart(2, "0")}`
    : null;
  const inGame = (key: string) => state.sceneElements?.gameplay.find(e => e.key === key);
  const isOff = (key: string) => control.hidden.includes(key) || inGame(key)?.on === false;
  const toggleHidden = (key: string) => {
    const hidden = control.hidden.filter(k => k !== key);
    if (!isOff(key)) { hidden.push(key); update({ hidden }, { hidden }); return; }
    // Noch ohne Platz im Layout: mit einschalten, sonst bliebe das Element unsichtbar
    const place = inGame(key)?.on === false ? { place: { mode: state.mode, keys: [key] } } : {};
    if (place.place) setState(s => (s?.sceneElements ? { ...s, sceneElements: { ...s.sceneElements, gameplay: s.sceneElements.gameplay.map(e => (e.key === key ? { ...e, on: true } : e)) } } : s));
    update({ hidden, ...place }, { hidden });
  };

  return (
    <div className={embedded ? "space-y-4" : "max-w-3xl mx-auto w-full p-4 sm:p-8 space-y-4"}>
      <div>
        {!embedded && <h1 className="text-lg font-semibold text-white">Overlay-Steuerung</h1>}
        <p className="flex items-center gap-1.5 text-sm text-gray-400 mt-1">
          <Radio className={`w-3.5 h-3.5 ${state.mode === "event" ? "text-primary-fg" : "text-gray-500"}`} />
          {state.mode === "event" ? <>Turnier läuft · <span className="text-gray-200">{state.title}</span></> : "Normal (kein Turnier)"}
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin ml-1" />}
        </p>
        {error && <p className="text-xs text-amber-300 mt-1">{error}</p>}
        {state.surface === "studio" && <p className="flex items-center gap-1.5 text-xs text-gray-500 mt-1"><Monitor className="w-3.5 h-3.5" /> Steuert dein Overlay in OMA Hub Studio.</p>}
        {!embedded && <div className="mt-2"><ConnectionLine /></div>}
        {state.mode === "profile" && <div className="mt-3"><EventModeHint reason={state.eventReason} onChanged={load} /></div>}
      </div>

      {/* ── Szene ── */}
      <div className="glass rounded-2xl p-4 space-y-3">
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1.5">
          <Tv2 className="w-3.5 h-3.5" /> Szene
        </h2>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {SCENES.map(({ key, icon: Icon, hint }) => {
            const active = control.scene === key;
            return (
              <button
                key={key}
                onClick={() => setScene(key)}
                aria-pressed={active}
                className={`rounded-xl px-2 py-3.5 border transition-all ${
                  active
                    ? "bg-teal-500/20 border-teal-400/60 text-teal-100"
                    : "border-white/[0.08] text-gray-200 hover:border-teal-500/40 hover:bg-teal-500/10"
                }`}
              >
                <Icon className="w-5 h-5 mx-auto mb-1" />
                <span className="block text-sm font-semibold">{SCENE_LABELS[key]}</span>
                <span className="block text-[10px] text-gray-500">{hint}</span>
              </button>
            );
          })}
        </div>
        {CLIP_SCENES.includes(control.scene) && (
          <button
            onClick={skipClip}
            className="w-full flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold border border-white/[0.08] text-gray-200 hover:border-teal-500/40 hover:bg-teal-500/10"
          >
            <SkipForward className="w-4 h-4" /> Nächster Clip
          </button>
        )}
        <p className="text-xs text-gray-500">
          {CLIP_SCENES.includes(control.scene)
            ? state.clipCount > 0
              ? <>{state.clipCount} Community-Clips im Loop.</>
              : <span className="text-amber-300">Gerade keine Community-Clips verfügbar – die Szene zeigt so lange die Logo-Karte.</span>
            : <>Gilt für deinen OBS-Link ohne feste Szene. {state.clipCount > 0 && <>{state.clipCount} Community-Clips bereit.</>}</>}
        </p>
      </div>

      {/* ── Für welches Event? (nur wenn es eine Wahl gibt) ── */}
      {(state.eventOptions.length > 1 || control.eventChoice) && (
        <div className="glass rounded-2xl p-4 space-y-3">
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5" /> Für welches Event streamst du?
          </h2>
          <div className="grid sm:grid-cols-2 gap-2">
            {[
              { key: null, label: "Automatisch", hint: state.eventOptions[0] ? `zeigt gerade: ${state.eventOptions[0].title}` : "kein laufendes Event" },
              ...state.eventOptions.map(e => ({ key: e.id as string | null, label: e.title, hint: "Turniermodus für dieses Event" })),
              { key: "none", label: "Kein Turnier", hint: "normales Overlay, auch wenn ein Event läuft" },
            ].map(o => {
              const active = (control.eventChoice ?? null) === o.key;
              return (
                <button
                  key={o.key ?? "auto"}
                  onClick={() => chooseEvent(o.key)}
                  aria-pressed={active}
                  className={`text-left rounded-xl px-3 py-3 border transition-all ${
                    active ? "bg-teal-500/20 border-teal-400/60 text-teal-100" : "border-white/[0.08] text-gray-200 hover:border-teal-500/40 hover:bg-teal-500/10"
                  }`}
                >
                  <span className="block text-sm font-semibold truncate">{o.label}</span>
                  <span className="block text-[11px] text-gray-500 truncate">{o.hint}</span>
                </button>
              );
            })}
          </div>
          {control.eventChoice && control.eventChoice !== "none" && !state.eventOptions.some(e => e.id === control.eventChoice) && (
            <p className="text-xs text-amber-300">Das gewählte Event läuft nicht mehr – dein Overlay wählt wieder automatisch.</p>
          )}
        </div>
      )}

      {/* ── Gemeinsam streamen (Zusammen ansehen) ── */}
      <WatchSessionPanel />

      {/* ── Intro-Countdown ── */}
      <div className="glass rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5" /> Intro-Countdown
          </h2>
          {countdownLabel && (
            <span className="text-sm font-semibold text-teal-200 tabular-nums">
              {countdown === 0 ? "abgelaufen" : `noch ${countdownLabel}`}
            </span>
          )}
        </div>
        <div className="grid grid-cols-4 gap-2">
          {COUNTDOWN_MINUTES.map(m => (
            <button
              key={m}
              onClick={() => startCountdown(m)}
              className="rounded-xl py-3 text-sm font-semibold border border-white/[0.08] text-gray-200 hover:border-teal-500/40 hover:bg-teal-500/10 transition-all"
            >
              {m} min
            </button>
          ))}
        </div>
        {countdown != null && (
          <button
            onClick={stopCountdown}
            className="w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold border border-primary/40 text-primary-fg bg-primary-soft hover:bg-primary-hover"
          >
            <X className="w-4 h-4" /> Countdown beenden
          </button>
        )}
        <p className="text-xs text-gray-500">Erscheint in der Szene „Intro“.</p>
      </div>

      {/* ── Groß einblenden ── */}
      <div className="glass rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1.5">
            <Maximize2 className="w-3.5 h-3.5" /> Groß einblenden
          </h2>
          <div className="flex rounded-xl border border-white/[0.08] overflow-hidden text-xs">
            {DURATIONS.map(d => (
              <button
                key={d.label}
                onClick={() => setDuration(d.seconds)}
                className={`px-2.5 py-1.5 transition-colors ${duration === d.seconds ? "bg-teal-500/20 text-teal-200" : "text-gray-400 hover:text-gray-200"}`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {zoomable.map(e => {
            const active = activeZoom === e.key;
            return (
              <button
                key={e.key}
                disabled={!e.available}
                onClick={() => (active ? stopZoom() : startZoom(e.key))}
                className={`rounded-xl px-3 py-4 text-sm font-semibold border transition-all disabled:opacity-35 disabled:cursor-not-allowed ${
                  active
                    ? "bg-teal-500/25 border-teal-400/60 text-teal-100"
                    : "border-white/[0.08] text-gray-200 hover:border-teal-500/40 hover:bg-teal-500/10"
                }`}
              >
                {e.label}
                {active && <span className="block text-xs font-normal text-teal-200/80 mt-0.5">{remaining != null ? `noch ${remaining} s` : "dauerhaft"}</span>}
                {!e.available && <span className="block text-[11px] font-normal text-gray-500 mt-0.5">gerade ohne Inhalt</span>}
              </button>
            );
          })}
        </div>

        {activeZoom && (
          <button
            onClick={stopZoom}
            className="w-full flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold border border-primary/40 text-primary-fg bg-primary-soft hover:bg-primary-hover"
          >
            <X className="w-4 h-4" /> Zurück zum normalen Overlay
          </button>
        )}
        {!activeZoom && state.eventZoom && (
          <p className="text-xs text-gray-500">
            Gerade vom Turnier-Tisch für alle eingeblendet: <span className="text-gray-300">{labelOf(state.eventZoom)}</span>.
            Dein eigener Zoom hat Vorrang.
          </p>
        )}
      </div>

      {/* ── Ein- und ausblenden ── */}
      <div className="glass rounded-2xl p-4 space-y-3">
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1.5">
          <Eye className="w-3.5 h-3.5" /> Ein- und ausblenden
        </h2>
        <div className="space-y-2">
          {state.elements.map(e => {
            const hidden = isOff(e.key) || !!inGame(e.key)?.locked;
            return (
              <button
                key={e.key}
                onClick={() => toggleHidden(e.key)}
                disabled={!!inGame(e.key)?.locked}
                className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-3 text-sm border transition-all ${
                  hidden ? "border-white/[0.06] text-gray-500" : "border-teal-500/30 text-gray-100 bg-teal-500/5"
                }`}
              >
                <span className="text-left">
                  {e.label}
                  {inGame(e.key)?.locked && <span className="block text-[11px] text-gray-500">von der Event-Leitung ausgeblendet</span>}
                  {!e.available && <span className="block text-[11px] text-gray-500">gerade ohne Inhalt</span>}
                </span>
                <span className="flex items-center gap-1.5 text-xs shrink-0">
                  {hidden ? <><EyeOff className="w-4 h-4" /> Aus</> : <><Eye className="w-4 h-4 text-teal-300" /> An</>}
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-gray-500">
          Neu eingeschaltete Elemente stehen auf ihrem Standardplatz. Verschieben kannst du sie {state.surface === "studio" ? "in OMA Hub Studio" : "unter „Anpassen“"}.
        </p>
      </div>

      {state.surface === "web" && (
        embedded
          ? <button type="button" onClick={onCustomize} className={`${customize} w-full text-left`}><CustomizeText /></button>
          : <Link href="/profile/overlay?tab=anpassen" className={customize}><CustomizeText /></Link>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500 px-1">
        <span className="flex items-center gap-1.5">
          <Smartphone className="w-3.5 h-3.5" /> Tipp: {embedded ? <Link href="/profile/overlay/live" className="hover:text-teal-300 underline underline-offset-2">Nur die Steuerung öffnen</Link> : "Öffne diese Seite auf dem Handy neben dem Stream."}
        </span>
        {!embedded && (
          <Link href="/profile/overlay" className="flex items-center gap-1.5 hover:text-teal-300">
            <Settings className="w-3.5 h-3.5" /> Overlay-Seite
          </Link>
        )}
      </div>
    </div>
  );
}

const customize = "flex items-center gap-3 rounded-2xl px-4 py-3 border border-white/[0.08] text-gray-300 hover:border-teal-500/40 hover:text-teal-200 transition-all";

function CustomizeText() {
  return (
    <>
      <LayoutGrid className="w-5 h-5 shrink-0 text-teal-300" />
      <span className="text-sm">
        <span className="font-semibold">Overlay anpassen</span>
        <span className="block text-xs text-gray-500">Fertiges Setup wählen, Kacheln schalten und verschieben.</span>
      </span>
    </>
  );
}

/** Eigene Abfrage nur, wo die Seite den Status nicht schon oben zeigt. */
function ConnectionLine() {
  return <OverlayConnectionStatus connection={useOverlayConnection(10_000)} compact />;
}
