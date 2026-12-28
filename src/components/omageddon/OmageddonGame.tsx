"use client";
// ============================================
// OMAgeddon — Oberfläche: Start, Anzeige, Levelaufstieg, Laden, Ende
// ============================================

import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { requestBrowserFullscreen } from "@/components/blocks/FullscreenShell";
import { subscribePadButtons } from "@/components/blocks/gamepad";
import { useGamepadMenu } from "@/components/blocks/gamepadMenu";
import { ArrowDown, ArrowLeft, ArrowUp, Backpack, BookUser, Coins, Menu, Pause, Play, Save, Volume2, VolumeX } from "lucide-react";
import { ENEMIES, PRIZES, RABATTO, ROOMS, SHOP, STAT_INFO, type HeroId, type ScenarioId, type WeaponId } from "@/lib/omageddon/data";
import { Cmd, type OmageddonEngine, type RunSetup } from "@/lib/omageddon/engine";
import { loadChoice, saveChoice } from "@/lib/omageddon/choice";
import { applyReset } from "@/lib/omageddon/fresh-start";
import { allyStage, veil } from "@/lib/omageddon/ally-stage";
import { addRun, openDanger, openStoryDanger, UNLOCKS, type Progress } from "@/lib/omageddon/unlocks";
import { campaignScenes, compileCampaign, storyKey, type Story } from "@/lib/omageddon/campaign";
import type { HeroTexts } from "@/lib/omageddon/hero-texts";
import { trialRun, type Trial } from "./trial";
import { EMPTY_DRAFT } from "@/lib/omageddon/feedback-shared";
import type { Bests, EndlessStands, RunMode, StartedRun, WeekStand } from "@/lib/omageddon/service";
import { loadSeen, saveSeen, sceneAt, sceneKey, type SceneAt, type StoryScene } from "@/lib/omageddon/story";
import type { WeeklyRun } from "@/lib/omageddon/weekly";
import { clearSavedRun, loadSavedRun, saveRun, type SavedRun } from "@/lib/omageddon/saved-run";
import { checkRun, startRun, submitRun } from "./api";
import { gameAudio } from "./audio";
import { EndScreen, type Saving } from "./EndScreen";
import type { StickView } from "./input";
import { gameMusic } from "./music";
import { COUNTDOWN, FINALE, sceneOf } from "./songs";
import { GameRunner } from "./runner";
import { NUMBER_MODES, numberMode, setNumberMode } from "./damage-numbers";
import { Loadout, Shop } from "./Shop";
import { StartScreen, type MenuMode } from "./StartScreen";
import { chapterPlace, SceneView, type ScenePlace } from "./Story";
import { AllyStageContext, HeroTextsContext, Button, Panel, SAFE_SIDES, signed, useAllyStage, waveTitle } from "./ui";
import { Codex } from "./Codex";
import { VolumeSliders } from "./VolumeSliders";

const END_DELAY_MS = 1100;
const VOLUME_KEY = "omageddon-ton";

interface Shown { game: OmageddonEngine | null; keys: string[] }
/** Szene einer Workshop-Kampagne; alle anderen stehen in story.ts */
const madeScene = (story: Story, at: SceneAt): StoryScene | undefined => campaignScenes(story.campaign).find((s) => s.at === at);
const placeOf = (story: Story | undefined, game: OmageddonEngine, at: SceneAt): ScenePlace =>
  story ? { name: story.campaign.title, room: game.scenario.waves[at === "sieg" ? 0 : at - 1].room, trip: true } : chapterPlace(game.scenarioId, at);
const keyOf = (story: Story | undefined, game: OmageddonEngine, at: SceneAt): string => (story ? `${storyKey(story.id)}/${at}` : sceneKey(game.scenarioId, at));
const setupOf = (s: StartedRun): RunSetup => ({ hero: s.hero, unlocked: s.unlocked, danger: s.danger, scenario: s.scenario, custom: s.story && compileCampaign(s.story.campaign), endless: s.mode === "endless", guest: s.guest });

const NO_TEXTS: HeroTexts = {};

