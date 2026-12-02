"use client";

// ============================================
// GameSwipe: Bausteine rund um den Stapel
// ============================================
// Haptik, Fortschrittsring, Fenster von unten (Angebote, Matches), Screenshot-Galerie und die einmalige
// Einführung. Der Stapel selbst steht in SwipeDeck.tsx.

import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import GameCover from "@/components/GameCover";
import { CalendarPlus, ChevronLeft, ChevronRight, X } from "@/components/icons";
import type { CardScreenshot } from "@/lib/games/card-extras-parse";
import type { UserMatch } from "@/lib/games/matches";
import { planRoundUrl } from "@/lib/games/swipe";

// ── Haptik ─────────────────────────────────────────────────────────────────────

/** Kurzes Vibrieren (Android/Chrome; iOS-Safari kennt keine Vibration — dann passiert nichts). */
export function vibrate(pattern: number | number[]) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch { /* nicht unterstützt */ }
}
export const HAPTIC = { decide: 12, undo: [8, 40, 8], match: [30, 60, 30, 60, 60], reward: [20, 40, 40] };

// ── Fortschrittsring ───────────────────────────────────────────────────────────

/** Kreis mit Anteil `value` (0–1) und Inhalt in der Mitte */
export function ProgressRing({ value, size = 36, children, label }: { value: number; size?: number; children: ReactNode; label: string }) {
  const r = (size - 4) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  return (
    <span className="relative inline-grid place-items-center shrink-0" style={{ width: size, height: size }} role="img" aria-label={label} title={label}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={3} className="stroke-line" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={3} strokeLinecap="round"
          className="stroke-primary transition-[stroke-dashoffset] duration-500" strokeDasharray={c} strokeDashoffset={c * (1 - v)} />
      </svg>
      <span className="absolute text-[10px] font-bold tabular-nums text-fg">{children}</span>
    </span>
  );
}

// ── Fenster von unten ──────────────────────────────────────────────────────────

