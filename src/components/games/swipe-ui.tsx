"use client";

// ============================================
// GameSwipe: Bausteine rund um den Stapel
// ============================================
// Haptik, Tagesziel, Stapel-Auswahl, Match-Fenster, Ende des Stapels, Fenster von unten, Screenshot-Galerie
// und die einmalige Einführung. Der Stapel selbst steht in SwipeDeck.tsx.

import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import GameCover from "@/components/GameCover";
import { CHOICE, PersonAvatar, Poster } from "@/components/games/SwipeCard";
import { posterUrl } from "@/lib/games/poster-url";
import { CalendarPlus, Check, ChevronLeft, ChevronRight, Coins, Copy, Flame, Gamepad2, Gift, Heart, Search, Server, Swords, Tag, Users, Wallet, X } from "@/components/icons";
import type { CardScreenshot } from "@/lib/games/card-extras-parse";
import type { ThemeInfo } from "@/lib/games/deck";
import type { GameMatchInfo, UserMatch } from "@/lib/games/matches";
import { othersLabel, planRoundUrl, type SwipeStatus } from "@/lib/games/swipe";
import { DAILY_BONUS_COINS, DAILY_GOAL } from "@/lib/games/swipe-streak";
import type { SwipeTheme } from "@/lib/games/swipe-themes";

// ── Haptik ─────────────────────────────────────────────────────────────────────

/** Kurzes Vibrieren (Android/Chrome; iOS-Safari kennt keine Vibration — dann passiert nichts). */
export function vibrate(pattern: number | number[]) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch { /* nicht unterstützt */ }
}
export const HAPTIC = { decide: 12, undo: [8, 40, 8], match: [30, 60, 30, 60, 60], reward: [20, 40, 40] };

// ── Tagesziel ──────────────────────────────────────────────────────────────────

/** Balken „Noch 9 Karten bis 10 Münzen“ und die Serie; beim Erreichen fliegen kurz Münzen */
export function DailyGoal({ today, streak, cheer, className }: { today: number; streak: number; cheer: boolean; className: string }) {
  const left = Math.max(0, DAILY_GOAL - today);
  return (
    <div className={`${className} relative flex items-center gap-2.5 text-xs font-semibold text-fg short:flex-wrap short:gap-y-1`}>
      <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-line-strong short:basis-full" role="progressbar" aria-label="Tagesziel" aria-valuemin={0} aria-valuemax={DAILY_GOAL} aria-valuenow={Math.min(today, DAILY_GOAL)}>
        <span className="block h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300 transition-[width] duration-500" style={{ width: `${Math.min(100, (today / DAILY_GOAL) * 100)}%` }} />
      </span>
      <span className="whitespace-nowrap" aria-live="polite">
        {left > 0
          ? <>Noch {left} {left === 1 ? "Karte" : "Karten"} bis <b className="text-amber-300">{DAILY_BONUS_COINS} Münzen</b></>
          : <b className="inline-flex items-center gap-1 text-amber-300"><Check className="size-3.5" /> {DAILY_BONUS_COINS} Münzen geholt</b>}
      </span>
      {streak > 0 && (
        <span className="inline-flex items-center gap-0.5 font-bold tabular-nums text-orange-300" title={`${streak} ${streak === 1 ? "Tag" : "Tage"} in Folge gewischt. Münzen gibt es nach 3, 7, 14 und 30 Tagen.`}>
          <Flame className="size-4" />{streak}<span className="sr-only"> {streak === 1 ? "Tag" : "Tage"} in Folge</span>
        </span>
      )}
      {cheer && (
        <span className="pointer-events-none absolute left-1/2 top-1/2 z-30" aria-hidden>
          {Array.from({ length: 12 }, (_, i) => (
            <Coins key={i} className="swipe-coin absolute size-5 text-amber-300"
              style={{ "--x": `${Math.cos(i * 0.52) * (70 + (i % 3) * 30)}px`, "--y": `${Math.sin(i * 0.52) * 60 + 30}px`, "--r": `${i * 40}deg`, animationDelay: `${(i % 4) * 60}ms` } as CSSProperties} />
          ))}
        </span>
      )}
    </div>
  );
}

// ── Stapel-Auswahl ─────────────────────────────────────────────────────────────

const THEME_ICONS: Record<SwipeTheme, typeof Tag> = { sale: Tag, coop: Users, pvp: Swords, free: Gift, cheap: Wallet, survival: Server, big: Gamepad2 };

function StackRow({ icon: Icon, label, hint, count, active, disabled, onClick }: {
  icon: typeof Tag; label: string; hint?: string; count: number | null; active: boolean; disabled: boolean; onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={active}
      className={`flex min-h-12 w-full items-center gap-3 rounded-control border px-3 py-2 text-left transition-colors disabled:opacity-60 ${active ? "border-rose-400 bg-rose-500/15" : "border-line-strong bg-surface-2 hover:border-rose-400/50"}`}>
      <Icon className="size-5 shrink-0 text-rose-400" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold leading-tight text-fg">{label}</span>
        {hint && <span className="block text-xs leading-snug text-muted trio:hidden">{hint}</span>}
      </span>
      {count !== null && <span className="text-sm tabular-nums text-muted">{count.toLocaleString("de-DE")}</span>}
    </button>
  );
}