export interface GameProps { userId: string; /** Diese Seite spielt nur diese Workshop-Kampagne */ story?: Story; /** Probelauf aus dem Workshop: alles bleibt im Browser */ trial?: Trial; /** Angepasste Beschreibungen der User-Figuren */ heroTexts?: HeroTexts; initialProgress: Progress; initialBests: Bests; /** Admins sehen auch Szenarien in der Vorschau */ tester: boolean; weekly: WeeklyRun; initialWeek: WeekStand; initialEndless: EndlessStands; /** Zeitpunkt des letzten Neustarts für alle */ resetMark: string | null }

export default function OmageddonGame({ userId, story, trial, heroTexts, initialProgress: givenProgress, initialBests, tester, weekly, initialWeek, initialEndless, resetMark }: GameProps) {
  const host = useRef<HTMLDivElement>(null);
  // Im Probelauf ist alles frei
  const [initialProgress] = useState(() => (trial ? { ...givenProgress, community: [...givenProgress.community, ...UNLOCKS.map((u) => u.id)] } : givenProgress));
  const [custom] = useState(() => story && compileCampaign(story.campaign));
  // Vor allem anderen, was der Browser gespeichert hat
  const [last] = useState(() => { applyReset(localStorage, userId, resetMark); return loadChoice(localStorage, userId, initialProgress, tester); });
  const [weapon, setWeapon] = useState<WeaponId>(last.weapon);
  const [hero, setHero] = useState<HeroId>(last.hero);
  const [progress, setProgress] = useState(initialProgress);
  const [bests, setBests] = useState(initialBests);
  const [endless, setEndless] = useState(initialEndless);
  const [mode, setMode] = useState<MenuMode>(last.mode);
  const [scenario, setScenario] = useState<ScenarioId>(last.scenario);
  const [week, setWeek] = useState(initialWeek);
  const [danger, setDanger] = useState(story ? (trial ? trial.danger : openStoryDanger(initialProgress, story.id)) : last.danger);
  const [saving, setSaving] = useState<Saving>({ state: "saving" });
  /** Bestwerte vor der Wertung, damit der Endbildschirm sagen kann, um wie viel der neue besser ist */
  const bestsNow = useRef({ bests, endless, week });
  useEffect(() => { bestsNow.current = { bests, endless, week }; });
  /** Angefangene Rückmeldung: bleibt erhalten, wenn man vor dem Senden weiterspielt */
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [runId, setRunId] = useState("");
  const [runMode, setRunMode] = useState<RunMode>("campaign");
  /** Workshop-Kampagne des laufenden Laufs: kann ein fortgesetzter aus einer anderen sein */
  const [runStory, setRunStory] = useState<Story | undefined>(undefined);
  /** Szenen der Geschichte, die dieses Mitglied hier schon kennt, zum Nachlesen */
  const [seen, setSeen] = useState(() => loadSeen(localStorage, userId));
  /** Szenen, die in diesem Lauf schon liefen: In jedem neuen Lauf kommen sie wieder. Der Ref ist für die Spielschleife */
  const [shown, setShown] = useState<Shown>({ game: null, keys: [] });
  const shownRef = useRef(shown);
  /** Lauf, zu dem es schon eine Rückmeldung gibt */
  const [feedbackFor, setFeedbackFor] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Der Lauf, den der Server gerade erwartet */
  const started = useRef<StartedRun | null>(null);
  /** Unterbrochener Lauf aus diesem Browser */
  const [saved, setSaved] = useState<SavedRun | null>(() => (trial ? null : loadSavedRun(localStorage, userId)));
  /** Damit beginnt der nächste Start, statt von vorn */
  const resume = useRef<Pick<SavedRun, "inputs" | "frames"> | null>(null);
  /** Lauf, der fertig gewertet ist: nicht mehr sichern */
  const closed = useRef("");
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
    if (!s || trial || s.runId === closed.current || r.restoring !== null) return;
    saveRun(localStorage, userId, { run: s, inputs: r.inputs, frames: r.game.frame, wave: r.game.wave, phase: r.game.phase });
  }, [userId, trial]);

  const submit = useCallback(async (r: GameRunner) => {
    const id = started.current?.runId;
    if (!id) return;
    if (trial) { setSaving({ state: "trial" }); return; }
    setSaving({ state: "saving" });
    const res = await submitRun(id, r.inputs, r.game.frame);
    if (res.ok || !res.retry) {
      closed.current = id;
      clearSavedRun(localStorage, userId, id);
    }
    if (started.current?.runId !== id) return;
    if (!res.ok) { setSaving({ state: "failed", error: res.error, retry: res.retry }); return; }
    setProgress(res.data.progress);
    const { mode: kind, scenario: played, best } = res.data, old = bestsNow.current;
    const before = kind === "endless" ? old.endless.all.best : kind === "weekly" ? old.week.best : old.bests[res.data.story ? storyKey(res.data.story) : played] ?? 0;
    if (kind === "campaign" || kind === "workshop") setBests((old) => ({ ...old, [res.data.story ? storyKey(res.data.story) : played]: best }));
    if (res.data.endless) setEndless(res.data.endless);
    if (res.data.week) setWeek(res.data.week);
    setSaving({ state: "done", result: res.data, before });
    const news = res.data.fresh.length > 0 || !!res.data.newDanger || !!res.data.newScenario || res.data.newModes || !!res.data.week?.coins;
    if (news) gameAudio.play("unlock");
  }, [userId, trial]);

  /** Holt einen neuen Lauf vom Server. Vollbild und Ton gehen nur direkt nach dem Klick, deshalb zuerst. */
  const begin = async (kind: RunMode, level: number): Promise<StartedRun | null> => {
    gameAudio.unlock();
    gameMusic.prepare();
    requestBrowserFullscreen();
    setBusy(true);
    setError(null);
    const wanted = kind === "workshop" ? runStory ?? story : undefined;
    if (trial && wanted) {
      const t = await trialRun(wanted, { hero, weapon, danger: level }, initialProgress, trial.from);
      setBusy(false);
      if (!t) { setError(`Der Testspieler kam mit dieser Auswahl nicht bis Welle ${trial.from}. Versuch es noch einmal oder auf einer leichteren Stufe.`); return null; }
      started.current = t.run;
      resume.current = t.resume;
      setRunId(t.run.runId);
      setRunMode("workshop");
      setRunStory(wanted);
      return t.run;
    }
    const res = await startRun({ hero, weapon, danger: level, scenario, mode: kind, story: wanted?.id });
    setBusy(false);
    if (!res.ok) { setError(res.error); return null; }
    started.current = res.data;
    if (kind === "campaign" || kind === "endless") saveChoice(localStorage, userId, { mode: kind, hero, weapon, danger: level, scenario });
    setRunId(res.data.runId);
    setRunMode(res.data.mode);
    setRunStory(res.data.story);
    return res.data;
  };
  const start = async (kind: RunMode) => { resume.current = null; if (await begin(kind, danger)) setPlaying(true); };

  /** Szene, die gerade ansteht: vor dem ersten Tick einer Welle oder nach dem Sieg, nur in der Kampagne */
  const dueScene = (game: OmageddonEngine, kind: RunMode, made: Story | undefined, done: Shown) => {
    const at: SceneAt | null = kind !== "campaign" && kind !== "workshop" ? null : game.win ? "sieg" : game.phase === "wave" && game.waveTicks === game.waveLength ? game.wave : null;
    return at !== null && !(done.game === game && done.keys.includes(keyOf(made, game, at))) ? (made ? madeScene(made, at) : sceneAt(game.scenarioId, at)) : undefined;
  };
  const sceneDone = (game: OmageddonEngine, at: SceneAt) => {
    const key = keyOf(runStory, game, at), old = shownRef.current;
    shownRef.current = { game, keys: old.game === game ? [...old.keys, key] : [key] };
    setShown(shownRef.current);
    // Zum Nachlesen gibt es nur die Kapitel
    if (!runStory && !seen.includes(key)) {
      setSeen([...seen, key]);
      saveSeen(localStorage, userId, [...seen, key]);
    }
  };

  /** Jedes Szenario hat eigene Stufen: beim Wechsel auf die höchste offene */
  const pickScenario = (id: ScenarioId) => { if (id !== scenario) { setScenario(id); setDanger(openDanger(progress, id)); } };

  /** Unterbrochenen Lauf fortsetzen, wenn der Server noch auf ihn wartet */
  const goOnSaved = async () => {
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
    setSaving({ state: "saving" });
    resume.current = saved;
    setRunId(id);
    setRunMode(saved.run.mode);
    setRunStory(saved.run.story);
    // „Nochmal“ soll dasselbe noch einmal starten
    if (saved.run.mode === "campaign") pickScenario(saved.run.scenario);
    if (saved.run.mode === "campaign" || saved.run.mode === "endless") setMode(saved.run.mode);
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
    const r = new GameRunner(host.current, s.seed, s.weapon, setupOf(s), sync, (x) => void submit(x), setStick, store, (x) => !!dueScene(x, started.current?.mode ?? "weekly", started.current?.story, shownRef.current), resume.current ?? undefined);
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
  const scene = run && g && run.restoring === null && !run.paused && (!over || run.overFor > END_DELAY_MS) ? dueScene(g, runMode, runStory, shown) : undefined;

  // Ein laufender Lauf bleibt gesichert und wartet auf dem Startbildschirm
  const toMenu = () => { if (run) store(run); started.current = null; setRunStory(undefined); if (!trial) setSaved(loadSavedRun(localStorage, userId)); setError(null); setPlaying(false); };
  const again = async (level = danger) => {
    const s = await begin(runMode, level);
    if (!s) return;
    if (s.mode === "campaign" || (story && s.mode === "workshop")) setDanger(level);
    // Probelauf ab einer späteren Welle: neu aufbauen, weil erst nachgerechnet werden muss
    if (trial && resume.current) { setPlaying(false); setTimeout(() => setPlaying(true)); return; }
    void run?.restart(s.seed, s.weapon, setupOf(s));
  };

  // Controller: in allen Menüs Fokus bewegen (A wählt, B zurück), im Spiel pausiert Start
  const inMenu = !playing || phase !== "wave" || !!run?.paused || !!scene;
  useGamepadMenu(inMenu);
  useEffect(() => {
    if (!run) return;
    return subscribePadButtons((pressed) => { if (pressed.includes(9) && !isOver(run)) run.setPaused(!run.paused); });
  }, [run]);

  // Musik passend zur Lage: Der Lauf meldet sich mehrmals pro Sekunde, deshalb bei jedem Durchgang
  useEffect(() => { gameMusic.update(run && run.restoring === null ? sceneOf(run.game, run.paused || !!scene) : null); });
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
  // In Kapitel 2 selbst (Vorschau für Admins) wird nichts verborgen
  const known = allyStage(progress.community), stage = known === "geheim" && g?.scenarioId === "haus" && !g.endless && !g.custom ? "alt" : known;
  return createPortal(
    <AllyStageContext value={stage}><HeroTextsContext value={heroTexts ?? NO_TEXTS}>
    <div className="omageddon fixed inset-0 z-[9999] select-none overflow-hidden bg-canvas font-sans text-fg" style={{ WebkitTouchCallout: "none" }}>
      <div ref={host} className="absolute inset-0" style={{ touchAction: "none" }} />
      {!playing && <StartScreen userId={userId} story={story && custom && { id: story.id, custom, trial: !!trial }} hero={hero} setHero={setHero} weapon={weapon} setWeapon={setWeapon} danger={danger} setDanger={setDanger} scenario={scenario} setScenario={pickScenario} tester={tester} weekly={weekly} week={week} endless={endless} mode={mode} setMode={setMode} seen={seen} progress={progress} bests={bests} busy={busy} error={error} onStart={(kind) => void start(kind)} saved={saved} onResume={() => void goOnSaved()} sound={sound} toggleSound={toggleSound} />}
      {run && run.restoring !== null && (
        <div className="absolute inset-0 grid place-items-center bg-canvas p-6 text-center" role="status">
          <div className="w-full max-w-xs">
            <p className="mb-3 text-lg font-extrabold">Dein Lauf wird wiederhergestellt …</p>
            <div className="h-3 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full bg-primary" style={{ width: `${run.restoring * 100}%` }} /></div>
          </div>
        </div>
      )}
      {run && g && run.restoring === null && (
        <>
          <Hud g={g} run={run} sound={sound} toggleSound={toggleSound} />
          {phase === "wave" && !run.paused && !g.victory && g.waveTicks <= COUNTDOWN && <Countdown second={Math.ceil(g.waveTicks / 60)} />}
          {phase === "wave" && g.victory > 0 && <Victory g={g} />}
          <CurveSign g={g} />
          <WheelSign g={g} />
          {phase === "wave" && !run.paused && !scene && !g.victory && g.waveLength - g.waveTicks < INTRO_TICKS && <Intro g={g} />}
          {stick && phase === "wave" && <Stick s={stick} />}
          {(phase === "levelup" || phase === "shop") && (
            <div inert={run.paused}>
              {phase === "levelup" ? <LevelUp g={g} send={(c) => run.send(c)} menu={menu} /> : <Shop g={g} send={(c) => run.send(c)} menu={menu} />}
            </div>
          )}
          {!over && run.paused && (
            <Panel title="Pause" mood="normal" hero={g.hero} wide>
              <PauseMenu g={g} codex={(close) => <Codex userId={userId} progress={g.custom ? progress : addRun(progress, g)} hero={g.hero} onClose={close} />} sound={sound} toggleSound={toggleSound} onResume={() => run.setPaused(false)} onLeave={toMenu} onForfeit={() => { run.setPaused(false); run.send(Cmd.Forfeit); }} />
            </Panel>
          )}
          {scene && <SceneView key={keyOf(runStory, g, scene.at)} place={placeOf(runStory, g, scene.at)} scene={scene} onDone={() => sceneDone(g, scene.at)} last={scene.at === "sieg" ? "Zum Ergebnis" : undefined} />}
          {over && !scene && run.overFor > END_DELAY_MS && <EndScreen userId={userId} g={g} tester={tester} weekly={runMode === "weekly"} told={shown.game === g && shown.keys.includes(keyOf(runStory, g, "sieg"))} progress={progress} saving={saving} retry={() => void submit(run)} busy={busy} error={error} again={(d) => void again(d)} toMenu={toMenu} openScenario={(id) => { setMode("campaign"); pickScenario(id); toMenu(); }} feedbackSent={feedbackFor === runId} onFeedback={() => setFeedbackFor(runId)} runId={runId} draft={draft} setDraft={setDraft} />}
        </>
      )}
    </div>
    </HeroTextsContext></AllyStageContext>,
    document.body,
  );
}

