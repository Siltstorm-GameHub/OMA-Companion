"use client";

// Einstellungen der Spielwahl einer Eventreihe (lib/game-vote): wann die Abstimmung beginnt und endet,
// Kandidaten, Ausschluss der letzten Spiele, Münzen, Zwischenstand. Ohne den Ein/Aus-Schalter —
// genutzt im Assistenten (neue Reihe/Saison) und in der Reihen-Verwaltung (GameVoteSettings).

import { GAME_VOTE_LIMITS, TIGHT_CLOSE_HOURS, type GameVoteConfig } from "@/lib/game-vote/rules";

export default function GameVoteFields({ value, onChange, disabled = false }: {
  value: GameVoteConfig;
  onChange: (next: GameVoteConfig) => void;
  disabled?: boolean;
}) {
  const set = <K extends keyof GameVoteConfig>(k: K, v: GameVoteConfig[K]) => onChange({ ...value, [k]: v });
  const input = "w-20 bg-line border border-line-strong rounded-control px-2 py-1 text-sm text-fg focus:outline-none focus:border-primary/40";
  const num = (k: keyof typeof GAME_VOTE_LIMITS) => (
    <input type="number" min={GAME_VOTE_LIMITS[k][0]} max={GAME_VOTE_LIMITS[k][1]} value={value[k]} className={input} disabled={disabled}
      onChange={e => set(k, Number(e.target.value))} />
  );

  return (
    <div className="grid gap-3 sm:grid-cols-2 text-xs text-fg/90">
      <div className="space-y-1.5">
        <p className="text-subtle uppercase tracking-wider text-xs">Beginn der Abstimmung</p>
        <label className="flex items-center gap-2">
          <input type="radio" checked={value.opensMode === "on_create"} disabled={disabled} onChange={() => set("opensMode", "on_create")} />
          Sobald der Termin angelegt ist
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" checked={value.opensMode === "days_before"} disabled={disabled} onChange={() => set("opensMode", "days_before")} />
          {num("opensDaysBefore")} Tage vor Start
        </label>
        {value.opensMode === "on_create" && (
          <p className="text-subtle">Termine entstehen über den Vorlauf der Terminplanung — die Wahl kann dann schon Wochen vorher laufen.</p>
        )}
      </div>
      <div className="space-y-1.5">
        <p className="text-subtle uppercase tracking-wider text-xs">Ende der Abstimmung</p>
        <label className="flex items-center gap-2">{num("closesHoursBefore")} Stunden vor Start</label>
        {value.closesHoursBefore < TIGHT_CLOSE_HOURS && (
          <p className="text-amber-200">Knapp: Es bleibt wenig Zeit für Regeln und zum Installieren oder Kaufen.</p>
        )}
      </div>
      <label className="flex items-center gap-2">{num("candidateCount")} Kandidaten je Wahl</label>
      <label className="flex items-center gap-2">Spiele der letzten {num("excludeLastN")} Termine ausschließen</label>
      <label className="flex items-center gap-2">{num("voteCoins")} Münzen fürs Abstimmen (0 = keine)</label>
      <label className="flex flex-wrap items-center gap-2">
        Zwischenstand zeigen:
        <select value={value.showCounts} disabled={disabled} onChange={e => set("showCounts", e.target.value as GameVoteConfig["showCounts"])}
          className="bg-surface-2 border border-line rounded-control px-2 py-1 text-xs text-fg">
          <option value="always">immer</option>
          <option value="after_vote">erst nach der eigenen Stimme</option>
          <option value="after_end">erst nach dem Ende</option>
        </select>
        <span className="text-subtle">Später sichtbar = weniger Mitläufer-Effekt.</span>
      </label>
    </div>
  );
}
