"use client";
// ============================================
// OMAgeddon — Oberfläche: Start, Anzeige, Levelaufstieg, Laden, Ende
// ============================================

import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { requestBrowserFullscreen } from "@/components/blocks/FullscreenShell";
import { subscribePadButtons } from "@/components/blocks/gamepad";
import { useGamepadMenu } from "@/components/blocks/gamepadMenu";
import { ArrowDown, ArrowUp, Coins, Menu, Pause, Play, Save, Volume2, VolumeX } from "lucide-react";
import { ENEMIES, PRIZES, RABATTO, ROOMS, STAT_INFO, type HeroId, type ScenarioId, type WeaponId } from "@/lib/omageddon/data";
import { Cmd, type OmageddonEngine } from "@/lib/omageddon/engine";
import { loadChoice, saveChoice } from "@/lib/omageddon/choice";
import { openDanger, type Progress } from "@/lib/omageddon/unlocks";
import { EMPTY_DRAFT } from "@/lib/omageddon/feedback-shared";
import type { Stand, StartedRun } from "@/lib/omageddon/service";
import type { WeeklyRun } from "@/lib/omageddon/weekly";
import { clearSavedRun, loadSavedRun, saveRun, type SavedRun } from "@/lib/omageddon/saved-run";
import { checkRun, startRun, submitRun } from "./api";
import { gameAudio } from "./audio";
import { EndScreen, type Saving } from "./EndScreen";
import type { StickView } from "./input";
import { gameMusic } from "./music";
import { COUNTDOWN, FINALE, sceneOf } from "./songs";
import { GameRunner } from "./runner";
import { Shop } from "./Shop";
import { StartScreen } from "./StartScreen";
import { Button, Panel, SAFE_SIDES, signed } from "./ui";

const END_DELAY_MS = 1100;
const VOLUME_KEY = "omageddon-ton";

export interface GameProps { userId: string; initialProgress: Progress; initialStands: Partial<Record<ScenarioId, Stand>>; /** Admins sehen auch Szenarien in der Vorschau */ tester: boolean; weekly: WeeklyRun; initialWeekBest: number }

