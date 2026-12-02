"use client";

// ============================================
// GameSwipe: Karten-Stapel der Spieleliste
// ============================================
// Rechts = Am Start · Links = Nicht meins · Hoch = Würde ich holen (auch per Knopf und Pfeiltasten).
// Antippen dreht die Karte um: Beschreibung, Steckbrief, wer am Start ist, Sterne, Angaben korrigieren.
// Erneutes Antippen der Rückseite (außerhalb von Knöpfen/Links) dreht sie zurück.
// Rückgängig holt die letzte Karte zurück. Daten: GET/POST /api/games/swipe (lib/games/deck.ts).
// Oben der "Drop der Woche" (drop.ts); Entdecken-Karten sind Spiele, die noch nicht in der Liste stehen
// (Gratis-Aktionen, neu im Abo, erscheint bald, Steam-Trends, Mehrspieler-Pool — discover.ts, discover-pool.ts).
// Über dem Stapel: Themen-Stapel (swipe-themes.ts) — filtern den ganzen Stapel, z.B. nur Koop.
// Läuft im Vollbild (SwipeStage gibt die Höhe vor): Kopfzeile mit Liste · Zähler · Angebots-Knopf, die Karte
// füllt den Rest. Der Angebots-Knopf öffnet "Gerade im Angebot" (GameSalesStrip) als Fenster von unten;
// Wunschspiele im Angebot stehen außerdem ganz vorn im Stapel (deck-plan.ts) und sind hervorgehoben.

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import GameCover from "@/components/GameCover";
import CorrectFieldsForm from "@/components/games/CorrectFieldsForm";
import { StarDisplay, StarRatingInput } from "@/components/games/StarRating";
import { Calendar, CalendarPlus, Check, ChevronRight, Clock, ExternalLink, Flame, Heart, Info, List, Monitor, Pencil, RotateCcw, Tag, ThumbsUp, Timer, Users, X } from "@/components/icons";
import { DECK_LABELS, EMPTY_EXTRAS, formatCount, formatTimeToBeat, type CardExtras, type CardScreenshot } from "@/lib/games/card-extras-parse";
import type { UserMatch } from "@/lib/games/matches";
import {
  BottomSheet, CoachMarks, HAPTIC, MatchesList, ProgressRing, ScreenshotGallery, SheetHeader, useCoachMarks, vibrate,
} from "@/components/games/swipe-ui";
import type { DeckCard, DropInfo, SwipeDeckData, ThemeInfo } from "@/lib/games/deck";
import type { SwipeTheme } from "@/lib/games/swipe-themes";
import type { GameMatchInfo } from "@/lib/games/matches";
import { GAME_GENRES, GAME_MODES, GAME_PLATFORMS, GAME_TAGS, SESSION_LENGTHS, formatPlayers, modeLabels, unspecifiedMultiplayer, formatPrice, labelOf, subscriptionBadges } from "@/lib/games/options";
import { MIN_RATINGS_FOR_AVERAGE, averageRating, formatRating } from "@/lib/games/rating";
import { SWIPE_LABELS, othersLabel, planRoundUrl, type SwipeStatus } from "@/lib/games/swipe";

const THRESHOLD = 100;
const FLY_MS = 220;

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
  /** Status vor der Entscheidung (für Rückgängig) */
  before: SwipeStatus | null;
  /** Entdecken-Karte, die durch "Am Start" aufgenommen wurde */
  adopted: { gameId: string; slug: string } | null;
}

interface MatchHit extends GameMatchInfo {
  gameName: string;
  gameSlug: string;
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "Europe/Berlin" });
const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", timeZone: "Europe/Berlin" });

const STORE_NAME = { epic: "Epic", steam: "Steam" } as const;

function freeLabel(store: "epic" | "steam" | null, until: string | null): string {
  const where = store ? ` bei ${STORE_NAME[store]}` : "";
  return until ? `Gratis${where} bis ${fmtDay(until)}` : `Gratis${where}`;
}

function subLabel(subs: string[]): string {
  const badge = subscriptionBadges(subs)[0];
  return badge ? `Neu im ${badge}` : "Neu im Abo";
}

function reasonLabel(c: DeckCard): string {
  if (c.kind === "discover") {
    if (c.because && c.source !== "free" && c.source !== "subscription" && c.source !== "upcoming") return `Weil du ${c.because} am Start hast`;
    switch (c.source) {
      case "pool": return "🔥 Beliebt im Mehrspieler";
      case "free": return freeLabel(c.store, c.freeUntil);
      case "subscription": return subLabel(c.subscriptions);
      case "upcoming": return c.releaseDate ? `Erscheint am ${fmtDay(c.releaseDate)}` : "Erscheint bald";
      case "steam_new": return "✨ Neu & beliebt";
      case "steam_seller": return "📈 Verkauft sich gerade gut";
      case "steam_soon": return "⏳ Bald erhältlich";
      default: return "🔥 Gerade angesagt";
    }
  }
  switch (c.reason) {
    case "event": return c.nextEvent ? `Event am ${fmtDate(c.nextEvent.startAt)}` : "Event demnächst";
    case "free": return freeLabel(c.promo?.store ?? null, c.promo?.freeUntil ?? null);
    case "subscription": return subLabel(c.subscriptions);
    case "sale": return c.myStatus === "wish" ? `Auf deiner Wunschliste · −${c.discountPercent} %` : `Im Angebot · −${c.discountPercent} %`;
    case "popular": return "👥 Beliebt bei uns";
    case "recheck": return "Spielst du's noch?";
    default: return "🆕 Neu in unserer Liste";
  }
}

/** Woher die Karte kommt — ausführlich, für die Rückseite */
function sourceDetail(c: DeckCard): string {
  if (c.kind === "game") return c.reason === "recheck" ? "Aus unserer Spieleliste — du hast es vor einer Weile entschieden" : "Aus unserer Spieleliste";
  switch (c.source) {
    case "pool": return "Steam-Topseller mit Mehrspieler (Koop, PvP oder Lokal)";
    case "free": return "Aktuelle Gratis-Aktion";
    case "subscription": return "Neu in einem Abo";
    case "upcoming": return "Bald erscheinendes Mehrspieler-Spiel (IGDB)";
    case "steam_new": return "Beliebte Neuerscheinung auf Steam";
    case "steam_seller": return "Steam-Topseller";
    case "steam_soon": return "Bald auf Steam verfügbar";
    default: return "Gerade angesagt auf Steam";
  }
}

