"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CountUp } from "@/components/CountUp";
import WanderpokalEmblem from "@/components/WanderpokalEmblem";
import ShareCardButton from "@/components/share/ShareCardButton";
import { X } from "@/components/icons";
import type { StorySlide } from "@/lib/year-story";

/** Anzeigedauer je Folie; die letzte bleibt stehen. */
const SLIDE_MS = 6500;
/** Kürzer gedrückt = Tippen (vor/zurück), länger = Halten (Pause). */
const TAP_MS = 250;

/**
 * Story-Modus "Mein Jahr bei OMA": bildschirmfüllende Folien wie bei Instagram-Storys.
 * Tippen rechts = weiter, links = zurück, gedrückt halten = Pause, Pfeiltasten/Leertaste/Esc am PC.
 * Jede Folie hat "Teilen" (Bildkarte "year" mit ?s=<Folie>), die letzte teilt das ganze Jahr.
 * Folien: lib/year-story.ts.
 */
export default function YearStory({ slides, year, userId, backHref, summary }: {
  slides: StorySlide[];
  year: number;
  userId: string;
  backHref: string;
  summary: { events: number; wins: number; wanderpokale: number };
}) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [held, setHeld] = useState(false);
  const [sharing, setSharing] = useState(false);
  const elapsed = useRef(0);
  const pressStart = useRef(0);
  const slide = slides[index];
  const last = index === slides.length - 1;
  const paused = held || sharing || last;

  const go = useCallback((n: number) => {
    const next = Math.max(0, Math.min(slides.length - 1, n));
    elapsed.current = 0;
    setProgress(0);
    setIndex(next);
  }, [slides.length]);

  const close = useCallback(() => router.push(backHref), [router, backHref]);

  // Zeitleiste: läuft, solange nicht pausiert; am Ende der Folie automatisch weiter.
  useEffect(() => {
    if (paused) return;
    let raf = 0;
    let prev = performance.now();
    const tick = (t: number) => {
      elapsed.current += t - prev;
      prev = t;
      if (elapsed.current >= SLIDE_MS) { go(index + 1); return; }
      setProgress(elapsed.current / SLIDE_MS);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, index, go]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (sharing) return;
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); go(index + 1); }
      else if (e.key === "ArrowLeft") go(index - 1);
      else if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [index, go, close, sharing]);

  const onPointerDown = () => { pressStart.current = Date.now(); setHeld(true); };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    setHeld(false);
    if (Date.now() - pressStart.current > TAP_MS) return;
    const rect = e.currentTarget.getBoundingClientRect();
    go(e.clientX - rect.left < rect.width / 3 ? index - 1 : index + 1);
  };
  const stop = { onPointerDown: (e: React.PointerEvent) => e.stopPropagation(), onPointerUp: (e: React.PointerEvent) => e.stopPropagation() };

  return (
    <div className="fixed inset-0 z-[100] flex justify-center bg-black" role="dialog" aria-modal="true" aria-label={`Mein Jahr ${year} bei OMA`}>
      <div
        className="relative flex h-full w-full max-w-md select-none flex-col overflow-hidden transition-[background] duration-700"
        style={{ background: `radial-gradient(circle at 25% 25%, ${slide.accent}40 0%, transparent 55%), radial-gradient(circle at 85% 90%, rgba(139,32,32,0.35) 0%, transparent 55%), #08080f` }}
        onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => setHeld(false)}
      >
        {/* Fortschritt */}
        <div className="flex gap-1 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          {slides.map((s, i) => (
            <div key={s.key} className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-white" style={{ width: `${i < index ? 100 : i === index ? (last ? 100 : progress * 100) : 0}%` }} />
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between px-4 pt-3">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-white/70">OMA · {year}</p>
          <button type="button" onClick={close} aria-label="Story schließen" {...stop}
            className="grid size-10 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white">
            <X className="size-5" />
          </button>
        </div>

        {/* Folie */}
        <div key={slide.key} className="flex flex-1 flex-col justify-center px-7 pb-6" aria-live="polite">
          <p className="story-in text-sm font-bold uppercase tracking-[0.3em]" style={{ color: slide.accent }}>{slide.kicker}</p>
          {slide.value !== undefined ? (
            <p className="story-pop mt-3 text-[clamp(4.5rem,24vw,8rem)] font-extrabold leading-none tracking-tight text-white tabular-nums">
              <CountUp to={slide.value} duration={1400} />
            </p>
          ) : (
            <p className="story-pop mt-3 text-[clamp(2.6rem,12vw,4.2rem)] font-extrabold leading-[1.05] tracking-tight text-white">{slide.big}</p>
          )}
          <p className="story-in mt-3 text-2xl font-bold text-white/90" style={{ animationDelay: "250ms" }}>{slide.label}</p>

          {slide.trophies && (
            <div className="story-in mt-6 flex flex-wrap gap-3" style={{ animationDelay: "450ms" }}>
              {slide.trophies.map(t => (
                <div key={t.key} className="flex flex-col items-center">
                  <WanderpokalEmblem trophy={t.key} size="lg" glow />
                  {t.defenses > 0 && <span className="mt-1 text-xs text-white/60">{t.defenses}× verteidigt</span>}
                </div>
              ))}
            </div>
          )}
          <div className="mt-5 space-y-2">
            {slide.lines.map((l, i) => (
              <p key={i} className="story-in text-lg leading-snug text-white/75" style={{ animationDelay: `${600 + i * 450}ms` }}>{l}</p>
            ))}
          </div>
          {slide.list && slide.list.length > 0 && (
            <ol className="mt-3 space-y-2">
              {slide.list.map((g, i) => (
                <li key={g} className="story-in flex items-baseline gap-3 text-xl font-semibold text-white/85" style={{ animationDelay: `${1000 + i * 350}ms` }}>
                  <span className="text-white/40 tabular-nums">{i + 2}.</span>{g}
                </li>
              ))}
            </ol>
          )}

          {last && (
            <div className="story-in mt-8 grid grid-cols-3 gap-2" style={{ animationDelay: "500ms" }}>
              {([[summary.events, summary.events === 1 ? "Event" : "Events"], [summary.wins, summary.wins === 1 ? "Sieg" : "Siege"],
                [summary.wanderpokale, summary.wanderpokale === 1 ? "Pokal" : "Pokale"]] as const).map(([n, l]) => (
                <div key={l} className="rounded-2xl border border-white/10 bg-white/5 px-2 py-3 text-center">
                  <p className="text-2xl font-extrabold text-white tabular-nums">{n}</p>
                  <p className="text-xs text-white/60">{l}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Aktionen */}
        <div className="flex flex-col gap-2 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]" {...stop}>
          {last ? (
            <>
              <ShareCardButton kind="year" id={userId} params={{ y: String(year) }} variant="primary" size="lg" className="w-full justify-center"
                label="Mein Jahr teilen" text={`Mein Jahr ${year} in der OMA-Community:`} onOpenChange={setSharing} />
              <div className="flex gap-2">
                <button type="button" onClick={() => go(0)} className="flex-1 rounded-control border border-white/15 px-3 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
                  Nochmal ansehen
                </button>
                <Link href={backHref} className="flex-1 rounded-control border border-white/15 px-3 py-2.5 text-center text-sm font-semibold text-white hover:bg-white/10">
                  Alle Zahlen
                </Link>
              </div>
            </>
          ) : slide.shareable ? (
            <ShareCardButton kind="year" id={userId} params={{ y: String(year), s: slide.key }} variant="ghost" className="self-center text-white/80 hover:text-white"
              label="Diese Folie teilen" text={`Mein Jahr ${year} in der OMA-Community:`} onOpenChange={setSharing} />
          ) : (
            <p className="text-center text-xs text-white/50">Tippe, um weiterzugehen</p>
          )}
        </div>
      </div>
    </div>
  );
}

