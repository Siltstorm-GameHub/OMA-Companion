"use client";
// ============================================
// OMAgeddon — Startbildschirm mit Figur, Startwaffe und Sammlung
// ============================================

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Lock, Play, Trophy, X } from "lucide-react";
import { HERO_IDS, HEROES, SCENARIO, WAVES, WEAPON_IDS, WEAPONS, type HeroId, type WeaponId } from "@/lib/omageddon/data";
import { isDone, UNLOCKS, type Progress } from "@/lib/omageddon/unlocks";
import { BetaBadge } from "./BetaNotice";
import { heroIcon } from "./sprites";
import { Button, Panel, statText, UnlockPicture, UnlockRow, weaponFacts } from "./ui";

interface Props {
  hero: HeroId; setHero: (h: HeroId) => void;
  weapon: WeaponId; setWeapon: (w: WeaponId) => void;
  progress: Progress; best: number; busy: boolean; error: string | null; onStart: () => void;
}

export function StartScreen({ hero, setHero, weapon, setWeapon, progress, best, busy, error, onStart }: Props) {
  const [collection, setCollection] = useState(false);
  /** Angetippte gesperrte Kachel: zeigt die Aufgabe statt der Beschreibung */
  const [hint, setHint] = useState<string | null>(null);
  const lockOf = (id: string) => UNLOCKS.find((u) => u.id === id && !isDone(u, progress));
  const done = UNLOCKS.filter((u) => isDone(u, progress)).length;
  const hintFor = (ids: readonly string[]) => (hint && ids.includes(hint) ? lockOf(hint) : undefined);

  const tile = (kind: "hero" | "weapon", id: string, name: string, active: boolean, pick: () => void) => {
    const lock = lockOf(id);
    return (
      <button
        key={id} type="button" aria-pressed={active} aria-label={lock ? `${name}, gesperrt: ${lock.task}` : name}
        onClick={() => { if (lock) setHint(id); else { setHint(null); pick(); } }}
        className={`relative flex flex-col items-center gap-1 rounded-card border-2 p-2 transition ${active ? "border-primary bg-primary-soft" : hint === id ? "border-line-strong bg-surface-2" : "border-line bg-surface hover:border-line-strong"}`}
      >
        <UnlockPicture u={{ id, kind }} locked={!!lock} className={kind === "hero" ? "h-20 w-full" : "h-12 w-full"} />
        <span className={`text-xs font-bold leading-tight sm:text-sm ${lock ? "text-muted" : ""}`}>{name}</span>
        {lock && <Lock size={14} className="absolute right-2 top-2 text-muted" aria-hidden />}
      </button>
    );
  };
  const line = (ids: readonly string[], text: string) => {
    const lock = hintFor(ids);
    return <p className="mt-2 min-h-10 text-sm text-muted" aria-live="polite">{lock ? <><Lock size={13} className="mr-1 inline" />{lock.task} ({Math.min(lock.goal, lock.value(progress))} von {lock.goal})</> : text}</p>;
  };

  return (
    <div className="absolute inset-0 overflow-y-auto p-4" style={{ paddingTop: "max(1rem, env(safe-area-inset-top))" }}>
      <Link href="/games/omageddon" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted hover:text-fg"><ArrowLeft size={18} /> Zurück zur App</Link>
      <div className="mx-auto flex max-w-3xl flex-col items-center justify-center gap-5 pb-4 sm:min-h-[calc(100%-3rem)] text-center">
        <div className="flex flex-col items-center gap-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={heroIcon("normal", hero)} alt={HEROES[hero].name} className="h-36 w-auto sm:h-52" />
          <h1 className="text-4xl font-extrabold tracking-wide sm:text-6xl">OMAgeddon</h1>
          <BetaBadge className="my-1" />
          <p className="max-w-lg text-sm text-muted">Noch nicht fertig: Vieles kann sich ändern, auch Rangliste und Freischaltungen. {WAVES.length} Wellen, die Waffen zielen und schießen von selbst.</p>
        </div>
        <section className="w-full max-w-2xl rounded-card border border-line bg-surface p-4">
          <h2 className="font-extrabold">{SCENARIO.name}</h2>
          <p className="mt-1 text-sm text-muted">{SCENARIO.story}</p>
        </section>
        <fieldset className="w-full max-w-2xl">
          <legend className="mb-2 w-full font-bold">Figur</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 sm:gap-3">{HERO_IDS.map((id) => tile("hero", id, HEROES[id].name, hero === id, () => setHero(id)))}</div>
          {line(HERO_IDS, [HEROES[hero].text, HEROES[hero].trait, statText(HEROES[hero].stats)].filter(Boolean).join(" "))}
        </fieldset>
        <fieldset className="w-full">
          <legend className="mb-2 w-full font-bold">Startwaffe</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">{WEAPON_IDS.map((id) => tile("weapon", id, WEAPONS[id].name, weapon === id, () => setWeapon(id)))}</div>
          {line(WEAPON_IDS, `${WEAPONS[weapon].text} ${weaponFacts(weapon, 1)}.`)}
        </fieldset>
        <div className="sticky bottom-0 z-10 flex w-full flex-wrap justify-center gap-3 bg-canvas/90 py-3">
          <Button primary onClick={onStart} disabled={busy} className="px-10 text-lg"><Play size={20} /> {busy ? "Startet …" : "Los geht’s"}</Button>
          <Button onClick={() => setCollection(true)}><Trophy size={18} /> Sammlung ({done} von {UNLOCKS.length})</Button>
        </div>
        {error && <p role="alert" className="text-sm font-semibold text-danger">{error}</p>}
        <p className="text-sm text-muted">
          <span className="pointer-coarse:hidden">Laufen mit WASD, Pfeiltasten oder Gamepad. Pause mit P oder Esc.</span>
          <span className="hidden pointer-coarse:inline">Finger auflegen und ziehen, um zu laufen.</span>
          {best > 0 && <> Dein Bestwert: <b className="text-fg">{best.toLocaleString("de-DE")}</b></>}
        </p>
      </div>
      {collection && (
        <div className="fixed inset-0">
          <Panel title={`Sammlung: ${done} von ${UNLOCKS.length}`} mood="level" hero={hero} wide>
            <p className="mb-4 text-sm text-muted">Freischaltungen bringen Abwechslung, aber keine besseren Werte: Am Ende zählt, wie du spielst.</p>
            <ul className="grid gap-3 md:grid-cols-2">{UNLOCKS.map((u) => <UnlockRow key={u.id} u={u} p={progress} />)}</ul>
            <Button onClick={() => setCollection(false)} className="sticky bottom-3 mt-5 w-full shadow-card"><X size={18} /> Schließen</Button>
          </Panel>
        </div>
      )}
    </div>
  );
}