export default function OmageddonGame({ userId, initialProgress, initialStands, tester, weekly, initialWeekBest }: GameProps) {
  const host = useRef<HTMLDivElement>(null);
  const [last] = useState(() => loadChoice(localStorage, userId, initialProgress, tester));
  const [weapon, setWeapon] = useState<WeaponId>(last.weapon);
  const [hero, setHero] = useState<HeroId>(last.hero);
  const [progress, setProgress] = useState(initialProgress);
  const [stands, setStands] = useState(initialStands);
  const [scenario, setScenario] = useState<ScenarioId>(last.scenario);
  const [weekBest, setWeekBest] = useState(initialWeekBest);
  const [danger, setDanger] = useState(last.danger);
  const [saving, setSaving] = useState<Saving>({ state: "saving" });
  /** Angefangene Rückmeldung: bleibt erhalten, wenn man vor dem Senden weiterspielt */
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [runId, setRunId] = useState("");
  const [weekRun, setWeekRun] = useState(false);
  /** Lauf, zu dem es schon eine Rückmeldung gibt */
  const [feedbackFor, setFeedbackFor] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Der Lauf, den der Server gerade erwartet */
  const started = useRef<StartedRun | null>(null);
  /** Unterbrochener Lauf aus diesem Browser */
  const [saved, setSaved] = useState<SavedRun | null>(() => loadSavedRun(localStorage, userId));
  /** Damit beginnt der nächste Start, statt von vorn */
  const resume = useRef<SavedRun | null>(null);
  /** Lauf, der fertig gewertet ist: nicht mehr sichern */
  const closed = useRef("");
  /** Lauf, dessen Sieg der Server schon gewertet hat */
  const scored = useRef("");
  /** Vom Menü ohne Umweg in den Endlos-Modus: `straight` steuert den Ablauf, `opening` die Anzeige */
  const straight = useRef(false);
  const [opening, setOpening] = useState(false);
  const [run, setRun] = useState<GameRunner | null>(null);
  const [playing, setPlaying] = useState(false);
  const [stick, setStick] = useState<StickView | null>(null);
  const [sound, setSound] = useState(true);
  const [, sync] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    let on = true;
    try { on = localStorage.getItem(VOLUME_KEY) !== "aus"; } catch { /* privater Modus */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSound(on);
    gameAudio.load(on);
  }, []);

  const toggleSound = () => {
    const on = !sound;
    setSound(on);
    gameAudio.mute(!on);
    try { localStorage.setItem(VOLUME_KEY, on ? "an" : "aus"); } catch { /* privater Modus */ }
  };

  const store = useCallback((r: GameRunner) => {
    const s = started.current;
    // Halb nachgerechnet wäre der Stand unvollständig
    if (!s || s.runId === closed.current || r.restoring !== null) return;
    saveRun(localStorage, userId, { run: s, inputs: r.inputs, frames: r.game.frame, wave: r.game.wave, phase: r.game.phase, scored: scored.current === s.runId });
  }, [userId]);

  const submit = useCallback(async (r: GameRunner) => {
    const id = started.current?.runId;
    if (!id) return;
    setSaving({ state: "saving" });
    const { phase, endless } = r.game;
    const res = await submitRun(id, r.inputs, r.game.frame);
    // Nach einem Sieg kann es im Endlos-Modus weitergehen, dann bleibt der Stand liegen
    const done = res.ok ? phase === "lost" || endless || !!res.data.week : !res.retry;
    if (done) {
      closed.current = id;
      clearSavedRun(localStorage, userId, id);
    }
    if (started.current?.runId !== id) return;
    const onward = straight.current;
    straight.current = false;
    setOpening(false);
    if (res.ok && !done) { scored.current = id; store(r); }
    if (!res.ok) { setSaving({ state: "failed", error: res.error, retry: res.retry }); return; }
    setProgress(res.data.progress);
    const { scenario: played, best, place, endless: more } = res.data;
    setStands((old) => ({ ...old, [played]: { best, place, endless: more ?? old[played]?.endless ?? { best: 0, wave: 0, place: null } } }));
    if (res.data.week) setWeekBest(res.data.week.best);
    setSaving({ state: "done", result: res.data });
    const news = res.data.fresh.length > 0 || !!res.data.newDanger || !!res.data.newScenario;
    if (news) gameAudio.play("unlock");
    // Neues zuerst zeigen, sonst sofort an den Küchentisch
    if (onward && !done && !news) r.send(Cmd.Endless);
  }, [userId, store]);

  /** Holt einen neuen Lauf vom Server. Vollbild und Ton gehen nur direkt nach dem Klick, deshalb zuerst. */
  const begin = async (isWeekly: boolean, level: number): Promise<StartedRun | null> => {
    gameAudio.unlock();
    gameMusic.prepare();
    requestBrowserFullscreen();
    setBusy(true);
    setError(null);
    const res = await startRun({ hero, weapon, danger: level, scenario, weekly: isWeekly });
    setBusy(false);
    if (!res.ok) { setError(res.error); return null; }
    started.current = res.data;
    if (!isWeekly) saveChoice(localStorage, userId, { hero, weapon, danger: level, scenario });
    setRunId(res.data.runId);
    setWeekRun(res.data.weekly);
    return res.data;
  };
  const start = async (isWeekly: boolean) => { resume.current = null; if (await begin(isWeekly, danger)) setPlaying(true); };

  /** Jedes Szenario hat eigene Stufen: beim Wechsel auf die höchste offene */
  const pickScenario = (id: ScenarioId) => { if (id !== scenario) { setScenario(id); setDanger(openDanger(progress, id)); } };

  /** Unterbrochenen Lauf fortsetzen, wenn der Server noch auf ihn wartet */
  const goOnSaved = async (endless: boolean) => {
    if (!saved) return;
    gameAudio.unlock();
    gameMusic.prepare();
    requestBrowserFullscreen();
    setBusy(true);
    setError(null);
    const { runId: id } = saved.run;
    const res = await checkRun(id);
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    if (!res.data.open) {
      clearSavedRun(localStorage, userId, id);
      setSaved(null);
      setError("Dieser Lauf zählt nicht mehr, weil er schon gewertet ist oder du einen neuen begonnen hast.");
      return;
    }
    started.current = saved.run;
    scored.current = saved.scored ? id : "";
    straight.current = endless;
    setOpening(endless);
    setSaving({ state: "saving" });
    resume.current = saved;
    setRunId(id);
    setWeekRun(saved.run.weekly);
    // „Nochmal“ soll im selben Szenario starten
    if (!saved.run.weekly) pickScenario(saved.run.scenario);
    setPlaying(true);
  };

  // Über der ganzen App: Seite dahinter nicht scrollen, Vollbild beim Verlassen beenden
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);

  useEffect(() => {
    const s = started.current;
    if (!playing || !host.current || !s) return;
    const r = new GameRunner(host.current, s.seed, s.weapon, { hero: s.hero, unlocked: s.unlocked, danger: s.danger, scenario: s.scenario, guest: s.guest }, sync, (x) => void submit(x), setStick, store, resume.current ?? undefined);
    setRun(r);
    if (process.env.NODE_ENV !== "production") (window as unknown as { omageddon?: GameRunner }).omageddon = r;
    // Neu laden, Tab schließen oder App wechseln: den genauen Stand sichern
    const keep = () => store(r);
    window.addEventListener("pagehide", keep);
    return () => { window.removeEventListener("pagehide", keep); keep(); r.destroy(); setRun(null); setStick(null); };
    // Figur, Waffe und Freischaltungen gelten ab dem Start; mitten im Lauf ändert sich nichts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const g = run?.game;
  const phase = g?.phase;
  const over = phase === "won" || phase === "lost";

  // Ein laufender Lauf bleibt gesichert und wartet auf dem Startbildschirm
  const toMenu = () => { if (run) store(run); started.current = null; straight.current = false; setOpening(false); setSaved(loadSavedRun(localStorage, userId)); setError(null); setPlaying(false); };
  const again = async (level = danger) => {
    const s = await begin(started.current?.weekly ?? false, level);
    if (!s) return;
    if (!s.weekly) setDanger(level);
    void run?.restart(s.seed, s.weapon, { hero: s.hero, unlocked: s.unlocked, danger: s.danger, scenario: s.scenario, guest: s.guest });
  };

  // Controller: in allen Menüs Fokus bewegen (A wählt, B zurück), im Spiel pausiert Start
  const inMenu = !playing || phase !== "wave" || !!run?.paused;
  useGamepadMenu(inMenu);
  useEffect(() => {
    if (!run) return;
    return subscribePadButtons((pressed) => { if (pressed.includes(9) && !isOver(run)) run.setPaused(!run.paused); });
  }, [run]);

  // Musik passend zur Lage: Der Lauf meldet sich mehrmals pro Sekunde, deshalb bei jedem Durchgang
  useEffect(() => { gameMusic.update(run && run.restoring === null ? sceneOf(run.game, run.paused) : null); });
  useEffect(() => () => gameMusic.update(null), []);

  // Tasten: Pause, Auswahl, Laden
  useEffect(() => {
    if (!run) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey) return;
      const p = run.game.phase;
      if (!isOver(run) && (e.code === "Escape" || e.code === "KeyP")) run.setPaused(!run.paused);
      if (run.paused) return;
      const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
      if (n && p === "levelup") run.send(Cmd.Upgrade + Number(n[1]) - 1);
      if (n && p === "shop") run.send(Cmd.Buy + Number(n[1]) - 1);
      if (p === "shop" && e.code === "KeyR") run.send(Cmd.Reroll);
    };
    const onHide = () => { if (document.hidden && run.game.phase === "wave") run.setPaused(true); };
    // Klick in ein anderes Fenster: Die Seite bleibt sichtbar, die Tasten kommen aber nicht mehr an
    const onBlur = () => { if (run.game.phase === "wave") run.setPaused(true); };
    window.addEventListener("blur", onBlur);
    // Esc beendet das Browser-Vollbild, ohne dass die Taste hier ankommt: dann auch pausieren
    const onFullscreen = () => { if (!document.fullscreenElement && run.game.phase === "wave") run.setPaused(true); };
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onHide);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("blur", onBlur); document.removeEventListener("fullscreenchange", onFullscreen); document.removeEventListener("visibilitychange", onHide); };
  }, [run]);

  const menu = (
    <button type="button" onClick={() => run?.setPaused(true)} aria-label="Menü" title="Menü" className="grid size-11 shrink-0 place-items-center rounded-control border border-line-strong bg-surface-3 text-fg hover:border-primary"><Menu size={20} /></button>
  );
  return createPortal(
    <div className="fixed inset-0 z-[9999] select-none overflow-hidden bg-canvas font-sans text-fg" style={{ WebkitTouchCallout: "none" }}>
      <div ref={host} className="absolute inset-0" style={{ touchAction: "none" }} />
      {!playing && <StartScreen hero={hero} setHero={setHero} weapon={weapon} setWeapon={setWeapon} danger={danger} setDanger={setDanger} scenario={scenario} setScenario={pickScenario} tester={tester} weekly={weekly} weekBest={weekBest} progress={progress} stands={stands} busy={busy} error={error} onStart={(w) => void start(w)} saved={saved} onResume={(endless) => void goOnSaved(endless)} />}
      {run && (run.restoring !== null || opening) && (
        <div className="absolute inset-0 grid place-items-center bg-canvas p-6 text-center" role="status">
          <div className="w-full max-w-xs">
            <p className="mb-3 text-lg font-extrabold">{opening ? "Es geht endlos weiter …" : "Dein Lauf wird wiederhergestellt …"}</p>
            <div className="h-3 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full bg-primary" style={{ width: `${(run.restoring ?? 1) * 100}%` }} /></div>
          </div>
        </div>
      )}
      {run && g && run.restoring === null && !opening && (
        <>
          <Hud g={g} run={run} sound={sound} toggleSound={toggleSound} />
          {phase === "wave" && !run.paused && g.waveTicks <= COUNTDOWN && <Countdown second={Math.ceil(g.waveTicks / 60)} />}
          <CurveSign g={g} />
          <WheelSign g={g} />
          {phase === "wave" && !run.paused && g.waveLength - g.waveTicks < INTRO_TICKS && <Intro g={g} />}
          {stick && phase === "wave" && <Stick s={stick} />}
          {(phase === "levelup" || phase === "shop") && (
            <div inert={run.paused}>
              {phase === "levelup" ? <LevelUp g={g} send={(c) => run.send(c)} menu={menu} /> : <Shop g={g} send={(c) => run.send(c)} menu={menu} />}
            </div>
          )}
          {!over && run.paused && (
            <Panel title="Pause" mood="normal" hero={g.hero}>
              <PauseMenu sound={sound} toggleSound={toggleSound} onResume={() => run.setPaused(false)} onLeave={toMenu} onForfeit={() => { run.setPaused(false); run.send(Cmd.Forfeit); }} />
            </Panel>
          )}
          {over && run.overFor > END_DELAY_MS && <EndScreen g={g} tester={tester} weekly={weekRun} progress={progress} saving={saving} retry={() => void submit(run)} busy={busy} error={error} again={(d) => void again(d)} toMenu={toMenu} goOn={() => run.send(Cmd.Endless)} feedbackSent={feedbackFor === runId} onFeedback={() => setFeedbackFor(runId)} runId={runId} draft={draft} setDraft={setDraft} />}
        </>
      )}
    </div>,
    document.body,
  );
}

