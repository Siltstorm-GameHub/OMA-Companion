"use client";
// ============================================
// OMAgeddon — Startbildschirm mit Figur, Startwaffe, Schwierigkeit, Wochenlauf und Sammlung
// ============================================
// Auf dem Handy bewusst knapp: Alles, was man vor dem Start wählt, soll ohne langes Scrollen erreichbar sein.

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarDays, Lock, Play, Trophy, X } from "lucide-react";
import { DANGERS, HERO_IDS, HEROES, MAX_DANGER, SCENARIO, WEAPON_IDS, WEAPONS, type HeroId, type WeaponId } from "@/lib/omageddon/data";
import { dangerTask, isDone, openDanger, UNLOCKS, type Progress } from "@/lib/omageddon/unlocks";
import type { SavedRun } from "@/lib/omageddon/saved-run";
import type { WeeklyRun } from "@/lib/omageddon/weekly";
import { BetaBadge } from "./BetaNotice";
import { heroIcon } from "./sprites";
import { Button, Panel, SAFE_SIDES, scoreFactor, statText, UnlockPicture, UnlockRow, weaponFacts } from "./ui";

interface Props {
  hero: HeroId; setHero: (h: HeroId) => void;
  weapon: WeaponId; setWeapon: (w: WeaponId) => void;
  danger: number; setDanger: (d: number) => void;
  weekly: WeeklyRun; weekBest: number;
  progress: Progress; best: number; busy: boolean; error: string | null; onStart: (weekly: boolean) => void;
  /** Unterbrochener Lauf, der sich fortsetzen lässt */
  saved: SavedRun | null; onResume: () => void;
}