/** Alle Stapel mit offenen Karten — im Fenster (Handy) und links neben der Karte (PC) */
export function StackList({ themes, active, allOpen, wishDeals, disabled, onChoose, onShowSales, onShowList }: {
  themes: ThemeInfo[]; active: SwipeTheme | null; allOpen: number | null;
  /** Reduzierte eigene Wunschspiele */
  wishDeals: number; disabled: boolean;
  onChoose: (theme: SwipeTheme | null) => void; onShowSales?: () => void; onShowList?: () => void;
}) {
  const extra = "flex min-h-11 w-full items-center justify-center gap-2 rounded-control border border-line-strong bg-surface-3 px-3 text-sm font-bold text-fg hover:border-primary/40";
  return (
    <div className="space-y-2">
      <StackRow icon={Copy} label="Alle Spiele" hint="Der ganze Stapel, gut gemischt" count={allOpen} active={active === null} disabled={disabled} onClick={() => onChoose(null)} />
      {themes.filter(t => t.count > 0 || t.key === active).map(t => (
        <StackRow key={t.key} icon={THEME_ICONS[t.key]} label={t.label} count={t.count} active={active === t.key} disabled={disabled} onClick={() => onChoose(t.key)}
          hint={t.key === "sale" && wishDeals > 0 ? `${wishDeals} ${wishDeals === 1 ? "Spiel" : "Spiele"} von deiner Wunschliste` : t.hint} />
      ))}
      {onShowSales && <button type="button" onClick={onShowSales} className={extra}><Tag className="size-4" /> Angebote auf einen Blick</button>}
      {onShowList && <button type="button" onClick={onShowList} className={extra}><Search className="size-4" /> Alle Spiele als Liste</button>}
    </div>
  );
}