export function BottomSheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 animate-fade-in" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={label}
        className="w-full max-w-lg rounded-t-3xl border border-line-strong border-b-0 bg-surface p-4 pb-[max(env(safe-area-inset-bottom),1rem)] max-h-[80dvh] overflow-y-auto space-y-3"
        onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function SheetHeader({ title, onClose }: { title: ReactNode; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0 text-xs text-muted">{title}</div>
      <button type="button" onClick={onClose} aria-label="Schließen"
        className="shrink-0 grid size-9 place-items-center rounded-full text-muted hover:bg-line hover:text-fg">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

// ── Matches ────────────────────────────────────────────────────────────────────

export function MatchesList({ matches }: { matches: UserMatch[] }) {
  if (matches.length === 0) {
    return <p className="text-sm text-muted py-6 text-center">Noch keine Matches. Sag bei Spielen „Am Start“ — sobald jemand anderes auch dabei ist, landet es hier.</p>;
  }
  return (
    <ul className="space-y-2">
      {matches.map(m => (
        <li key={m.slug} className="flex items-center gap-3 rounded-control border border-line bg-surface-2 p-2">
          <Link href={`/spiele/${m.slug}`} className="shrink-0 w-20 rounded-md overflow-hidden">
            <GameCover game={m.name} coverUrl={m.coverUrl} className="w-full aspect-[16/9]" rounded="rounded-none" fallbackVariant="plain" />
          </Link>
          <div className="flex-1 min-w-0">
            <Link href={`/spiele/${m.slug}`} className="block text-sm font-semibold text-fg truncate hover:text-primary-fg">{m.name}</Link>
            <p className="text-xs text-success truncate">
              {m.others.map(o => o.name).join(", ")}{m.count - 1 > m.others.length ? ` +${m.count - 1 - m.others.length}` : ""}
            </p>
          </div>
          <Link href={planRoundUrl(m.slug)} aria-label={`Runde ${m.name} planen`}
            className="shrink-0 inline-flex items-center gap-1 rounded-control bg-emerald-600 hover:bg-emerald-500 px-2.5 min-h-9 text-xs font-semibold text-fg">
            <CalendarPlus className="w-3.5 h-3.5" /> Runde
          </Link>
        </li>
      ))}
    </ul>
  );
}

// ── Screenshot-Galerie ─────────────────────────────────────────────────────────

/** Vollbild-Galerie: wischen oder Pfeile zum Blättern, Antippen außerhalb / Esc schließt. */
export function ScreenshotGallery({ shots, start, title, onClose }: { shots: CardScreenshot[]; start: number; title: string; onClose: () => void }) {
  const [i, setI] = useState(start);
  const touch = useRef<number | null>(null);
  const go = (d: number) => setI(x => (x + d + shots.length) % shots.length);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose]);
  const s = shots[i];
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Screenshots: ${title}`}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-black/95 animate-fade-in" onClick={onClose}
      onTouchStart={e => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={e => {
        if (touch.current === null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        touch.current = null;
        if (Math.abs(dx) > 40) { e.stopPropagation(); go(dx < 0 ? 1 : -1); }
      }}>
      <button type="button" onClick={onClose} aria-label="Schließen"
        className="absolute top-[max(env(safe-area-inset-top),1rem)] right-4 grid size-10 place-items-center rounded-full bg-white/10 text-fg hover:bg-white/20">
        <X className="w-5 h-5" />
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={s.full || s.thumb} alt={`${title} – Screenshot ${i + 1} von ${shots.length}`} draggable={false}
        className="max-w-full max-h-[80dvh] object-contain" onClick={e => e.stopPropagation()} />
      {shots.length > 1 && (
        <div className="mt-4 flex items-center gap-4" onClick={e => e.stopPropagation()}>
          <button type="button" onClick={() => go(-1)} aria-label="Vorheriger Screenshot" className="grid size-10 place-items-center rounded-full bg-white/10 text-fg hover:bg-white/20">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-xs tabular-nums text-fg/80">{i + 1} / {shots.length}</span>
          <button type="button" onClick={() => go(1)} aria-label="Nächster Screenshot" className="grid size-10 place-items-center rounded-full bg-white/10 text-fg hover:bg-white/20">
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>,
    document.body,
  );
}

// ── Einführung ─────────────────────────────────────────────────────────────────

const COACH_KEY = "oma-gameswipe-coach-v1";

const noSubscribe = () => () => {};
function coachSeen(): boolean {
  try { return !!localStorage.getItem(COACH_KEY); } catch { return true; } // ohne Speicher: keine Einführung
}

/** Einführung schon gesehen? Am Server/beim Hydrieren gilt "gesehen", danach zählt der Browser-Speicher. */
export function useCoachMarks(): [boolean, () => void] {
  const seen = useSyncExternalStore(noSubscribe, coachSeen, () => true);
  const [dismissed, setDismissed] = useState(false);
  const done = () => {
    setDismissed(true);
    try { localStorage.setItem(COACH_KEY, "1"); } catch { /* egal */ }
  };
  return [!seen && !dismissed, done];
}

/** Liegt über der obersten Karte: die drei Gesten und Antippen für Details. */
export function CoachMarks({ onDone }: { onDone: () => void }) {
  const rows: [string, string, string][] = [
    ["←", "Nicht meins", "text-fg/85"],
    ["↑", "Würde ich holen", "text-rose-300"],
    ["→", "Am Start — hab ich & spiel ich", "text-success"],
    ["👆", "Antippen: Details, Bewertung, Korrektur", "text-primary-fg"],
  ];
  return (
    <div className="absolute inset-0 z-30 rounded-3xl bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center gap-5 p-6 text-center animate-fade-in"
      onPointerDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
      <p className="font-display text-xl font-extrabold text-fg">So funktioniert GameSwipe</p>
      <ul className="w-full max-w-[16rem] space-y-3 text-left">
        {rows.map(([icon, text, cls]) => (
          <li key={text} className="flex items-center gap-3">
            <span className={`grid size-10 shrink-0 place-items-center rounded-full border border-line-strong text-lg font-bold ${cls}`} aria-hidden>{icon}</span>
            <span className="text-sm text-fg/90">{text}</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">Deine Wahl hilft, Mitspieler und Gruppen-Games zu finden.</p>
      <button type="button" onClick={onDone}
        className="rounded-control bg-primary px-5 py-2.5 text-sm font-bold text-primary-ink hover:bg-primary-hover">
        Los geht&apos;s
      </button>
    </div>
  );
}
