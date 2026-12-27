"use client";
// ============================================
// OMAgeddon — Oberfläche: Start, Anzeige, Levelaufstieg, Laden, Ende
// ============================================

import { useCallback, useEffect, useReducer, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { createPortal } from "react-dom";
import { requestBrowserFullscreen } from "@/components/blocks/FullscreenShell";
import { Coins, Pause, Play, RefreshCw, Volume2, VolumeX } from "lucide-react";
import { ENDLESS, ENEMIES, HEROES, ITEM_BY_ID, MAX_WEAPONS, ROOMS, STAT_INFO, WAVES, WEAPONS, type HeroId, type StatKey, type WeaponId } from "@/lib/omageddon/data";
import { Cmd, type Offer, type OmageddonEngine } from "@/lib/omageddon/engine";
import { isDone, unlockName, UNLOCKS, type Progress } from "@/lib/omageddon/unlocks";
import { EMPTY_DRAFT, type FeedbackDraft } from "@/lib/omageddon/feedback-shared";
import type { FinishedRun, StartedRun } from "@/lib/omageddon/service";
import { startRun, submitRun } from "./api";
import { gameAudio } from "./audio";
import { FeedbackForm } from "./FeedbackForm";
import type { StickView } from "./input";
import { GameRunner } from "./runner";
import { StartScreen } from "./StartScreen";
import { Button, ItemIcon, Panel, signed, StatLines, UnlockPicture, UnlockRow, weaponFacts, WeaponPicture } from "./ui";

const TIER_STYLE = ["border-line-strong", "border-primary", "border-coin"];
const END_DELAY_MS = 1100;
const VOLUME_KEY = "omageddon-ton";

/** Stand der Wertung nach einem Lauf */
type Saving = { state: "saving" } | { state: "done"; result: FinishedRun } | { state: "failed"; error: string; retry: boolean };

export default function OmageddonGame({ initialProgress, initialBest }: { initialProgress: Progress; initialBest: number }) {
  const host = useRef<HTMLDivElement>(null);
  const [weapon, setWeapon] = useState<WeaponId>("needles");
  const [hero, setHero] = useState<HeroId>("oma");
  const [progress, setProgress] = useState(initialProgress);
  const [best, setBest] = useState(initialBest);
  const [saving, setSaving] = useState<Saving>({ state: "saving" });
  /** Angefangene Rückmeldung: bleibt erhalten, wenn man vor dem Senden weiterspielt */
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [runId, setRunId] = useState("");
  /** Lauf, zu dem es schon eine Rückmeldung gibt */
  const [feedbackFor, setFeedbackFor] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Der Lauf, den der Server gerade erwartet */
  const started = useRef<StartedRun | null>(null);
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
    gameAudio.setVolume(on ? 0.5 : 0);
  }, []);

  const toggleSound = () => {
    const on = !sound;
    setSound(on);
    gameAudio.setVolume(on ? 0.5 : 0);
    try { localStorage.setItem(VOLUME_KEY, on ? "an" : "aus"); } catch { /* privater Modus */ }
  };

  const submit = useCallback(async (r: GameRunner) => {
    const id = started.current?.runId;
    if (!id) return;
    setSaving({ state: "saving" });
    const res = await submitRun(id, r.inputs, r.game.frame);
    if (started.current?.runId !== id) return;
    if (!res.ok) { setSaving({ state: "failed", error: res.error, retry: res.retry }); return; }
    setProgress(res.data.progress);
    setBest(res.data.best);
    setSaving({ state: "done", result: res.data });
    if (res.data.fresh.length) gameAudio.play("unlock");
  }, []);

  /** Holt einen neuen Lauf vom Server. Vollbild und Ton gehen nur direkt nach dem Klick, deshalb zuerst. */
  const begin = async (): Promise<StartedRun | null> => {
    gameAudio.unlock();
    requestBrowserFullscreen();
    setBusy(true);
    setError(null);
    const res = await startRun(hero, weapon);
    setBusy(false);
    if (!res.ok) { setError(res.error); return null; }
    started.current = res.data;
    setRunId(res.data.runId);
    return res.data;
  };
  const start = async () => { if (await begin()) setPlaying(true); };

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
    const r = new GameRunner(host.current, s.seed, weapon, { hero, unlocked: s.unlocked }, sync, (x) => void submit(x), setStick);
    setRun(r);
    if (process.env.NODE_ENV !== "production") (window as unknown as { omageddon?: GameRunner }).omageddon = r;
    return () => { r.destroy(); setRun(null); setStick(null); };
    // Figur, Waffe und Freischaltungen gelten ab dem Start; mitten im Lauf ändert sich nichts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const g = run?.game;
  const phase = g?.phase;
  const over = phase === "won" || phase === "lost";

  const toMenu = () => { started.current = null; setError(null); setPlaying(false); };
  const again = async () => {
    const s = await begin();
    if (s) run?.restart(s.seed, { hero, unlocked: s.unlocked });
  };

  // Tasten: Pause, Auswahl, Laden
  useEffect(() => {
    if (!run) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey) return;
      const p = run.game.phase;
      if (p === "wave" && (e.code === "Escape" || e.code === "KeyP")) run.setPaused(!run.paused);
      const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
      if (n && p === "levelup") run.send(Cmd.Upgrade + Number(n[1]) - 1);
      if (n && p === "shop") run.send(Cmd.Buy + Number(n[1]) - 1);
      if (p === "shop" && e.code === "KeyR") run.send(Cmd.Reroll);
    };
    const onHide = () => { if (document.hidden && run.game.phase === "wave") run.setPaused(true); };
    // Esc beendet das Browser-Vollbild, ohne dass die Taste hier ankommt: dann auch pausieren
    const onFullscreen = () => { if (!document.fullscreenElement && run.game.phase === "wave") run.setPaused(true); };
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onHide);
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("fullscreenchange", onFullscreen); document.removeEventListener("visibilitychange", onHide); };
  }, [run]);

  return createPortal(
    <div className="fixed inset-0 z-[9999] select-none overflow-hidden bg-canvas font-sans text-fg" style={{ WebkitTouchCallout: "none" }}>
      <div ref={host} className="absolute inset-0" style={{ touchAction: "none" }} />
      {!playing && <StartScreen hero={hero} setHero={setHero} weapon={weapon} setWeapon={setWeapon} progress={progress} best={best} busy={busy} error={error} onStart={() => void start()} />}
      {run && g && (
        <>
          <Hud g={g} run={run} sound={sound} toggleSound={toggleSound} />
          {phase === "wave" && !run.paused && g.waveLength - g.waveTicks < INTRO_TICKS && <Intro g={g} />}
          {stick && phase === "wave" && <Stick s={stick} />}
          {phase === "wave" && run.paused && (
            <Panel title="Pause" mood="normal" hero={g.hero}>
              <div className="flex flex-col gap-3">
                <Button onClick={() => run.setPaused(false)} primary><Play size={18} /> Weiterspielen</Button>
                <Button onClick={() => { run.setPaused(false); run.send(Cmd.Forfeit); }}>Lauf aufgeben</Button>
              </div>
            </Panel>
          )}
          {phase === "levelup" && <LevelUp g={g} send={(c) => run.send(c)} />}
          {phase === "shop" && <Shop g={g} send={(c) => run.send(c)} />}
          {over && run.overFor > END_DELAY_MS && <EndScreen g={g} progress={progress} saving={saving} retry={() => void submit(run)} busy={busy} error={error} again={() => void again()} toMenu={toMenu} goOn={() => run.send(Cmd.Endless)} feedbackSent={feedbackFor === runId} onFeedback={() => setFeedbackFor(runId)} runId={runId} draft={draft} setDraft={setDraft} />}
        </>
      )}
    </div>,
    document.body,
  );
}

