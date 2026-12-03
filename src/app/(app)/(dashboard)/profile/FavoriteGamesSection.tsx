"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil, X, Check, Plus, Loader2, Gamepad2, Search, Users } from "@/components/icons";
import GameCover from "@/components/GameCover";
import PollGameSuggestInput from "@/components/PollGameSuggestInput";
import { Modal } from "@/components/ui/Modal";
import { MAX_FAVORITE_GAMES, displayGameName, steamCoverUrl, type FavoriteGame } from "@/lib/favorite-games";
import type { ProfileGameRef } from "@/lib/profile-data";

type InGame = ProfileGameRef & { id: string };

interface Props {
  /** Gespeicherte Auswahl (Name + Steam-ID) — Grundlage fürs Bearbeiten */
  games: FavoriteGame[];
  /** Dieselbe Auswahl, aufgelöst gegen die Spieleliste (Link + Cover) — für die Anzeige */
  current: ProfileGameRef[];
  /** GameSwipe "Am Start": alle Spiele, die jemand hat und spielen würde (öffentlich) */
  inGames: InGame[];
  /** Fremdes Profil: Spiele, bei denen ihr beide am Start seid */
  sharedIds?: string[];
  /** Fremdes Profil → nur Anzeige, kein Bearbeiten */
  readOnly?: boolean;
  displayName?: string;
}

type Suggestion = { name: string; coverUrl: string | null };

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** So viele "Am Start"-Spiele stehen als Cover da (Handy: 9 = 3×3), der Rest steckt hinter "Alle anzeigen" */
const COVERS_SHOWN = 12;
const COVERS_SHOWN_MOBILE = 9;

/**
 * Profil → "Spiele": oben "Zockt gerade" (bis zu 5 selbst gewählte Spiele, groß mit Cover; auf dem
 * Handy als Wisch-Reihe), darunter GameSwipe "Am Start" als kleine Cover — ohne die Spiele, die schon
 * oben stehen. Die komplette Liste öffnet "Alle anzeigen" (mit Suche). Auf fremden Profilen stehen
 * gemeinsame Spiele vorn und sind markiert.
 *
 * "Zockt gerade" wird aus der Spieleliste gewählt (Schnellauswahl = eigene "Am Start"-Spiele, dazu
 * Suche); nur für Spiele, die noch nicht in der Liste stehen, gibt es die Steam-Suche. Gespeichert wird
 * Name + Steam-ID (favoriteGamesJson) — die Zuordnung zur Spieleliste passiert beim Anzeigen.
 */
