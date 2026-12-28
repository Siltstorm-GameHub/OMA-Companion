"use client";

// ============================================
// „Was zocken wir?“ (/spiele/gruppe)
// ============================================
// Runde antippen → Spiele, die alle haben. Am Handy zwei Schritte (Runde, dann Spiele mit der Runde als Leiste
// oben), ab lg nebeneinander. Die Runde steht in der Adresse (?mit=…): Teilen-Link und Neuladen behalten sie.
// Auswertung: lib/games/group.ts, Daten: /api/games/group.

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { toast } from "sonner";
import GameCover from "@/components/GameCover";
import { AREAS } from "@/components/games/look";
import { PersonAvatar, Poster, posterUrl } from "@/components/games/SwipeCard";
import RandomPick from "./RandomPick";
import { CalendarPlus, Check, Dices, ExternalLink, Heart, History, Loader2, Pencil, Search, Send, Trophy, Users } from "@/components/icons";
import type { GameListItem } from "@/lib/games/filter";
import { matchReason, numberWord, rankForGroup, type GroupInfo, type GroupMatch } from "@/lib/games/group";
import { SESSION_LENGTHS, formatPlayers, formatPrice, modeLabels } from "@/lib/games/options";
import { PLAY_GENRES, type PlayGenre } from "@/lib/games/play-genres";
import { planRoundUrl } from "@/lib/games/swipe";

export interface Member { id: string; name: string; image: string | null; online: boolean }
interface Team { id: string; name: string; memberIds: string[] }

const MAX_MEMBERS = 16;
/** So viele Spiele stehen je Abschnitt gleich da */
const FIRST = 8;
const LAST_KEY = "oma-was-zocken-wir-letzte-runde-v1";
const ROSE = AREAS.gameSwipe.color;

const FILTERS = [
  { key: "coop", label: "Koop", test: (g: GameListItem) => g.modes.includes("coop") },
  { key: "pvp", label: "Gegeneinander", test: (g: GameListItem) => g.modes.includes("pvp") },
  { key: "short", label: "Kurze Runden", test: (g: GameListItem) => g.sessionLength === "kurz" },
  { key: "free", label: "Kostenlos", test: (g: GameListItem) => g.isFree === true },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

const noSubscribe = () => () => {};
let lastRound: string | null = null;
/** Runde vom letzten Besuch: einmal lesen, bevor die neue sie überschreibt */
function readLastRound(): string {
  if (lastRound === null) {
    try { lastRound = localStorage.getItem(LAST_KEY) ?? ""; } catch { lastRound = ""; }
  }
  return lastRound;
}

async function shareText(text: string, url: string, copied: string) {
  if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ text, url }); } catch { /* abgebrochen */ }
    return;
  }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); toast.success(copied); }
  catch { toast.error("Konnte nicht kopiert werden"); }
}

const sideButton = "inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-line-strong bg-surface-3 px-3 text-sm font-bold text-fg transition-colors hover:border-primary/40";

// ── Gesichter ──────────────────────────────────────────────────────────────────

