"use client";

// Zufall als Moment: Die Karten mischen sich sichtbar, eine bleibt liegen — annehmen oder neu ziehen.

import Link from "next/link";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Poster } from "@/components/games/SwipeCard";
import { posterUrl } from "@/lib/games/poster-url";
import { CalendarPlus, Dices, X } from "@/components/icons";
import type { GroupMatch } from "@/lib/games/group";
import { planRoundUrl } from "@/lib/games/swipe";

/** Pausen zwischen den Karten (ms): erst schnell, dann langsamer */
const STEPS = [60, 60, 70, 70, 80, 90, 110, 140, 180, 240];
const other = (n: number, not: number) => (n < 2 ? 0 : (not + 1 + Math.floor(Math.random() * (n - 1))) % n);

export default function RandomPick({ pool, reason, faces, onClose }: {
  pool: GroupMatch[]; reason: (m: GroupMatch) => string; faces: (m: GroupMatch) => ReactNode; onClose: () => void;
}) {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * pool.length));
  const [round, setRound] = useState(0);
  const [step, setStep] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const done = step >= STEPS.length || pool.length < 2;

  useEffect(() => {
    if (done) return;
    // Ohne Bewegung: gleich das Ergebnis
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => { setIndex(i => other(pool.length, i)); setStep(still ? STEPS.length : s => s + 1); }, still ? 0 : STEPS[step]);
    return () => clearTimeout(t);
  }, [step, done, pool.length, round]);

  const again = useCallback(() => { setStep(0); setRound(r => r + 1); }, []);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    boxRef.current?.focus();
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = overflow; before?.focus?.(); };
  }, []);
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") { onClose(); return; }
    if (e.key !== "Tab") return;
    const items = [...(boxRef.current?.querySelectorAll<HTMLElement>("a, button:not(:disabled)") ?? [])];
    const end = e.shiftKey ? items[0] : items[items.length - 1];
    if (document.activeElement === end || document.activeElement === boxRef.current && e.shiftKey) { e.preventDefault(); (e.shiftKey ? items[items.length - 1] : items[0])?.focus(); }
  }

  const m = pool[index % pool.length];
  const behind = [1, 2, 3].map(k => pool[(index + k) % pool.length]).slice(0, Math.min(3, pool.length - 1));
  const button = "flex min-h-12 w-full items-center justify-center gap-2 rounded-control text-base font-extrabold";
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 animate-fade-in lg:p-6" onClick={onClose}>
      <div ref={boxRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Der Zufall wählt" onClick={e => e.stopPropagation()} onKeyDown={onKeyDown}
        className="flex h-full w-full flex-col gap-4 overflow-y-auto bg-canvas p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] pt-[max(env(safe-area-inset-top),1.25rem)] outline-none short:grid short:grid-cols-2 short:gap-6 lg:h-auto lg:max-w-md lg:rounded-3xl lg:border lg:border-line-strong">
        <div className="flex items-center short:hidden">
          <h2 className="flex-1 font-display text-2xl font-extrabold text-fg">Der Zufall wählt</h2>
          <button type="button" onClick={onClose} aria-label="Schließen" className="grid size-11 place-items-center rounded-full text-fg/85 hover:bg-line"><X className="size-5" /></button>
        </div>
        <div className="grid min-h-72 flex-1 place-items-center overflow-hidden py-6 short:min-h-0 short:py-2 lg:min-h-96">
          <div className="relative aspect-[3/4] h-full max-h-96 min-h-64 short:min-h-0">
            {behind.map((b, i) => (
              <div key={i} className="absolute inset-0 overflow-hidden rounded-3xl opacity-70 transition-transform duration-150" style={{ transform: `rotate(${[-16, 15, -7][i] + (done ? 0 : (step % 2 ? 4 : -4))}deg) translateX(${[-22, 22, -10][i]}%) scale(.86)` }}>
                <Poster name={b.game.name} coverUrl={b.game.coverUrl} portrait={posterUrl({ coverUrl: b.game.coverUrl, steamAppId: b.game.steamAppId })} />
              </div>
            ))}
            <div key={m.game.id} className={`absolute inset-0 overflow-hidden rounded-3xl border-2 shadow-2xl transition duration-200 ${done ? "scale-105 border-rose-400" : "border-line-strong"}`} style={{ transform: done ? undefined : `rotate(${step % 2 ? 2 : -2}deg)` }}>
              <Poster name={m.game.name} coverUrl={m.game.coverUrl} portrait={posterUrl({ coverUrl: m.game.coverUrl, steamAppId: m.game.steamAppId })} />
              <div className="absolute inset-0 bg-[linear-gradient(transparent_50%,#08080f)]" />
              <p className="absolute inset-x-4 bottom-4 font-display text-2xl font-extrabold leading-tight text-fg line-clamp-3">{m.game.name}</p>
            </div>
          </div>
        </div>
        <div className="space-y-4 short:my-auto">
          <div className={`flex flex-col items-center gap-2 text-center transition-opacity ${done ? "" : "opacity-0"}`} aria-live="polite">
            {done && <><span className="sr-only">{m.game.name}</span>{faces(m)}<p className="font-bold text-fg">{reason(m)}</p></>}
            {!done && <span className="h-16" />}
          </div>
          <div className="space-y-2.5">
            {done
              ? <Link href={planRoundUrl(m.game.slug)} className={`${button} bg-primary text-primary-ink hover:bg-primary-hover`}><CalendarPlus className="size-5" /> Das nehmen wir</Link>
              : <span className={`${button} bg-surface-3 text-muted`}>Es wird gemischt …</span>}
            {pool.length > 1 && <button type="button" onClick={again} disabled={!done} className={`${button} border border-line-strong bg-surface-2 text-fg hover:bg-line disabled:opacity-40`}><Dices className="size-5" /> Neu ziehen</button>}
            <button type="button" onClick={onClose} className={`${button} hidden text-muted short:flex`}>Schließen</button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
