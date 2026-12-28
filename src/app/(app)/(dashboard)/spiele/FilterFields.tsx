"use client";

import type { ReactNode } from "react";
import type { GameFilters } from "@/lib/games/filter";
import { GAME_PLATFORMS, GAME_SUBSCRIPTIONS, SESSION_LENGTHS, type GamePlatform, type GameSubscription, type SessionLength } from "@/lib/games/options";
import { PLAY_GENRES, PLAY_GENRE_KEYS } from "@/lib/games/play-genres";

const PLAYER_CHOICES = [1, 2, 3, 4, 5, 6, 8];
export const playersLabel = (n: number) => (n >= 8 ? `${n}+` : `${n}`);
export const ALL_SUBS = Object.keys(GAME_SUBSCRIPTIONS) as GameSubscription[];

export function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter(x => x !== v) : [...list, v];
}

function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={`min-h-10 min-w-10 rounded-full border px-3 text-xs font-bold transition-colors xl:min-h-8 xl:min-w-8 xl:px-2.5 ${on ? "border-rose-400 bg-rose-400 text-canvas" : "border-line-strong text-fg hover:border-rose-400/60"}`}>{children}</button>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <fieldset><legend className="mb-1.5 text-xs font-semibold text-fg/85">{title}</legend><div className="flex flex-wrap gap-1.5">{children}</div></fieldset>;
}

/** Alle Filter von „Alle Spiele“: am PC neben der Liste, sonst im Fenster von unten */
export default function FilterFields({ filters, set, member }: {
  filters: GameFilters; set: <K extends keyof GameFilters>(key: K, value: GameFilters[K]) => void; member: boolean;
}) {
  const allSubs = filters.subscriptions.length === ALL_SUBS.length;
  return (
    <div className="space-y-4">
      <Group title="Wie viele seid ihr?">
        {PLAYER_CHOICES.map(n => <Pick key={n} on={filters.players === n} onClick={() => set("players", filters.players === n ? null : n)}>{playersLabel(n)}</Pick>)}
      </Group>
      <Group title="Wie wollt ihr spielen?">
        <Pick on={filters.modes.includes("coop")} onClick={() => set("modes", toggle(filters.modes, "coop"))}>Koop</Pick>
        <Pick on={filters.modes.includes("pvp")} onClick={() => set("modes", toggle(filters.modes, "pvp"))}>Gegeneinander</Pick>
      </Group>
      <Group title="Genre">
        {PLAY_GENRE_KEYS.map(g => <Pick key={g} on={filters.genre === g} onClick={() => set("genre", filters.genre === g ? null : g)}>{PLAY_GENRES[g]}</Pick>)}
        <Pick on={filters.genre === "none"} onClick={() => set("genre", filters.genre === "none" ? null : "none")}>Ohne Genre</Pick>
      </Group>
      <Group title="Plattform">
        {(Object.keys(GAME_PLATFORMS) as GamePlatform[]).map(p => <Pick key={p} on={filters.platforms.includes(p)} onClick={() => set("platforms", toggle(filters.platforms, p))}>{GAME_PLATFORMS[p]}</Pick>)}
        <Pick on={filters.crossplayOnly} onClick={() => set("crossplayOnly", !filters.crossplayOnly)}>Crossplay</Pick>
      </Group>
      <Group title="Rundenlänge">
        {(Object.keys(SESSION_LENGTHS) as SessionLength[]).map(s => <Pick key={s} on={filters.sessionLength === s} onClick={() => set("sessionLength", filters.sessionLength === s ? null : s)}>{SESSION_LENGTHS[s]}</Pick>)}
      </Group>
      <Group title="Im Abo enthalten">
        <Pick on={allSubs} onClick={() => set("subscriptions", allSubs ? [] : [...ALL_SUBS])}>Egal welches</Pick>
        {ALL_SUBS.map(s => <Pick key={s} on={!allSubs && filters.subscriptions.includes(s)} onClick={() => set("subscriptions", toggle(allSubs ? [] : filters.subscriptions, s))}>{GAME_SUBSCRIPTIONS[s]}</Pick>)}
      </Group>
      {member && (
        <button type="button" role="switch" aria-checked={filters.showOut} onClick={() => set("showOut", !filters.showOut)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-sm font-semibold text-fg">
          „Nicht meins“ zeigen
          <span className={`h-6 w-10 shrink-0 rounded-full p-0.5 transition-colors ${filters.showOut ? "bg-rose-400" : "bg-line-strong"}`}><span className={`block size-5 rounded-full bg-white transition-transform ${filters.showOut ? "translate-x-4" : ""}`} /></span>
        </button>
      )}
    </div>
  );
}