function Face({ member, me, on, onClick }: { member: Member; me: boolean; on: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className="group flex min-w-0 flex-col items-center gap-1.5 rounded-control py-1 text-xs font-bold text-fg">
      <span className="relative">
        <PersonAvatar name={member.name} image={member.image} className={`size-14 text-lg ring-[3px] transition ${on ? "ring-rose-400" : "ring-transparent opacity-80 group-hover:opacity-100 group-hover:ring-line-strong"}`} />
        {member.online && <span className="absolute right-0 top-0 size-3.5 rounded-full bg-success ring-[3px] ring-surface" aria-hidden />}
        {on && <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-rose-400 text-canvas" aria-hidden><Check className="size-3" /></span>}
      </span>
      <span className="w-full truncate text-center">{me ? "Du" : member.name}{member.online && <span className="sr-only"> (online)</span>}</span>
    </button>
  );
}

/** Wer es hat (farbig), wem es fehlt (grau) und wer es holen will (Herz) */
function GroupFaces({ match, group, meId, byId, size = "size-7 text-[0.65rem]" }: { match: GroupMatch; group: string[]; meId: string; byId: Map<string, Member>; size?: string }) {
  // Wem es fehlt zuerst, damit niemand hinter „+3“ verschwindet, auf den es ankommt
  const order = [...group].sort((a, b) => Number(match.missing.includes(b)) - Number(match.missing.includes(a)));
  const shown = order.length > 6 ? order.slice(0, 5) : order;
  return (
    <ul className="flex shrink-0 items-center gap-1.5">
      {shown.map(id => {
        const m = byId.get(id);
        const missing = match.missing.includes(id);
        const wants = match.wanters.includes(id);
        const name = id === meId ? "Du" : m?.name ?? "Unbekannt";
        const label = `${name}: ${missing ? "fehlt" : match.free ? "kostenlos" : "am Start"}${wants ? ", will es holen" : ""}`;
        return (
          <li key={id} className="relative" title={label}>
            <span className="sr-only">{label}</span>
            <span aria-hidden className={missing ? "block opacity-40 grayscale" : "block"}><PersonAvatar name={m?.name ?? "?"} image={m?.image ?? null} className={`${size} ring-2 ${missing ? "ring-line-strong" : "ring-success/70"}`} /></span>
            {wants && <Heart className="absolute -bottom-1 -right-1 size-3.5 text-rose-400 drop-shadow-[0_0_2px_#000]" />}
          </li>
        );
      })}
      {order.length > shown.length && <li className="pl-0.5 text-xs font-bold text-muted">+{order.length - shown.length}</li>}
    </ul>
  );
}

// ── Spiele ─────────────────────────────────────────────────────────────────────

const PlanLink = ({ game, big = false }: { game: GameListItem; big?: boolean }) => (
  <Link href={planRoundUrl(game.slug)} aria-label={`Runde ${game.name} planen`}
    className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-control bg-primary font-extrabold text-primary-ink hover:bg-primary-hover ${big ? "min-h-12 px-4 text-sm" : "min-h-10 px-3 text-xs"}`}>
    <CalendarPlus className={big ? "size-5" : "size-4"} /> {big ? "Runde planen" : "Planen"}
  </Link>
);

function factsOf(g: GameListItem): string {
  return [modeLabels(g)[0], formatPlayers(g.minPlayers, g.maxPlayers), g.sessionLength && g.sessionLength !== "kurz" ? SESSION_LENGTHS[g.sessionLength] : g.sessionLength ? "Kurze Runden" : null].filter(Boolean).join(", ");
}

function BestMatch({ match, reason, faces }: { match: GroupMatch; reason: string; faces: ReactNode }) {
  const g = match.game;
  return (
    <article className="relative flex min-h-64 flex-col justify-end overflow-hidden rounded-3xl border border-line-strong shadow-card sm:min-h-72">
      <div className="absolute inset-0"><GameCover game={g.name} coverUrl={g.coverUrl} className="h-full w-full" rounded="rounded-none" fallbackVariant="plain" /></div>
      <div className="absolute inset-0 bg-[linear-gradient(transparent_10%,rgb(8_8_15/.85)_62%,#08080f)]" />
      <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/75 px-3 py-1 text-xs font-bold text-fg"><Trophy className="size-3.5 text-coin" /> Bester Treffer</span>
      <div className="relative space-y-2.5 p-4">
        <div>
          <h2 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-fg"><Link href={`/spiele/${g.slug}`} className="hover:underline">{g.name}</Link></h2>
          <p className="text-sm font-semibold text-fg/90">{reason}</p>
          {factsOf(g) && <p className="text-xs text-fg/75">{factsOf(g)}</p>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">{faces}<PlanLink game={g} big /></div>
      </div>
    </article>
  );
}

function GameRow({ match, reason, faces }: { match: GroupMatch; reason: string; faces: ReactNode }) {
  const g = match.game;
  const missing = match.missing.length > 0;
  const price = formatPrice(g.priceCents, "EUR");
  return (
    <li className="flex overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-card">
      <Link href={`/spiele/${g.slug}`} tabIndex={-1} aria-hidden className="relative w-24 shrink-0"><Poster name={g.name} coverUrl={g.coverUrl} portrait={posterUrl({ coverUrl: g.coverUrl, steamAppId: g.steamAppId })} className="top-1/3" /></Link>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 p-3">
        <div className="flex items-center gap-2">
          <h3 className="min-w-0 flex-1 text-[0.95rem] font-extrabold leading-tight text-fg"><Link href={`/spiele/${g.slug}`} className="line-clamp-2 hover:text-primary-fg">{g.name}</Link></h3>
          {!missing ? <PlanLink game={g} /> : g.steamAppId ? (
            <a href={`https://store.steampowered.com/app/${g.steamAppId}/`} target="_blank" rel="noreferrer" aria-label={`${g.name} bei Steam ansehen`}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-control border border-line-strong bg-surface-3 px-3 text-xs font-bold text-fg hover:border-primary/40">Bei Steam <ExternalLink className="size-3.5" /></a>
          ) : null}
        </div>
        <p className="text-xs leading-snug text-muted">
          {missing ? <><b className="text-fg">{reason}</b>{price && <>, {g.discountPercent > 0 ? <>gerade <b className="text-rose-300">{price}</b> (−{g.discountPercent} %)</> : price}</>}</> : factsOf(g) || reason}
          {!missing && match.free && <span className="font-semibold text-success">{factsOf(g) ? ", " : ""}kostenlos</span>}
        </p>
        {faces}
      </div>
    </li>
  );
}