/** PC: die letzten Karten und was man gewählt hat */
export function RecentList({ items }: { items: { key: string; name: string; coverUrl: string | null; status: SwipeStatus }[] }) {
  if (items.length === 0) return <p className="text-sm text-muted">Hier siehst du gleich deine letzten Karten.</p>;
  return (
    <ul className="space-y-2">
      {items.map(x => {
        const c = CHOICE[x.status];
        return (
          <li key={x.key} className="flex items-center gap-3">
            <GameCover game={x.name} coverUrl={x.coverUrl} className="aspect-video w-16" rounded="rounded-md" fallbackVariant="plain" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-fg">{x.name}</span>
              <span className={`flex items-center gap-1 text-xs font-semibold ${c.text}`}><c.icon className="size-3.5" /> {c.label}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// ── Match-Fenster ──────────────────────────────────────────────────────────────

export interface MatchHit extends GameMatchInfo {
  gameName: string;
  gameSlug: string;
  coverUrl: string | null;
  portrait: string | null;
}

/** Match: Spielbild groß, eigenes Gesicht neben denen der anderen. Am PC als Fenster, sonst bildschirmfüllend. */
export function MatchScreen({ match, me, onClose }: { match: MatchHit; me: { name: string; image: string | null } | null; onClose: () => void }) {
  const mainRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    mainRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); before?.focus?.(); };
  }, [onClose]);
  const face = "size-20 text-2xl ring-4 ring-canvas short:size-14";
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 animate-fade-in lg:p-6" onClick={onClose}>
      <div ref={mainRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Match bei ${match.gameName}`} onClick={e => e.stopPropagation()}
        className="relative flex h-full w-full flex-col justify-end overflow-hidden bg-canvas text-center outline-none short:grid short:grid-cols-2 lg:h-[min(46rem,100%)] lg:max-w-md lg:rounded-3xl lg:border lg:border-success/40">
        <div className="absolute inset-x-0 top-0 h-[62%] short:relative short:h-full">
          <Poster name={match.gameName} coverUrl={match.coverUrl} portrait={match.portrait} className="top-[22%]" />
          <div className="absolute inset-0 bg-[linear-gradient(transparent_35%,var(--color-canvas))] short:bg-[linear-gradient(90deg,transparent_60%,var(--color-canvas))]" />
        </div>
        <div className="relative space-y-4 px-6 pb-[max(env(safe-area-inset-bottom),1.75rem)] short:my-auto short:space-y-2.5 short:pb-0">
          <p className="font-display text-6xl font-extrabold tracking-tight text-success drop-shadow-lg short:text-4xl">Match!</p>
          <div className="flex justify-center -space-x-4">
            {me && <PersonAvatar name={me.name} image={me.image} className="z-10 size-20 text-2xl ring-4 ring-success short:size-14" />}
            {match.others.slice(0, 3).map(o => <PersonAvatar key={o.id} name={o.name} image={o.image} className={face} />)}
          </div>
          <p className="text-base leading-snug text-balance text-fg/80"><b className="text-fg">{match.count > 2 ? `Du, ${othersLabel(match)}` : `Du und ${othersLabel(match)}`}</b><br />seid bei <b className="text-fg">{match.gameName}</b> am Start.</p>
          <div className="space-y-2.5">
            {match.gameSlug && (
              <Link href={planRoundUrl(match.gameSlug)} className="flex min-h-12 items-center justify-center gap-2 rounded-control bg-primary text-base font-extrabold text-primary-ink hover:bg-primary-hover"><CalendarPlus className="size-5" /> Runde planen</Link>
            )}
            <button type="button" onClick={onClose} className="min-h-12 w-full rounded-control border border-line-strong bg-surface-2 text-base font-bold text-fg hover:bg-line">Weiter wischen</button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ── Ende des Stapels ───────────────────────────────────────────────────────────

export interface SwipeTally { in: number; wish: number; out: number; matches: number; coins: number }

export function DeckEnd({ theme, tally, matchCount, covers, onMatches, onStacks, onShowList }: {
  /** Name des Themen-Stapels (null = ganzer Stapel) */
  theme: string | null; tally: SwipeTally; matchCount: number;
  covers: { name: string; coverUrl: string | null; steamAppId: number | null }[];
  onMatches: () => void; onStacks?: () => void; onShowList?: () => void;
}) {
  const total = tally.in + tally.wish + tally.out;
  const stats = [
    { icon: Check, n: tally.in, label: "am Start", cls: "text-success" },
    { icon: Heart, n: tally.wish, label: tally.wish === 1 ? "Wunschspiel" : "Wunschspiele", cls: "text-rose-400" },
    { icon: Users, n: tally.matches, label: tally.matches === 1 ? "neues Match" : "neue Matches", cls: "text-success" },
    { icon: Coins, n: tally.coins, label: "Münzen", cls: "text-amber-300" },
  ];
  const side = "min-h-11 flex-1 rounded-control border border-line-strong bg-surface-3 px-3 text-sm font-bold text-fg hover:border-primary/40";
  return (
    <div className="absolute inset-0 flex flex-col overflow-y-auto rounded-3xl border border-line bg-surface p-5 text-center">
      <div className="my-auto space-y-4">
        {covers.length > 0 && (
          <div className="flex justify-center short:hidden" aria-hidden>
            {covers.map((c, i) => (
              <span key={i} className={`relative -mx-2 h-28 w-20 overflow-hidden rounded-xl shadow-2xl ${covers.length < 3 ? "" : ["-rotate-6", "z-10", "rotate-6"][i]}`}><Poster name={c.name} coverUrl={c.coverUrl} portrait={posterUrl(c)} className="top-1/3" /></span>
            ))}
          </div>
        )}
        <div>
          <h2 className="font-display text-2xl font-extrabold text-fg">{total > 0 ? "Stapel geschafft!" : theme ? "Hier ist nichts mehr offen" : "Alles gewischt!"}</h2>
          <p className="text-sm text-muted">{total > 0 ? `${total} ${total === 1 ? "Spiel" : "Spiele"} gewischt` : theme ? `Den Stapel „${theme}“ hast du durch.` : "Schau, was ihr zusammen spielen könnt."}</p>
        </div>
        {total > 0 && (
          <ul className="grid grid-cols-2 gap-2 text-left short:grid-cols-4">
            {stats.map(s => (
              <li key={s.label} className="flex items-center gap-2.5 rounded-control border border-line-strong bg-surface-2 px-3 py-2">
                <s.icon className={`size-5 shrink-0 ${s.cls}`} /><span><b className="block text-lg leading-tight text-fg">{s.n}</b><span className="text-xs text-muted">{s.label}</span></span>
              </li>
            ))}
          </ul>
        )}
        <div className="space-y-2">
          <Link href="/spiele/gruppe" className="flex min-h-12 items-center justify-center gap-2 rounded-control bg-rose-400 text-base font-extrabold text-canvas hover:bg-rose-300"><Users className="size-5" /> Was zocken wir?</Link>
          <div className="flex gap-2">
            {matchCount > 0 && <button type="button" onClick={onMatches} className={side}>Matches ansehen</button>}
            {onStacks ? <button type="button" onClick={onStacks} className={side}>{theme ? "Ganzer Stapel" : "Anderer Stapel"}</button>
              : onShowList && <button type="button" onClick={onShowList} className={side}>Alle Spiele</button>}
          </div>
        </div>
        <p className="text-xs text-muted">Neue Karten kommen täglich dazu, montags gibt es den Drop der Woche.</p>
      </div>
    </div>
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

export function MatchesList({ matches, compact = false }: { matches: UserMatch[]; /** PC-Spalte: Planen nur als Symbol */ compact?: boolean }) {
  if (matches.length === 0) {
    return <p className="text-sm text-muted py-6 text-center">Noch keine Matches. Sobald außer dir noch jemand bei einem Spiel am Start ist, steht es hier.</p>;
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
            <CalendarPlus className="w-3.5 h-3.5" />{!compact && " Runde"}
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
