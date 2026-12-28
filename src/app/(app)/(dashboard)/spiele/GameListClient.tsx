"use client";

import { PLAY_GENRES, PLAY_GENRE_KEYS } from "@/lib/games/play-genres";
import { useMemo, useState, type ReactNode } from "react";
import { buttonClasses } from "@/components/ui/button-styles";
import Link from "next/link";
import { useRouter } from "next/navigation";
import GameCard from "@/components/games/GameCard";
import SwipeDeck from "@/components/games/SwipeDeck";
import SwipeStage from "@/components/games/SwipeStage";
import GameCover from "@/components/GameCover";
import { AREAS, AreaHeader, goClasses, sideClasses, SideLink, Stat } from "@/components/games/look";
import type { SwipeDeckData } from "@/lib/games/deck";
import AddGameModal from "@/components/games/AddGameModal";
import { Chip } from "@/components/games/GameFieldsForm";
import { ChevronDown, Dices, Copy, Gamepad2, LayoutGrid, Plus, Search, SearchX, Settings2, ShieldCheck, Users, X } from "@/components/icons";
import {
  EMPTY_FILTERS, GAME_SORTS, filterGames, sortGames,
  type GameFilters, type GameListItem, type GameSort,
} from "@/lib/games/filter";
import {
  GAME_PLATFORMS, GAME_SUBSCRIPTIONS, SESSION_LENGTHS,
  type GameMode, type GamePlatform, type GameSubscription,
} from "@/lib/games/options";

const PLAYER_CHOICES = [1, 2, 3, 4, 5, 6, 8];
const playersLabel = (n: number) => (n === PLAYER_CHOICES[PLAYER_CHOICES.length - 1] ? `${n}+` : `${n}`);
const ALL_SUBS = Object.keys(GAME_SUBSCRIPTIONS) as GameSubscription[];

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter(x => x !== v) : [...list, v];
}

