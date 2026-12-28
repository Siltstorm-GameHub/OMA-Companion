/**
 * Filter und Sortierung von „Alle Spiele“ in der Adresse: bleiben beim Neuladen erhalten, lassen sich teilen und führen über list-return.ts zurück.
 * Client-sicher; Tests: list-url.test.ts
 */
import { EMPTY_FILTERS, GAME_SORTS, type GameFilters, type GameSort } from "./filter";
import { GAME_PLATFORMS, GAME_SUBSCRIPTIONS, SESSION_LENGTHS } from "./options";
import { PLAY_GENRES } from "./play-genres";

/** Größte Runde zuerst: Wer kommt, will wissen, was die anderen spielen */
export const DEFAULT_SORT: GameSort = "in";

type Params = { get(name: string): string | null };

const key = <T extends string>(value: string | null, allowed: Record<T, unknown>): T | null =>
  value !== null && Object.hasOwn(allowed, value) ? (value as T) : null;
const keys = <T extends string>(value: string | null, allowed: Record<T, unknown>): T[] =>
  [...new Set((value ?? "").split(","))].filter((v): v is T => Object.hasOwn(allowed, v));

export function parseListParams(p: Params): { filters: GameFilters; sort: GameSort } {
  const players = Number(p.get("leute"));
  return {
    sort: key(p.get("sort"), GAME_SORTS) ?? DEFAULT_SORT,
    filters: {
      ...EMPTY_FILTERS,
      q: (p.get("q") ?? "").slice(0, 80),
      players: Number.isInteger(players) && players >= 1 && players <= 100 ? players : null,
      modes: keys(p.get("modus"), { coop: 1, pvp: 1 }),
      genre: key(p.get("genre"), { ...PLAY_GENRES, none: 1 }),
      platforms: keys(p.get("plattform"), GAME_PLATFORMS),
      sessionLength: key(p.get("dauer"), SESSION_LENGTHS),
      mine: key(p.get("wahl"), { in: 1, wish: 1, open: 1 }),
      showOut: p.get("nichtmeins") === "1",
      freeOnly: p.get("kostenlos") === "1",
      crossplayOnly: p.get("crossplay") === "1",
      onSaleOnly: p.get("angebot") === "1",
      subscriptions: keys(p.get("abo"), GAME_SUBSCRIPTIONS),
    },
  };
}

/** Adresse der Liste mit allem, was vom Normalfall abweicht */
export function listQuery(f: GameFilters, sort: GameSort): string {
  const p = new URLSearchParams({ ansicht: "liste" });
  const set = (name: string, value: string | null | undefined | false) => { if (value) p.set(name, value); };
  set("q", f.q.trim());
  set("leute", f.players !== null && String(f.players));
  set("modus", f.modes.join(","));
  set("genre", f.genre);
  set("plattform", f.platforms.join(","));
  set("dauer", f.sessionLength);
  set("wahl", f.mine);
  set("nichtmeins", f.showOut && "1");
  set("kostenlos", f.freeOnly && "1");
  set("crossplay", f.crossplayOnly && "1");
  set("angebot", f.onSaleOnly && "1");
  set("abo", f.subscriptions.join(","));
  set("sort", sort !== DEFAULT_SORT && sort);
  return p.toString().replaceAll("%2C", ",");
}

/** GameSwipe ist die Startansicht von /spiele, außer man kommt mit Suche, Sortierung, „Hinzufügen“ oder ?ansicht=liste */
export const wantsList = (p: Params): boolean => !!p.get("q") || !!p.get("sort") || p.get("neu") === "1" || p.get("ansicht") === "liste";