const isOver = (r: GameRunner) => r.game.phase === "won" || r.game.phase === "lost";

// ── Ansichten ──

function Hud({ g, run, sound, toggleSound }: { g: OmageddonEngine; run: GameRunner; sound: boolean; toggleSound: () => void }) {
  const hp = Math.max(0, Math.ceil(g.hp));
  const low = g.hp <= g.stats.maxHp * 0.35;
  const boss = g.bossEnemy, stage = useAllyStage();
  const seconds = Math.ceil(g.waveTicks / 60);
  const closing = g.phase === "wave" && !g.victory && g.waveTicks <= FINALE;
  const icon = "grid size-11 place-items-center rounded-control border border-line-strong bg-surface/85 text-fg";
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 p-3" style={{ ...SAFE_SIDES, paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}>
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3">
        <div className="-ml-1.5 -mt-1.5 max-w-68 space-y-1.5 rounded-card bg-canvas/70 p-1.5">
          <div className="relative h-7 overflow-hidden rounded-control border-2 border-canvas bg-surface" role="img" aria-label={`Leben ${hp} von ${g.stats.maxHp}`}>
            <div className={`h-full transition-[width] duration-150 ${low ? "bg-live" : "bg-danger"}`} style={{ width: `${(Math.max(0, g.hp) / g.stats.maxHp) * 100}%` }} />
            <span className="absolute inset-0 grid place-items-center text-sm font-extrabold [text-shadow:0_1px_3px_#000]">{hp} / {g.stats.maxHp}</span>
          </div>
          <div className="relative h-4 overflow-hidden rounded-control border-2 border-canvas bg-surface">
            <div className="h-full bg-primary" style={{ width: `${(g.xp / g.xpNeeded) * 100}%` }} />
            <span className="absolute inset-0 grid place-items-center text-[0.65rem] font-extrabold leading-none [text-shadow:0_1px_3px_#000]">Level {g.level}</span>
          </div>
          <p className="flex items-center gap-1.5 px-1 text-xl font-extrabold leading-tight tabular-nums text-coin [text-shadow:0_2px_4px_#000]"><Coins size={20} /> {g.coins}</p>
        </div>
        <div className={`rounded-card px-3 py-1 text-center ${closing ? "bg-canvas/85 ring-2 ring-coin" : "bg-canvas/65"}`}>
          <p className="text-sm font-bold text-muted">{g.endless ? `Welle ${g.wave}, Endlos` : `Welle ${g.wave} von ${g.scenario.waves.length}`}<span className={`block text-xs ${closing ? "font-extrabold text-coin" : "font-semibold"}`}>{closing ? "Gleich geschafft!" : g.endless ? g.room.name : `${g.room.name}, Stufe ${g.danger}`}</span></p>
          <p className={`text-4xl font-extrabold tabular-nums ${closing ? "text-coin" : ""}`}>{g.phase === "wave" && !g.victory ? seconds : ""}</p>
        </div>
        <div className="pointer-events-auto flex justify-end gap-2">
          <button type="button" className={icon} onClick={toggleSound} aria-label={sound ? "Ton ausschalten" : "Ton einschalten"}>{sound ? <Volume2 size={20} /> : <VolumeX size={20} />}</button>
          {g.phase === "wave" && <button type="button" className={icon} onClick={() => run.setPaused(true)} aria-label="Pause"><Pause size={20} /></button>}
        </div>
      </div>
      {boss && g.phase === "wave" && !g.victory && (
        <div className="mx-auto mt-2 max-w-lg">
          <p className="mb-1 text-center text-sm font-extrabold [text-shadow:0_1px_4px_#000]">{veil(ENEMIES[boss.kind].name, stage)}</p>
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

/** Endgegner besiegt: kurz feiern, während die Münzen zur Figur fliegen */
function Victory({ g }: { g: OmageddonEngine }) {
  const last = !g.endless && g.wave === g.scenario.waves.length;
  return (
    <div className="omageddon-victory pointer-events-none absolute inset-x-3 top-[16%] mx-auto w-fit max-w-3xl text-center short:top-[12%]" role="status">
      <p className="text-4xl font-extrabold text-coin [text-shadow:0_3px_0_#000,0_0_24px_#000] sm:text-6xl short:text-4xl">Endgegner besiegt!</p>
      <p className="mx-auto mt-3 w-fit rounded-card border-2 border-coin bg-canvas/85 px-4 py-2 font-bold">+{SHOP.bossCoins} Münzen, +{g.bossPoints.toLocaleString("de-DE")} Punkte{!last && <span className="block text-sm text-muted">Am Küchentisch wartet ein Geschenk auf dich.</span>}</p>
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
  const { room, line, by, boss } = g.waveDef(g.wave), stage = useAllyStage();
  const last = !g.endless && g.wave === g.scenario.waves.length;
  const isNew = g.wave === 1 || g.waveDef(g.wave - 1).room !== room;
  if (!isNew && !line && !boss) return null;
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-8 mx-auto w-fit max-w-md rounded-card border border-line-strong bg-surface/85 px-4 py-2 text-center text-sm shadow-card lg:bottom-12 lg:max-w-3xl lg:border-2 lg:border-primary/60 lg:bg-surface/95 lg:px-8 lg:py-5 lg:text-xl short:max-w-md short:border short:px-4 short:py-2 short:text-sm" role="status">
      {isNew && <p className="text-base font-extrabold lg:text-3xl short:text-base">{ROOMS[room].name}<span className="block text-sm font-semibold text-muted lg:mt-1 lg:text-xl short:text-sm">{ROOMS[room].hint}</span></p>}
      {line && <p className="lg:mt-2 short:mt-0"><b className="text-primary">{veil(by ?? g.scenario.villain, stage)}:</b> „{line}“</p>}
      {boss && <p className="mt-1 font-bold text-coin lg:mt-2 short:mt-1">Endgegner! Besiegst du ihn vor Ablauf der Zeit, bekommst du {last ? `${g.bossPoints.toLocaleString("de-DE")} Punkte extra` : `${SHOP.bossCoins} Münzen und ein Geschenk`}.</p>}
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
function PauseMenu({ g, codex, sound, toggleSound, onResume, onLeave, onForfeit }: { g: OmageddonEngine; codex: (close: () => void) => ReactNode; sound: boolean; toggleSound: () => void; onResume: () => void; onLeave: () => void; onForfeit: () => void }) {
  const [asking, setAsking] = useState(false);
  const [reading, setReading] = useState(false);
  /** Schmale Bildschirme: Ausrüstung statt Menü */
  const [gear, setGear] = useState(false);
  if (asking) {
    return (
      <div key="frage" className="mx-auto flex max-w-xl flex-col gap-3">
        <p>Willst du den Lauf wirklich aufgeben? Er wird mit deinen bisherigen Punkten gewertet, weiterspielen kannst du ihn dann nicht mehr.</p>
        <Button onClick={() => setAsking(false)} primary padDefault padBack>Nicht aufgeben</Button>
        <Button onClick={onForfeit}>Ja, Lauf aufgeben</Button>
      </div>
    );
  }
  return (
    <div key="pause" className="lg:grid lg:grid-cols-[1fr_1.1fr] lg:gap-8">
    <div className={`${gear ? "hidden lg:flex" : "flex"} flex-col gap-3`}>
      <VolumeSliders sound={sound} toggleSound={toggleSound} />
      <DamageNumbers />
      <Button onClick={onResume} primary padDefault padBack><Play size={18} /> Weiterspielen</Button>
      <div className="grid gap-3 short:grid-cols-2">
        <Button onClick={() => setGear(true)} className="lg:hidden"><Backpack size={16} /> Deine Ausrüstung</Button>
        <Button onClick={() => setReading(true)}><BookUser size={16} /> Kodex</Button>
        <Button onClick={onLeave}><Save size={16} /> Später weiterspielen</Button>
        <Button onClick={() => setAsking(true)}>Lauf aufgeben</Button>
      </div>
    </div>
    <div className={gear ? "" : "hidden lg:block"}>
      <Button onClick={() => setGear(false)} padBack={gear} className="mb-3 w-full lg:hidden"><ArrowLeft size={16} /> Zurück zur Pause</Button>
      <Loadout g={g} />
    </div>
    {reading && <div className="fixed inset-0 z-20">{codex(() => setReading(false))}</div>}
    </div>
  );
}

/** Wie viele Schadenszahlen über den Gegnern erscheinen */
function DamageNumbers() {
  const [mode, setMode] = useState(numberMode);
  return (
    <div role="group" aria-label="Schadenszahlen" className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="font-semibold">Schadenszahlen</span>
      <div className="flex grow gap-1 rounded-control border border-line bg-surface-2 p-1">
        {NUMBER_MODES.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={mode === id} onClick={() => { setNumberMode(id); setMode(id); }} className={`min-h-9 grow whitespace-nowrap rounded-control px-2 text-sm font-semibold pointer-coarse:min-h-11 ${mode === id ? "bg-primary-soft text-primary-fg" : "text-muted hover:text-fg"}`}>{label}</button>
        ))}
      </div>
    </div>
  );
}

function LevelUp({ g, send, menu }: { g: OmageddonEngine; send: (cmd: number) => void; menu: ReactNode }) {
  return (
    <Panel title={waveTitle(g)} mood="level" hero={g.hero} action={menu}>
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