const isOver = (r: GameRunner) => r.game.phase === "won" || r.game.phase === "lost";

// ── Ansichten ──

function Hud({ g, run, sound, toggleSound }: { g: OmageddonEngine; run: GameRunner; sound: boolean; toggleSound: () => void }) {
  const hp = Math.max(0, Math.ceil(g.hp));
  const low = g.hp <= g.stats.maxHp * 0.35;
  const boss = g.bossEnemy;
  const seconds = Math.ceil(g.waveTicks / 60);
  const closing = g.phase === "wave" && g.waveTicks <= FINALE;
  const icon = "grid size-11 place-items-center rounded-control border border-line-strong bg-surface/85 text-fg";
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 p-3" style={{ ...SAFE_SIDES, paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}>
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3">
        <div className="max-w-64 space-y-1.5">
          <div className="relative h-7 overflow-hidden rounded-control border-2 border-canvas bg-surface" role="img" aria-label={`Leben ${hp} von ${g.stats.maxHp}`}>
            <div className={`h-full transition-[width] duration-150 ${low ? "bg-live" : "bg-danger"}`} style={{ width: `${(Math.max(0, g.hp) / g.stats.maxHp) * 100}%` }} />
            <span className="absolute inset-0 grid place-items-center text-sm font-extrabold [text-shadow:0_1px_3px_#000]">{hp} / {g.stats.maxHp}</span>
          </div>
          <div className="relative h-4 overflow-hidden rounded-control border-2 border-canvas bg-surface">
            <div className="h-full bg-primary" style={{ width: `${(g.xp / g.xpNeeded) * 100}%` }} />
            <span className="absolute inset-0 grid place-items-center text-[0.65rem] font-extrabold leading-none [text-shadow:0_1px_3px_#000]">Level {g.level}</span>
          </div>
          <p className="flex items-center gap-1.5 text-xl font-extrabold text-coin [text-shadow:0_2px_4px_#000]"><Coins size={20} /> {g.coins}</p>
        </div>
        <div className={`rounded-card px-3 py-1 text-center ${closing ? "bg-canvas/85 ring-2 ring-coin" : "bg-canvas/65"}`}>
          <p className="text-sm font-bold text-muted">{g.endless ? `Welle ${g.wave}, Endlos` : `Welle ${g.wave} von ${g.scenario.waves.length}`}<span className={`block text-xs ${closing ? "font-extrabold text-coin" : "font-semibold"}`}>{closing ? "Gleich geschafft!" : `${g.room.name}, Stufe ${g.danger}`}</span></p>
          <p className={`text-4xl font-extrabold tabular-nums ${closing ? "text-coin" : ""}`}>{g.phase === "wave" ? seconds : ""}</p>
        </div>
        <div className="pointer-events-auto flex justify-end gap-2">
          <button type="button" className={icon} onClick={toggleSound} aria-label={sound ? "Ton ausschalten" : "Ton einschalten"}>{sound ? <Volume2 size={20} /> : <VolumeX size={20} />}</button>
          {g.phase === "wave" && <button type="button" className={icon} onClick={() => run.setPaused(true)} aria-label="Pause"><Pause size={20} /></button>}
        </div>
      </div>
      {boss && g.phase === "wave" && (
        <div className="mx-auto mt-2 max-w-lg">
          <p className="mb-1 text-center text-sm font-extrabold [text-shadow:0_1px_4px_#000]">{ENEMIES[boss.kind].name}</p>
          <div className="h-4 overflow-hidden rounded-control border-2 border-canvas bg-surface"><div className="h-full bg-[#5b8cf5] transition-[width] duration-150" style={{ width: `${Math.max(0, boss.hp / boss.maxHp) * 100}%` }} /></div>
        </div>
      )}
    </div>
  );
}