/** Link zum Store einer Karte (Gratis-Aktion, Steam oder IGDB) */
function storeLink(c: DeckCard): { href: string; label: string } | null {
  if (c.kind === "game") {
    if (c.promo?.storeUrl) return { href: c.promo.storeUrl, label: c.promo.store ? `Bei ${STORE_NAME[c.promo.store]} holen` : "Gratis holen" };
    if (c.reason === "sale" && c.steamAppId) return { href: `https://store.steampowered.com/app/${c.steamAppId}/`, label: "Bei Steam holen" };
    return null;
  }
  if (c.source === "free" && c.storeUrl) return { href: c.storeUrl, label: c.store ? `Bei ${STORE_NAME[c.store]} holen` : "Gratis holen" };
  if (c.storeUrl) return { href: c.storeUrl, label: c.store ? `Auf ${STORE_NAME[c.store]} ansehen` : "Im Store ansehen" };
  if (c.steamAppId) return { href: `https://store.steampowered.com/app/${c.steamAppId}/`, label: "Auf Steam ansehen" };
  return null;
}

/** Hinweis nach "Am Start"/"Würde ich holen" bei server-tauglichen Spielen: "Ich wäre dabei" mit einem Klick */
function offerServerInterest(slug: string, name: string) {
  toast(`${name} eignet sich für einen OMA-Server`, {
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
          toast.success("Zusage gespeichert", { description: "Unter Gameserver → Kandidaten kannst du „regelmäßig“ wählen." });
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
        }
      },
    },
  });
}

/** Waagerechte Leiste, die am Rand weich ausblendet, solange es in diese Richtung weitergeht */
function FadeScroller({ className, label, children }: { className?: string; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);
  useEffect(() => {
    update();
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update, children]);
  const mask = `linear-gradient(to right, ${edges.left ? "transparent" : "black"}, black 1.5rem, black calc(100% - 2.5rem), ${edges.right ? "transparent" : "black"})`;
  return (
    <div ref={ref} onScroll={update} role="group" aria-label={label}
      className={`flex gap-1.5 overflow-x-auto scrollbar-none ${className ?? ""}`}
      style={{ maskImage: mask, WebkitMaskImage: mask }}>
      {children}
    </div>
  );
}

