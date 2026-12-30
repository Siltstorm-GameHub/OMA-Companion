"use client";

// /spiele: GameSwipe im Vollbild oder „Alle Spiele“ als Bilderwand. Filter und Sortierung stehen in der Adresse (list-url.ts).

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useGuestGate } from "@/components/GuestGate";
import AddGameModal from "@/components/games/AddGameModal";
import GameCard, { type Face } from "@/components/games/GameCard";
import SwipeDeck from "@/components/games/SwipeDeck";
import SwipeStage from "@/components/games/SwipeStage";
import { saveChoice } from "@/components/games/save-choice";
import { BottomSheet, SheetHeader } from "@/components/games/swipe-ui";
import { Check, ChevronDown, ChevronRight, Circle, Copy, Dices, Gamepad2, Gift, Heart, Plus, Search, SearchX, Settings2, ShieldCheck, Tag, Users, X } from "@/components/icons";
import type { SwipeDeckData } from "@/lib/games/deck";
import { EMPTY_FILTERS, GAME_SORTS, filterGames, sortGames, type GameFilters, type GameListItem, type GameSort } from "@/lib/games/filter";
import { rememberSpot, takeScroll } from "@/lib/games/list-return";
import { listQuery, parseListParams, wantsList } from "@/lib/games/list-url";
import { GAME_PLATFORMS, GAME_SUBSCRIPTIONS, SESSION_LENGTHS, type GameSubscription } from "@/lib/games/options";
import { PLAY_GENRES } from "@/lib/games/play-genres";
import type { SwipeStatus } from "@/lib/games/swipe";
import FilterFields, { ALL_SUBS, playersLabel, toggle } from "./FilterFields";
import RandomGame from "./RandomGame";

const side = "inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-control border border-line-strong bg-surface px-3 text-sm font-bold text-fg transition-colors hover:border-rose-400/60 disabled:opacity-40";
const go = "inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-control bg-rose-400 px-3.5 text-sm font-extrabold text-canvas transition-colors hover:bg-rose-300";
const chip = "inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-bold transition-colors";