// ── Ansichten ──

function Hud({ g, run, sound, toggleSound }: { g: OmageddonEngine; run: GameRunner; sound: boolean; toggleSound: () => void }) {
  const hp = Math.max(0, Math.ceil(g.hp));
  const low = g.hp <= g.stats.maxHp * 0.35;
  const boss = g.bossEnemy;
  const seconds = Math.ceil(g.waveTicks / 60);
  const icon = "grid size-11 place-items-center rounded-control border border-line-strong bg-surface/85 text-fg";
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 p-3" style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}>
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
        <div className="text-center [text-shadow:0_2px_6px_#000]">
          <p className="text-sm font-bold text-muted">{g.endless ? `Welle ${g.wave}, Endlos` : `Welle ${g.wave} von ${WAVES.length}`}<span className="block text-xs font-semibold">{g.room.name}</span></p>
          <p className={`text-4xl font-extrabold tabular-nums ${g.phase === "wave" && seconds <= 5 ? "text-coin" : ""}`}>{g.phase === "wave" ? seconds : ""}</p>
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

/** So lange (in Ticks) steht die Ansage zu Beginn einer Welle */
const INTRO_TICKS = 300;

/** Neuer Raum und was HELFI dazu sagt */
function Intro({ g }: { g: OmageddonEngine }) {
  const { room, line } = g.waveDef(g.wave);
  const isNew = g.wave === 1 || g.waveDef(g.wave - 1).room !== room;
  if (!isNew && !line) return null;
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-8 mx-auto w-fit max-w-md rounded-card border border-line-strong bg-surface/85 px-4 py-2 text-center shadow-card" role="status">
      {isNew && <p className="font-extrabold">{ROOMS[room].name}<span className="block text-sm font-semibold text-muted">{ROOMS[room].hint}</span></p>}
      {line && <p className="text-sm"><b className="text-primary">HELFI:</b> „{line}“</p>}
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

function LevelUp({ g, send }: { g: OmageddonEngine; send: (cmd: number) => void }) {
  return (
    <Panel title={`Welle ${g.wave} geschafft!`} mood="level" hero={g.hero}>
      <h3 className="text-lg font-bold text-coin">Levelaufstieg{g.pendingLevels > 1 && ` (noch ${g.pendingLevels})`}</h3>
      <p className="mb-3 text-sm text-muted">Such dir eine Verbesserung aus. Danach geht es an den Küchentisch.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {g.upgrades.map((u, i) => (
          <button key={u.stat} type="button" onClick={() => send(Cmd.Upgrade + i)} className="flex items-center justify-between gap-3 rounded-card border-2 border-line bg-surface-2 p-4 text-left transition hover:border-coin">
            <span><span className="block text-lg font-extrabold text-success">{signed(u.value, STAT_INFO[u.stat].unit)}</span><span className="text-muted">{STAT_INFO[u.stat].label}, jetzt {g.stats[u.stat]}{STAT_INFO[u.stat].unit}</span></span>
            <kbd className="rounded border border-line-strong px-2 py-0.5 text-sm text-subtle pointer-coarse:hidden">{i + 1}</kbd>
          </button>
        ))}
      </div>
    </Panel>
  );
}

function OfferCard({ o, i, g, send }: { o: Offer; i: number; g: OmageddonEngine; send: (cmd: number) => void }) {
  const item = o.type === "item" ? ITEM_BY_ID.get(o.id)! : null;
  const full = o.type === "weapon" && !g.canBuy(i) && o.price <= g.coins && !o.sold;
  return (
    <div className={`flex flex-col rounded-card border-2 bg-surface-2 p-3 ${o.type === "weapon" ? TIER_STYLE[o.tier - 1] : "border-line"} ${o.sold ? "invisible" : ""}`}>
      <div className="mb-2 flex items-center gap-3">
        {o.type === "weapon" ? <WeaponPicture id={o.id} tier={o.tier} className="h-12" /> : <span className="grid size-12 shrink-0 place-items-center rounded-control bg-coin-soft text-coin"><ItemIcon id={o.id} size={26} /></span>}
        <div className="min-w-0">
          <p className="font-bold leading-tight">{o.type === "weapon" ? WEAPONS[o.id].name : item!.name}</p>
          <p className="text-xs text-muted">{o.type === "weapon" ? `Waffe, Stufe ${o.tier}` : "Gegenstand"}</p>
        </div>
      </div>
      <div className="mb-3 grow">
        {o.type === "weapon" ? <p className="text-sm text-muted">{weaponFacts(o.id, o.tier)}. {WEAPONS[o.id].text}</p> : <StatLines stats={item!.stats} />}
      </div>
      <Button onClick={() => send(Cmd.Buy + i)} disabled={!g.canBuy(i)} primary>
        {full ? "Kein Platz frei" : <><Coins size={16} /> {o.price}</>}
      </Button>
    </div>
  );
}

function Shop({ g, send }: { g: OmageddonEngine; send: (cmd: number) => void }) {
  const { leftover, pension } = g.waveReport;
  const [picked, setPicked] = useState<number | null>(null);
  const next = g.waveDef(g.wave + 1);
  const pick = picked !== null && g.weapons[picked] ? picked : null;
  return (
    <Panel title={`Welle ${g.wave} geschafft!`} mood="normal" hero={g.hero} wide>
      <div className="-mt-2 mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Am Küchentisch hat das Kaffeekränzchen etwas für dich dabei. {leftover > 0 && <>Liegen geblieben: +{leftover} (die Hälfte). </>}{pension > 0 && <>Rente: +{pension}.</>}
        </p>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 text-2xl font-extrabold text-coin"><Coins size={24} /> {g.coins}</span>
          <Button onClick={() => send(Cmd.Reroll)} disabled={g.coins < g.rerollPrice}><RefreshCw size={16} /> Neu mischen ({g.rerollPrice || "gratis"})</Button>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {g.offers.map((o, i) => <OfferCard key={`${g.wave}-${g.rerolls}-${i}`} o={o} i={i} g={g} send={send} />)}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <section>
          <h3 className="mb-2 font-bold">Deine Waffen ({g.weapons.length} von {MAX_WEAPONS})</h3>
          <div className="grid grid-cols-6 gap-2">
            {Array.from({ length: MAX_WEAPONS }, (_, i) => {
              const w = g.weapons[i];
              return w ? (
                <button key={i} type="button" onClick={() => setPicked(pick === i ? null : i)} aria-pressed={pick === i} aria-label={`${WEAPONS[w.id].name}, Stufe ${w.tier}`}
                  className={`relative grid aspect-square place-items-center rounded-control border-2 ${TIER_STYLE[w.tier - 1]} ${pick === i ? "bg-primary-soft" : "bg-surface-2"}`}>
                  <WeaponPicture id={w.id} tier={w.tier} className="h-auto max-h-10 max-w-full" />
                  <span className="absolute bottom-0 right-1 text-xs font-bold text-muted">{w.tier}</span>
                  {g.canMerge(i) && <span className="absolute -right-1 -top-1 size-3 rounded-full bg-primary" aria-hidden />}
                </button>
              ) : <div key={i} className="aspect-square rounded-control border-2 border-dashed border-line" />;
            })}
          </div>
          <div className="mt-2 flex min-h-12 flex-wrap items-center gap-2 text-sm text-muted">
            {pick === null ? <>Waffe antippen, um sie zu verschmelzen oder zu verkaufen. Zwei gleiche ergeben eine stärkere.</> : (
              <>
                <span className="grow">{WEAPONS[g.weapons[pick].id].name}, Stufe {g.weapons[pick].tier}: {weaponFacts(g.weapons[pick].id, g.weapons[pick].tier)}</span>
                <Button onClick={() => { send(Cmd.Merge + pick); setPicked(null); }} disabled={!g.canMerge(pick)}>Verschmelzen</Button>
                <Button onClick={() => { send(Cmd.Sell + pick); setPicked(null); }} disabled={g.weapons.length < 2}>Verkaufen (+{g.sellPrice(g.weapons[pick])})</Button>
              </>
            )}
          </div>
          {g.items.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-2">
              {g.items.map(({ id, count }) => {
                return <li key={id} title={ITEM_BY_ID.get(id)!.name} className="flex items-center gap-1 rounded-control bg-coin-soft px-2 py-1 text-sm text-coin"><ItemIcon id={id} size={16} /> {ITEM_BY_ID.get(id)!.name}{count > 1 && ` ×${count}`}</li>;
              })}
            </ul>
          )}
        </section>
        <section>
          <h3 className="mb-2 font-bold">Deine Werte</h3>
          <dl className="grid grid-cols-2 gap-x-5 gap-y-1 text-sm">
            {(Object.keys(STAT_INFO) as StatKey[]).map((k) => (
              <div key={k} className="flex justify-between gap-2"><dt className="text-muted">{STAT_INFO[k].label}</dt><dd className={`font-bold ${g.stats[k] < 0 ? "text-danger" : ""}`}>{g.stats[k]}{STAT_INFO[k].unit}</dd></div>
            ))}
          </dl>
        </section>
      </div>
      {next.room !== g.waveDef(g.wave).room && <p className="mt-5 text-center text-sm text-muted">Weiter geht es {ROOMS[next.room].where}. {ROOMS[next.room].hint}</p>}
      <Button primary onClick={() => send(Cmd.NextWave)} className="sticky bottom-3 mt-3 w-full text-lg shadow-card"><Play size={20} /> Welle {g.wave + 1} starten{next.boss && ` (${ENEMIES[next.boss].name})`}</Button>
    </Panel>
  );
}

interface EndProps { g: OmageddonEngine; progress: Progress; saving: Saving; retry: () => void; busy: boolean; error: string | null; again: () => void; toMenu: () => void; goOn: () => void; feedbackSent: boolean; onFeedback: () => void; runId: string; draft: FeedbackDraft; setDraft: Dispatch<SetStateAction<FeedbackDraft>> }

function EndScreen({ g, progress, saving, retry, busy, error, again, toMenu, goOn, feedbackSent, onFeedback, runId, draft, setDraft }: EndProps) {
  const result = saving.state === "done" ? saving.result : null;
  const fresh = UNLOCKS.filter((u) => result?.fresh.includes(u.id));
  const wait = busy || saving.state === "saving";
  const won = g.phase === "won";
  // Bestwert und Platz der Rangliste, die zu diesem Ende gehört
  const stand = result && (result.endless ?? result);
  // Die beiden Ziele, die am nächsten sind
  const next = UNLOCKS.filter((u) => !isDone(u, progress)).sort((x, y) => y.value(progress) / y.goal - x.value(progress) / x.goal).slice(0, 2);
  const facts: [string, string][] = [
    ["Erreichte Welle", g.endless ? String(g.wave) : `${g.wave} von ${WAVES.length}`], ["Besiegte Gegner", String(g.kills)], ["Gesammelte Münzen", String(g.coinsTotal)], ["Level", String(g.level)],
  ];
  return (
    <Panel title={g.endless ? `Endlos bis Welle ${g.wave}!` : won ? (g.bossBeaten ? "Geschafft! HELFI ist abgestürzt." : "Geschafft! HELFI gibt auf.") : `${HEROES[g.hero].name} braucht eine Pause.`} mood={won || g.endless ? "level" : "low"} hero={g.hero}>
      {g.endless && <p className="mb-3 text-muted">{won ? "Der Kuchen ist restlos aufgegessen. Mehr geht wirklich nicht." : "Der Kuchen ist auf, das Kaffeekränzchen ist satt. Dein Sieg über HELFI zählt natürlich weiter."}</p>}
      {won && !g.endless && <p className="mb-3 text-muted">Punkt drei sitzt das Kaffeekränzchen am Tisch. Es gibt Kaffee und natürlich Kuchen.</p>}
      <p className="text-5xl font-extrabold text-coin">{g.score.toLocaleString("de-DE")}</p>
      <div className="mb-4 min-h-6 text-muted" aria-live="polite">
        {saving.state === "saving" && <p>Punkte. Dein Lauf wird gewertet …</p>}
        {stand && <p>Punkte. {stand.newBest ? "Das ist dein neuer Bestwert!" : `Dein Bestwert: ${stand.best.toLocaleString("de-DE")}.`}{stand.place && ` Platz ${stand.place} in der ${g.endless ? "Endlos-Rangliste" : "Rangliste"}.`}</p>}
        {saving.state === "failed" && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-semibold text-danger">Nicht gewertet: {saving.error}</p>
            {saving.retry && <Button onClick={retry}><RefreshCw size={16} /> Nochmal senden</Button>}
          </div>
        )}
      </div>
      <dl className="mb-5 grid grid-cols-2 gap-3">
        {facts.map(([k, v]) => <div key={k} className="rounded-control bg-surface-2 p-3"><dt className="text-sm text-muted">{k}</dt><dd className="text-lg font-bold">{v}</dd></div>)}
      </dl>
      {won && !g.endless && (
        <section className="mb-5 rounded-card border-2 border-primary bg-primary-soft p-3">
          <h3 className="font-extrabold">{ENDLESS.name}: Endlos-Modus</h3>
          <p className="mb-3 text-sm text-muted">Spiel mit deiner Ausrüstung weiter, bis Schluss ist. Die Gegner kommen bunt gemischt und werden jede Welle stärker. Dein Sieg ist schon gewertet, fürs Weiterspielen gibt es eine eigene Rangliste.</p>
          <Button primary onClick={goOn} disabled={wait} className="w-full"><Play size={18} /> Weiter mit Welle {g.wave + 1}</Button>
        </section>
      )}
      {fresh.length > 0 && (
        <section className="mb-5 rounded-card border-2 border-coin bg-coin-soft p-3">
          <h3 className="mb-2 font-extrabold text-coin">Neu freigeschaltet!</h3>
          <ul className="flex flex-wrap gap-4">
            {fresh.map((u) => <li key={u.id} className="flex w-24 flex-col items-center gap-1 text-center text-sm font-bold"><UnlockPicture u={u} className="size-16" />{unlockName(u)}</li>)}
          </ul>
        </section>
      )}
      {result && next.length > 0 && (
        <section className="mb-5">
          <h3 className="mb-2 font-bold">Als Nächstes</h3>
          <ul className="grid gap-2">{next.map((u) => <UnlockRow key={u.id} u={u} p={progress} />)}</ul>
        </section>
      )}
      <FeedbackForm key={runId} runId={runId} wave={g.wave} won={!!g.win} sent={feedbackSent} onSent={onFeedback} draft={draft} setDraft={setDraft} />
      {error && <p role="alert" className="mb-3 text-sm font-semibold text-danger">{error}</p>}
      {/* Bleibt unten stehen: Weiterspielen geht immer, auch ohne Rückmeldung */}
      <div className="sticky bottom-0 -mx-4 -mb-4 flex gap-3 rounded-b-card border-t border-line bg-surface p-4 sm:-mx-6 sm:-mb-6 sm:px-6">
        <Button primary={!won || g.endless} onClick={again} disabled={wait} className="grow">Nochmal</Button>
        <Button onClick={toMenu} disabled={wait} className="grow">Figur und Waffe wählen</Button>
      </div>
    </Panel>
  );
}
