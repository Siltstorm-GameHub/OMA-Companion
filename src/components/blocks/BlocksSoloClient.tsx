"use client";
// ============================================
// OMA Blocks — Solo (Marathon) mit Highscore-Wertung
// ============================================
// Ablauf: Start → Server vergibt Seed (/api/blocks/runs) → Countdown → Spiel → beim Game Over werden
// Eingaben + Frames eingereicht (/api/blocks/runs/[id]); der Server spielt nach und wertet.
// Wer über „Spielen“ kommt (?los=1), landet sofort im Countdown. Beim direkten Öffnen oder Neuladen wartet
// ein Startbildschirm: Ohne Klick dürfte der Browser keinen Ton abspielen.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useBackGuard } from "@/lib/useBackGuard";
import { formatFixed } from "@/lib/format-number";
import type { BlocksEngine, EngineStats } from "@/lib/blocks/engine";
import { FPS } from "@/lib/blocks/engine";
import { milestones, nextMilestone, passedMilestone, type HuntGoal, type Milestone, type Rival } from "@/lib/blocks/hunt";
import BlocksPlayfield from "./BlocksPlayfield";
import { blocksAudio } from "./audio";
import BlocksSettingsModal from "./SettingsPanel";
import FullscreenShell, { requestBrowserFullscreen } from "./FullscreenShell";
import { useBlocksSettings } from "./settings";
import { useGamepadActions } from "./gamepad";
import { useGamepadMenu } from "./gamepadMenu";
import type { BlocksRunner, RunnerResult } from "./runner";
import { fmt, Hunt, KeyHelp, PauseScreen, SideStats } from "./SoloHud";
import SoloResult, { type SubmitResult } from "./SoloResult";
import { GO, ROUND, Stones, TITLE } from "./ui";
import { ArrowLeft, Loader2, Pause, Play, Settings } from "@/components/icons";

/** „init“: noch nicht entschieden, ob es sofort losgeht. „countdown“ läuft auch nach jeder Pause. */
type Phase = "init" | "idle" | "loading" | "countdown" | "playing" | "paused" | "submitting" | "result";

interface Hud { score: number; lines: number; level: number; frame: number; pieces: number }
const EMPTY: Hud = { score: 0, lines: 0, level: 1, frame: 0, pieces: 0 };
/** So lange steht „Fritz überholt“ in der Kopfzeile */
const PASSED_MS = 2600;

