"use client";

// ============================================
// GameSwipe: Karten-Stapel der Spieleliste
// ============================================
// Rechts = Am Start · Links = Nicht meins · Hoch = Würde ich holen (Wischen, Knöpfe oder Pfeiltasten).
// Antippen dreht die Karte um, Rückgängig holt die letzte zurück. Daten: GET/POST /api/games/swipe (lib/games/deck.ts).
// Drop-der-Woche-Karten liegen vorn (drop.ts); Entdecken-Karten sind Spiele, die noch nicht in der Liste stehen
// (discover.ts, discover-pool.ts). Themen-Stapel (swipe-themes.ts) filtern den ganzen Stapel.
// Läuft im Vollbild (SwipeStage gibt die Höhe vor). Drei Anordnungen:
//  - Handy hoch: Stapel-Auswahl und Matches, Tagesziel, Karte, Knöpfe
//  - Handy quer ("short"): Karte links, alles andere rechts daneben
//  - PC ("trio"): links die Stapel, rechts Matches und zuletzt gewischte Spiele
// Aussehen der Karte: SwipeCard.tsx, Fenster und Bausteine: swipe-ui.tsx.

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ArrowLeft, ChevronDown, Copy, Info, RotateCcw, Users } from "@/components/icons";
import { CHOICE, CardBack, CardFront, wishDeal } from "@/components/games/SwipeCard";
import { posterUrl } from "@/lib/games/poster-url";
import { DAILY_GOAL } from "@/lib/games/swipe-streak";
import { dragProgress, releaseDecision, type DragSample } from "@/lib/games/swipe-gesture";
import { EMPTY_EXTRAS, type CardExtras, type CardScreenshot } from "@/lib/games/card-extras-parse";
import type { GameMatchInfo, UserMatch } from "@/lib/games/matches";
import {
  BottomSheet, CoachMarks, DailyGoal, DeckEnd, HAPTIC, MatchScreen, MatchesList, RecentList, ScreenshotGallery, SheetHeader, StackList,
  useCoachMarks, vibrate, type MatchHit, type SwipeTally,
} from "@/components/games/swipe-ui";
import type { DeckCard, SwipeDeckData, ThemeInfo } from "@/lib/games/deck";
import type { SwipeTheme } from "@/lib/games/swipe-themes";
import { SWIPE_LABELS, type SwipeStatus } from "@/lib/games/swipe";

const FLY_MS = 220;
/** Hinweise oben: unten lägen sie über den Knöpfen */
const ABOVE = { position: "top-center" } as const;
/** Server-Frage: höchstens eine, und mit der nächsten Karte verschwindet sie */
const SERVER_TOAST = "swipe-server";
const CHOICES = ["out", "wish", "in"] as const;
/** Handy quer stehen die Knöpfe untereinander: Am Start oben */
const SHORT_ORDER: Record<SwipeStatus, string> = { in: "short:order-1", wish: "short:order-2", out: "short:order-3" };

/** Steam-/IGDB-ID einer Karte für die Zusatzinfos als "steam:igdb" (null = keine Quelle bekannt) */
function extrasQuery(c: DeckCard): string | null {
  return c.steamAppId || c.igdbId ? `${c.steamAppId ?? ""}:${c.igdbId ?? ""}` : null;
}

/** Eigene Matches (Kopfzeile) — null bei Fehler, dann bleibt der Knopf weg */
async function fetchMatches(): Promise<UserMatch[] | null> {
  try {
    const res = await fetch("/api/games/matches", { cache: "no-store" });
    return res.ok ? ((await res.json()) as { matches: UserMatch[] }).matches : null;
  } catch {
    return null;
  }
}

/** So viele Karten im Voraus: Zusatzinfos (eine Anfrage) und Bilder */
const PRELOAD_CARDS = 5;

function preloadImage(url: string | null | undefined) {
  if (!url || !url.startsWith("https://") || typeof Image === "undefined") return;
  const img = new Image();
  img.src = url;
}

const keyOf = (c: DeckCard) => (c.kind === "game" ? `g:${c.id}` : c.steamAppId ? `s:${c.steamAppId}` : `i:${c.igdbId}`);

interface Done {
  card: DeckCard;
  status: SwipeStatus;
  /** Status vor der Entscheidung (für Rückgängig) */
  before: SwipeStatus | null;
  /** Entdecken-Karte, die durch "Am Start" aufgenommen wurde */
  adopted: { gameId: string; slug: string } | null;
}