function GameSection({ title, items, render }: { title: string; items: GroupMatch[]; render: (m: GroupMatch) => ReactNode }) {
  const [all, setAll] = useState(false);
  if (items.length === 0) return null;
  return (
    <section className="space-y-2.5">
      <h2 className="font-display text-base font-bold text-fg">{title} <span className="font-normal tabular-nums text-muted">{items.length}</span></h2>
      <ul className="grid gap-2.5 xl:grid-cols-2">{(all ? items : items.slice(0, FIRST)).map(render)}</ul>
      {!all && items.length > FIRST && <button type="button" onClick={() => setAll(true)} className={`${sideButton} w-full`}>Alle {items.length} zeigen</button>}
    </section>
  );
}

// ── Seite ──────────────────────────────────────────────────────────────────────

export default function GroupFinderClient({ games, members, meId, topMatches, teams, initialGroup, tabs }: {
  games: GameListItem[]; members: Member[]; meId: string;
  /** Mit wem man die meisten Spiele teilt, häufigste zuerst */
  topMatches: string[];
  teams: Team[];
  /** Runde aus dem Teilen-Link (leer = nur man selbst) */
  initialGroup: string[];
  tabs: ReactNode;
}) {
  const [selected, setSelected] = useState<string[]>(initialGroup.length > 0 ? initialGroup : [meId]);
  /** Handy: erst die Runde, dann die Spiele. Ein geteilter Link zeigt gleich die Spiele. */
  const [step, setStep] = useState<"group" | "games">(initialGroup.length > 1 ? "games" : "group");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<FilterKey[]>([]);
  const [genre, setGenre] = useState<PlayGenre | "">("");
  const [info, setInfo] = useState<{ key: string; data: GroupInfo } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [random, setRandom] = useState(false);
  const last = useSyncExternalStore(noSubscribe, readLastRound, () => "");

  const byId = useMemo(() => new Map(members.map(m => [m.id, m])), [members]);
  const key = [...selected].sort().join(",");
  const n = selected.length;

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    const t = setTimeout(() => {
      fetch(`/api/games/group?users=${encodeURIComponent(key)}`)
        .then(r => { if (!r.ok) throw new Error(); return r.json(); })
        .then((data: GroupInfo) => { if (!cancelled) { setInfo({ key, data }); setFailed(null); } })
        .catch(() => { if (!cancelled) setFailed(key); });
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [key, attempt]);

  // Runde in der Adresse halten (Neuladen, Teilen) und für „Letzte Runde“ merken
  useEffect(() => {
    readLastRound();
    const url = new URL(window.location.href);
    url.searchParams.delete("mit");
    // Von Hand angehängt: searchParams würde die Kommas zu %2C machen
    const query = [url.searchParams.toString(), n > 1 ? `mit=${selected.join(",")}` : ""].filter(Boolean).join("&");
    window.history.replaceState(window.history.state, "", `${url.pathname}${query ? `?${query}` : ""}`);
    if (n > 1) try { localStorage.setItem(LAST_KEY, selected.join(",")); } catch { /* egal */ }
  }, [selected, n]);

  const loading = n > 0 && info?.key !== key;
  const filtered = useMemo(() => {
    const active = FILTERS.filter(f => filters.includes(f.key));
    const modes = active.filter(f => f.key === "coop" || f.key === "pvp");
    const rest = active.filter(f => f.key !== "coop" && f.key !== "pvp");
    return games.filter(g => (modes.length === 0 || modes.some(f => f.test(g))) && rest.every(f => f.test(g)) && (!genre || g.playGenres.includes(genre)));
  }, [games, filters, genre]);
  const result = useMemo(
    () => rankForGroup(filtered, info?.data.games ?? {}, selected, new Set([
      ...(info?.data.mixed ?? []), ...(selected.includes(meId) ? filtered.filter(g => g.myStatus === "out").map(g => g.id) : []),
    ])),
    [filtered, info, selected, meId],
  );
  const genres = useMemo(() => (Object.keys(PLAY_GENRES) as PlayGenre[]).filter(x => games.some(g => g.playGenres.includes(x))), [games]);
  const filterCount = filters.length + (genre ? 1 : 0);
  const resetFilters = () => { setFilters([]); setGenre(""); };

  // Auswahl: gewählte bleiben an ihrem Platz, sonst springt beim Antippen alles
  const online = useMemo(() => [byId.get(meId), ...members.filter(m => m.online && m.id !== meId)].filter((m): m is Member => !!m).slice(0, 8), [members, byId, meId]);
  const frequent = useMemo(() => {
    const taken = new Set(online.map(m => m.id));
    const list = topMatches.map(id => byId.get(id)).filter((m): m is Member => !!m && !taken.has(m.id));
    // Noch keine Matches: zuletzt aktive Mitglieder
    return (list.length > 0 ? list : members.filter(m => !taken.has(m.id))).slice(0, 8);
  }, [topMatches, byId, online, members]);
  const hasMatches = topMatches.some(id => byId.has(id));
  const visible = new Set([...online, ...frequent].map(m => m.id));
  const others = selected.filter(id => !visible.has(id)).map(id => byId.get(id)).filter((m): m is Member => !!m);

  const toggle = (id: string) => {
    if (!selected.includes(id) && n >= MAX_MEMBERS) { toast.error(`Mehr als ${MAX_MEMBERS} Leute passen nicht in die Runde`); return; }
    setSelected(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  };
  const needle = search.trim().toLowerCase();
  const found = needle ? members.filter(m => !selected.includes(m.id) && m.name.toLowerCase().includes(needle)).slice(0, 6) : [];
  const pick = (id: string) => { toggle(id); setSearch(""); };

  const lastIds = last.split(",").filter(id => byId.has(id));
  const showLast = lastIds.length > 1 && [...lastIds].sort().join(",") !== key;
  const addTeam = (t: Team) => {
    const ids = [...new Set([...selected, ...t.memberIds.filter(id => byId.has(id))])];
    if (ids.length > MAX_MEMBERS) toast(`Es passen höchstens ${MAX_MEMBERS} Leute in die Runde`);
    setSelected(ids.slice(0, MAX_MEMBERS));
  };
  const openTeams = teams.filter(t => t.memberIds.some(id => byId.has(id) && !selected.includes(id)));

  const share = () => shareText("Was zocken wir? Hier sind Spiele für unsere Runde:", window.location.href, "Link zur Runde kopiert");
  const nameDative = (id: string) => (id === meId ? "dir" : byId.get(id)?.name ?? "?");
  const reason = (m: GroupMatch) => matchReason(m, n, nameDative);
  const faces = (m: GroupMatch, size?: string) => <GroupFaces match={m} group={selected} meId={meId} byId={byId} size={size} />;
  const row = (m: GroupMatch) => <GameRow key={m.game.id} match={m} reason={reason(m)} faces={faces(m)} />;

  const best = result.ready[0] ?? null;
  const pool = result.ready.length > 0 ? result.ready : result.almost;
  // Von wem noch gar nichts bekannt ist (nur öffentliche Angaben: am Start, Wunschliste, „Zockt gerade“)
  const known = new Set(Object.values(info?.data.games ?? {}).flatMap(x => [...x.owners, ...x.wanters]));
  const unknown = loading ? [] : selected.filter(id => id !== meId && !known.has(id));
  const euch = n === 1 ? "dich" : n === 2 ? "euch beide" : `euch ${numberWord(n)}`;
  const count = result.ready.length;
  const summary = n === 0 ? "Wähle aus, wer mitzockt" : loading ? "Schaue, was ihr habt …" : count > 0 ? `${count} ${count === 1 ? "Spiel" : "Spiele"} für ${euch}` : "Noch kein Spiel, das alle haben";
  const randomButton = <button type="button" onClick={() => setRandom(true)} disabled={loading || pool.length === 0} className={`${sideButton} disabled:opacity-40`}><Dices className="size-5" /> Zufall</button>;

  const groupPanel = (
    <section aria-label="Wer zockt mit?" className={`space-y-4 rounded-card border border-line bg-surface p-4 shadow-card lg:sticky lg:top-24 lg:self-start ${step === "games" ? "max-lg:hidden" : ""}`}>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 whitespace-nowrap font-display text-lg lg:text-base font-bold text-fg">Wer zockt mit? <span className="font-normal tabular-nums text-muted">{n}</span></h2>
        {n > 1 && <button type="button" onClick={() => setSelected([meId])} className="min-h-10 px-1 text-xs font-semibold text-muted hover:text-fg">Leeren</button>}
        {n > 1 && <button type="button" onClick={share} className={`${sideButton} !min-h-10`}><Send className="size-4" /> Teilen</button>}
      </div>

      {([["Gerade online", online], [hasMatches ? "Deine häufigsten Matches" : "Zuletzt aktiv", frequent], ["Auch dabei", others]] as const).map(([title, list]) => list.length > 0 && (
        <div key={title} className="space-y-1.5">
          <h3 className="text-sm font-bold text-fg">{title}</h3>
          <div className="grid grid-cols-4 gap-x-1 gap-y-2 sm:max-lg:grid-cols-8">{list.map(m => <Face key={m.id} member={m} me={m.id === meId} on={selected.includes(m.id)} onClick={() => toggle(m.id)} />)}</div>
        </div>
      ))}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
        <input value={search} onChange={e => setSearch(e.target.value)} aria-label="Mitglied suchen" placeholder="Jemand anderen suchen …"
          onKeyDown={e => { if (e.key === "Enter" && found[0]) { e.preventDefault(); pick(found[0].id); } else if (e.key === "Escape") setSearch(""); }}
          className="min-h-11 w-full rounded-control border border-line-strong bg-surface-2 pl-9 pr-3 text-sm text-fg placeholder:text-subtle focus:border-primary focus:outline-none" />
        {needle && (
          <div className="absolute inset-x-0 z-20 mt-1 overflow-hidden rounded-card border border-line-strong bg-surface-3 shadow-pop">
            {found.map(m => (
              <button key={m.id} type="button" onClick={() => pick(m.id)} className="flex min-h-11 w-full items-center gap-2.5 px-3 text-left text-sm font-semibold text-fg hover:bg-line">
                <PersonAvatar name={m.name} image={m.image} className="size-7 text-xs" /><span className="truncate">{m.name}</span>
              </button>
            ))}
            {found.length === 0 && <p className="px-3 py-3 text-sm text-muted">Niemand gefunden</p>}
          </div>
        )}
      </div>

      {(openTeams.length > 0 || showLast) && (
        <div className="space-y-1.5">
          <h3 className="text-sm font-bold text-fg">Mit einem Tipp</h3>
          <div className="grid gap-2 sm:max-lg:grid-cols-2">
            {showLast && <Shortcut icon={History} title="Letzte Runde" text={lastIds.map(id => (id === meId ? "du" : byId.get(id)!.name)).join(", ")} onClick={() => setSelected(lastIds.slice(0, MAX_MEMBERS))} />}
            {openTeams.slice(0, 4).map(t => {
              const more = t.memberIds.filter(id => byId.has(id) && !selected.includes(id)).length;
              return <Shortcut key={t.id} icon={Users} title={t.name} text={`${more} ${more === 1 ? "Person" : "Leute"} dazu`} onClick={() => addTeam(t)} />;
            })}
          </div>
        </div>
      )}
    </section>
  );

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-4 px-5 pb-6 animate-fade-in sm:px-6 sm:pt-4">
      {tabs}
      <header className={`flex-wrap items-center gap-3 rounded-card p-4 text-white shadow-card sm:p-5 ${step === "games" ? "hidden lg:flex" : "flex"}`} style={{ background: AREAS.gameSwipe.background }}>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Was zocken wir?</h1>
          <p className="text-sm text-white/85" aria-live="polite">{summary}</p>
        </div>
        <span className="max-lg:hidden">{randomButton}</span>
      </header>

      {/* Handy: Runde bleibt beim Scrollen oben */}
      {step === "games" && (
        <div className="sticky top-[calc(env(safe-area-inset-top)+4rem)] z-30 flex items-center gap-2 rounded-card border border-rose-400/40 bg-[#2a1220] p-2 pl-3 shadow-pop lg:hidden">
          <span className="flex -space-x-1.5" aria-hidden>{selected.slice(0, 5).map(id => <PersonAvatar key={id} name={byId.get(id)?.name ?? "?"} image={byId.get(id)?.image ?? null} className="size-8 text-xs ring-2 ring-[#2a1220] max-[359px]:[&:nth-child(n+4)]:hidden" />)}</span>
          <b className="min-w-0 flex-1 truncate text-sm text-fg">{n} dabei</b>
          <button type="button" onClick={share} aria-label="Runde teilen" className={`${sideButton} !min-h-10 !px-2.5`}><Send className="size-4" /></button>
          <button type="button" onClick={() => { setStep("group"); window.scrollTo(0, 0); }} className={`${sideButton} !min-h-10`}><Pencil className="size-4" /> Ändern</button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[20rem_minmax(0,1fr)]">
        {groupPanel}

        <div className={`min-w-0 space-y-4 ${step === "group" ? "max-lg:hidden" : ""}`}>
          <div role="group" aria-label="Filter" className="-mx-5 flex gap-2 overflow-x-auto px-5 scrollbar-none sm:mx-0 sm:flex-wrap sm:px-0">
            {FILTERS.map(f => {
              const on = filters.includes(f.key);
              return (
                <button key={f.key} type="button" aria-pressed={on} onClick={() => setFilters(x => (on ? x.filter(y => y !== f.key) : [...x, f.key]))}
                  className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-bold transition-colors ${on ? "border-rose-400 bg-rose-400 text-canvas" : "border-line-strong bg-surface text-fg hover:border-rose-400/50"}`}>{f.label}</button>
              );
            })}
            <select value={genre} onChange={e => setGenre(e.target.value as PlayGenre | "")} aria-label="Genre"
              className={`min-h-10 shrink-0 rounded-full border px-3 text-sm font-bold ${genre ? "border-rose-400 bg-rose-400 text-canvas" : "border-line-strong bg-surface text-fg"}`}>
              <option value="" className="bg-surface text-fg">Alle Genres</option>
              {genres.map(x => <option key={x} value={x} className="bg-surface text-fg">{PLAY_GENRES[x]}</option>)}
            </select>
          </div>

          {n === 0 ? (
            <Empty title="Wer zockt mit?" text="Tippe mindestens ein Gesicht an, dann siehst du passende Spiele."><button type="button" onClick={() => setSelected([meId])} className={sideButton}>Mich hinzufügen</button></Empty>
          ) : loading && failed === key ? (
            <Empty title="Das hat nicht geklappt" text="Die Spiele konnten nicht geladen werden."><button type="button" onClick={() => { setFailed(null); setAttempt(a => a + 1); }} className={sideButton}>Noch einmal versuchen</button></Empty>
          ) : loading ? (
            <p className="flex items-center justify-center gap-2 py-16 text-sm text-muted"><Loader2 className="size-5 animate-spin" /> Schaue, was ihr habt …</p>
          ) : (
            <>
              {best ? (
                <>
                  <BestMatch match={best} reason={reason(best)} faces={faces(best, "size-9 text-xs")} />
                  <div className="grid lg:hidden">{randomButton}</div>
                  <GameSection key={`r${key}`} title="Passt auch" items={result.ready.slice(1)} render={row} />
                </>
              ) : (
                <Empty title={n === 1 ? "Noch kein passendes Spiel" : "Noch kein Spiel, das alle haben"}
                  text={filterCount > 0 ? "Mit weniger Filtern findet ihr vielleicht mehr."
                    : unknown.length > 0 ? `Von ${unknown.slice(0, 2).map(id => byId.get(id)?.name).join(" und ")}${unknown.length > 2 ? " und anderen" : ""} wissen wir noch wenig. Je mehr ihr wischt, desto besser passen die Vorschläge.`
                      : "Je mehr ihr wischt, desto besser passen die Vorschläge."}>
                  {filterCount > 0 && <button type="button" onClick={resetFilters} className={sideButton}>Filter zurücksetzen</button>}
                  <Link href="/spiele" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 text-sm font-extrabold text-canvas hover:brightness-110" style={{ background: ROSE }}><Heart className="size-5" /> Jetzt wischen</Link>
                  {filterCount === 0 && unknown.length > 0 && (
                    <button type="button" className={sideButton}
                      onClick={() => shareText("Wisch doch mal ein paar Spiele durch, dann finden wir etwas für unsere Runde:", `${window.location.origin}/spiele`, "Nachricht kopiert, schick sie weiter")}>
                      <Send className="size-4" /> {unknown.length === 1 ? `${byId.get(unknown[0])?.name} erinnern` : "Die anderen erinnern"}
                    </button>
                  )}
                </Empty>
              )}
              <GameSection key={`a${key}`} title={result.almost.every(m => m.missing.length === 1) ? "Fehlt nur einer Person" : "Fehlt nur wenigen"} items={result.almost} render={row} />
              <p className="text-center text-xs leading-relaxed text-muted">
                Grün umrandet: hat es. Grau: fehlt noch. Herz: will es holen.<br />
                Gezählt wird, wer bei einem Spiel „Am Start“ ist oder es im Profil unter „Zockt gerade“ hat. Kostenlose Spiele hat jeder.
              </p>
            </>
          )}
        </div>
      </div>

      {/* Handy: weiter zu den Spielen */}
      {step === "group" && (
        <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-20 short:static lg:hidden">
          <button type="button" disabled={n === 0 || loading} onClick={() => { setStep("games"); window.scrollTo(0, 0); }}
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-control text-base font-extrabold text-canvas shadow-pop transition disabled:opacity-70" style={{ background: ROSE }}>
            {n === 0 ? "Wähle, wer mitzockt" : loading ? <><Loader2 className="size-5 animate-spin" /> Moment …</> : count > 0 ? `${count} ${count === 1 ? "Spiel" : "Spiele"} für ${euch} ansehen` : "Vorschläge ansehen"}
          </button>
        </div>
      )}

      {random && pool.length > 0 && <RandomPick pool={pool} reason={reason} faces={m => faces(m, "size-10 text-sm")} onClose={() => setRandom(false)} />}
    </div>
  );
}

function Shortcut({ icon: Icon, title, text, onClick }: { icon: typeof Users; title: string; text: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-13 min-w-0 items-center gap-3 rounded-control border border-line-strong bg-surface-2 px-3 py-2 text-left hover:border-rose-400/50">
      <Icon className="size-5 shrink-0 text-rose-400" />
      <span className="min-w-0"><span className="block truncate text-sm font-bold text-fg">{title}</span><span className="block truncate text-xs text-muted">{text}</span></span>
    </button>
  );
}

function Empty({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="space-y-3 rounded-card border border-line bg-surface px-5 py-8 text-center shadow-card">
      <h2 className="font-display text-xl font-extrabold text-balance text-fg">{title}</h2>
      <p className="mx-auto max-w-md text-sm text-muted">{text}</p>
      <div className="flex flex-wrap justify-center gap-2 pt-1">{children}</div>
    </div>
  );
}
