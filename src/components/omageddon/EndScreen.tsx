"use client";
// ============================================
// OMAgeddon — Endbildschirm: Wertung, Auswertung, Freischaltungen, wie es weitergeht
// ============================================

import type { Dispatch, SetStateAction } from "react";
import { Play, RefreshCw } from "lucide-react";
import { DANGERS, dangerText, ENDLESS, ENEMIES, HEROES, ITEM_BY_ID, SCENARIOS, WEAPONS, type WeaponId } from "@/lib/omageddon/data";
import type { DamageSource, OmageddonEngine } from "@/lib/omageddon/engine";
import type { FeedbackDraft } from "@/lib/omageddon/feedback-shared";
import type { FinishedRun } from "@/lib/omageddon/service";
import { nextUnlocks, unlockName, UNLOCKS, type Progress } from "@/lib/omageddon/unlocks";
import { AllyRestart } from "./AllyRestart";
import { FeedbackForm } from "./FeedbackForm";
import { Button, Panel, scoreFactor, UnlockPicture, UnlockRow } from "./ui";

/** Stand der Wertung nach einem Lauf */
export type Saving = { state: "saving" } | { state: "done"; result: FinishedRun } | { state: "failed"; error: string; retry: boolean };

interface EndProps {
  g: OmageddonEngine; weekly: boolean; tester: boolean; progress: Progress; saving: Saving; retry: () => void; busy: boolean; error: string | null;
  /** Neuer Lauf, auf Wunsch auf einer anderen Stufe */
  again: (danger?: number) => void; toMenu: () => void; goOn: () => void;
  feedbackSent: boolean; onFeedback: () => void; runId: string; draft: FeedbackDraft; setDraft: Dispatch<SetStateAction<FeedbackDraft>>;
}

const sourceName = (s: DamageSource): string =>
  s === "turret" ? "Heinz’ Geschütze" : s === "ram" ? "Rosis Rammstoß" : s === "geschenk" ? "Explodierte Geschenke" : s in WEAPONS ? WEAPONS[s as WeaponId].name : ITEM_BY_ID.get(s)!.name;