export default function GameListClient({ games: loaded, faces, openAdd, pendingCount, isModerator, tabs, sales, saleCounts, swipe, me }: {
  games: GameListItem[];
  /** Bis zu drei Leute je Spiel, die am Start sind (ohne einen selbst) */
  faces: Record<string, Face[]>;
  openAdd: boolean;
  pendingCount: number;
  isModerator: boolean;
  /** Reiter des Games-Bereichs (serverseitig gerendert, siehe GamesSectionTabs) */
  tabs?: ReactNode;
  /** "Gerade im Angebot" für das Angebots-Fenster in GameSwipe (serverseitig gerendert, siehe GameSalesStrip) */
  sales?: ReactNode;
  /** Angebote gesamt / davon eigene Wunschspiele (Angebots-Knopf in GameSwipe) */
  saleCounts?: { total: number; wish: number } | null;
  /** Erster Swipe-Stapel (nur für angemeldete Mitglieder) */
  swipe?: SwipeDeckData | null;
  /** Eigener Name und Bild (Match-Fenster) */
  me?: { name: string; image: string | null } | null;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const { openGate } = useGuestGate();
  const [view, setView] = useState<"swipe" | "list">(() => (swipe && !wantsList(params) ? "swipe" : "list"));
  const [{ filters, sort }, setList] = useState(() => parseListParams(params));
  const [showFilters, setShowFilters] = useState(false);
  const [random, setRandom] = useState(false);
  const [addOpen, setAddOpen] = useState(openAdd);
  const [choosing, setChoosing] = useState<string | null>(null);
  // Eigene Wahl sofort zeigen, der Server zieht nach
  const [picked, setPicked] = useState<Record<string, SwipeStatus | null>>({});

  useEffect(() => { const y = takeScroll(); if (y !== null) window.scrollTo(0, y); }, []);

  // Adresse mitführen, damit neu geladene und geteilte Links dieselbe Liste zeigen
  const query = view === "list" ? listQuery(filters, sort) : "";
  useEffect(() => {
    if (window.location.search === (query && `?${query}`)) return;
    const t = setTimeout(() => window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`), 150);
    return () => clearTimeout(t);
  }, [query]);

  const games = useMemo(() => loaded.map(g => {
    if (!(g.id in picked) || picked[g.id] === g.myStatus) return g;
    return { ...g, myStatus: picked[g.id], inCount: g.inCount + Number(picked[g.id] === "in") - Number(g.myStatus === "in") };
  }), [loaded, picked]);
  const visible = useMemo(() => sortGames(filterGames(games, filters), sort), [games, filters, sort]);
  const hidden = useMemo(() => filterGames(games, { ...filters, showOut: true }).length - filterGames(games, filters).length, [games, filters]);
  const saleGames = useMemo(() => visible.filter(g => g.discountPercent > 0 && !g.isFree && g.myStatus !== "out"), [visible]);
  const saleWishes = saleGames.filter(g => g.myStatus === "wish").length;

  const set = <K extends keyof GameFilters>(key: K, v: GameFilters[K]) => setList(l => ({ ...l, filters: { ...l.filters, [key]: v } }));
  const setSort = (s: GameSort) => setList(l => ({ ...l, sort: s }));
  const reset = () => setList(l => ({ ...l, filters: { ...EMPTY_FILTERS, q: l.filters.q } }));
  const closeFilters = useCallback(() => setShowFilters(false), []);
  const closeRandom = useCallback(() => setRandom(false), []);

  async function choose(g: GameListItem, status: SwipeStatus | null) {
    setChoosing(null);
    const before = g.myStatus;
    setPicked(p => ({ ...p, [g.id]: status }));
    if (!(await saveChoice(g.slug, status))) { setPicked(p => ({ ...p, [g.id]: before })); return; }
    router.refresh();
    if (status === "out" && !filters.showOut) toast.success(`„${g.name}“ ausgeblendet`, { action: { label: "Rückgängig", onClick: () => choose({ ...g, myStatus: status }, before) } });
  }

  // Schnellfilter; alles Gesetzte steht vorn und lässt sich antippen, um es zu entfernen
  const quick = [
    ...(me ? ([["in", "Am Start", Check, "text-success"], ["wish", "Wunschliste", Heart, "text-rose-400"], ["open", "Noch offen", Circle, "text-muted"]] as const)
      .map(([key, label, icon, color]) => ({ label, icon, color, on: filters.mine === key, flip: () => set("mine", filters.mine === key ? null : key) })) : []),
    { label: "Koop", icon: Users, color: "text-primary-fg", on: filters.modes.includes("coop"), flip: () => set("modes", toggle(filters.modes, "coop")) },
    { label: "Kostenlos", icon: Gift, color: "text-amber-300", on: filters.freeOnly, flip: () => set("freeOnly", !filters.freeOnly) },
    { label: "Im Angebot", icon: Tag, color: "text-rose-400", on: filters.onSaleOnly, flip: () => set("onSaleOnly", !filters.onSaleOnly) },
  ];
  const allSubs = filters.subscriptions.length === ALL_SUBS.length;
  const active = [
    ...quick.filter(q => q.on),
    ...(filters.players !== null ? [{ label: `Zu ${playersLabel(filters.players)}`, flip: () => set("players", null) }] : []),
    ...(filters.modes.includes("pvp") ? [{ label: "Gegeneinander", flip: () => set("modes", toggle(filters.modes, "pvp")) }] : []),
    ...(filters.genre ? [{ label: filters.genre === "none" ? "Ohne Genre" : PLAY_GENRES[filters.genre], flip: () => set("genre", null) }] : []),
    ...filters.platforms.map(p => ({ label: GAME_PLATFORMS[p], flip: () => set("platforms", toggle(filters.platforms, p)) })),
    ...(filters.crossplayOnly ? [{ label: "Crossplay", flip: () => set("crossplayOnly", false) }] : []),
    ...(filters.sessionLength ? [{ label: SESSION_LENGTHS[filters.sessionLength], flip: () => set("sessionLength", null) }] : []),
    ...(allSubs ? [{ label: "Im Abo", flip: () => set("subscriptions", []) }]
      : filters.subscriptions.map(s => ({ label: GAME_SUBSCRIPTIONS[s as GameSubscription], flip: () => set("subscriptions", toggle(filters.subscriptions, s)) }))),
    ...(filters.showOut ? [{ label: "Auch „Nicht meins“", flip: () => set("showOut", false) }] : []),
  ];

  // GameSwipe im Vollbild: nur die Bereichs-Reiter und der Stapel, die Seite scrollt nicht (SwipeStage)
  if (view === "swipe" && swipe) {
    return (
      <div className="px-5 pt-0 sm:px-6 sm:pt-4 max-w-5xl trio:max-w-6xl mx-auto w-full min-w-0 space-y-3 animate-fade-in short:animate-none">
        {tabs}
        <SwipeStage>
          <SwipeDeck initial={swipe} me={me ?? null} onShowList={() => { setView("list"); window.scrollTo(0, 0); }} sales={sales} saleCounts={saleCounts ?? null} />
        </SwipeStage>
      </div>
    );
  }

  const count = `${visible.length} ${visible.length === 1 ? "Spiel" : "Spiele"}`;
  const q = filters.q.trim();
  const tools = (
    <>
      <button type="button" onClick={() => setRandom(true)} disabled={visible.length === 0} className={side}><Dices className="size-4.5" /> Zufall</button>
      <label className="relative">
        <span className="sr-only">Sortierung</span>
        <select value={sort} onChange={e => setSort(e.target.value as GameSort)} className={`${side} appearance-none pr-8`}>
          {(Object.keys(GAME_SORTS) as GameSort[]).map(k => <option key={k} value={k}>{GAME_SORTS[k]}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
      </label>
    </>
  );

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-3 px-5 pb-6 animate-fade-in sm:px-6 sm:pt-4">
      {tabs}
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto font-display text-2xl font-extrabold tracking-tight text-fg sm:text-3xl">Alle Spiele</h1>
        {swipe && <button type="button" onClick={() => { setView("swipe"); window.scrollTo(0, 0); }} className={go}><Copy className="size-4" /> Wischen</button>}
        <Link href="/spiele/gruppe" className={side}><Users className="size-4" /> <span>Was zocken<span className="max-sm:sr-only"> wir</span>?</span></Link>
        <button type="button" onClick={() => setAddOpen(true)} className={`${side} max-sm:hidden`}><Plus className="size-4" /> Spiel hinzufügen</button>
        {isModerator && <Link href="/spiele/verwalten" className={side}><ShieldCheck className="size-4" /> Verwalten</Link>}
      </div>

      {isModerator && pendingCount > 0 && (
        <Link href="/spiele/verwalten" className="flex items-center gap-2 rounded-control border border-warning/30 bg-warning-soft px-3 py-2.5 text-xs text-warning transition-colors hover:border-warning/50">
          <ShieldCheck className="size-4" />
          {pendingCount} {pendingCount === 1 ? "Vorschlag wartet" : "Vorschläge warten"} auf Freischaltung →
        </Link>
      )}

      {games.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-2xl border border-line bg-surface p-10 text-center">
          <Gamepad2 className="size-8 text-subtle" />
          <p className="font-semibold text-fg">Die Spieleliste ist noch leer</p>
          <button type="button" onClick={() => setAddOpen(true)} className={go}><Plus className="size-4" /> Erstes Spiel hinzufügen</button>
          {isModerator && <p className="text-sm text-muted">Oder übernimm alle Spiele aus Events und Profilen unter <Link href="/spiele/verwalten" className="font-bold text-primary-fg">Verwalten</Link>.</p>}
        </div>
      ) : (
        <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_15.5rem] xl:items-start xl:gap-5">
          <div className="min-w-0 space-y-3">
            {/* Suche und Schnellfilter bleiben beim Scrollen stehen (Handy quer: zu wenig Platz) */}
            <div className="sticky top-[calc(env(safe-area-inset-top)+3.25rem)] z-20 -mx-5 space-y-2 bg-canvas px-5 pb-2 pt-3 sm:-mx-6 sm:px-6 lg:top-[4.5rem] xl:mr-0 xl:pr-0 short:static">
              <div className="flex gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                  <input value={filters.q} onChange={e => set("q", e.target.value.slice(0, 80))} placeholder={`${games.length} Spiele durchsuchen`} aria-label="Spiel suchen" enterKeyHint="search"
                    className="min-h-11 w-full rounded-control border border-line-strong bg-surface pl-9 pr-10 text-base text-fg placeholder:text-muted focus:border-rose-400 focus:outline-none sm:text-sm" />
                  {filters.q && <button type="button" onClick={() => set("q", "")} aria-label="Suche leeren" className="absolute right-0 top-0 grid size-11 place-items-center text-muted hover:text-fg"><X className="size-3.5" /></button>}
                </div>
                <button type="button" onClick={() => setShowFilters(true)} aria-label={active.length > 0 ? `Filter, ${active.length} gesetzt` : "Filter"} className={`${side} relative xl:hidden ${active.length > 0 ? "border-rose-400 text-rose-400" : ""}`}>
                  <Settings2 className="size-4.5" /> <span className="max-sm:sr-only">Filter</span>
                  {active.length > 0 && <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-rose-400 text-xs font-extrabold text-canvas" aria-hidden>{active.length}</span>}
                </button>
                <div className="flex gap-2 max-md:hidden">{tools}</div>
              </div>
              <div className="-mx-5 flex gap-2 overflow-x-auto px-5 scrollbar-none sm:mx-0 sm:px-0" role="group" aria-label="Schnellfilter">
                {active.map(f => <button key={f.label} type="button" onClick={f.flip} aria-label={`Filter ${f.label} entfernen`} className={`${chip} border-rose-400 bg-rose-400 text-canvas`}><X className="size-3.5" /> {f.label}</button>)}
                {quick.filter(f => !f.on).map(f => <button key={f.label} type="button" onClick={f.flip} className={`${chip} border-line-strong bg-surface text-fg hover:border-rose-400/60`}><f.icon className={`size-3.5 ${f.color}`} /> {f.label}</button>)}
              </div>
            </div>

            {saleGames.length > 0 && !filters.onSaleOnly && !q && (
              <button type="button" onClick={() => set("onSaleOnly", true)} className="flex min-h-11 w-full items-center gap-2.5 rounded-control border border-rose-400/40 bg-[#2a1220] px-3.5 text-left text-sm text-fg/85 transition-colors hover:border-rose-400">
                <Tag className="size-4.5 shrink-0 text-rose-400" />
                <span className="flex-1"><b className="text-fg">{saleGames.length} im Angebot</b>{saleWishes > 0 && `, ${saleWishes} von deiner Wunschliste`}</span>
                <ChevronRight className="size-4 shrink-0" />
              </button>
            )}

            <div className="flex items-center justify-between gap-2 md:hidden">
              <p className="whitespace-nowrap text-sm text-muted max-[359px]:hidden">{count}</p>
              <div className="flex gap-2">{tools}</div>
            </div>
            <p className="sr-only" role="status">{count}</p>

            {visible.length === 0 ? (
              <div className="grid justify-items-center gap-3 rounded-2xl border border-line bg-surface p-6 text-center">
                <SearchX className="size-8 text-muted" />
                <p className="font-bold text-fg">{q && active.length === 0 ? `„${q}“ haben wir noch nicht` : "Kein passendes Spiel gefunden"}</p>
                {active.length > 0 && <button type="button" onClick={reset} className={side}>Filter zurücksetzen</button>}
                {q.length >= 2 && <button type="button" onClick={() => setAddOpen(true)} className={`${go} max-w-full`}><Plus className="size-4 shrink-0" /> <span className="truncate">„{q}“ hinzufügen</span></button>}
              </div>
            ) : (
              <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 2xl:grid-cols-5">
                {visible.map(g => (
                  <li key={g.id}>
                    <GameCard game={g} onOpen={() => rememberSpot(g.slug, query)} faces={faces[g.id] ?? []} choosing={choosing === g.id}
                      onChoosing={open => (me ? setChoosing(open ? g.id : null) : openGate())} onChoose={s => choose(g, s)} />
                  </li>
                ))}
              </ul>
            )}

            {visible.length > 0 && (
              <button type="button" onClick={() => setAddOpen(true)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 border-dashed border-line-strong px-4 text-left text-sm text-muted transition-colors hover:border-rose-400/60">
                <Plus className="size-5 shrink-0 text-rose-400" /><span className="flex-1"><b className="text-fg">Fehlt ein Spiel?</b> Füg es hinzu</span><ChevronRight className="size-4 shrink-0" />
              </button>
            )}
            {hidden > 0 && (
              <p className="text-center text-sm text-muted">{hidden} mit „Nicht meins“ ausgeblendet. <button type="button" onClick={() => set("showOut", true)} className="min-h-11 px-1 font-bold text-fg underline underline-offset-4">Zeigen</button></p>
            )}
          </div>

          <aside aria-label="Filter" className="sticky top-22 max-h-[calc(100dvh-6.5rem)] space-y-4 overflow-y-auto rounded-2xl border border-line bg-surface p-4 shadow-card scrollbar-none max-xl:hidden">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-fg">{visible.length === games.length ? `${games.length} Spiele` : `${visible.length} von ${games.length} Spielen`}</p>
              {active.length > 0 && <button type="button" onClick={reset} className="text-xs font-semibold text-muted hover:text-fg">Zurücksetzen</button>}
            </div>
            <FilterFields filters={filters} set={set} member={!!me} />
          </aside>
        </div>
      )}

      {showFilters && (
        <BottomSheet label="Filter" onClose={closeFilters}>
          <SheetHeader title={<span className="flex items-baseline gap-3"><h2 className="font-display text-xl font-extrabold text-fg">Filter</h2>{active.length > 0 && <button type="button" onClick={reset} className="min-h-9 text-sm font-semibold text-muted hover:text-fg">Zurücksetzen</button>}</span>} onClose={closeFilters} />
          <FilterFields filters={filters} set={set} member={!!me} />
          <div className="sticky -bottom-4 -mx-4 -mb-4 bg-surface px-4 pb-4 pt-2"><button type="button" onClick={closeFilters} className={`${go} min-h-12 w-full text-base`}>{visible.length === 0 ? "Kein Treffer, schließen" : `${count} anzeigen`}</button></div>
        </BottomSheet>
      )}
      {random && visible.length > 0 && <RandomGame games={visible} faces={faces} onOpen={slug => rememberSpot(slug, query)} onClose={closeRandom} />}
      <AddGameModal open={addOpen} onClose={() => setAddOpen(false)} initialQuery={q} />
    </div>
  );
}