export function StartScreen({ hero, setHero, weapon, setWeapon, danger, setDanger, weekly, weekBest, progress, best, busy, error, onStart, saved, onResume }: Props) {
  const [collection, setCollection] = useState(false);
  /** Angetippte gesperrte Kachel: zeigt die Aufgabe statt der Beschreibung */
  const [hint, setHint] = useState<string | null>(null);
  const [dangerHint, setDangerHint] = useState<number | null>(null);
  const lockOf = (id: string) => UNLOCKS.find((u) => u.id === id && !isDone(u, progress));
  const done = UNLOCKS.filter((u) => isDone(u, progress)).length;
  const open = openDanger(progress);
  const hintFor = (ids: readonly string[]) => (hint && ids.includes(hint) ? lockOf(hint) : undefined);

  const tile = (kind: "hero" | "weapon", id: string, name: string, active: boolean, pick: () => void) => {
    const lock = lockOf(id);
    return (
      <button
        key={id} type="button" aria-pressed={active} aria-label={lock ? `${name}, gesperrt: ${lock.task}` : name}
        onClick={() => { if (lock) setHint(id); else { setHint(null); pick(); } }}
        className={`relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-card border-2 p-1 transition sm:p-2 short:p-1 ${active ? "border-primary bg-primary-soft" : hint === id ? "border-line-strong bg-surface-2" : "border-line bg-surface hover:border-line-strong"}`}
      >
        <UnlockPicture u={{ id, kind }} locked={!!lock} className={kind === "hero" ? "h-14 w-full sm:h-20 short:h-10" : "h-11 w-full sm:h-12 short:h-10"} />
        <span className={`text-[0.7rem] font-bold leading-tight sm:text-sm short:text-[0.7rem] ${kind === "weapon" ? "hidden sm:block short:hidden" : ""} ${lock ? "text-muted" : ""}`}>{name}</span>
        {lock && <Lock size={13} className="absolute right-1 top-1 text-muted sm:right-2 sm:top-2" aria-hidden />}
      </button>
    );
  };
  const line = (ids: readonly string[], name: string, text: string) => {
    const lock = hintFor(ids);
    return <p className="mt-2 min-h-10 text-sm text-muted sm:min-h-5 short:mt-1 short:min-h-8 short:text-xs" aria-live="polite">{lock ? <><Lock size={13} className="mr-1 inline" />{lock.task} ({Math.min(lock.goal, lock.value(progress))} von {lock.goal})</> : <><b className="text-fg">{name}:</b> {text}</>}</p>;
  };
  const legend = "mb-1.5 w-full font-bold short:mb-1 short:text-sm";

  return (
    <div role="dialog" aria-modal="true" aria-label="OMAgeddon starten" className="absolute inset-0 scroll-pb-28 scroll-pt-6 overflow-y-auto px-4 pb-0 pt-2" style={{ ...SAFE_SIDES, paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}>
      <Link href="/games/omageddon" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted hover:text-fg"><ArrowLeft size={18} /> Zurück zur App</Link>
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 text-center short:grid short:max-w-5xl short:grid-cols-2 short:items-start short:gap-x-5 short:gap-y-2">
        <div className="flex items-center gap-4 sm:-mt-8 short:col-span-2 short:-mt-11 short:justify-self-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={heroIcon("normal", hero)} alt={HEROES[hero].name} className="h-20 w-auto sm:h-28 short:h-11" />
          <div className="flex flex-col items-start gap-1 sm:gap-2 short:flex-row short:items-center">
            <h1 className="text-3xl font-extrabold tracking-wide sm:text-5xl short:text-2xl">OMAgeddon</h1>
            <BetaBadge />
          </div>
        </div>
        {saved && (
          <section className="flex w-full max-w-2xl flex-wrap items-center gap-3 rounded-card border-2 border-primary bg-primary-soft p-3 text-left sm:p-4 short:col-span-2 short:max-w-none short:p-2">
            <div className="min-w-0 grow basis-52">
              <h2 className="font-extrabold">{saved.phase === "lost" ? "Lauf noch nicht gewertet" : saved.phase === "won" ? "Gewonnener Lauf" : "Angefangener Lauf"}</h2>
              <p className="text-sm text-muted">{saved.run.weekly && "Wochenlauf, "}{HEROES[saved.run.hero].name}, Stufe {saved.run.danger}, Welle {saved.wave}. Beginnst du einen neuen Lauf, geht es mit diesem nicht mehr weiter.</p>
            </div>
            <Button primary padDefault onClick={onResume} disabled={busy} className="grow sm:grow-0"><Play size={16} /> {saved.phase === "lost" || saved.phase === "won" ? "Zum Ergebnis" : "Weiterspielen"}</Button>
          </section>
        )}
        <fieldset className="w-full max-w-2xl">
          <legend className={legend}>Figur</legend>
          <div className="grid grid-cols-5 gap-1.5 sm:gap-3">{HERO_IDS.map((id) => tile("hero", id, HEROES[id].name, hero === id, () => setHero(id)))}</div>
          {line(HERO_IDS, HEROES[hero].name, [HEROES[hero].text, HEROES[hero].trait, statText(HEROES[hero].stats)].filter(Boolean).join(" "))}
        </fieldset>
        <fieldset className="w-full">
          <legend className={legend}>Startwaffe</legend>
          <div className="grid grid-cols-6 gap-1.5 sm:gap-3">{WEAPON_IDS.map((id) => tile("weapon", id, WEAPONS[id].name, weapon === id, () => setWeapon(id)))}</div>
          {line(WEAPON_IDS, WEAPONS[weapon].name, `${WEAPONS[weapon].text} ${weaponFacts(weapon, 1)}.`)}
        </fieldset>
        <fieldset className="w-full max-w-2xl">
          <legend className={legend}>Schwierigkeit</legend>
          <div className="grid grid-cols-5 gap-1.5 sm:gap-3">
            {DANGERS.map((d, i) => {
              const n = i + 1, locked = n > open, active = danger === n;
              return (
                <button key={n} type="button" aria-pressed={active} aria-label={`Stufe ${n}: ${d.name}${locked ? `, gesperrt: ${dangerTask(n)}` : ""}`}
                  onClick={() => { if (locked) setDangerHint(n); else { setDangerHint(null); setDanger(n); } }}
                  className={`relative min-h-12 rounded-card short:min-h-11 border-2 p-1 transition ${active ? "border-coin bg-coin-soft" : "border-line bg-surface hover:border-line-strong"} ${locked ? "text-muted" : ""}`}>
                  <span className="block text-xl font-extrabold">{n}</span>
                  <span className="hidden text-xs font-semibold sm:block short:hidden">{d.name}</span>
                  {locked && <Lock size={13} className="absolute right-1 top-1 text-muted sm:right-2 sm:top-2" aria-hidden />}
                </button>
              );
            })}
          </div>
          <p className="mt-2 min-h-10 text-sm text-muted short:mt-1 short:min-h-8 short:text-xs" aria-live="polite">
            {dangerHint ? <><Lock size={13} className="mr-1 inline" />{dangerTask(dangerHint)}</> : <><b className="text-fg">{DANGERS[danger - 1].name}:</b> {DANGERS[danger - 1].text} Punkte {scoreFactor(danger)}.{danger === open && open < MAX_DANGER && " Ein Sieg schaltet die nächste Stufe frei."}</>}
          </p>
        </fieldset>
        <section className="flex w-full max-w-2xl flex-wrap items-center gap-3 rounded-card border border-line bg-surface p-3 text-left sm:p-4 short:gap-2 short:p-2">
          <CalendarDays className="shrink-0 text-primary short:hidden" aria-hidden />
          <div className="min-w-0 grow basis-52">
            <h2 className="font-extrabold">Wochenlauf</h2>
            <p className="text-sm text-muted short:text-xs">Diese Woche spielen alle {HEROES[weekly.hero].name} mit {WEAPONS[weekly.weapon].name} auf Stufe {weekly.danger}, mit denselben Wellen und eigener Rangliste.{weekBest > 0 && ` Dein Bestwert: ${weekBest.toLocaleString("de-DE")}.`}</p>
          </div>
          <Button onClick={() => onStart(true)} disabled={busy} className="grow sm:grow-0"><Play size={16} /> Wochenlauf</Button>
        </section>
        <section className="w-full max-w-2xl text-sm text-muted short:col-span-2 short:justify-self-center">
          <h2 className="font-extrabold text-fg">{SCENARIO.name}</h2>
          <p className="mt-1">{SCENARIO.story}</p>
          <p className="mt-3">
            Die Waffen zielen und schießen von selbst. <span className="pointer-coarse:hidden">Laufen mit WASD, Pfeiltasten oder Controller. Pause mit P, Esc oder Start.</span>
            <span className="hidden pointer-coarse:inline">Finger auflegen und ziehen, um zu laufen.</span>
            {best > 0 && <> Dein Bestwert: <b className="text-fg">{best.toLocaleString("de-DE")}</b></>}
          </p>
        </section>
        <div className="sticky bottom-0 z-10 -mx-4 w-[calc(100%+2rem)] border-t border-line bg-canvas/95 px-4 py-3 short:col-span-2 short:py-2" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
          {error && <p role="alert" className="mb-2 text-sm font-semibold text-danger">{error}</p>}
          <div className="mx-auto flex max-w-xl gap-3">
            <Button primary={!saved} padDefault={!saved} onClick={() => onStart(false)} disabled={busy} className="grow text-lg"><Play size={20} /> {busy ? "Startet …" : "Los geht’s"}</Button>
            <Button onClick={() => setCollection(true)} label={`Sammlung, ${done} von ${UNLOCKS.length} freigeschaltet`}><Trophy size={18} /> <span className="hidden sm:inline">Sammlung</span> {done}/{UNLOCKS.length}</Button>
          </div>
        </div>
      </div>
      {collection && (
        <div className="fixed inset-0 z-20">
          <Panel title={`Sammlung: ${done} von ${UNLOCKS.length}`} mood="level" hero={hero} wide>
            <p className="mb-4 text-sm text-muted">Freischaltungen bringen Abwechslung, aber keine besseren Werte: Am Ende zählt, wie du spielst.</p>
            <ul className="grid gap-3 md:grid-cols-2">{UNLOCKS.map((u) => <UnlockRow key={u.id} u={u} p={progress} />)}</ul>
            <Button padDefault padBack onClick={() => setCollection(false)} className="sticky bottom-3 mt-5 w-full shadow-card"><X size={18} /> Schließen</Button>
          </Panel>
        </div>
      )}
    </div>
  );
}
