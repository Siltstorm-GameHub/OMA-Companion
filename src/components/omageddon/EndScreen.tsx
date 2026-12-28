"use client";
// ============================================
// OMAgeddon — Endbildschirm: Wertung, Auswertung, Freischaltungen, wie es weitergeht
// ============================================

import { useState, type Dispatch, type SetStateAction } from "react";
import { BookUser, ChevronDown, Coins, Play, RefreshCw } from "lucide-react";
import { veil } from "@/lib/omageddon/ally-stage";
import { codex } from "@/lib/omageddon/codex";
import { DANGERS, dangerText, ENEMIES, heroSubject, ITEM_BY_ID, SCENARIOS, WEAPONS, type ScenarioId, type WeaponId } from "@/lib/omageddon/data";
import { OMAGEDDON_WEEKLY_COINS } from "@/lib/reward-rules";
import type { DamageSource, OmageddonEngine } from "@/lib/omageddon/engine";
import type { FeedbackDraft } from "@/lib/omageddon/feedback-shared";
import type { FinishedRun } from "@/lib/omageddon/service";
import { nextUnlocks, unlockName, UNLOCKS, type Progress } from "@/lib/omageddon/unlocks";
import { AllyRestart } from "./AllyRestart";
import { Codex, CodexPicture } from "./Codex";
import { FeedbackForm } from "./FeedbackForm";
import { Button, PAD, Panel, scoreFactor, UnlockPicture, UnlockRow, useAllyStage, useHeroTexts } from "./ui";

/** Stand der Wertung nach einem Lauf */
export type Saving = { state: "saving" } | /** Probelauf aus dem Workshop: bleibt im Browser */ { state: "trial" } | { state: "done"; result: FinishedRun } | { state: "failed"; error: string; retry: boolean };

interface EndProps {
  userId: string; g: OmageddonEngine; weekly: boolean; tester: boolean; progress: Progress; saving: Saving; retry: () => void; busy: boolean; error: string | null;
  /** Neuer Lauf, auf Wunsch auf einer anderen Stufe */
  again: (danger?: number) => void; toMenu: () => void;
  /** Zur Auswahl mit dieser Kampagne */
  openScenario: (id: ScenarioId) => void;
  /** Die Szene nach dem Sieg war gerade zu sehen */
  told: boolean;
  feedbackSent: boolean; onFeedback: () => void; runId: string; draft: FeedbackDraft; setDraft: Dispatch<SetStateAction<FeedbackDraft>>;
}

const sourceName = (s: DamageSource): string =>
  s === "turret" ? "Kleinholz’ Geschütze" : s === "ram" ? "Rosis Rammstoß" : s === "geschenk" ? "Explodierte Geschenke" : s in WEAPONS ? WEAPONS[s as WeaponId].name : ITEM_BY_ID.get(s)!.name;