function ThemeChip({ active, onClick, disabled, title, children }: {
  active: boolean; onClick: () => void; disabled?: boolean; title?: string; children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      title={title}
      className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-3 min-h-8 text-xs font-semibold transition-colors disabled:opacity-60 ${
        active ? "bg-primary/15 border-primary/50 text-primary-fg" : "border-line-strong text-fg/80 hover:border-primary/40"
      }`}
    >
      {children}
    </button>
  );
}

const daysLeftLabel = (days: number) => (days <= 1 ? "endet heute" : `noch ${days} Tage`);

/** Wunschspiel mit Anlass (reduziert, gratis, neu im Abo) — wird auf der Karte hervorgehoben */
function wishDeal(c: DeckCard): string | null {
  if (c.kind !== "game" || c.myStatus !== "wish") return null;
  switch (c.reason) {
    case "sale": return `Dein Wunschspiel ist reduziert · −${c.discountPercent} %`;
    case "free": return "Dein Wunschspiel ist gerade gratis";
    case "subscription": return "Dein Wunschspiel ist jetzt im Abo";
    default: return null;
  }
}

/** Unter dieser Kartenhöhe lässt die Vorderseite die Screenshots weg (kleine Handys) */
const COMPACT_CARD_PX = 500;
/** Unter dieser Gesamthöhe entfällt das Drop-Banner (die Drop-Karten bleiben markiert) */
const SHORT_STAGE_PX = 560;

export default function SwipeDeck({
  initial, onShowList, sales, saleCounts,
}: {
  /** Erster Stapel, serverseitig geladen (buildSwipeDeck) */
  initial: SwipeDeckData;
  onShowList?: () => void;
  /** "Gerade im Angebot" (serverseitig gerendert) — im Angebots-Fenster und wenn der Stapel leer ist */
  sales?: ReactNode;
  /** Angebote gesamt / davon eigene Wunschspiele (Angebots-Knopf) */
  saleCounts?: { total: number; wish: number } | null;
}) {
  const [cards, setCards] = useState<DeckCard[]>(initial.cards);
  const [remaining, setRemaining] = useState(initial.remaining);
  const [drop, setDrop] = useState<DropInfo | null>(initial.drop);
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
  const [decided, setDecided] = useState(initial.decided ?? 0);
  const [streak, setStreak] = useState(initial.streak ?? 0);
  const [gallery, setGallery] = useState<{ shots: CardScreenshot[]; start: number; title: string } | null>(null);
  /** Rückseite direkt mit "Angaben korrigieren" öffnen ("Stimmt was nicht?" auf der Vorderseite) */
  const [correctOnFlip, setCorrectOnFlip] = useState(false);
  const [coach, coachDone] = useCoachMarks();
  const undoRef = useRef<() => void>(() => {});
  const stackRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const [short, setShort] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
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
      setDrop(data.drop ?? null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Stapel konnte nicht geladen werden");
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
      setDrop(data.drop ?? null);
      if (Array.isArray(data.themes)) setThemes(data.themes);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Stapel konnte nicht geladen werden");
    } finally {
      setSwitching(false);
    }
  }, [fly]);

  const top = cards[0] ?? null;

  const send = useCallback(async (card: DeckCard, status: SwipeStatus | null, gameId?: string) => {
    const ids = card.kind === "game" || gameId
      ? { gameId: gameId ?? (card as { id: string }).id }
      : card.steamAppId ? { steamAppId: card.steamAppId } : { igdbId: card.igdbId };
    const body = { ...ids, status, drop: card.drop };
    const res = await fetch("/api/games/swipe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error ?? "Speichern fehlgeschlagen");
    return data as {
      status: SwipeStatus | null; gameId?: string; slug?: string | null; match?: GameMatchInfo | null;
      streak?: number | null; rewards?: { coins: number; label: string }[];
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
    if (coach) coachDone();
    // Nachladen, bevor der Stapel leer ist (der Server lässt Entschiedenes weg)
    const refill = cards.length - 1 < 5 && remaining - 1 > cards.length - 1;
    setTimeout(async () => {
      setCards(cur => cur.slice(1));
      setRemaining(r => Math.max(0, r - 1));
      if (card.drop) setDrop(d => (d ? { ...d, open: Math.max(0, d.open - 1) } : d));
      setFly(null);
      setDrag({ dx: 0, dy: 0 });
      setFlipped(false);
      const before = card.kind === "game" ? card.myStatus : null;
      try {
        const data = await send(card, status);
        const adopted = card.kind === "discover" && data.gameId && data.slug ? { gameId: data.gameId, slug: data.slug } : null;
        setHistory(h => [...h.slice(-19), { card, before, adopted }]);
        if (before === null) setDecided(d => d + 1);
        if (typeof data.streak === "number") setStreak(data.streak);
        // Rückgängig direkt im Hinweis (nur der jeweils letzte Swipe — gleiche Toast-ID ersetzt den vorigen)
        toast(`${SWIPE_LABELS[status]}: ${card.name}`, {
          id: "swipe-undo", duration: 4000,
          action: { label: "Rückgängig", onClick: () => undoRef.current() },
        });
        for (const r of data.rewards ?? []) {
          vibrate(HAPTIC.reward);
          toast.success(`+${r.coins} Münzen`, { description: r.label, duration: 6000 });
        }
        const hit = data.match;
        if (hit?.isNew) {
          const slug = card.kind === "game" ? card.slug : adopted?.slug ?? "";
          setMatch({ ...hit, gameName: card.name, gameSlug: slug });
          vibrate(HAPTIC.match);
          loadMatches();
        }
        if (adopted) toast.success(`${card.name} ist jetzt in der Spieleliste`);
        // Server-taugliches Spiel: gleich fragen, ob man auf einem OMA-Server mitspielen würde
        if (card.kind === "game" && card.serverCapable && !card.myServerInterest && (status === "in" || status === "wish") && !hit?.isNew) {
          offerServerInterest(card.slug, card.name);
        }
        if (refill) load();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
        setCards(cur => [card, ...cur]);
        setRemaining(r => r + 1);
        if (card.drop) setDrop(d => (d ? { ...d, open: d.open + 1 } : d));
      }
    }, FLY_MS);
  }, [cards, fly, send, remaining, load, coach, coachDone, loadMatches]);

  const undo = useCallback(async () => {
    const last = history[history.length - 1];
    if (!last || fly) return;
    setHistory(h => h.slice(0, -1));
    setCards(cur => [last.card, ...cur.filter(c => keyOf(c) !== keyOf(last.card))]);
    setRemaining(r => r + 1);
    if (last.before === null) setDecided(d => Math.max(0, d - 1));
    vibrate(HAPTIC.undo);
    toast.dismiss("swipe-undo");
    if (last.card.drop) setDrop(d => (d ? { ...d, open: d.open + 1 } : d));
    setFlipped(false);
    try {
      await send(last.card, last.before, last.adopted?.gameId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Rückgängig fehlgeschlagen");
    }
  }, [history, fly, send]);
  useEffect(() => { undoRef.current = undo; }, [undo]);

  // Zusatzinfos der nächsten Karten in EINER Anfrage nachladen (der Stapel selbst bleibt schnell) und
  // Cover/Screenshots vorladen, damit nach dem Wischen nichts nachploppt
  useEffect(() => {
    const todo = cards.slice(0, PRELOAD_CARDS).filter(c => extrasQuery(c) && !extrasRequested.current.has(keyOf(c)));
    for (const c of cards.slice(0, PRELOAD_CARDS)) preloadImage(c.coverUrl);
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

  // Kartenhöhe beobachten: auf kleinen Handys ohne Screenshots
  useEffect(() => {
    const el = stackRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(entries => {
      for (const e of entries) {
        if (e.target === el) setCompact(e.contentRect.height < COMPACT_CARD_PX);
        else setShort(e.contentRect.height < SHORT_STAGE_PX);
      }
    });
    ro.observe(el);
    if (rootRef.current) ro.observe(rootRef.current);
    return () => ro.disconnect();
  }, []);

  // Tastatur: ← Nicht meins, → Am Start, ↑ Würde ich holen, Z/Rücktaste Rückgängig, I/Leertaste umdrehen
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (match || salesOpen || matchesOpen || gallery) return;
      if (e.key === "ArrowRight") { e.preventDefault(); decide("in"); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); decide("out"); }
      else if (e.key === "ArrowUp") { e.preventDefault(); decide("wish"); }
      else if (e.key === "Backspace" || e.key.toLowerCase() === "z") { e.preventDefault(); undo(); }
      else if (e.key.toLowerCase() === "i" || e.key === " ") { e.preventDefault(); setFlipped(f => !f); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [decide, undo, match, salesOpen, matchesOpen, gallery]);

  // Ziehen (Maus und Touch)
  function onPointerDown(e: React.PointerEvent) {
    if (flipped || fly) return;
    start.current = { x: e.clientX, y: e.clientY };
    moved.current = false;
    setDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!start.current) return;
    const dx = e.clientX - start.current.x;
    const dy = e.clientY - start.current.y;
    if (Math.abs(dx) + Math.abs(dy) > 8) moved.current = true;
    setDrag({ dx, dy: Math.min(dy, 40) });
  }
  function onPointerUp() {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    const { dx, dy } = drag;
    // Ein reines Antippen dreht die Karte erst im folgenden click-Event um (onCardClick). Würde sie schon hier
    // umgedreht, landete der nachfolgende click des Browsers auf der frisch gerenderten Rückseite und drehte sie
    // sofort wieder zurück.
    if (!moved.current) { setDrag({ dx: 0, dy: 0 }); return; }
    if (dy < -THRESHOLD && Math.abs(dy) > Math.abs(dx)) decide("wish");
    else if (dx > THRESHOLD) decide("in");
    else if (dx < -THRESHOLD) decide("out");
    else setDrag({ dx: 0, dy: 0 });
  }

  function onCardClick() {
    if (flipped || fly || moved.current) return;
    setCorrectOnFlip(false);
    setFlipped(true);
    if (coach) coachDone();
  }

  const hint: SwipeStatus | null =
    fly ?? (drag.dy < -50 && Math.abs(drag.dy) > Math.abs(drag.dx) ? "wish" : drag.dx > 50 ? "in" : drag.dx < -50 ? "out" : null);
  const transform = fly
    ? fly === "in" ? "translate(140%, 0) rotate(18deg)" : fly === "out" ? "translate(-140%, 0) rotate(-18deg)" : "translate(0, -140%)"
    : `translate(${drag.dx}px, ${drag.dy}px) rotate(${drag.dx / 18}deg)`;

  const hasSales = !!sales && !!saleCounts && saleCounts.total > 0;

  return (
    <div ref={rootRef} className="h-full flex flex-col gap-2.5">
      {/* Kopfzeile: Liste · Zähler · Angebote */}
      <div className="shrink-0 max-w-sm w-full mx-auto flex items-center gap-2">
        {onShowList && (
          <button type="button" onClick={onShowList} aria-label="Alle Spiele (Liste mit Suche)" title="Alle Spiele"
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-line-strong px-3 min-h-9 text-xs font-semibold text-fg/85 hover:border-primary/40">
            <List className="w-4 h-4" /> Liste
          </button>
        )}
        {/* Fortschritt (entschieden / alle) mit offenen Karten in der Mitte, daneben die Swipe-Serie */}
        <span className="flex-1 min-w-0 flex items-center justify-center gap-2">
          <ProgressRing value={decided + remaining > 0 ? decided / (decided + remaining) : 1}
            label={switching ? "Lädt" : `${decided} entschieden, noch ${remaining} offen`}>
            {switching ? "…" : remaining > 99 ? "99+" : remaining}
          </ProgressRing>
          {streak > 0 && (
            <span className="inline-flex items-center gap-0.5 text-xs font-bold text-orange-300 tabular-nums"
              title={`${streak} ${streak === 1 ? "Tag" : "Tage"} in Folge gewischt — Münzen bei 3, 7, 14 und 30 Tagen`}
              aria-label={`Swipe-Serie: ${streak} ${streak === 1 ? "Tag" : "Tage"}`}>
              <Flame className="w-4 h-4" /> {streak}
            </span>
          )}
        </span>
        {matches && matches.length > 0 && (
          <button type="button" onClick={() => setMatchesOpen(true)} aria-label={`Deine Matches: ${matches.length}`}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-success/40 bg-success-soft px-3 min-h-9 text-xs font-semibold text-success hover:border-success/70">
            <Users className="w-3.5 h-3.5" /> {matches.length}
            <span className="max-[399px]:hidden">Matches</span>
          </button>
        )}
        {hasSales && (
          <button type="button" onClick={() => setSalesOpen(true)}
            aria-label={`Gerade im Angebot: ${saleCounts!.total}${saleCounts!.wish > 0 ? `, davon ${saleCounts!.wish} Wunschspiele` : ""}`}
            className={`relative shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 min-h-9 text-xs font-semibold transition-colors ${
              saleCounts!.wish > 0 ? "border-rose-400/50 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20" : "border-line-strong text-fg/85 hover:border-primary/40"
            }`}>
            <Tag className="w-3.5 h-3.5" />
            {saleCounts!.wish > 0 ? <><Heart className="w-3 h-3" /> {saleCounts!.wish}</> : saleCounts!.total}
            <span className="max-[419px]:hidden">{saleCounts!.wish > 0 ? (saleCounts!.wish === 1 ? "Wunschspiel" : "Wunschspiele") : "Angebote"}</span>
            {saleCounts!.wish > 0 && <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-rose-500 ring-2 ring-canvas" aria-hidden />}
          </button>
        )}
      </div>
      {drop && !short && (
        <div className="shrink-0 max-w-sm w-full mx-auto flex items-center gap-2 rounded-full border border-orange-400/30 px-3 py-1.5 text-xs"
          style={{ background: "linear-gradient(110deg, rgba(249,115,22,0.16), transparent 75%)" }}>
          <Flame className="w-4 h-4 text-orange-300 shrink-0" />
          <span className="flex-1 min-w-0 truncate">
            <span className="font-bold text-fg">Drop der Woche</span>
            <span className="text-muted"> · {drop.open > 0 ? `${drop.open}/${drop.total} offen` : "alle entschieden"} · {daysLeftLabel(drop.daysLeft)}</span>
          </span>
          {drop.open === 0 && <Check className="w-4 h-4 text-success shrink-0" />}
        </div>
      )}
      {themes.length > 0 && (
        <FadeScroller className="shrink-0 max-w-sm w-full mx-auto" label="Themen-Stapel">
          <ThemeChip active={theme === null} onClick={() => chooseTheme(null)} disabled={switching}>Alle</ThemeChip>
          {themes.filter(t => t.count > 0 || t.key === theme).map(t => (
            <ThemeChip key={t.key} active={theme === t.key} onClick={() => chooseTheme(t.key)} disabled={switching} title={t.hint}>
              {t.key === "sale" && <Tag className="w-3 h-3" />}{t.label} <span className="tabular-nums opacity-70">{t.count}</span>
            </ThemeChip>
          ))}
        </FadeScroller>
      )}

      {/* Stapel */}
      <div ref={stackRef} className="relative flex-1 min-h-0 w-full max-w-sm mx-auto select-none">
        {!top && (
          <div className="absolute inset-0 rounded-3xl border border-line bg-surface-2 flex flex-col items-center justify-center text-center p-6 gap-3 overflow-y-auto">
            <span className="text-4xl" aria-hidden>🎉</span>
            <p className="font-display text-lg font-bold text-fg">{theme ? "Thema durch!" : "Alles durch!"}</p>
            <p className="text-xs text-muted">
              {theme
                ? "In diesem Themen-Stapel ist nichts mehr offen. Probier ein anderes Thema oder den ganzen Stapel."
                : "Neue Karten kommen täglich dazu, jeden Montag gibt es den Drop der Woche. Bis dahin: schau, wer bei deinen Spielen am Start ist."}
            </p>
            {theme && (
              <button type="button" onClick={() => chooseTheme(null)} className="text-sm font-semibold text-primary-fg">
                Ganzer Stapel →
              </button>
            )}
            {onShowList && (
              <button type="button" onClick={onShowList} className="text-sm font-semibold text-primary-fg hover:text-primary-fg">
                Zur Liste →
              </button>
            )}
            {hasSales && <div className="w-full pt-3 text-left">{sales}</div>}
          </div>
        )}
        {coach && top && !flipped && <CoachMarks onDone={coachDone} />}
        {cards.slice(0, 3).reverse().map((c, i, arr) => {
          const depth = arr.length - 1 - i; // 0 = oberste Karte
          const isTop = depth === 0;
          return (
            <div
              key={keyOf(c)}
              className={`absolute inset-0 rounded-3xl overflow-hidden border bg-[#141418] shadow-2xl ${wishDeal(c) ? "border-rose-400/70 ring-1 ring-rose-400/40" : "border-line-strong"}`}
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
              onClick={isTop ? onCardClick : undefined}
              onPointerCancel={isTop ? () => { start.current = null; setDragging(false); setDrag({ dx: 0, dy: 0 }); } : undefined}
            >
              {isTop && flipped ? (
                <CardBack card={c} startCorrecting={correctOnFlip} onClose={() => { setFlipped(false); setCorrectOnFlip(false); }}
                  onRated={rating => setCards(cur => cur.map((x, k) => (k === 0 && x.kind === "game" ? { ...x, myRating: rating } : x)))} />
              ) : (
                <CardFront
                  card={c} hint={isTop ? hint : null} compact={compact}
                  extras={extras[keyOf(c)] ?? null} extrasLoading={!!extrasQuery(c) && !(keyOf(c) in extras)}
                  onGallery={isTop ? (shots, startAt) => setGallery({ shots, start: startAt, title: c.name }) : undefined}
                  onCorrect={isTop && c.kind === "game" ? () => { setCorrectOnFlip(true); setFlipped(true); } : undefined}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Knöpfe */}
      <div className="shrink-0 flex items-center justify-center gap-3" title="Tastatur: ← nicht meins · ↑ würde ich holen · → am Start · I Details · Z rückgängig">
        <RoundButton label="Rückgängig" onClick={undo} disabled={history.length === 0} small>
          <RotateCcw className="w-4 h-4" />
        </RoundButton>
        <RoundButton label={SWIPE_LABELS.out} onClick={() => decide("out")} disabled={!top} tone="out">
          <X className="w-6 h-6" />
        </RoundButton>
        <RoundButton label={SWIPE_LABELS.wish} onClick={() => decide("wish")} disabled={!top} tone="wish">
          <Heart className="w-5 h-5" />
        </RoundButton>
        <RoundButton label={SWIPE_LABELS.in} onClick={() => decide("in")} disabled={!top} tone="in">
          <Check className="w-6 h-6" />
        </RoundButton>
        <RoundButton label="Details" onClick={() => setFlipped(f => !f)} disabled={!top} small>
          <Info className="w-4 h-4" />
        </RoundButton>
      </div>

      {/* Angebote: Fenster von unten */}
      {salesOpen && hasSales && (
        <BottomSheet label="Gerade im Angebot" onClose={() => setSalesOpen(false)}>
          <SheetHeader onClose={() => setSalesOpen(false)} title={saleCounts!.wish > 0
            ? `${saleCounts!.wish} ${saleCounts!.wish === 1 ? "deiner Wunschspiele ist" : "deiner Wunschspiele sind"} gerade reduziert.`
            : "Spiele aus unserer Liste, die gerade reduziert sind."} />
          {sales}
          {theme !== "sale" && themes.some(t => t.key === "sale" && t.count > 0) && (
            <button type="button" onClick={() => { setSalesOpen(false); chooseTheme("sale"); }}
              className="w-full rounded-control border border-line-strong px-4 py-2.5 text-sm font-semibold text-fg hover:border-primary/40">
              Angebote durchswipen
            </button>
          )}
        </BottomSheet>
      )}

      {/* Deine Matches */}
      {matchesOpen && matches && (
        <BottomSheet label="Deine Matches" onClose={() => setMatchesOpen(false)}>
          <SheetHeader onClose={() => setMatchesOpen(false)} title={
            <span className="font-display text-base font-bold text-fg">Deine Matches <span className="text-success tabular-nums">{matches.length}</span></span>
          } />
          <p className="text-xs text-muted">Spiele, bei denen du und andere am Start seid — plant eine Runde!</p>
          <MatchesList matches={matches} />
        </BottomSheet>
      )}

      {gallery && <ScreenshotGallery shots={gallery.shots} start={gallery.start} title={gallery.title} onClose={() => setGallery(null)} />}

      {/* Match */}
      {match && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70" onClick={() => setMatch(null)}>
          <div className="w-full max-w-sm rounded-3xl border border-success/40 p-6 text-center space-y-4"
            style={{ background: "linear-gradient(160deg, rgba(16,185,129,0.25), #121216 65%)" }}
            onClick={e => e.stopPropagation()}>
            <p className="text-4xl" aria-hidden>🎮</p>
            <p className="font-display text-2xl font-extrabold text-fg">Match!</p>
            <p className="text-sm text-fg/85">
              <span className="text-fg font-semibold">{othersLabel(match)}</span>{" "}
              {match.count > 2 ? "sind" : "ist"} bei{" "}
              <span className="text-fg font-semibold">{match.gameName}</span> auch am Start.
            </p>
            <div className="flex flex-col gap-2">
              {match.gameSlug && (
                <Link href={planRoundUrl(match.gameSlug)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-control px-4 py-2.5 text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-fg">
                  <CalendarPlus className="w-4 h-4" /> Runde planen
                </Link>
              )}
              <button type="button" onClick={() => setMatch(null)} className="text-sm text-muted hover:text-fg py-1">Weiter swipen</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RoundButton({
  label, onClick, disabled, children, tone, small,
}: {
  label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode; tone?: SwipeStatus; small?: boolean;
}) {
  const color = tone === "in"
    ? "text-success border-success/40 hover:bg-success-soft"
    : tone === "wish"
      ? "text-rose-300 border-rose-400/40 hover:bg-rose-500/15"
      : tone === "out"
        ? "text-fg/85 border-line-strong hover:bg-line"
        : "text-muted border-line-strong hover:bg-line";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`rounded-full border flex items-center justify-center transition-colors disabled:opacity-30 bg-surface-2 ${color} ${small ? "w-10 h-10" : "w-14 h-14"}`}
    >
      {children}
    </button>
  );
}

const STAMP: Record<SwipeStatus, { text: string; cls: string }> = {
  in: { text: "AM START", cls: "text-success border-emerald-300 -rotate-12 left-4" },
  out: { text: "NICHT MEINS", cls: "text-fg/90 border-gray-200 rotate-12 right-4" },
  wish: { text: "WÜRDE ICH HOLEN", cls: "text-rose-300 border-rose-300 left-1/2 -translate-x-1/2" },
};

/** Farbe der Steam-Bewertung: positiv grün, ausgeglichen gelb, negativ rot */
const reviewTone = (score: number) => (score >= 7 ? "text-success" : score >= 5 ? "text-amber-300" : "text-rose-300");

/** Klick auf ein Bedienelement der Vorderseite: weder umdrehen noch ziehen */
const stop = { onPointerDown: (e: React.PointerEvent) => e.stopPropagation(), onClick: (e: React.MouseEvent) => e.stopPropagation() };

function CardFront({ card, hint, extras, extrasLoading, compact, onGallery, onCorrect }: {
  card: DeckCard; hint: SwipeStatus | null; extras: CardExtras | null; extrasLoading: boolean; compact: boolean;
  /** Screenshot antippen → Galerie (nur oberste Karte) */
  onGallery?: (shots: CardScreenshot[], start: number) => void;
  /** "Stimmt was nicht?" → Rückseite mit Korrektur (nur oberste Listen-Karte) */
  onCorrect?: () => void;
}) {
  const deal = wishDeal(card);
  // Beschreibung abgeschnitten? Dann "mehr" — öffnet den ganzen Text über der Karte
  const descRef = useRef<HTMLParagraphElement>(null);
  const [descCut, setDescCut] = useState(false);
  const [descOpen, setDescOpen] = useState(false);
  useEffect(() => {
    const el = descRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const check = () => setDescCut(el.scrollHeight > el.clientHeight + 2);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [card.fields.description]);
  // Offener Text: Esc schließt, Pfeiltasten wischen solange nicht die Karte weg (Capture vor dem Stapel-Handler)
  useEffect(() => {
    if (!descOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopImmediatePropagation(); setDescOpen(false); }
      else if (e.key.startsWith("Arrow")) e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [descOpen]);
  const f = card.fields;
  const players = formatPlayers(f.minPlayers, f.maxPlayers);
  const avg = card.kind === "game" && card.ratingCount >= MIN_RATINGS_FOR_AVERAGE ? averageRating(card.ratingSum, card.ratingCount) : null;
  const price = formatPrice(card.priceCents, card.priceCurrency);
  const oldPrice = card.discountPercent > 0 && card.priceInitialCents !== null && card.priceCents !== null && card.priceInitialCents > card.priceCents
    ? formatPrice(card.priceInitialCents, card.priceCurrency)
    : null;
  const link = storeLink(card);
  const platforms = f.platforms.map(p => GAME_PLATFORMS[p]).join(" · ");
  const session = labelOf(SESSION_LENGTHS, f.sessionLength);
  const time = formatTimeToBeat(extras?.timeToBeat ?? null);
  const event = card.kind === "game" && card.nextEvent && card.reason !== "event" ? card.nextEvent : null;
  const subs = subscriptionBadges(card.subscriptions);
  const reviews = extras?.reviews ?? null;
  const deck = extras?.deck ?? null;
  const screenshots = compact ? [] : extras?.screenshots ?? [];

  // Steckbrief: nur, was bekannt ist
  const facts: { icon: React.ReactNode; text: string }[] = [];
  if (players) facts.push({ icon: <Users className="w-3.5 h-3.5" />, text: players });
  if (platforms) facts.push({ icon: <Monitor className="w-3.5 h-3.5" />, text: f.crossplay ? `${platforms} · Crossplay` : platforms });
  if (session) facts.push({ icon: <Clock className="w-3.5 h-3.5" />, text: session });
  if (card.releaseYear) facts.push({ icon: <Calendar className="w-3.5 h-3.5" />, text: `Release ${card.releaseYear}` });
  if (time) facts.push({ icon: <Timer className="w-3.5 h-3.5" />, text: time });
  if (event) facts.push({ icon: <CalendarPlus className="w-3.5 h-3.5" />, text: `Event am ${fmtDate(event.startAt)}` });

  return (
    <div className="relative h-full flex flex-col">
      {/* Cover höchstens gut ein Drittel der Karte — auf niedrigen Bildschirmen bleibt Platz für die Infos */}
      <div className="relative shrink-0 max-h-[38%] overflow-hidden">
        <GameCover game={card.name} coverUrl={card.coverUrl} className="w-full aspect-[16/9]" rounded="rounded-none" fallbackVariant="plain" />
        <span className="absolute top-3 left-3 flex flex-col items-start gap-1">
          {card.drop && (
            <span className="flex items-center gap-1 rounded-full bg-orange-600/90 px-2.5 py-1 text-xs font-bold text-fg">
              <Flame className="w-3 h-3" /> Drop der Woche
            </span>
          )}
          {!deal && (
            <span className="rounded-full bg-black/70 border border-line-strong px-2.5 py-1 text-xs font-semibold text-fg">
              {reasonLabel(card)}
            </span>
          )}
        </span>
        {card.discountPercent > 0 && (
          <span className="absolute top-3 right-3 rounded-md bg-rose-600 px-1.5 py-0.5 text-xs font-extrabold text-fg">−{card.discountPercent} %</span>
        )}
        {deal && (
          <span className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-rose-600/90 px-3 py-1.5 text-xs font-bold text-fg">
            <Heart className="w-3.5 h-3.5 shrink-0" /> {deal}
          </span>
        )}
        {hint && (
          <span className={`absolute top-1/2 -translate-y-1/2 border-4 rounded-control px-3 py-1 font-display text-2xl font-extrabold tracking-wider bg-black/40 ${STAMP[hint].cls}`}>
            {STAMP[hint].text}
          </span>
        )}
      </div>
      <div className="flex-1 p-4 pb-3 flex flex-col gap-2 min-h-0 overflow-hidden">
        <div className="shrink-0 flex items-start gap-3">
          <p className="flex-1 min-w-0 text-xl sm:text-2xl font-extrabold tracking-tight text-fg leading-tight line-clamp-2">{card.name}</p>
          {(f.isFree === true || price) && (
            <span className="shrink-0 flex flex-col items-end pt-0.5 leading-tight">
              {f.isFree === true ? (
                <span className="text-sm font-bold text-success">Kostenlos</span>
              ) : (
                <>
                  <span className={`text-sm font-bold ${oldPrice ? "text-rose-300" : "text-fg/90"}`}>{price}</span>
                  {oldPrice && <span className="text-[11px] text-subtle line-through">{oldPrice}</span>}
                </>
              )}
            </span>
          )}
        </div>
        <div className="shrink-0 flex flex-wrap gap-1.5">
          {f.genres.slice(0, 2).map(g => (
            <span key={g} className="text-xs px-2 py-0.5 rounded-full bg-line text-fg/85">{GAME_GENRES[g]}</span>
          ))}
          {f.modes.map(m => (
            <span key={m} className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary-fg">{GAME_MODES[m]}</span>
          ))}
          {unspecifiedMultiplayer(f) && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary-fg" title="Laut Steam mehrspielerfähig — ob Koop oder gegeneinander, ist nicht angegeben">Mehrspieler</span>
          )}
          {f.tags.slice(0, 2).map(t => (
            <span key={t} className="text-xs px-2 py-0.5 rounded-full border border-line-strong text-fg/75">{GAME_TAGS[t]}</span>
          ))}
          {subs.map(b => (
            <span key={b} className="text-xs px-2 py-0.5 rounded-full bg-success-soft text-success">{b}</span>
          ))}
        </div>

        {/* Steckbrief */}
        {facts.length > 0 && (
          <ul className="shrink-0 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-fg/80">
            {facts.map(x => (
              <li key={x.text} className="flex items-center gap-1.5 min-w-0" title={x.text}>
                <span className="text-subtle shrink-0">{x.icon}</span>
                <span className="truncate">{x.text}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Bewertungen */}
        {(reviews || avg !== null || deck || extrasLoading) && <div className="shrink-0 flex items-center gap-x-3 gap-y-1 text-xs flex-wrap">
          {reviews && (
            <span className={`flex items-center gap-1 font-semibold ${reviewTone(reviews.score)}`}
              title={`Steam: ${reviews.positivePercent} % von ${formatCount(reviews.total)} Reviews positiv`}>
              <ThumbsUp className="w-3.5 h-3.5" /> {reviews.label}
              <span className="font-normal text-muted">{reviews.positivePercent} % · {formatCount(reviews.total)}</span>
            </span>
          )}
          {avg !== null && <span className="flex items-center gap-1 text-muted"><StarDisplay value={avg} className="w-3 h-3" /> {formatRating(avg)}</span>}
          {deck && (
            <span className={`rounded px-1.5 py-0.5 font-semibold ${deck === "unsupported" ? "bg-line text-muted" : "bg-sky-500/15 text-sky-300"}`}>
              {DECK_LABELS[deck]}
            </span>
          )}
          {extrasLoading && !reviews && <span className="h-3.5 w-32 rounded bg-line animate-pulse" aria-hidden />}
        </div>}

        {card.kind === "game" && card.tip && (
          <p className="shrink-0 text-xs text-orange-100/90 rounded-lg bg-orange-500/10 border border-orange-400/20 px-2.5 py-1.5 line-clamp-2">
            💬 Empfohlen{card.tip.by ? ` von ${card.tip.by}` : ""}{card.tip.note ? `: „${card.tip.note}“` : ""}
          </p>
        )}
        {/* Beschreibung füllt den freien Platz und blendet am Ende aus, wenn sie nicht ganz passt */}
        {f.description && (
          <div className="relative flex-1 min-h-0">
            <p ref={descRef} className="h-full overflow-hidden text-xs leading-relaxed text-muted"
              style={descCut ? { maskImage: "linear-gradient(to bottom, black calc(100% - 1.25rem), transparent)", WebkitMaskImage: "linear-gradient(to bottom, black calc(100% - 1.25rem), transparent)" } : undefined}>
              {f.description}
            </p>
            {descCut && (
              <button type="button" {...stop} onClick={e => { e.stopPropagation(); setDescOpen(true); }}
                className="absolute bottom-0 right-0 rounded-full bg-surface-2 border border-line-strong px-2 py-0.5 text-[11px] font-semibold text-primary-fg">
                mehr
              </button>
            )}
          </div>
        )}
        {descOpen && f.description && (
          <div className="absolute inset-0 z-20 flex flex-col bg-[#141418]/97 backdrop-blur-sm p-4 animate-fade-in" {...stop}>
            <div className="flex items-center justify-between gap-2 pb-2">
              <p className="font-display text-base font-bold text-fg truncate">{card.name}</p>
              <button type="button" onClick={e => { e.stopPropagation(); setDescOpen(false); }} aria-label="Beschreibung schließen"
                className="shrink-0 grid size-9 place-items-center rounded-full text-muted hover:bg-line hover:text-fg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="flex-1 overflow-y-auto overscroll-contain text-sm leading-relaxed text-fg/85" style={{ touchAction: "pan-y" }}>{f.description}</p>
          </div>
        )}

        {/* Screenshots */}
        {screenshots.length > 0 ? (
          <div className={`shrink-0 grid gap-1.5 grid-cols-3 ${f.description ? "" : "mt-auto"}`}>
            {screenshots.map((s, i) => (
              <button key={s.thumb} type="button" disabled={!onGallery} aria-label={`Screenshot ${i + 1} vergrößern`}
                {...stop} onClick={e => { e.stopPropagation(); onGallery?.(screenshots, i); }}
                className="block rounded-md overflow-hidden bg-line focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-default">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.thumb} alt="" loading="lazy" draggable={false} className="pointer-events-none w-full aspect-video object-cover" />
              </button>
            ))}
          </div>
        ) : extrasLoading && !compact && (
          <div className={`shrink-0 grid gap-1.5 grid-cols-3 ${f.description ? "" : "mt-auto"}`} aria-hidden>
            {[0, 1, 2].map(i => <span key={i} className="w-full aspect-video rounded-md bg-line animate-pulse" />)}
          </div>
        )}

        {link && (card.kind === "game" || card.source === "free") && (
          <a href={link.href} target="_blank" rel="noreferrer"
            {...stop}
            className={`shrink-0 self-start inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold max-lg:min-h-10 ${
              deal ? "bg-rose-600 hover:bg-rose-500 text-fg" : "bg-line hover:bg-line text-primary-fg"
            }`}>
            {link.label} <ExternalLink className="w-3 h-3" />
          </a>
        )}
        <div className="shrink-0 mt-auto flex items-center gap-2 min-h-[28px]">
          {card.kind === "game" && card.inPeople.length > 0 ? (
            <>
              <span className="flex -space-x-2">
                {card.inPeople.slice(0, 5).map(p => (
                  <PersonAvatar key={p.id} name={p.name} image={p.image} />
                ))}
              </span>
              <span className="min-w-0 truncate text-xs">
                <span className="text-success">{card.inCount} am Start</span>
                {card.wishCount > 0 && <span className="text-rose-300/90"> · {card.wishCount} {card.wishCount === 1 ? "will" : "wollen"} es holen</span>}
              </span>
            </>
          ) : (
            <span className="min-w-0 text-xs text-subtle">
              {card.kind !== "discover"
                ? "Noch niemand am Start"
                : card.source === "steam_soon" || card.source === "upcoming"
                  ? "Erscheint bald — „Am Start“ heißt: du holst es dir zum Release"
                  : "Neu für uns — „Am Start“ nimmt es in die Liste auf"}
            </span>
          )}
          {onCorrect && (
            <button type="button" {...stop} onClick={e => { e.stopPropagation(); onCorrect(); }}
              className="ml-auto shrink-0 inline-flex items-center gap-1 text-[11px] text-subtle hover:text-fg">
              <Pencil className="w-3 h-3" /> Stimmt was nicht?
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function PersonAvatar({ name, image }: { name: string; image: string | null }) {
  return image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={image} alt={name} title={name} className="w-7 h-7 rounded-full ring-2 ring-[#141418] object-cover" />
  ) : (
    <span title={name} className="w-7 h-7 rounded-full ring-2 ring-[#141418] bg-line flex items-center justify-center text-xs text-fg/85">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function CardBack({ card, onClose, onRated, startCorrecting = false }: {
  card: DeckCard; onClose: () => void; onRated: (rating: number | null) => void;
  /** Direkt mit "Angaben korrigieren" öffnen */
  startCorrecting?: boolean;
}) {
  const [correcting, setCorrecting] = useState(startCorrecting && card.kind === "game");
  const [fields, setFields] = useState(card.fields);
  const [rating, setRating] = useState(card.kind === "game" ? card.myRating : null);
  const [saving, setSaving] = useState(false);
  const players = formatPlayers(fields.minPlayers, fields.maxPlayers);

  async function rate(next: number | null) {
    if (card.kind !== "game") return;
    const prev = rating;
    setRating(next);
    setSaving(true);
    try {
      const res = await fetch(`/api/games/${encodeURIComponent(card.slug)}/reaction`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Speichern fehlgeschlagen");
      onRated(next);
      toast.success(next ? "Bewertung gespeichert" : "Bewertung entfernt");
    } catch (err) {
      setRating(prev);
      toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  }

  // Antippen der Rückseite dreht zurück — außer auf Bedienelementen, beim Korrigieren oder beim Markieren von Text
  function onBackClick(e: React.MouseEvent) {
    if (correcting) return;
    if ((e.target as HTMLElement).closest("a, button, input, textarea, select, label, form, [role='radiogroup'], [role='slider']")) return;
    if (window.getSelection()?.toString()) return;
    onClose();
  }

  const store = card.kind === "discover" ? storeLink(card) : null;

  return (
    <div className="h-full flex flex-col cursor-pointer" onClick={onBackClick}>
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-line">
        <p className="font-display text-base font-bold text-fg truncate">{card.name}</p>
        <button type="button" onClick={onClose} className="text-xs font-semibold text-primary-fg hover:text-primary-fg shrink-0">Zurück zur Karte</button>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {correcting && card.kind === "game" ? (
          <CorrectFieldsForm slug={card.slug} current={fields} onDone={saved => { if (saved) setFields(saved); setCorrecting(false); }} />
        ) : (
          <>
            {fields.description && <p className="text-fg/85 leading-relaxed">{fields.description}</p>}
            <dl className="grid grid-cols-2 gap-2">
              <Fact label="Spieler">{players ?? "unbekannt"}</Fact>
              <Fact label="Rundenlänge">{labelOf(SESSION_LENGTHS, fields.sessionLength) ?? "unbekannt"}</Fact>
              <Fact label="Plattformen">
                {fields.platforms.map(p => GAME_PLATFORMS[p]).join(", ") || "unbekannt"}
                {fields.crossplay && <span className="text-primary-fg"> · Crossplay</span>}
              </Fact>
              <Fact label="Spielmodus">{modeLabels(fields).join(", ") || "unbekannt"}</Fact>
            </dl>
            <p className="text-subtle">Herkunft: {sourceDetail(card)}</p>

            {card.kind === "game" && card.nextEvent && (
              <Link href={`/tournament/${card.nextEvent.id}`} className="flex items-center gap-2 rounded-control bg-warning-soft border border-warning/30 px-3 py-2 text-warning">
                <CalendarPlus className="w-4 h-4 shrink-0" />
                <span className="flex-1 truncate">{card.nextEvent.title} · {fmtDate(card.nextEvent.startAt)}</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </Link>
            )}

            {card.kind === "game" && card.inPeople.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-subtle">Am Start ({card.inCount})</p>
                <div className="flex flex-wrap gap-1.5">
                  {card.inPeople.map(p => (
                    <span key={p.id} className="flex items-center gap-1.5 rounded-full bg-line pr-2.5">
                      <PersonAvatar name={p.name} image={p.image} />
                      <span className="text-fg/90">{p.name}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {card.kind === "game" ? (
              <>
                <div className="space-y-1">
                  <p className="text-subtle">{rating ? "Deine Bewertung" : "Schon gespielt? Bewerte es"}</p>
                  <StarRatingInput value={rating} onChange={rate} disabled={saving} size="md" />
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button type="button" onClick={() => setCorrecting(true)} className="inline-flex items-center gap-1.5 text-muted hover:text-fg">
                    <Pencil className="w-3.5 h-3.5" /> Angaben korrigieren
                  </button>
                  <Link href={`/spiele/${card.slug}`} className="inline-flex items-center gap-0.5 font-semibold text-primary-fg hover:text-primary-fg">
                    Zur Spielseite <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </>
            ) : (
              <>
                {store && (
                  <a href={store.href} target="_blank" rel="noreferrer"
                    className="flex items-center justify-center gap-2 w-full rounded-control px-4 py-3 text-sm font-bold text-fg shadow-lg ring-1 ring-sky-300/40 bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-500 hover:to-blue-600 active:scale-[0.98] transition">
                    <ExternalLink className="w-4 h-4" /> {store.label}
                  </a>
                )}
                <p className="text-subtle">
                  Steht noch nicht in unserer Spieleliste. Sag „Am Start“, dann nehmen wir es auf — danach kannst du es bewerten und
                  Angaben ergänzen.
                  {card.releaseDate && <> Erscheint am {fmtDay(card.releaseDate)}.</>}
                </p>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-control bg-surface-2 border border-line px-3 py-2">
      <dt className="text-xs uppercase tracking-wider text-subtle">{label}</dt>
      <dd className="text-fg mt-0.5">{children}</dd>
    </div>
  );
}