/** Die letzten fünf Sekunden groß über dem Spielfeld, nur als Umriss, damit Gegner sichtbar bleiben */
function Countdown({ second }: { second: number }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
      <p key={second} className="omageddon-count text-[min(85vh,95vw)] font-extrabold leading-none tabular-nums text-transparent [-webkit-text-stroke:0.035em_var(--color-coin)]">{second}</p>
    </div>
  );
}

/** Schild im Reisebus: gleich rutscht alles */
function CurveSign({ g }: { g: OmageddonEngine }) {
  if (!g.curve || g.phase !== "wave") return null;
  const down = g.curve.dir > 0, Arrow = down ? ArrowDown : ArrowUp;
  return (
    <div className={`pointer-events-none absolute inset-x-0 mx-auto flex w-fit items-center gap-2 rounded-card border-2 border-canvas px-4 py-1.5 font-extrabold text-canvas shadow-card ${g.curve.warn > 0 ? "bg-coin" : "bg-live"} ${g.bossEnemy ? "top-40 short:top-32" : "top-28 short:top-24"}`} role="status">
      <Arrow size={22} strokeWidth={3} /> {g.curve.warn > 0 ? "Achtung, Kurve!" : "Festhalten!"} <Arrow size={22} strokeWidth={3} />
    </div>
  );
}