/** Welche Waffe wie viel beigetragen hat */
function DamageList({ g }: { g: OmageddonEngine }) {
  const [open, setOpen] = useState(false);
  const rows = (Object.entries(g.dealt) as [DamageSource, number][]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return null;
  const total = rows.reduce((s, [, v]) => s + v, 0);
  return (
    <section className="mb-5 rounded-card border border-line-strong bg-surface-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left font-bold"><span>Dein Schaden <span className="font-normal text-muted">vor allem {sourceName(rows[0][0])}</span></span><ChevronDown size={18} className={`shrink-0 ${open ? "rotate-180" : ""}`} aria-hidden /></button>
      {open && <ul className="space-y-1.5 px-3 pb-3 text-sm">
        {rows.slice(0, 6).map(([s, v]) => (
          <li key={s}>
            <div className="flex justify-between gap-2"><span>{sourceName(s)}</span><span className="tabular-nums text-muted">{v.toLocaleString("de-DE")} ({Math.round((v / total) * 100)} %)</span></div>
            <div className="mt-0.5 h-2 overflow-hidden rounded-full bg-canvas"><div className="h-full rounded-full bg-primary" style={{ width: `${(v / rows[0][1]) * 100}%` }} /></div>
          </li>
        ))}
      </ul>}
    </section>
  );
}

export function EndScreen({ userId, g, weekly, tester, progress, saving, retry, busy, error, again, toMenu, openScenario, told, feedbackSent, onFeedback, runId, draft, setDraft }: EndProps) {
  const result = saving.state === "done" ? saving.result : null;
  const fresh = UNLOCKS.filter((u) => result?.fresh.includes(u.id));
  const stage = useAllyStage(), texts = useHeroTexts(), [reading, setReading] = useState(false);
  const learned = result?.codex.length ? codex(progress, stage, texts).filter((e) => result.codex.includes(e.key)) : [];
  const wait = busy || saving.state === "saving";
  const won = g.phase === "won";
  const { end } = g.scenario;
  const harder = result?.newDanger ?? null;
  const month = result?.endless?.month, coins = result?.week?.coins ?? 0;
  // Die beiden Ziele, die am nächsten sind
  const next = g.custom ? [] : nextUnlocks(progress, 2, tester);
  const facts: [string, string][] = [
    ["Erreichte Welle", g.endless ? String(g.wave) : `${g.wave} von ${g.scenario.waves.length}`], g.endless ? ["Erreichtes Level", String(g.level)] : ["Schwierigkeit", `Stufe ${g.danger} (${scoreFactor(g.danger)})`],
    ["Besiegte Gegner", String(g.kills)], ["Gesammelte Münzen", String(g.coinsTotal)],
    ...(g.bossesBeaten > 0 ? [["Besiegte Endgegner", `${g.bossesBeaten} (+${(g.bossesBeaten * g.bossPoints).toLocaleString("de-DE")} Punkte)`] as [string, string]] : []),
  ];
  return (
    <Panel title={g.endless ? `Endlos bis Welle ${g.wave}!` : won ? (g.bossBeaten ? end.beaten : end.survived) : `${heroSubject(g.hero)} braucht eine Pause.`} mood={won || g.endless ? "level" : "low"} hero={g.hero}>
      {g.endless && <p className="mb-3 text-muted">Dann war der Kuchen alle. Morgen erzählt Oma weiter.</p>}
      {won && !g.endless && <p className="mb-3 text-muted">{end.won}</p>}
      {!won && g.hitBy && <p className="mb-3 text-muted">Den letzten Treffer hatte: <b className="text-fg">{veil(ENEMIES[g.hitBy].name, stage)}</b>.</p>}
      {won && !g.endless && !g.custom && g.scenarioId === "haus" && !told && <AllyRestart />}
      <p className="text-5xl font-extrabold text-coin">{g.score.toLocaleString("de-DE")}</p>
      <div className="mb-4 min-h-6 text-muted" aria-live="polite">
        {saving.state === "saving" && <p>Punkte. Dein Lauf wird gewertet …</p>}
        {saving.state === "trial" && <p>Punkte. Das war ein Probelauf, er wird nicht gewertet.</p>}
        {result && <p>Punkte. {result.newBest ? "Das ist dein neuer Bestwert!" : `Dein Bestwert: ${result.best.toLocaleString("de-DE")}.`}</p>}
        {month?.place && <p>{result?.endless?.newMonthBest ? "Damit stehst du" : `Mit ${month.best.toLocaleString("de-DE")} Punkten stehst du`} in der Monats-Rangliste auf <b className="text-fg">Platz {month.place}</b>.</p>}
        {saving.state === "failed" && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-semibold text-danger">Nicht gewertet: {saving.error}</p>
            {saving.retry && <Button onClick={retry}><RefreshCw size={16} /> Nochmal senden</Button>}
          </div>
        )}
      </div>
      {fresh.length > 0 && (
        <section className="mb-5 rounded-card border-2 border-coin bg-coin-soft p-3">
          <h3 className="mb-2 font-extrabold text-coin">Neu freigeschaltet!</h3>
          <ul className="flex flex-wrap gap-4">
            {fresh.map((u) => <li key={u.id} className="flex w-24 flex-col items-center gap-1 text-center text-sm font-bold"><UnlockPicture u={u} className="size-16" />{unlockName(u)}</li>)}
          </ul>
        </section>
      )}
      {weekly && result && (
        <section className={`mb-5 rounded-card border-2 p-3 ${coins > 0 ? "border-coin bg-coin-soft" : "border-line bg-surface-2"}`}>
          <h3 className={`flex items-center gap-2 font-extrabold ${coins > 0 ? "text-coin" : ""}`}><Coins size={18} aria-hidden /> {coins > 0 ? `Wochenlauf gewonnen: +${coins} Münzen` : result.week?.won ? "Diese Woche schon gewonnen" : `${OMAGEDDON_WEEKLY_COINS} Münzen warten noch`}</h3>
          <p className="text-sm text-muted">{coins > 0 ? "Sie sind schon auf deinem Konto. Ab Montag wartet der nächste Wochenlauf." : result.week?.won ? "Deine Münzen hast du schon bekommen. Ab Montag gibt es einen neuen Wochenlauf." : "Überstehe alle Wellen des Wochenlaufs. Bis Sonntag darfst du es so oft versuchen, wie du willst."}</p>
        </section>
      )}
      {result?.goals.map((x) => (
        <section key={x.id} className={`mb-5 rounded-card border-2 p-3 ${x.reached ? "border-coin bg-coin-soft" : "border-line bg-surface-2"}`}>
          <h3 className={`font-extrabold ${x.reached ? "text-coin" : ""}`}>{x.reached ? `Gemeinsam geschafft: ${x.title}` : `Community-Ziel: ${x.title}`}</h3>
          <p className="text-sm text-muted">Dein Lauf zählt mit: <b className="text-fg">+{x.added.toLocaleString("de-DE")}</b>. Zusammen habt ihr {x.total.toLocaleString("de-DE")} von {x.target.toLocaleString("de-DE")} geschafft ({x.unit}).{x.reached && ` Freigeschaltet: ${x.unlocks.join(", ")}.`}</p>
        </section>
      ))}
      {harder && (
        <section className="mb-5 rounded-card border-2 border-coin bg-coin-soft p-3">
          <h3 className="font-extrabold text-coin">Stufe {harder} freigeschaltet: {DANGERS[harder - 1].name}</h3>
          <p className="mb-3 text-sm text-muted">{dangerText(harder, g.scenario)} Punkte {scoreFactor(harder)}.</p>
          {!weekly && <Button onClick={() => again(harder)} disabled={wait} className="w-full"><Play size={18} /> Stufe {harder} spielen</Button>}
        </section>
      )}
      {result?.newScenario && (
        <section className="mb-5 rounded-card border-2 border-coin bg-coin-soft p-3">
          <h3 className="font-extrabold text-coin">Neue Kampagne freigeschaltet: {SCENARIOS[result.newScenario].name}</h3>
          <p className="mb-3 text-sm text-muted">{SCENARIOS[result.newScenario].story}</p>
          <Button onClick={() => openScenario(result.newScenario!)} disabled={wait} className="w-full"><Play size={18} /> Geschichte weiterspielen</Button>
        </section>
      )}
      {result?.newModes && (
        <section className="mb-5 rounded-card border-2 border-coin bg-coin-soft p-3">
          <h3 className="font-extrabold text-coin">Endlos-Modus und Wochenlauf freigeschaltet</h3>
          <p className="mb-3 text-sm text-muted">Im Endlos-Modus kämpfst du um die Rangliste. Gewinnst du den Wochenlauf, bekommst du {OMAGEDDON_WEEKLY_COINS} Münzen, einmal pro Woche.</p>
          <Button onClick={toMenu} disabled={wait} className="w-full"><Play size={18} /> Zur Auswahl</Button>
        </section>
      )}
      <dl className="mb-5 grid grid-cols-2 gap-3">
        {facts.map(([k, v]) => <div key={k} className="rounded-control bg-surface-2 p-3"><dt className="text-sm text-muted">{k}</dt><dd className="text-lg font-bold">{v}</dd></div>)}
      </dl>
      <DamageList g={g} />
      {learned.length > 0 && (
        <section className="mb-5 rounded-card border border-line-strong bg-surface-2 p-3">
          <h3 className="mb-2 font-extrabold">Neu im Kodex</h3>
          <ul className="flex flex-wrap gap-3">
            {learned.slice(0, 5).map((e) => <li key={e.key} className="flex w-20 flex-col items-center gap-1 text-center text-xs font-bold [overflow-wrap:anywhere]"><CodexPicture e={e} className="size-12" />{e.name}</li>)}
          </ul>
          <Button onClick={() => setReading(true)} className="mt-3 w-full"><BookUser size={18} /> Im Kodex nachlesen{learned.length > 5 && ` (${learned.length} neue)`}</Button>
        </section>
      )}
      {result && next.length > 0 && (
        <section className="mb-5">
          <h3 className="mb-2 font-bold">Als Nächstes</h3>
          <ul className="grid gap-2">{next.map((u) => <UnlockRow key={u.id} u={u} p={progress} />)}</ul>
        </section>
      )}
      {saving.state !== "trial" && <FeedbackForm key={runId} runId={runId} wave={g.wave} won={g.win} sent={feedbackSent} onSent={onFeedback} draft={draft} setDraft={setDraft} />}
      {reading && <div className="fixed inset-0 z-20"><Codex userId={userId} progress={progress} hero={g.hero} fromRun={result?.codex} onClose={() => setReading(false)} /></div>}
      {error && <p role="alert" className="mb-3 text-sm font-semibold text-danger">{error}</p>}
      {/* Bleibt unten stehen: Weiterspielen geht immer, auch ohne Rückmeldung */}
      <div className="sticky bottom-0 -mx-4 -mb-4 flex gap-3 rounded-b-card border-t border-line bg-surface p-4 sm:-mx-6 sm:-mb-6 sm:px-6">
        <Button primary padDefault padKey={PAD.X} onClick={() => again()} disabled={wait} className="grow">Nochmal</Button>
        <Button padKey={PAD.Y} onClick={toMenu} disabled={wait} className="grow">Zur Auswahl</Button>
      </div>
    </Panel>
  );
}