const NO_TALLY: SwipeTally = { in: 0, wish: 0, out: 0, matches: 0, coins: 0 };

/** Hinweis nach "Am Start"/"Würde ich holen" bei server-tauglichen Spielen: "Ich wäre dabei" mit einem Klick */
function offerServerInterest(slug: string, name: string) {
  toast(`${name} eignet sich für einen OMA-Server`, {
    ...ABOVE, id: SERVER_TOAST,
    description: "Würdest du auf einem Community-Server mitspielen?",
    duration: 8000,
    action: {
      label: "Ich wäre dabei",
      onClick: async () => {
        try {
          const res = await fetch(`/api/games/${encodeURIComponent(slug)}/server-interest`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ level: "casual" }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error ?? "Speichern fehlgeschlagen");
          toast.success("Zusage gespeichert", { ...ABOVE, description: "Unter Gameserver → Kandidaten kannst du „regelmäßig“ wählen." });
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen", ABOVE);
        }
      },
    },
  });
}

export default function SwipeDeck({
  initial, me, onShowList, sales, saleCounts,
}: {
  /** Erster Stapel, serverseitig geladen (buildSwipeDeck) */
  initial: SwipeDeckData;
  /** Eigener Name und Bild (Match-Fenster) */
  me?: { name: string; image: string | null } | null;
  onShowList?: () => void;
  /** "Gerade im Angebot" (serverseitig gerendert) — im Angebots-Fenster und wenn der Stapel leer ist */
  sales?: ReactNode;
  /** Angebote gesamt / davon eigene Wunschspiele (Angebots-Knopf) */
  saleCounts?: { total: number; wish: number } | null;
}) {
  const [cards, setCards] = useState<DeckCard[]>(initial.cards);
  const [remaining, setRemaining] = useState(initial.remaining);
  const [theme, setTheme] = useState<SwipeTheme | null>(initial.theme ?? null);
  const [themes, setThemes] = useState<ThemeInfo[]>(initial.themes ?? []);
  const [switching, setSwitching] = useState(false);
  const themeRef = useRef<SwipeTheme | null>(initial.theme ?? null);
  const [history, setHistory] = useState<Done[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [drag, setDrag] = useState({ dx: 0, dy: 0 });
  const [dragging, setDragging] = useState(false);
  const [fly, setFly] = useState<SwipeStatus | null>(null);
  const [match, setMatch] = useState<MatchHit | null>(null);
  /** Zusatzinfos je Karte (Screenshots, Steam-Bewertung, Deck, Spieldauer) — fehlt der Eintrag, lädt er noch */
  const [extras, setExtras] = useState<Record<string, CardExtras>>({});
  const extrasRequested = useRef(new Set<string>());
  const [salesOpen, setSalesOpen] = useState(false);
  const [matchesOpen, setMatchesOpen] = useState(false);
  const [matches, setMatches] = useState<UserMatch[] | null>(null);
  const [streak, setStreak] = useState(initial.streak ?? 0);
  /** Offene Karten im ganzen Stapel (merkt sich den Stand, solange ein Thema läuft) */
  const [allOpen, setAllOpen] = useState<number | null>(initial.theme ? null : initial.remaining);
  /** Bilanz seit dem Öffnen (Ende des Stapels) */
  const [tally, setTally] = useState<SwipeTally>(NO_TALLY);
  /** Tagesziel gerade erreicht → kleine Feier */
  const [cheer, setCheer] = useState(false);
  /** "Welcher Stapel?" als Fenster (am PC steht die Auswahl links) */
  const [themesOpen, setThemesOpen] = useState(false);
  const [today, setToday] = useState(initial.today ?? 0);
  const [gallery, setGallery] = useState<{ shots: CardScreenshot[]; start: number; title: string } | null>(null);
  const [coach, coachDone] = useCoachMarks();
  /** Hinweise, die auf das Schließen des Match-Fensters warten */
  const afterMatch = useRef<(() => void) | null>(null);
  const closeMatch = useCallback(() => {
    setMatch(null);
    afterMatch.current?.();
    afterMatch.current = null;
  }, []);
  /** Weg des Fingers seit dem Aufsetzen (leer = es wird nicht gezogen) */
  const samples = useRef<DragSample[]>([]);
  const moved = useRef(false);
  const fetching = useRef(false);

  const load = useCallback(async () => {
    if (fetching.current) return;
    fetching.current = true;
    try {
      const t = themeRef.current;
      const res = await fetch(`/api/games/swipe${t ? `?theme=${t}` : ""}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Stapel konnte nicht geladen werden");
      if (themeRef.current !== t) return; // inzwischen anderes Thema gewählt
      if (Array.isArray(data.themes)) setThemes(data.themes);
      setCards(cur => {
        const have = new Set(cur.map(keyOf));
        return [...cur, ...(data.cards as DeckCard[]).filter(c => !have.has(keyOf(c)))];
      });
      setRemaining(data.remaining);
      if (!t) setAllOpen(data.remaining);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Stapel konnte nicht geladen werden", ABOVE);
    } finally {
      fetching.current = false;
    }
  }, []);

  /** Themen-Stapel wählen (null = ganzer Stapel): Karten neu laden, Rückgängig-Verlauf bleibt */
  const chooseTheme = useCallback(async (next: SwipeTheme | null) => {
    if (next === themeRef.current || fly) return;
    themeRef.current = next;
    setTheme(next);
    setSwitching(true);
    setFlipped(false);
    try {
      const res = await fetch(`/api/games/swipe${next ? `?theme=${next}` : ""}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Stapel konnte nicht geladen werden");
      if (themeRef.current !== next) return;
      setCards(data.cards as DeckCard[]);
      setRemaining(data.remaining);
      if (!next) setAllOpen(data.remaining);
      if (Array.isArray(data.themes)) setThemes(data.themes);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Stapel konnte nicht geladen werden", ABOVE);
    } finally {
      setSwitching(false);
    }
  }, [fly]);

  const top = cards[0] ?? null;

  const send = useCallback(async (card: DeckCard, status: SwipeStatus | null, gameId?: string, undo = false) => {
    const ids = card.kind === "game" || gameId
      ? { gameId: gameId ?? (card as { id: string }).id }
      : card.steamAppId ? { steamAppId: card.steamAppId } : { igdbId: card.igdbId };
    const body = { ...ids, status, ...(undo ? { undo: true } : {}) };
    const res = await fetch("/api/games/swipe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error ?? "Speichern fehlgeschlagen");
    return data as {
      status: SwipeStatus | null; gameId?: string; slug?: string | null; match?: GameMatchInfo | null;
      streak?: number | null; today?: number | null; rewards?: { coins: number; label: string }[];
    };
  }, []);

  const loadMatches = useCallback(() => {
    fetchMatches().then(m => { if (m) setMatches(m); });
  }, []);
  useEffect(() => {
    let alive = true;
    fetchMatches().then(m => { if (alive && m) setMatches(m); });
    return () => { alive = false; };
  }, []);

  const decide = useCallback((status: SwipeStatus) => {
    const card = cards[0];
    if (!card || fly) return;
    setFly(status);
    vibrate(HAPTIC.decide);
    toast.dismiss(SERVER_TOAST);
    if (coach) coachDone();
    // Nachladen, bevor der Stapel leer ist (der Server lässt Entschiedenes weg)
    const refill = cards.length - 1 < 5 && remaining - 1 > cards.length - 1;
    setTimeout(async () => {
      setCards(cur => cur.slice(1));
      setRemaining(r => Math.max(0, r - 1));
      setAllOpen(n => (n === null ? null : Math.max(0, n - 1)));
      setFly(null);
      setDrag({ dx: 0, dy: 0 });
      setFlipped(false);
      const before = card.kind === "game" ? card.myStatus : null;
      try {
        const data = await send(card, status);
        const adopted = card.kind === "discover" && data.gameId && data.slug ? { gameId: data.gameId, slug: data.slug } : null;
        setHistory(h => [...h.slice(-19), { card, status, before, adopted }]);
        if (typeof data.streak === "number") setStreak(data.streak);
        if (typeof data.today === "number") {
          setToday(data.today);
          if (data.today === DAILY_GOAL && (data.rewards?.length ?? 0) > 0) {
            setCheer(true);
            setTimeout(() => setCheer(false), 1600);
          }
        }
        setTally(t => ({
          ...t, [status]: t[status] + 1,
          matches: t.matches + (data.match?.isNew ? 1 : 0),
          coins: t.coins + (data.rewards ?? []).reduce((n, x) => n + x.coins, 0),
        }));
        const hit = data.match;
        if (hit?.isNew) {
          const slug = card.kind === "game" ? card.slug : adopted?.slug ?? "";
          setMatch({ ...hit, gameName: card.name, gameSlug: slug, coverUrl: card.coverUrl, portrait: posterUrl(card) });
          vibrate(HAPTIC.match);
          loadMatches();
        }
        // Bei einem Match erst nach dem Schließen melden, sonst liegen die Hinweise über dem Match-Fenster
        const tell = () => {
          for (const r of data.rewards ?? []) {
            vibrate(HAPTIC.reward);
            toast.success(`+${r.coins} Münzen`, { ...ABOVE, description: r.label, duration: 5000 });
          }
          if (adopted) toast.success(`${card.name} ist jetzt in der Spieleliste`, ABOVE);
        };
        if (hit?.isNew) afterMatch.current = tell;
        else tell();
        // Server-taugliches Spiel: gleich fragen, ob man auf einem OMA-Server mitspielen würde
        if (card.kind === "game" && card.serverCapable && !card.myServerInterest && (status === "in" || status === "wish") && !hit?.isNew) {
          offerServerInterest(card.slug, card.name);
        }
        if (refill) load();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen", ABOVE);
        setCards(cur => [card, ...cur]);
        setRemaining(r => r + 1);
        setAllOpen(n => (n === null ? null : n + 1));
      }
    }, FLY_MS);
  }, [cards, fly, send, remaining, load, coach, coachDone, loadMatches]);

  const undo = useCallback(async () => {
    const last = history[history.length - 1];
    if (!last || fly) return;
    setHistory(h => h.slice(0, -1));
    setCards(cur => [last.card, ...cur.filter(c => keyOf(c) !== keyOf(last.card))]);
    setRemaining(r => r + 1);
    setAllOpen(n => (n === null ? null : n + 1));
    setTally(t => ({ ...t, [last.status]: Math.max(0, t[last.status] - 1) }));
    vibrate(HAPTIC.undo);
    setFlipped(false);
    try {
      const data = await send(last.card, last.before, last.adopted?.gameId, true);
      if (typeof data.today === "number") setToday(data.today);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Rückgängig fehlgeschlagen", ABOVE);
    }
  }, [history, fly, send]);

  // Zusatzinfos der nächsten Karten in EINER Anfrage nachladen (der Stapel selbst bleibt schnell) und
  // Cover/Screenshots vorladen, damit nach dem Wischen nichts nachploppt
  useEffect(() => {
    const todo = cards.slice(0, PRELOAD_CARDS).filter(c => extrasQuery(c) && !extrasRequested.current.has(keyOf(c)));
    for (const c of cards.slice(0, PRELOAD_CARDS)) { preloadImage(c.coverUrl); preloadImage(posterUrl(c)); }
    if (todo.length === 0) return;
    for (const c of todo) extrasRequested.current.add(keyOf(c));
    fetch(`/api/games/swipe/extras?items=${todo.map(extrasQuery).join(",")}`)
      .then(res => (res.ok ? (res.json() as Promise<{ items: CardExtras[] }>) : { items: [] as CardExtras[] }))
      .catch(() => ({ items: [] as CardExtras[] }))
      .then(({ items }) => {
        for (const x of items) for (const s of x.screenshots) preloadImage(s.thumb);
        setExtras(m => {
          const next = { ...m };
          todo.forEach((c, i) => { next[keyOf(c)] = items[i] ?? EMPTY_EXTRAS; });
          return next;
        });
      });
  }, [cards]);

  // Tastatur: ← Nicht meins, → Am Start, ↑ Würde ich holen, Z/Rücktaste Rückgängig, I/Leertaste umdrehen
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (match || salesOpen || matchesOpen || themesOpen || gallery) return;
      if (e.key === "ArrowRight") { e.preventDefault(); decide("in"); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); decide("out"); }
      else if (e.key === "ArrowUp") { e.preventDefault(); decide("wish"); }
      else if (e.key === "Backspace" || e.key.toLowerCase() === "z") { e.preventDefault(); undo(); }
      else if (e.key.toLowerCase() === "i" || e.key === " ") { e.preventDefault(); setFlipped(f => !f); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [decide, undo, match, salesOpen, matchesOpen, themesOpen, gallery]);

  // Ziehen (Maus und Touch)
  function onPointerDown(e: React.PointerEvent) {
    if (flipped || fly) return;
    samples.current = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }];
    moved.current = false;
    setDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent) {
    const from = samples.current[0];
    if (!from) return;
    samples.current.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (Math.abs(dx) + Math.abs(dy) > 8) moved.current = true;
    setDrag({ dx, dy: Math.min(dy, 40) });
  }
  function onPointerUp(e: React.PointerEvent) {
    if (samples.current.length === 0) return;
    // Weit genug gezogen oder kurz und schnell gewischt (swipe-gesture.ts)
    const status = moved.current ? releaseDecision(samples.current, e.timeStamp) : null;
    samples.current = [];
    setDragging(false);
    // Ein reines Antippen dreht die Karte erst im folgenden click-Event um (onCardClick). Würde sie schon hier
    // umgedreht, landete der nachfolgende click des Browsers auf der frisch gerenderten Rückseite und drehte sie
    // sofort wieder zurück.
    if (status) decide(status);
    else setDrag({ dx: 0, dy: 0 });
  }
  function onPointerCancel() {
    samples.current = [];
    setDragging(false);
    setDrag({ dx: 0, dy: 0 });
  }

  function onCardClick() {
    if (flipped || fly || moved.current) return;
    setFlipped(true);
    if (coach) coachDone();
  }

  const hint = fly ? { status: fly, progress: 1 } : dragging ? dragProgress(drag.dx, drag.dy) : null;
  const transform = fly
    ? fly === "in" ? "translate(140%, 0) rotate(18deg)" : fly === "out" ? "translate(-140%, 0) rotate(-18deg)" : "translate(0, -140%)"
    : `translate(${drag.dx}px, ${drag.dy}px) rotate(${drag.dx / 18}deg)`;

  const hasSales = !!sales && !!saleCounts && saleCounts.total > 0;
  const themeLabel = theme ? themes.find(t => t.key === theme)?.label ?? "Thema" : "Alle Spiele";
  const stackList = (
    <StackList themes={themes} active={theme} allOpen={theme ? allOpen : remaining} disabled={switching} wishDeals={saleCounts?.wish ?? 0}
      onChoose={t => { setThemesOpen(false); chooseTheme(t); }}
      onShowSales={hasSales ? () => { setThemesOpen(false); setSalesOpen(true); } : undefined}
      onShowList={onShowList} />
  );
  const small = "grid size-11 shrink-0 place-items-center rounded-full border border-line-strong bg-surface-2 text-fg/85 transition-colors hover:bg-line disabled:opacity-35";

  return (
    <div className="flex h-full flex-col gap-2.5 short:grid short:grid-cols-[minmax(0,1fr)_13rem] short:grid-rows-[auto_auto_minmax(0,1fr)] short:gap-x-4 trio:grid trio:grid-cols-[minmax(0,1fr)_25rem_minmax(0,1fr)] trio:grid-rows-[auto_minmax(0,1fr)_auto] trio:gap-x-8">
      {/* PC links: Stapel */}
      <aside aria-label="Stapel" className="hidden min-h-0 overflow-y-auto trio:col-start-1 trio:row-span-3 trio:row-start-1 trio:block">
        <div className="space-y-2.5 rounded-card border border-line bg-surface p-4">
          <h2 className="font-display text-base font-bold text-fg">Stapel</h2>
          {stackList}
        </div>
      </aside>

      {/* Kopfzeile: Stapel und Matches */}
      <div className="mx-auto flex w-full max-w-md shrink-0 gap-2 short:col-start-2 short:row-start-1 trio:hidden">
        <button type="button" onClick={() => setThemesOpen(true)} aria-haspopup="dialog"
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-control border border-line-strong bg-surface px-3 text-sm font-bold text-fg hover:border-rose-400/50">
          <Copy className="size-4 shrink-0 text-rose-400" /><span className="truncate"><span className="short:hidden">Stapel: </span>{themeLabel}</span><ChevronDown className="ml-auto size-4 shrink-0 text-muted" />
        </button>
        {matches && matches.length > 0 && (
          <button type="button" onClick={() => setMatchesOpen(true)} aria-haspopup="dialog" aria-label={`Deine Matches: ${matches.length}`}
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-control border border-success/40 bg-success-soft px-3 text-sm font-bold text-success hover:border-success/70">
            <Users className="size-4" /> {matches.length}<span className="short:hidden">{matches.length === 1 ? "Match" : "Matches"}</span>
          </button>
        )}
      </div>

      <DailyGoal today={today} streak={streak} cheer={cheer} className="mx-auto w-full max-w-md shrink-0 short:col-start-2 short:row-start-2 trio:col-start-2 trio:row-start-1" />

      {/* Stapel */}
      <div className="relative mx-auto min-h-0 w-full max-w-md flex-1 select-none short:col-start-1 short:row-span-3 short:row-start-1 short:max-w-none trio:col-start-2 trio:row-start-2">
        {!top && (
          <DeckEnd theme={theme ? themeLabel : null} tally={tally} matchCount={matches?.length ?? 0} covers={history.slice(-3).map(h => h.card)}
            onMatches={() => setMatchesOpen(true)} onStacks={theme ? () => chooseTheme(null) : themes.some(t => t.count > 0) ? () => setThemesOpen(true) : undefined}
            onShowList={onShowList} />
        )}
        {coach && top && !flipped && <CoachMarks onDone={coachDone} />}
        {cards.slice(0, 3).reverse().map((c, i, arr) => {
          const depth = arr.length - 1 - i; // 0 = oberste Karte
          const isTop = depth === 0;
          return (
            <div
              key={keyOf(c)}
              className={`absolute inset-0 overflow-hidden rounded-3xl border bg-surface shadow-2xl ${wishDeal(c) ? "border-rose-400/70 ring-1 ring-rose-400/40" : "border-line-strong"}`}
              aria-hidden={!isTop}
              inert={!isTop}
              style={{
                transform: isTop ? transform : `translateY(${depth * 10}px) scale(${1 - depth * 0.04})`,
                transition: isTop && !dragging ? `transform ${FLY_MS}ms ease-out` : undefined,
                zIndex: 10 - depth,
                touchAction: isTop && !flipped ? "none" : "pan-y",
                cursor: isTop && !flipped ? "grab" : undefined,
              }}
              onPointerDown={isTop ? onPointerDown : undefined}
              onPointerMove={isTop ? onPointerMove : undefined}
              onPointerUp={isTop ? onPointerUp : undefined}
              onPointerCancel={isTop ? onPointerCancel : undefined}
              onClick={isTop ? onCardClick : undefined}
            >
              {isTop && flipped ? (
                <CardBack card={c} extras={extras[keyOf(c)] ?? null} onClose={() => setFlipped(false)}
                  onGallery={(shots, startAt) => setGallery({ shots, start: startAt, title: c.name })}
                  onRated={rating => setCards(cur => cur.map((x, k) => (k === 0 && x.kind === "game" ? { ...x, myRating: rating } : x)))} />
              ) : (
                <CardFront card={c} hint={isTop ? hint : null} extras={extras[keyOf(c)] ?? null} />
              )}
            </div>
          );
        })}
      </div>

      {/* Knöpfe */}
      <div className="relative z-20 flex shrink-0 items-start justify-center gap-3 pt-1 short:grid short:col-start-2 short:row-start-3 short:min-h-0 short:grid-cols-3 short:grid-rows-[repeat(3,minmax(0,1fr))_auto] short:items-stretch short:gap-2 short:pt-0 trio:col-start-2 trio:row-start-3"
        title="Tasten: ← Nicht meins · ↑ Will ich · → Am Start · I Details · Z Rückgängig">
        <Link href="/games" aria-label="Zurück zur Games-Übersicht" className={`${small} !hidden short:order-4 short:!grid short:!w-full`}><ArrowLeft className="size-4" /></Link>
        <SmallButton label="Zurück" title="Rückgängig" onClick={undo} disabled={history.length === 0} cls={small}><RotateCcw className="size-4.5" /></SmallButton>
        {CHOICES.map(s => {
          const c = CHOICE[s];
          const active = hint?.status === s && hint.progress >= 1;
          return (
            <button key={s} type="button" onClick={() => decide(s)} disabled={!top} title={SWIPE_LABELS[s]}
              className={`group flex w-[4.6rem] flex-col items-center gap-1 text-xs font-bold disabled:opacity-35 short:col-span-3 short:w-auto short:min-h-0 ${SHORT_ORDER[s]} ${c.text}`}>
              <span className={`grid size-15 place-items-center rounded-full border-2 bg-surface-2 transition short:flex short:size-full short:items-center short:justify-center short:gap-2 short:rounded-control short:text-sm ${active ? c.active : c.button}`}>
                <c.icon className="size-7 short:size-5" /><span className="hidden short:inline">{c.label}</span>
              </span>
              <span className="whitespace-nowrap short:hidden">{c.label}</span>
            </button>
          );
        })}
        <SmallButton label="Details" title="Details" onClick={() => setFlipped(f => !f)} disabled={!top} cls={small}><Info className="size-4.5" /></SmallButton>
      </div>

      {/* PC rechts: Matches und zuletzt gewischt */}
      <aside aria-label="Matches und zuletzt gewischt" className="hidden min-h-0 space-y-4 overflow-y-auto trio:col-start-3 trio:row-span-3 trio:row-start-1 trio:block">
        <div className="space-y-2.5 rounded-card border border-line bg-surface p-4">
          <h2 className="font-display text-base font-bold text-fg">Deine Matches {matches && matches.length > 0 && <span className="text-success">{matches.length}</span>}</h2>
          {matches && <MatchesList matches={matches.slice(0, 3)} compact />}
          {matches && matches.length > 3 && (
            <button type="button" onClick={() => setMatchesOpen(true)} className="min-h-10 w-full rounded-control border border-line-strong text-sm font-bold text-fg hover:border-success/50">Alle {matches.length} ansehen</button>
          )}
        </div>
        <div className="space-y-2.5 rounded-card border border-line bg-surface p-4">
          <h2 className="font-display text-base font-bold text-fg">Zuletzt gewischt</h2>
          <RecentList items={history.slice(-3).reverse().map(h => ({ key: keyOf(h.card), name: h.card.name, coverUrl: h.card.coverUrl, status: h.status }))} />
        </div>
      </aside>

      {themesOpen && (
        <BottomSheet label="Welcher Stapel?" onClose={() => setThemesOpen(false)}>
          <SheetHeader onClose={() => setThemesOpen(false)} title={<span className="font-display text-lg font-bold text-fg">Welcher Stapel?</span>} />
          {stackList}
        </BottomSheet>
      )}

      {/* Angebote: Fenster von unten */}
      {salesOpen && hasSales && (
        <BottomSheet label="Gerade im Angebot" onClose={() => setSalesOpen(false)}>
          <SheetHeader onClose={() => setSalesOpen(false)} title={saleCounts!.wish > 0
            ? `${saleCounts!.wish} ${saleCounts!.wish === 1 ? "deiner Wunschspiele ist" : "deiner Wunschspiele sind"} gerade reduziert.`
            : "Spiele aus unserer Liste, die gerade reduziert sind."} />
          {sales}
        </BottomSheet>
      )}

      {/* Deine Matches */}
      {matchesOpen && matches && (
        <BottomSheet label="Deine Matches" onClose={() => setMatchesOpen(false)}>
          <SheetHeader onClose={() => setMatchesOpen(false)} title={
            <span className="font-display text-lg font-bold text-fg">Deine Matches <span className="text-success tabular-nums">{matches.length}</span></span>
          } />
          <p className="text-sm text-muted">Hier sind du und andere am Start. Plant eine Runde!</p>
          <MatchesList matches={matches} />
        </BottomSheet>
      )}

      {gallery && <ScreenshotGallery shots={gallery.shots} start={gallery.start} title={gallery.title} onClose={() => setGallery(null)} />}
      {match && <MatchScreen match={match} me={me ?? null} onClose={closeMatch} />}
    </div>
  );
}

function SmallButton({ label, title, onClick, disabled, cls, children }: {
  label: string; title: string; onClick: () => void; disabled?: boolean; cls: string; children: ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={title} title={title}
      className="mt-2 flex w-12 flex-col items-center gap-1 text-xs font-bold text-fg/80 disabled:opacity-35 short:order-5 short:mt-0 short:w-auto">
      <span className={`${cls} short:w-full`}>{children}</span><span className="short:hidden">{label}</span>
    </button>
  );
}