/** Glücksrad: Es kann außerhalb des Bildes stehen, deshalb steht das Ergebnis auch hier, sobald das Rad hält */
function WheelSign({ g }: { g: OmageddonEngine }) {
  if (!g.wheel || g.phase !== "wave") return null;
  const done = g.wheel.t >= RABATTO.spin * 0.8;
  return (
    <div className={`pointer-events-none absolute inset-x-0 top-40 mx-auto w-fit rounded-card border-2 border-canvas px-4 py-1.5 font-extrabold text-canvas shadow-card short:top-32 ${done ? "bg-coin" : "bg-fg"}`} role="status">
      {done ? `Glücksrad: ${PRIZES[g.wheel.prize]}` : "Das Glücksrad dreht sich"}
    </div>
  );
}

/** So lange (in Ticks) steht die Ansage zu Beginn einer Welle */
const INTRO_TICKS = 300;

/** Neuer Raum und was der Gegenspieler dazu sagt */
function Intro({ g }: { g: OmageddonEngine }) {
  const { room, line } = g.waveDef(g.wave);
  const isNew = g.wave === 1 || g.waveDef(g.wave - 1).room !== room;
  if (!isNew && !line) return null;
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-8 mx-auto w-fit max-w-md rounded-card border border-line-strong bg-surface/85 px-4 py-2 text-center shadow-card" role="status">
      {isNew && <p className="font-extrabold">{ROOMS[room].name}<span className="block text-sm font-semibold text-muted">{ROOMS[room].hint}</span></p>}
      {line && <p className="text-sm"><b className="text-primary">{g.scenario.villain}:</b> „{line}“</p>}
    </div>
  );
}