/** Welche Waffe wie viel beigetragen hat */
function DamageList({ g }: { g: OmageddonEngine }) {
  const rows = (Object.entries(g.dealt) as [DamageSource, number][]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return null;
  const total = rows.reduce((s, [, v]) => s + v, 0);
  return (
    <section className="mb-5">
      <h3 className="mb-2 font-bold">Dein Schaden</h3>
      <ul className="space-y-1.5 text-sm">
        {rows.slice(0, 6).map(([s, v]) => (
          <li key={s}>
            <div className="flex justify-between gap-2"><span>{sourceName(s)}</span><span className="tabular-nums text-muted">{v.toLocaleString("de-DE")} ({Math.round((v / total) * 100)} %)</span></div>
            <div className="mt-0.5 h-2 overflow-hidden rounded-full bg-canvas"><div className="h-full rounded-full bg-primary" style={{ width: `${(v / rows[0][1]) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function EndScreen({ g, weekly, tester, progress, saving, retry, busy, error, again, toMenu, goOn, feedbackSent, onFeedback, runId, draft, setDraft }: EndProps) {
  const result = saving.state === "done" ? saving.result : null;
  const fresh = UNLOCKS.filter((u) => result?.fresh.includes(u.id));
  const wait = busy || saving.state === "saving";
  const won = g.phase === "won";
  const { end } = g.scenario;
  // Bestwert und Platz der Rangliste, die zu diesem Ende gehört
  const stand = result && (result.week ?? result.endless ?? result);
  const list = weekly ? "Wochen-Rangliste" : g.endless ? "Endlos-Rangliste" : "Rangliste";
  const harder = result?.newDanger ?? null;
  const canGoOn = won && !g.endless && !weekly;
  // Die beiden Ziele, die am nächsten sind
  const next = nextUnlocks(progress, 2, tester);
  const facts: [string, string][] = [
    ["Erreichte Welle", g.endless ? String(g.wave) : `${g.wave} von ${g.scenario.waves.length}`], ["Schwierigkeit", `Stufe ${g.danger} (${scoreFactor(g.danger)})`],
    ["Besiegte Gegner", String(g.kills)], ["Gesammelte Münzen", String(g.coinsTotal)],
  ];
  return (
    <Panel title={g.endless ? `Endlos bis Welle ${g.wave}!` : won ? (g.bossBeaten ? end.beaten : end.survived) : `${HEROES[g.hero].name} braucht eine Pause.`} mood={won || g.endless ? "level" : "low"} hero={g.hero}>
      {g.endless && <p className="mb-3 text-muted">{won ? "Der Kuchen ist restlos aufgegessen. Mehr geht wirklich nicht." : end.endless}</p>}
      {won && !g.endless && <p className="mb-3 text-muted">{end.won}</p>}
      {!won && g.hitBy && <p className="mb-3 text-muted">Den letzten Treffer hatte: <b className="text-fg">{ENEMIES[g.hitBy].name}</b>.</p>}
      {won && !g.endless && g.scenarioId === "haus" && <AllyRestart />}
      <p className="text-5xl font-extrabold text-coin">{g.score.toLocaleString("de-DE")}</p>
      <div className="mb-4 min-h-6 text-muted" aria-live="polite">
        {saving.state === "saving" && <p>Punkte. Dein Lauf wird gewertet …</p>}
        {stand && <p>Punkte. {stand.newBest ? "Das ist dein neuer Bestwert!" : `Dein Bestwert: ${stand.best.toLocaleString("de-DE")}.`}{stand.place && ` Platz ${stand.place} in der ${list}.`}</p>}
        {saving.state === "failed" && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-semibold text-danger">Nicht gewertet: {saving.error}</p>
            {saving.retry && <Button onClick={retry}><RefreshCw size={16} /> Nochmal senden</Button>}
          </div>
        )}
      </div>
      {harder && (
        <section className="mb-5 rounded-card border-2 border-coin bg-coin-soft p-3">
          <h3 className="font-extrabold text-coin">Stufe {harder} freigeschaltet: {DANGERS[harder - 1].name}</h3>
          <p className="mb-3 text-sm text-muted">{dangerText(harder, g.scenarioId)} Punkte {scoreFactor(harder)}.</p>
          {!weekly && <Button onClick={() => again(harder)} disabled={wait} className="w-full"><Play size={18} /> Stufe {harder} spielen</Button>}
        </section>
      )}
      {result?.newScenario && (
        <section className="mb-5 rounded-card border-2 border-coin bg-coin-soft p-3">
          <h3 className="font-extrabold text-coin">Neues Szenario freigeschaltet: {SCENARIOS[result.newScenario].name}</h3>
          <p className="text-sm text-muted">{SCENARIOS[result.newScenario].story} Du findest es unter „Zur Auswahl“ bei „Wechseln“.</p>
        </section>
      )}
      {canGoOn && (
        <section className="mb-5 rounded-card border-2 border-primary bg-primary-soft p-3">
          <h3 className="font-extrabold">{ENDLESS.name}: Endlos-Modus</h3>
          <p className="mb-3 text-sm text-muted">Spiel mit deiner Ausrüstung weiter, bis Schluss ist. Die Gegner kommen bunt gemischt und werden jede Welle stärker. Dein Sieg ist schon gewertet, fürs Weiterspielen gibt es eine eigene Rangliste.</p>
          <Button primary padDefault onClick={goOn} disabled={wait} className="w-full"><Play size={18} /> Weiter mit Welle {g.wave + 1}</Button>
        </section>
      )}
      <dl className="mb-5 grid grid-cols-2 gap-3">
        {facts.map(([k, v]) => <div key={k} className="rounded-control bg-surface-2 p-3"><dt className="text-sm text-muted">{k}</dt><dd className="text-lg font-bold">{v}</dd></div>)}
      </dl>
      <DamageList g={g} />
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
        <Button primary={!canGoOn} padDefault={!canGoOn} onClick={() => again()} disabled={wait} className="grow">Nochmal</Button>
        <Button onClick={toMenu} disabled={wait} className="grow">Zur Auswahl</Button>
      </div>
    </Panel>
  );
}