export default function GameListClient({
  games, initialQuery, initialSort = "popular", openAdd, pendingCount, isModerator, tabs, sales, saleCounts, swipe, me, initialView = "list",
}: {
  games: GameListItem[];
  initialQuery: string;
  initialSort?: GameSort;
  openAdd: boolean;
  pendingCount: number;
  isModerator: boolean;
  /** Reiter des Games-Bereichs (serverseitig gerendert, siehe GamesSectionTabs) */
  tabs?: ReactNode;
  /** "Gerade im Angebot" (serverseitig gerendert, siehe GameSalesStrip) — Liste: als Leiste, GameSwipe: im Angebots-Fenster */
  sales?: ReactNode;
  /** Angebote gesamt / davon eigene Wunschspiele (Angebots-Knopf in GameSwipe) */
  saleCounts?: { total: number; wish: number } | null;
  /** Erster Swipe-Stapel (nur für angemeldete Mitglieder) */
  swipe?: SwipeDeckData | null;
  /** Eigener Name und Bild (Match-Fenster) */
  me?: { name: string; image: string | null } | null;
  /** Startansicht: Swipen (Standard für Mitglieder) oder Liste (Suche, Sortierung, ?ansicht=liste) */
  initialView?: "swipe" | "list";
}) {
  const [view, setView] = useState<"swipe" | "list">(swipe ? initialView : "list");
  const router = useRouter();
  const [filters, setFilters] = useState<GameFilters>({ ...EMPTY_FILTERS, q: initialQuery });
  const [sort, setSort] = useState<GameSort>(initialSort);
  const [showFilters, setShowFilters] = useState(false);
  const [addOpen, setAddOpen] = useState(openAdd);

  const visible = useMemo(() => sortGames(filterGames(games, filters), sort), [games, filters, sort]);
  const set = <K extends keyof GameFilters>(key: K, v: GameFilters[K]) => setFilters(f => ({ ...f, [key]: v }));
  const allSubs = filters.subscriptions.length === ALL_SUBS.length;
  const resetFilters = () => setFilters({ ...EMPTY_FILTERS, q: filters.q });
  const covers = useMemo(() => games.filter(g => g.coverUrl).slice(0, 3), [games]);
  const toggleMode = (m: GameMode) => set("modes", toggle(filters.modes, m));
  // Jeder gesetzte Filter als Chip zum Entfernen
  const activeFilters: { label: string; clear: () => void }[] = [
    ...(filters.players !== null ? [{ label: `Zu ${playersLabel(filters.players)}`, clear: () => set("players", null) }] : []),
    ...filters.modes.map(m => ({ label: m === "coop" ? "Koop" : "Gegeneinander", clear: () => toggleMode(m) })),
    ...(filters.freeOnly ? [{ label: "Kostenlos", clear: () => set("freeOnly", false) }] : []),
    ...(filters.onSaleOnly ? [{ label: "Im Angebot", clear: () => set("onSaleOnly", false) }] : []),
    ...(filters.mineOnly ? [{ label: "Meine", clear: () => set("mineOnly", false) }] : []),
    ...(filters.genre ? [{ label: filters.genre === "none" ? "Ohne Genre" : PLAY_GENRES[filters.genre], clear: () => set("genre", null) }] : []),
    ...filters.platforms.map(p => ({ label: GAME_PLATFORMS[p], clear: () => set("platforms", toggle(filters.platforms, p)) })),
    ...(filters.crossplayOnly ? [{ label: "Crossplay", clear: () => set("crossplayOnly", false) }] : []),
    ...(allSubs ? [{ label: "Im Abo", clear: () => set("subscriptions", []) }] : filters.subscriptions.map(b => ({ label: GAME_SUBSCRIPTIONS[b as GameSubscription], clear: () => set("subscriptions", toggle(filters.subscriptions, b)) }))),
    ...(filters.sessionLength ? [{ label: SESSION_LENGTHS[filters.sessionLength], clear: () => set("sessionLength", null) }] : []),
  ];
  const filterCount = activeFilters.length;
  const pickRandom = () => {
    if (visible.length === 0) return;
    router.push(`/spiele/${visible[Math.floor(Math.random() * visible.length)].slug}`);
  };

  // GameSwipe im Vollbild: nur die Bereichs-Reiter und der Stapel, die Seite scrollt nicht (SwipeStage)
  if (view === "swipe" && swipe) {
    return (
      <div className="px-5 pt-0 sm:px-6 sm:pt-4 max-w-5xl trio:max-w-6xl mx-auto w-full min-w-0 space-y-3 animate-fade-in short:animate-none">
        {tabs}
        <SwipeStage>
          <SwipeDeck initial={swipe} me={me ?? null} onShowList={() => setView("list")} sales={sales} saleCounts={saleCounts ?? null} />
        </SwipeStage>
      </div>
    );
  }

  return (
    <div className="px-5 pt-0 sm:p-6 max-w-5xl mx-auto w-full min-w-0 space-y-5 animate-fade-in pb-28 sm:pb-6">
      {tabs}
      <AreaHeader area="gameSwipe" stats={<><Stat icon={Gamepad2}>{games.length} {games.length === 1 ? "Spiel" : "Spiele"}</Stat>{swipe && <Stat icon={LayoutGrid}>{swipe.remaining > 0 ? `${swipe.remaining.toLocaleString("de-DE")} offen` : "Alles gewischt"}</Stat>}</>}
        art={<span className="flex">{covers.map((g, i) => <span key={g.id} className={`-ml-5 block overflow-hidden rounded-xl shadow-pop ${["-rotate-6", "z-10 -translate-y-1", "rotate-6"][i]}`}><GameCover game={g.name} coverUrl={g.coverUrl} className="h-16 w-12 sm:h-24 sm:w-18" rounded="rounded-xl" fallbackVariant="plain" /></span>)}</span>}>
        <div className="mt-4 flex flex-wrap gap-2.5">
          {swipe && <button type="button" onClick={() => setView("swipe")} className={`${goClasses} max-sm:flex-1`} style={{ background: AREAS.gameSwipe.color }}><Copy className="size-4" /> Wischen</button>}
          <SideLink href="/spiele/gruppe" className="max-sm:flex-1"><Users className="size-4" /> Was zocken wir?</SideLink>
          <button type="button" onClick={() => setAddOpen(true)} className={`${sideClasses} max-sm:hidden`}><Plus className="size-4" /> Spiel hinzufügen</button>
        </div>
      </AreaHeader>

      {isModerator && pendingCount > 0 && (
        <Link href="/admin/spiele" className="flex items-center gap-2 rounded-control border border-warning/30 bg-warning-soft px-3 py-2.5 text-xs text-warning transition-colors hover:border-warning/50">
          <ShieldCheck className="size-4" />
          {pendingCount} {pendingCount === 1 ? "Vorschlag wartet" : "Vorschläge warten"} auf Freischaltung →
        </Link>
      )}

      {/* "Gerade im Angebot" (schmale Leiste) */}
      {sales}

      <div className="space-y-3">
        {/* Suche, Filter, Zufall */}
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <input
              value={filters.q}
              onChange={e => set("q", e.target.value)}
              placeholder={`${games.length} Spiele durchsuchen`}
              aria-label="Spiel suchen"
              className="min-h-11 w-full rounded-control border border-line bg-surface-2 pl-9 pr-10 text-sm text-fg placeholder:text-subtle focus:border-primary focus:outline-none"
            />
            {filters.q && (
              <button type="button" onClick={() => set("q", "")} aria-label="Suche leeren"
                className="absolute right-0 top-0 grid size-11 place-items-center text-subtle hover:text-fg">
                <X className="size-3.5" />
              </button>
            )}
          </div>
          <button type="button" onClick={() => setShowFilters(v => !v)} aria-expanded={showFilters} aria-controls="spiele-filter"
            className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-control border px-3.5 text-sm font-bold transition-colors ${
              filterCount > 0 || showFilters ? "border-primary/60 bg-primary/10 text-primary-fg" : "border-line-strong text-fg hover:border-primary/40"}`}>
            <Settings2 className="size-4" /> Filter{filterCount > 0 ? ` ${filterCount}` : ""}
          </button>
          <button type="button" onClick={pickRandom} disabled={visible.length === 0} title="Zufälliges Spiel aus den Treffern"
            aria-label="Zufälliges Spiel aus den Treffern"
            className="grid size-11 shrink-0 place-items-center rounded-control border border-line-strong text-fg/85 transition-colors hover:border-primary/40 hover:text-primary-fg disabled:opacity-40">
            <Dices className="size-4.5" />
          </button>
        </div>

        {/* Aktive Filter: antippen entfernt sie */}
        {activeFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {activeFilters.map(f => (
              <button key={f.label} type="button" onClick={f.clear} aria-label={`Filter ${f.label} entfernen`}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-primary/60 bg-primary/10 px-3 text-xs font-bold text-primary-fg transition-colors hover:bg-primary/20">
                {f.label} <X className="size-3" />
              </button>
            ))}
            <button type="button" onClick={resetFilters} className="min-h-9 px-2 text-xs text-muted hover:text-fg">Alle entfernen</button>
          </div>
        )}

        {showFilters && (
          <div id="spiele-filter" className="surface space-y-4 rounded-card p-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-fg/85">Wie viele seid ihr?</p>
              <div className="flex flex-wrap gap-1.5">
                {PLAYER_CHOICES.map(n => (
                  <Chip key={n} active={filters.players === n} onClick={() => set("players", filters.players === n ? null : n)}>{playersLabel(n)}</Chip>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-fg/85">Wie wollt ihr spielen?</p>
              <div className="flex flex-wrap gap-1.5">
                <Chip active={filters.modes.includes("coop")} onClick={() => toggleMode("coop")}>Koop</Chip>
                <Chip active={filters.modes.includes("pvp")} onClick={() => toggleMode("pvp")}>Gegeneinander</Chip>
                <Chip active={filters.freeOnly} onClick={() => set("freeOnly", !filters.freeOnly)}>Kostenlos</Chip>
                <Chip active={filters.onSaleOnly} onClick={() => set("onSaleOnly", !filters.onSaleOnly)}>Im Angebot</Chip>
                <Chip active={filters.mineOnly} onClick={() => set("mineOnly", !filters.mineOnly)}>Meine</Chip>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-fg/85">Genre</p>
              <div className="flex flex-wrap gap-1.5">
                {PLAY_GENRE_KEYS.map(g => (
                  <Chip key={g} active={filters.genre === g} onClick={() => set("genre", filters.genre === g ? null : g)}>{PLAY_GENRES[g]}</Chip>
                ))}
                <Chip active={filters.genre === "none"} onClick={() => set("genre", filters.genre === "none" ? null : "none")}>Ohne Genre</Chip>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-fg/85">Plattform</p>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(GAME_PLATFORMS) as GamePlatform[]).map(p => (
                  <Chip key={p} active={filters.platforms.includes(p)} onClick={() => set("platforms", toggle(filters.platforms, p))}>{GAME_PLATFORMS[p]}</Chip>
                ))}
                <Chip active={filters.crossplayOnly} onClick={() => set("crossplayOnly", !filters.crossplayOnly)}>Crossplay</Chip>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-fg/85">Im Abo enthalten</p>
              <div className="flex flex-wrap gap-1.5">
                <Chip active={allSubs} onClick={() => set("subscriptions", allSubs ? [] : [...ALL_SUBS])}>Egal welches</Chip>
                {ALL_SUBS.map(sub => (
                  <Chip key={sub} active={!allSubs && filters.subscriptions.includes(sub)}
                    onClick={() => set("subscriptions", toggle(allSubs ? [] : filters.subscriptions, sub))}>
                    {GAME_SUBSCRIPTIONS[sub]}
                  </Chip>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-fg/85">Rundenlänge</p>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(SESSION_LENGTHS) as (keyof typeof SESSION_LENGTHS)[]).map(s => (
                  <Chip key={s} active={filters.sessionLength === s} onClick={() => set("sessionLength", filters.sessionLength === s ? null : s)}>{SESSION_LENGTHS[s]}</Chip>
                ))}
              </div>
            </div>
            <button type="button" onClick={() => setShowFilters(false)} className={buttonClasses("primary", "md", "w-full sm:w-auto")}>{visible.length === 0 ? "Filter schließen" : `${visible.length} ${visible.length === 1 ? "Spiel" : "Spiele"} anzeigen`}</button>
          </div>
        )}
      </div>

      {/* Ergebnis */}
      {games.length === 0 ? (
        <div className="surface rounded-card p-10 text-center space-y-3">
          <Gamepad2 className="w-8 h-8 text-subtle mx-auto" />
          <p className="text-fg font-semibold">Die Spieleliste ist noch leer</p>
          <p className="text-sm text-subtle">Füge das erste Spiel hinzu{isModerator ? " – oder übernimm alle Spiele aus Events & Profilen im Admin-Bereich" : ""}.</p>
          <div className="flex justify-center gap-2 flex-wrap">
            <button type="button" onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-control px-3.5 py-2 text-sm font-semibold bg-primary hover:bg-primary-hover text-primary-ink">
              <Plus className="w-4 h-4" /> Spiel hinzufügen
            </button>
            {isModerator && (
              <Link href="/admin/spiele" className="inline-flex items-center rounded-control px-3.5 py-2 text-sm border border-line-strong text-fg/85 hover:text-fg">
                Zum Admin-Bereich
              </Link>
            )}
          </div>
        </div>
      ) : visible.length === 0 ? (
        <div className="surface rounded-card p-10 text-center space-y-3">
          <SearchX className="w-8 h-8 text-subtle mx-auto" />
          <p className="text-fg font-semibold">Kein passendes Spiel gefunden</p>
          <div className="flex justify-center gap-2 flex-wrap">
            {filterCount > 0 && (
              <button type="button" onClick={resetFilters}
                className="rounded-control px-3.5 py-2 text-sm border border-line-strong text-fg/85 hover:text-fg">Filter zurücksetzen</button>
            )}
            {filters.q.trim().length >= 2 && (
              <button type="button" onClick={() => setAddOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-control px-3.5 py-2 text-sm font-semibold bg-primary hover:bg-primary-hover text-primary-ink">
                <Plus className="w-4 h-4" /> „{filters.q.trim()}“ hinzufügen
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-muted">{visible.length} {visible.length === 1 ? "Spiel" : "Spiele"}</p>
            <label className="relative">
              <span className="sr-only">Sortierung</span>
              <select value={sort} onChange={e => setSort(e.target.value as GameSort)} className="input-glass min-h-10 appearance-none rounded-control pl-3 pr-8 text-sm text-fg">
                {(Object.keys(GAME_SORTS) as GameSort[]).map(k => <option key={k} value={k}>{GAME_SORTS[k]}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
            </label>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
            {visible.map(g => <GameCard key={g.id} game={g} />)}
          </div>
        </>
      )}

      {/* Mobil: schwebender Button über der Navigation (nur in der Liste — GameSwipe hat ein eigenes Layout) */}
      <button type="button" onClick={() => setAddOpen(true)} aria-label="Spiel hinzufügen"
        className="sm:hidden fixed right-4 bottom-24 z-30 grid size-14 place-items-center rounded-full bg-primary text-primary-ink shadow-pop transition-transform hover:bg-primary-hover active:scale-95">
        <Plus className="size-6" />
      </button>

      <AddGameModal open={addOpen} onClose={() => setAddOpen(false)} initialQuery={filters.q.trim()} />
    </div>
  );
}
