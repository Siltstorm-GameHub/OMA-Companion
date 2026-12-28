"use client";
// ============================================
// OMAgeddon — Sammlung: was als Nächstes kommt und was schon frei ist
// ============================================

import { useRef } from "react";
import { Pin, X } from "lucide-react";
import { type HeroId } from "@/lib/omageddon/data";
import { isDone, nextUnlocks, shownUnlocks, unlockName, type Progress, type Unlock } from "@/lib/omageddon/unlocks";
import { heroIcon } from "./sprites";
import { Button, SAFE_SIDES, UnlockPicture, UnlockRow } from "./ui";

const ORDER = { hero: 0, weapon: 1, item: 2 };
const WHAT = { hero: "als Figur nehmen", weapon: "als Startwaffe nehmen", item: "im Kodex nachlesen" };

interface Props {
  progress: Progress; tester: boolean; hero: HeroId;
  /** Gerade ausgewählte Figur und Startwaffe */
  chosen: string[];
  goal: string | null; setGoal: (id: string | null) => void;
  /** Freigeschaltetes angetippt */
  onPick: (u: Unlock) => void; onClose: () => void;
}

export function Collection({ progress, tester, hero, chosen, goal, setGoal, onPick, onClose }: Props) {
  const all = shownUnlocks(tester), done = all.filter((u) => isDone(u, progress)).sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);
  const next = nextUnlocks(progress, all.length, tester, goal);
  const body = useRef<HTMLDivElement>(null);
  /** Das Ziel rückt an die erste Stelle, die Liste geht mit */
  const pin = (id: string) => { setGoal(id); body.current?.scrollTo({ top: 0 }); };
  return (
    <div role="dialog" aria-modal="true" aria-label="Sammlung" className="absolute inset-0 bg-black/65 py-2 sm:py-6 short:py-2" style={SAFE_SIDES}>
      <div className="mx-auto flex h-full max-w-5xl flex-col justify-center">
        <div className="flex max-h-full flex-col rounded-card border border-line-strong bg-surface shadow-card">
          <header className="flex shrink-0 items-center gap-3 border-b border-line p-3 sm:px-6 short:px-3 short:py-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroIcon("level", hero)} alt="" className="h-11 w-auto short:h-9" />
            <h2 className="min-w-0 grow text-2xl font-extrabold short:text-xl">Sammlung <span className="whitespace-nowrap text-base font-semibold text-muted">{done.length} von {all.length}</span></h2>
            <Button padDefault padBack onClick={onClose} label="Sammlung schließen"><X size={18} /></Button>
          </header>
          <div ref={body} className="min-h-0 space-y-5 overflow-y-auto p-3 sm:p-6 short:space-y-3 short:p-3">
            {next.length > 0 ? (
              <section>
                <h3 className="font-bold">Als Nächstes</h3>
                <p className="mb-2 text-sm text-muted">Hefte an, was du als Erstes haben willst. Dein Ziel siehst du dann auf dem Startbildschirm und nach jedem Lauf.</p>
                <ul className="grid gap-2 md:grid-cols-2 short:grid-cols-2">
                  {next.map((u) => {
                    const pinned = u.id === goal, label = pinned ? `${unlockName(u)} nicht mehr als Ziel anheften` : `${unlockName(u)} als Ziel anheften`;
                    return (
                      <UnlockRow key={u.id} u={u} p={progress} goal={pinned} action={
                        <button type="button" aria-pressed={pinned} aria-label={label} title={label} onClick={() => (pinned ? setGoal(null) : pin(u.id))} className={`grid size-11 shrink-0 place-items-center rounded-control border transition ${pinned ? "border-coin bg-coin text-canvas" : "border-line-strong bg-surface-3 text-muted hover:border-coin hover:text-coin"}`}>
                          <Pin size={18} fill={pinned ? "currentColor" : "none"} aria-hidden />
                        </button>
                      } />
                    );
                  })}
                </ul>
              </section>
            ) : <p className="font-bold text-coin">Du hast alles freigeschaltet!</p>}
            {done.length > 0 && (
              <section>
                <h3 className="font-bold">Schon freigeschaltet</h3>
                <p className="mb-2 text-sm text-muted">Tipp eine Figur oder Waffe an, um damit zu spielen. Gegenstände findest du am Küchentisch, hier öffnen sie den Kodex.</p>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2">
                  {done.map((u) => (
                    <li key={u.id}>
                      <button type="button" aria-label={`${unlockName(u)} ${WHAT[u.kind]}`} aria-current={chosen.includes(u.id) || undefined} onClick={() => onPick(u)}
                        className={`flex h-full w-full flex-col items-center gap-1 rounded-control border-2 px-1 py-1.5 text-xs font-semibold leading-tight ${chosen.includes(u.id) ? "border-primary bg-primary-soft" : "border-line bg-surface-2 hover:border-line-strong"}`}>
                        <UnlockPicture u={u} className="size-13 shrink-0 short:size-11" />
                        <span className="max-w-full hyphens-auto [overflow-wrap:anywhere]">{unlockName(u)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <p className="text-sm text-muted">Freischaltungen bringen Abwechslung, aber keine besseren Werte: Am Ende zählt, wie du spielst.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