export default function FavoriteGamesSection({ games, current, inGames, sharedIds = [], readOnly = false, displayName }: Props) {
  const quickPicks = readOnly ? [] : inGames;
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<FavoriteGame[]>(games);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [steamOpen, setSteamOpen] = useState(false);
  const [allOpen, setAllOpen] = useState(false);
  const [allQuery, setAllQuery] = useState("");

  // Erlaubt der "Profil vervollständigen"-Checkliste, diese Sektion von außen zu öffnen.
  useEffect(() => {
    if (readOnly) return;
    const handler = () => { setDraft(games); setEditing(true); };
    window.addEventListener("profile-open-favorite-games", handler);
    return () => window.removeEventListener("profile-open-favorite-games", handler);
  }, [readOnly, games]);

  // Suche in der Spieleliste (leicht verzögert)
  useEffect(() => {
    if (!editing) return;
    const q = query.trim();
    if (q.length < 2) return;
    const t = setTimeout(() => {
      fetch(`/api/games/suggest?q=${encodeURIComponent(q)}`)
        .then(r => (r.ok ? r.json() : []))
        .then((rows: Suggestion[]) => setSuggestions(Array.isArray(rows) ? rows : []))
        .catch(() => setSuggestions([]));
    }, 200);
    return () => clearTimeout(t);
  }, [query, editing]);

  // Treffer nur zeigen, solange eine Suche läuft (kein setState im Effect nötig)
  const shownSuggestions = query.trim().length >= 2 ? suggestions : [];
  const full = draft.length >= MAX_FAVORITE_GAMES;
  const inDraft = (name: string) => draft.some(g => sameName(g.name, name));
  function add(game: FavoriteGame) {
    if (full || inDraft(game.name)) return;
    setDraft(prev => [...prev, game]);
    setQuery("");
    setSuggestions([]);
  }

  // Cover für die Bearbeiten-Ansicht: aus Anzeige, Schnellauswahl oder Suche, sonst Steam
  const coverFor = (g: FavoriteGame) =>
    current.find(c => sameName(c.name, g.name))?.coverUrl
    ?? quickPicks.find(c => sameName(c.name, g.name))?.coverUrl
    ?? shownSuggestions.find(c => sameName(c.name, g.name))?.coverUrl
    ?? (g.appId ? steamCoverUrl(g.appId) : null);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/profile/favorite-games", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ games: draft }),
      });
      if (res.ok) {
        toast.success("Gespeichert");
        setEditing(false);
        router.refresh();
      } else {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error ?? "Speichern hat nicht geklappt");
      }
    } catch {
      toast.error("Keine Verbindung");
    } finally {
      setSaving(false);
    }
  }

  const tiles: { key: string; name: string; cover: string | null; slug: string | null; index: number }[] = editing
    ? draft.map((g, index) => ({ key: `${g.name}-${index}`, name: g.name, cover: coverFor(g), slug: null, index }))
    : current.map((g, index) => ({ key: `${g.name}-${index}`, name: g.name, cover: g.coverUrl, slug: g.slug, index }));

  // "Am Start" ohne die Spiele, die schon unter "Zockt gerade" stehen; gemeinsame zuerst
  const shared = new Set(sharedIds);
  const restInGames = inGames
    .filter(g => !current.some(c => sameName(c.name, g.name)))
    .sort((a, b) => Number(shared.has(b.id)) - Number(shared.has(a.id)));
  const covers = restInGames.slice(0, COVERS_SHOWN);
  // "Alle anzeigen" nur, wenn wirklich etwas fehlt (Handy zeigt weniger Cover als der Desktop)
  const hiddenOnDesktop = inGames.length > covers.length;
  const hiddenOnMobile = inGames.length > Math.min(covers.length, COVERS_SHOWN_MOBILE);
  const sharedCount = inGames.filter(g => shared.has(g.id)).length;

  // Komplette "Am Start"-Liste fürs "Alle anzeigen"-Fenster (gemeinsame zuerst, mit Suche)
  const allQ = allQuery.trim().toLowerCase();
  const allGames = [...inGames]
    .sort((a, b) => Number(shared.has(b.id)) - Number(shared.has(a.id)))
    .filter(g => !allQ || displayGameName(g.name).toLowerCase().includes(allQ));

  if (readOnly && current.length === 0 && inGames.length === 0) return null;

  return (
    <section id="favorite-games-section" aria-label="Spiele" className="scroll-mt-24">
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
          <Gamepad2 className="w-3.5 h-3.5 text-primary/70" /> Spiele
        </h2>
        {!readOnly && (editing ? (
          <div className="flex items-center gap-2">
            <button onClick={() => { setDraft(games); setEditing(false); setSteamOpen(false); }}
              className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg border border-line text-gray-400 hover:text-white transition-colors max-lg:min-h-10">
              <X className="w-3 h-3" /> Abbrechen
            </button>
            <button onClick={save} disabled={saving}
              className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-primary hover:bg-primary-hover text-primary-ink font-semibold transition-colors disabled:opacity-50 max-lg:min-h-10">
              {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
              Speichern
            </button>
          </div>
        ) : (
          <button onClick={() => { setDraft(games); setEditing(true); }}
            className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border border-line-strong text-gray-400 hover:text-white hover:border-line-strong transition-colors max-lg:min-h-10">
            <Pencil className="w-3 h-3" /> Ändern
          </button>
        ))}
      </div>

      <div className="glass rounded-2xl p-3 sm:p-4 flex flex-col gap-3">
        {(tiles.length > 0 || editing || !readOnly) && (
          <p className="text-xs font-semibold text-gray-500 -mb-1">Zockt gerade</p>
        )}
        {tiles.length === 0 && !editing ? (
          !readOnly && (
            <button type="button" onClick={() => { setDraft(games); setEditing(true); }}
              className="w-full rounded-xl border border-dashed border-line-strong px-3 py-3 text-sm text-gray-500 hover:border-primary/40 hover:text-gray-300 transition-colors">
              Was zockst du gerade? Wähl bis zu {MAX_FAVORITE_GAMES} Spiele.
            </button>
          )
        ) : (
          <div className={editing
            ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5"
            : "max-sm:flex max-sm:overflow-x-auto max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-3 max-sm:-mx-3 max-sm:px-3 scrollbar-none sm:grid sm:grid-cols-3 lg:grid-cols-5 gap-2.5"}>
            {tiles.map(t => {
              const cover = (
                <>
                  <GameCover game={t.name} coverUrl={t.cover} className="w-full aspect-[16/9]" rounded="rounded-none"
                    imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" fallbackVariant="plain" />
                  <div className="absolute inset-x-0 bottom-0 px-2 pt-6 pb-1.5 pointer-events-none"
                    style={{ background: "linear-gradient(to top, rgba(0,0,0,0.88), transparent)" }}>
                    <p className="text-xs font-medium text-white line-clamp-2 leading-snug">{displayGameName(t.name)}</p>
                  </div>
                </>
              );
              const cls = `relative block rounded-xl overflow-hidden border border-line bg-surface-2 group${
                editing ? "" : " max-sm:w-[62%] max-sm:shrink-0 max-sm:snap-start"}`;
              if (editing) {
                return (
                  <div key={t.key} className={cls}>
                    {cover}
                    <button onClick={() => setDraft(prev => prev.filter((_, i) => i !== t.index))}
                      className="absolute top-1.5 right-1.5 z-20 w-5 h-5 rounded-full bg-red-500/85 flex items-center justify-center hover:bg-red-500"
                      aria-label={`${t.name} entfernen`}>
                      <X className="w-3 h-3 text-white" />
                    </button>
                  </div>
                );
              }
              return t.slug
                ? <Link key={t.key} href={`/spiele/${t.slug}`} className={`${cls} hover:border-primary/40`} title={`${displayGameName(t.name)}: wer spielt es noch?`}>{cover}</Link>
                : <div key={t.key} className={cls}>{cover}</div>;
            })}
            {editing && Array.from({ length: MAX_FAVORITE_GAMES - draft.length }).map((_, i) => (
              <div key={`empty-${i}`} className="rounded-xl border border-dashed border-line-strong aspect-[16/9] flex items-center justify-center">
                <Plus className="w-4 h-4 text-gray-700" />
              </div>
            ))}
          </div>
        )}

        {editing && (
          <div className="pt-3 border-t border-line space-y-3">
            {quickPicks.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-gray-500 mb-1.5">Aus deinen „Am Start“-Spielen</p>
                <div className="flex flex-wrap gap-1.5">
                  {quickPicks.slice(0, 16).map(g => {
                    const picked = inDraft(g.name);
                    return (
                      <button key={g.name} type="button" disabled={picked || full}
                        onClick={() => add({ name: g.name, appId: g.appId })}
                        className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                          picked ? "border-primary/50 bg-primary/15 text-primary-fg" : "border-line-strong text-gray-300 hover:border-white/[0.25] disabled:opacity-40"
                        }`}>
                        {picked ? "✓ " : "+ "}{displayGameName(g.name)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-semibold text-gray-500 mb-1.5">In der Spieleliste suchen</p>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500" />
                <input value={query} onChange={e => setQuery(e.target.value)} disabled={full}
                  placeholder={full ? `Maximal ${MAX_FAVORITE_GAMES} Spiele` : "z.B. Rocket League"}
                  aria-label="Spiel suchen"
                  className="w-full rounded-control bg-surface-2 border border-line pl-8 pr-3 py-2 text-sm text-fg placeholder:text-subtle focus:outline-none focus:border-primary disabled:opacity-50" />
              </div>
              {shownSuggestions.length > 0 && (
                <div className="mt-1.5 rounded-lg border border-line divide-y divide-line overflow-hidden">
                  {shownSuggestions.map(s => (
                    <button key={s.name} type="button" disabled={inDraft(s.name)} onClick={() => add({ name: s.name, appId: null })}
                      className="w-full flex items-center gap-2.5 px-2.5 py-1.5 text-left hover:bg-line disabled:opacity-40 max-lg:min-h-10">
                      <GameCover game={s.name} coverUrl={s.coverUrl} className="w-12 h-7 shrink-0" rounded="rounded" fallbackVariant="plain" />
                      <span className="text-sm text-gray-200 truncate">{displayGameName(s.name)}</span>
                      {inDraft(s.name) && <Check className="w-3.5 h-3.5 text-primary ml-auto" />}
                    </button>
                  ))}
                </div>
              )}
              {query.trim().length >= 2 && shownSuggestions.length === 0 && (
                <p className="text-xs text-gray-600 mt-1.5">Nichts in der Spieleliste gefunden.</p>
              )}
            </div>

            <div>
              <button type="button" onClick={() => setSteamOpen(o => !o)} className="text-xs text-primary hover:text-primary-fg">
                {steamOpen ? "Steam-Suche schließen" : "Spiel nicht in der Liste? Auf Steam suchen"}
              </button>
              {steamOpen && (
                <div className="mt-2">
                  <PollGameSuggestInput
                    value={draft}
                    onChange={next => setDraft(next.map(g => ({ name: g.name, appId: g.appId })))}
                    max={MAX_FAVORITE_GAMES}
                    hideChips
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── GameSwipe "Am Start" als Chips ── */}
        {!editing && (inGames.length > 0 || !readOnly) && (
          <div className={tiles.length > 0 || !readOnly ? "pt-3 border-t border-line" : ""}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <p className="text-xs font-semibold text-gray-500">
                Am Start <span className="font-normal text-gray-600">· {inGames.length} {inGames.length === 1 ? "Spiel" : "Spiele"}</span>
              </p>
              <Link href={readOnly ? "/spiele/gruppe" : "/spiele"} className="text-xs text-primary hover:text-primary-fg">
                {readOnly ? "Gemeinsam finden" : "GameSwipe"} →
              </Link>
            </div>
            {readOnly && sharedCount > 0 && (
              <p className="flex items-center gap-1.5 text-xs text-primary-fg mb-1.5">
                <Users className="w-3.5 h-3.5" /> Ihr seid beide bei {sharedCount} {sharedCount === 1 ? "Spiel" : "Spielen"} am Start
              </p>
            )}
            {inGames.length === 0 ? (
              <p className="text-xs text-gray-500">
                Sag in <Link href="/spiele" className="text-primary hover:text-primary-fg">GameSwipe</Link>, welche Spiele du hast und spielen würdest.
              </p>
            ) : covers.length === 0 ? (
              <p className="text-xs text-gray-600">Alle stehen schon oben unter „Zockt gerade“.</p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-x-2 gap-y-2.5">
                {covers.map((g, i) => {
                  const both = shared.has(g.id);
                  const name = displayGameName(g.name);
                  const cls = `group min-w-0 ${i >= COVERS_SHOWN_MOBILE ? "max-sm:hidden" : ""}`;
                  const inner = (
                    <>
                      <div className={`relative rounded-lg overflow-hidden border bg-surface-2 transition-colors ${
                        both ? "border-primary/60" : "border-line group-hover:border-line-strong"}`}>
                        <GameCover game={g.name} coverUrl={g.coverUrl} className="w-full aspect-[16/9]" rounded="rounded-none"
                          imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" fallbackVariant="plain" />
                        {both && (
                          <span className="absolute top-1 right-1 flex items-center justify-center w-4 h-4 rounded-full bg-primary text-primary-ink" aria-label="ihr beide">
                            <Users className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <p className={`mt-1 text-[11px] leading-tight line-clamp-2 ${both ? "text-teal-200" : "text-gray-400 group-hover:text-white"}`}>{name}</p>
                    </>
                  );
                  return g.slug
                    ? <Link key={g.id} href={`/spiele/${g.slug}`} className={cls} title={both ? `${name}: ihr seid beide am Start` : name}>{inner}</Link>
                    : <div key={g.id} className={cls}>{inner}</div>;
                })}
              </div>
            )}
            {hiddenOnMobile && (
              <button type="button" onClick={() => { setAllQuery(""); setAllOpen(true); }}
                className={`mt-3 w-full rounded-lg border border-line px-3 py-2 text-xs font-medium text-gray-300 hover:border-line-strong hover:text-white transition-colors max-lg:min-h-10 ${
                  hiddenOnDesktop ? "" : "sm:hidden"}`}>
                Alle {inGames.length} {inGames.length === 1 ? "Spiel" : "Spiele"} anzeigen
              </button>
            )}
          </div>
        )}
      </div>

      <Modal open={allOpen} onClose={() => setAllOpen(false)}
        title={readOnly ? `Am Start bei ${displayName ?? "diesem Mitglied"} · ${inGames.length}` : `Am Start · ${inGames.length} ${inGames.length === 1 ? "Spiel" : "Spiele"}`}>
        <div className="relative mb-3">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500" />
          <input value={allQuery} onChange={e => setAllQuery(e.target.value)} placeholder="Spiel suchen" aria-label="Am-Start-Spiele durchsuchen"
            className="w-full rounded-control bg-surface-2 border border-line pl-8 pr-3 py-2 text-sm text-fg placeholder:text-subtle focus:outline-none focus:border-primary" />
        </div>
        {allGames.length === 0 ? (
          <p className="text-sm text-gray-500 py-4 text-center">Kein Treffer.</p>
        ) : (
          <ul className="divide-y divide-line -mx-1">
            {allGames.map(g => {
              const both = shared.has(g.id);
              const name = displayGameName(g.name);
              const row = (
                <>
                  <GameCover game={g.name} coverUrl={g.coverUrl} className="w-16 h-9 shrink-0" rounded="rounded" fallbackVariant="plain" />
                  <span className={`text-sm truncate ${both ? "text-teal-200" : "text-gray-200"}`}>{name}</span>
                  {both && <Users className="w-3.5 h-3.5 text-primary ml-auto shrink-0" aria-label="ihr beide" />}
                </>
              );
              const cls = "flex items-center gap-3 px-1 py-2 rounded-lg min-h-11";
              return (
                <li key={g.id}>
                  {g.slug
                    ? <Link href={`/spiele/${g.slug}`} onClick={() => setAllOpen(false)} className={`${cls} hover:bg-surface-2`}>{row}</Link>
                    : <div className={cls}>{row}</div>}
                </li>
              );
            })}
          </ul>
        )}
      </Modal>
    </section>
  );
}