function Stick({ s }: { s: StickView }) {
  return (
    <div className="pointer-events-none absolute size-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/30 bg-white/5" style={{ left: s.x, top: s.y }}>
      <div className="absolute left-1/2 top-1/2 size-12 rounded-full bg-white/45" style={{ transform: `translate(calc(-50% + ${s.dx}px), calc(-50% + ${s.dy}px))` }} />
    </div>
  );
}

/** Aufgeben beendet den Lauf endgültig, deshalb erst nach einer Rückfrage */
function PauseMenu({ sound, toggleSound, onResume, onLeave, onForfeit }: { sound: boolean; toggleSound: () => void; onResume: () => void; onLeave: () => void; onForfeit: () => void }) {
  const [asking, setAsking] = useState(false);
  if (asking) {
    return (
      <div key="frage" className="flex flex-col gap-3">
        <p>Willst du den Lauf wirklich aufgeben? Er wird mit deinen bisherigen Punkten gewertet, weiterspielen kannst du ihn dann nicht mehr.</p>
        <Button onClick={() => setAsking(false)} primary padDefault padBack>Nicht aufgeben</Button>
        <Button onClick={onForfeit}>Ja, Lauf aufgeben</Button>
      </div>
    );
  }
  return (
    <div key="pause" className="flex flex-col gap-3">
      <VolumeSliders sound={sound} toggleSound={toggleSound} />
      <Button onClick={onResume} primary padDefault padBack><Play size={18} /> Weiterspielen</Button>
      <div className="grid gap-3 short:grid-cols-2">
        <Button onClick={onLeave}><Save size={16} /> Später weiterspielen</Button>
        <Button onClick={() => setAsking(true)}>Lauf aufgeben</Button>
      </div>
    </div>
  );
}

/** Lautstärke für Geräusche und Musik im Pausenmenü */
function VolumeSliders({ sound, toggleSound }: { sound: boolean; toggleSound: () => void }) {
  const [levels, setLevels] = useState(gameAudio.levels);
  const row = (key: "sfx" | "music", name: string) => (
    <label className="flex min-h-11 items-center gap-3">
      <span className="w-24 text-left font-semibold">{name}</span>
      <input type="range" min={0} max={10} step={1} value={sound ? Math.round(levels[key] * 10) : 0} className="h-11 grow accent-primary"
        onChange={(e) => {
          const next = { ...levels, [key]: Number(e.target.value) / 10 };
          setLevels(next);
          gameAudio.setLevels(next);
          if (!sound) toggleSound();
        }} />
    </label>
  );
  return <div>{row("sfx", "Geräusche")}{row("music", "Musik")}</div>;
}

function LevelUp({ g, send, menu }: { g: OmageddonEngine; send: (cmd: number) => void; menu: ReactNode }) {
  return (
    <Panel title={`Welle ${g.wave} geschafft!`} mood="level" hero={g.hero} action={menu}>
      <h3 className="text-lg font-bold text-coin">Levelaufstieg{g.pendingLevels > 1 && ` (noch ${g.pendingLevels})`}</h3>
      <p className="mb-3 text-sm text-muted short:hidden">Such dir eine Verbesserung aus. Danach geht es an den Küchentisch.</p>
      <div className="grid gap-3 sm:grid-cols-2 short:mt-1 short:gap-2">
        {g.upgrades.map((u, i) => (
          <button key={u.stat} type="button" data-pad-default={i === 0 ? "" : undefined} onClick={() => send(Cmd.Upgrade + i)} className="flex items-center justify-between gap-3 rounded-card border-2 border-line bg-surface-2 p-3 text-left transition hover:border-coin sm:p-4 short:p-2">
            <span><span className="block text-lg font-extrabold text-success">{signed(u.value, STAT_INFO[u.stat].unit)}</span><span>{STAT_INFO[u.stat].label}, <span className="whitespace-nowrap">jetzt {g.stats[u.stat]}{STAT_INFO[u.stat].unit}</span></span><span className="mt-0.5 block text-sm text-muted">{STAT_INFO[u.stat].help}</span></span>
            <kbd className="rounded border border-line-strong px-2 py-0.5 text-sm text-subtle pointer-coarse:hidden">{i + 1}</kbd>
          </button>
        ))}
      </div>
    </Panel>
  );
}