function fmtTime(frames: number): string {
  const s = Math.floor(frames / FPS);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function BlocksSoloClient({ initialMonthBest, initialRivals, goals, month }: {
  initialMonthBest: number; initialRivals: Rival[]; goals: HuntGoal[]; /** „Dezember“ */ month: string;
}) {
  const [settings, saveSettings] = useBlocksSettings();
  const [phase, setPhase] = useState<Phase>("init");
  const [run, setRun] = useState<{ id: string; seed: number } | null>(null);
  const [countdown, setCountdown] = useState(3);
  const [hud, setHud] = useState<Hud>(EMPTY);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [localStats, setLocalStats] = useState<EngineStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [confirm, setConfirm] = useState(false);
  /** Bestwert und Rangliste, gegen die gerade gespielt wird (Stand vor der Runde) */
  const [field, setField] = useState({ best: initialMonthBest, rivals: initialRivals });
  const [passed, setPassed] = useState<Milestone | null>(null);
  const runnerRef = useRef<BlocksRunner | null>(null);
  const lastRound = useRef<RunnerResult | null>(null);
  const lastScore = useRef(0);
  const runRef = useRef(run);
  useEffect(() => { runRef.current = run; }, [run]);

  const targets = useMemo(() => milestones(field.best, field.rivals, goals), [field, goals]);
  const chase = nextMilestone(hud.score, targets);

  const start = useCallback(async () => {
    requestBrowserFullscreen();
    blocksAudio.unlock();
    setPhase("loading");
    setError(null);
    setConfirm(false);
    if (result) setField({ best: Math.max(field.best, result.monthBest), rivals: result.rivals });
    try {
      const res = await fetch("/api/blocks/runs", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Konnte keine Runde starten.");
      setRun({ id: data.runId, seed: data.seed });
      setResult(null);
      setLocalStats(null);
      setHud(EMPTY);
      setPassed(null);
      lastScore.current = 0;
      setCountdown(3);
      setPhase("countdown");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Konnte keine Runde starten.");
      setPhase("idle");
    }
  }, [result, field.best]);

  // Direkt aus „Spielen“ gekommen: sofort los. Der Zusatz verschwindet aus der Adresse, damit Neuladen und „Zurück“ keine Runde starten.
  const decided = useRef(false);
  useEffect(() => {
    if (decided.current) return;
    decided.current = true;
    const go = new URLSearchParams(window.location.search).has("los");
    if (go) window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (go && navigator.userActivation?.hasBeenActive) void start();
    else setPhase("idle");
  }, [start]);

  // Countdown 3-2-1
  useEffect(() => {
    if (phase !== "countdown") return;
    blocksAudio.count(countdown);
    if (countdown <= 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPhase("playing");
      return;
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 700);
    return () => clearTimeout(t);
  }, [phase, countdown]);

  const pause = useCallback(() => {
    setConfirm(false);
    setPhase((p) => (p === "playing" || p === "countdown" ? "paused" : p));
  }, []);
  const resume = useCallback(() => {
    setConfirm(false);
    setCountdown(3);
    setPhase((p) => (p === "paused" ? "countdown" : p));
  }, []);

  // Zurück-Taste: pausiert die Runde, in der Pause fragt sie, ob man aufgeben will. So geht keine Runde verloren.
  useBackGuard(phase === "countdown" || phase === "playing" || phase === "paused" || phase === "submitting", () => {
    if (showSettings) setShowSettings(false);
    else if (phase === "paused") setConfirm(!confirm);
    else pause();
    return true;
  });

  // Auto-Pause bei Tab-Wechsel
  useEffect(() => {
    const onVis = () => { if (document.hidden) pause(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [pause]);

  const submit = useCallback(async (r: RunnerResult) => {
    const current = runRef.current;
    lastRound.current = r;
    setLocalStats(r.stats);
    if (!current) return;
    setError(null);
    setPhase("submitting");
    try {
      const res = await fetch(`/api/blocks/runs/${current.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handling: runnerRef.current?.engine.handling ?? settings.handling, inputs: r.inputs, frames: r.frames }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Ergebnis konnte nicht gespeichert werden.");
      setResult(data);
    } catch (e) {
      setError(e instanceof Error && !(e instanceof TypeError) ? e.message : "Keine Verbindung. Dein Ergebnis ist noch nicht gespeichert.");
    } finally {
      setPhase("result");
    }
  }, [settings.handling]);

  const onSync = useCallback((e: BlocksEngine) => {
    const s = e.stats;
    setHud((h) =>
      h.score === s.score && h.lines === s.lines && h.level === s.level && Math.floor(h.frame / FPS) === Math.floor(s.frame / FPS)
        ? h
        : { score: s.score, lines: s.lines, level: s.level, frame: s.frame, pieces: s.pieces },
    );
    if (s.score > lastScore.current) {
      const m = passedMilestone(lastScore.current, s.score, targets);
      lastScore.current = s.score;
      if (m) setPassed(m);
    }
  }, [targets]);

  useEffect(() => {
    if (!passed) return;
    const t = setTimeout(() => setPassed(null), PASSED_MS);
    return () => clearTimeout(t);
  }, [passed]);

  const inMenu = phase === "idle" || phase === "result";
  // Neustart-Taste: mitten in der Runde nur nach Rückfrage
  const onRestartKey = () => {
    if (inMenu) void start();
    else if (phase === "playing" || phase === "paused") { setPhase("paused"); setConfirm(true); }
  };

  // Enter startet aus Start-/Ergebnis-Bildschirm (auf einem Knopf oder Link löst Enter diesen selbst aus)
  useEffect(() => {
    if (!inMenu || showSettings) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Enter" || e.repeat || (e.target instanceof Element && e.target.closest("button, a"))) return;
      e.preventDefault();
      void start();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inMenu, start, showSettings]);

  // Controller: Start-Taste startet aus Start-/Ergebnis-Bildschirm (nicht A o.ä. — die wird beim
  // Game Over oft noch gehämmert und würde sofort die nächste Runde starten).
  useGamepadActions(
    settings.pad,
    settings.gamepad && inMenu && !showSettings,
    useCallback((a) => {
      if (a === "pause") void start();
    }, [start]),
  );
  useGamepadMenu(settings.gamepad && (showSettings || inMenu || phase === "paused"));

  if (phase === "init") return <div className="min-h-[60dvh]" />;

  const time = fmtTime(hud.frame);
  const settingsButton = (
    <button type="button" aria-label="Einstellungen" title="Einstellungen" className={ROUND} onClick={() => { pause(); setShowSettings(true); }}><Settings className="size-5" /></button>
  );
  const pauseButton = <button type="button" aria-label="Pause" title="Pause" onClick={pause} className={ROUND}><Pause className="size-5" /></button>;
  const ended = (phase === "submitting" || phase === "result") && localStats;
  /** Vor der ersten Runde gibt es noch kein Feld */
  const board = run && !ended && phase !== "idle" && !(phase === "loading" && localStats);

  return (
    <FullscreenShell active keepFullscreen={phase !== "idle"} level={ended || !board ? 1 : hud.level}>
      {phase === "idle" && (
        <div className="mx-auto flex min-h-full max-w-sm flex-col items-center justify-center gap-6 p-5 text-center">
          <div className="absolute inset-x-3 top-3 flex justify-between"><Link href="/games/blocks" aria-label="Zurück zu OMA Blocks" className={ROUND}><ArrowLeft className="size-5" /></Link>{settingsButton}</div>
          <Stones pieces={["L", "T", "J"]} className="w-16" />
          <h1 className={`${TITLE} text-5xl`}>OMA Blocks</h1>
          <p className="text-balance">Räum volle Linien ab. Alle zehn Linien steigst du ein Level auf, und es wird schneller.{field.best > 0 && <span className="mt-2 block font-bold">Dein Bestwert im {month}: {fmt(field.best)}</span>}</p>
          {error && <p role="alert" className="font-bold text-[#ffc2ca]">{error}</p>}
          <button type="button" data-pad-default className={`${GO} w-full`} onClick={() => void start()}><Play className="size-5" /> Spielen</button>
        </div>
      )}
      {phase === "loading" && !board && <div className="grid min-h-full place-items-center"><Loader2 className="size-10 animate-spin" aria-label="Runde wird geladen" /></div>}

      {board && (
        <div inert={phase === "paused"} className="flex h-full flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,46rem)_minmax(0,1fr)] lg:gap-4 lg:px-4 lg:py-2">
          <div className="flex shrink-0 items-center gap-3 px-3 lg:mt-10 lg:max-w-xs lg:flex-col lg:items-stretch lg:gap-5 lg:justify-self-end lg:self-start lg:px-0 lg:w-full">
            <p className="shrink-0 lg:order-none"><span className="block text-xs font-bold opacity-85 lg:text-sm short:hidden">Punkte</span><span className="block text-3xl font-extrabold leading-none tabular-nums lg:text-5xl xl:text-6xl short:text-xl">{fmt(hud.score)}</span></p>
            <div className="min-w-0 flex-1 lg:flex-none lg:rounded-2xl lg:border lg:border-white/15 lg:bg-[#0d0822]/75 lg:p-4"><Hunt chase={chase} passed={passed} /></div>
            <div className="lg:hidden">{pauseButton}</div>
          </div>
          <div className="min-h-0 flex-1 px-1.5 lg:px-0">
            <BlocksPlayfield
              key={run.id}
              seed={run.seed}
              mode="marathon"
              handling={settings.handling}
              ghost={settings.ghost}
              touchControls={settings.touchControls}
              gestures={settings.gestures}
              gestureSensitivity={settings.gestureSensitivity}
              haptics={settings.haptics}
              keyBindings={settings.keys}
              gamepad={settings.gamepad && !showSettings}
              padBindings={settings.pad}
              running={phase === "playing"}
              lockScroll={phase === "countdown" || phase === "playing"}
              runnerRef={runnerRef}
              onSync={onSync}
              onGameOver={(r) => void submit(r)}
              onPauseKey={showSettings ? undefined : phase === "paused" ? resume : pause}
              onRestartKey={showSettings ? undefined : onRestartKey}
              side={<SideStats items={[["Level", String(hud.level)], ["Linien", String(hud.lines)], ["Zeit", time]]} />}
              overlay={phase === "countdown" && <div className="text-center"><p key={countdown} className={`${TITLE} text-[9rem] animate-[story-pop_260ms_ease-out] short:text-7xl`}>{countdown > 0 ? countdown : "Los!"}</p><p className={`${TITLE} mt-3 text-2xl short:hidden`}>{hud.pieces ? "Gleich geht’s weiter" : "Mach dich bereit"}</p></div>}
            />
          </div>
          <div className="hidden w-full max-w-64 self-start lg:mt-10 lg:block">
            <div className="mb-6 flex justify-end gap-2.5">{settingsButton}{pauseButton}</div>
            <KeyHelp settings={settings} />
            <p className="mt-3 text-center text-xs opacity-80">{hud.frame > 0 ? formatFixed(hud.pieces / (hud.frame / FPS), 2) : "0,00"} Steine pro Sekunde</p>
          </div>
        </div>
      )}
      {phase === "paused" && (
        <PauseScreen
          facts={{ score: hud.score, lines: hud.lines, level: hud.level, time }} chase={chase} confirm={confirm} setConfirm={setConfirm}
          onResume={resume} onGiveUp={() => runnerRef.current?.forfeit()} onSettings={() => setShowSettings(true)} settings={settings} onChange={saveSettings}
        />
      )}
      {ended && (
        <SoloResult
          stats={localStats} time={fmtTime(localStats.frame)} result={result} before={field.best} rivalsBefore={field.rivals} goals={goals} month={month}
          error={error} onAgain={() => void start()} onRetry={() => { if (lastRound.current) void submit(lastRound.current); }}
        />
      )}
      <BlocksSettingsModal open={showSettings} onClose={() => setShowSettings(false)} settings={settings} onChange={saveSettings} />
    </FullscreenShell>
  );
}
