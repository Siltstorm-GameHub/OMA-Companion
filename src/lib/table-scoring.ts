import { DOMINION_EVENT_WIN } from "./dominion-triggers";

/**
 * Wertung einer Reihe mit festem Spiel ("tableScoring" in seriesStatConfig): Es gibt nur Tabellenpunkte.
 *  - 🏆 an einem Stat (winnerStatField) heißt: Dieser Stat entscheidet den Platz im Termin.
 *  - Ohne 🏆 entscheidet die Summe der Stat-Punkte.
 *  - Punkte je Match, Rundenplatz und Multiplikatoren zählen auch in die Reihentabelle.
 *  - Den Eventsieg zählt die Reihentabelle selbst (EVENT_WINS_FIELD), Punkte dafür kommen aus
 *    "1. Platz" (eventPlacementPoints).
 * Reihen ohne festes Spiel haben das Feld nicht und trennen weiter Eventpunkte und Tabellenpunkte.
 */

/** Gleicher Wert wie TURNIERPUNKTE_STAT (series-event-points.ts); hier eigenständig, um keinen Importkreis zu bauen */
const SUM_STAT = "Turnierpunkte";

type StatRowJson = { field: string; pointsPer: number; eventPointsPer?: number; isWinnerStat?: boolean; [k: string]: unknown };

export type TableScoringConfig = {
  tableScoring?: boolean;
  /** Frühere Siegeszähler (z.B. "Most Kills"): keine eigene Spalte mehr, ihre Werte stecken in "Event-Siege" */
  retiredWinnerStats?: string[];
  stats?: StatRowJson[];
  eventStatFields?: string[];
  winnerStatKeys?: string[];
  winnerSeriesStatKey?: string;
  matchWinStatKeys?: string[];
  mvpStatField?: string;
  winnerStatField?: string;
  eventPlacementPoints?: { place: number; points: number }[];
  dominionBonus?: { triggerStats?: string[]; [k: string]: unknown };
  [k: string]: unknown;
};

/**
 * Stellt eine Reihen-Konfiguration auf tableScoring um (mehrfach anwendbar). Alte Siegeszähler (🏆 = +1 je
 * Eventsieg) entfallen, ihre Punkte wandern auf den 1. Platz. Abweichende Eventpunkte (⇄) entfallen,
 * es gelten die Tabellenpunkte.
 */
export function toTableScoring<T extends TableScoringConfig>(cfg: T): T {
  const stats = cfg.stats ?? [];
  const winnerKeys = new Set([
    ...(cfg.winnerStatKeys ?? []),
    ...(cfg.winnerSeriesStatKey ? [cfg.winnerSeriesStatKey] : []),
    ...stats.filter(s => s.isWinnerStat).map(s => s.field),
  ]);
  // Zählt der Stat noch etwas anderes (Match Win, MVP), bleibt er dafür bestehen
  const keepsOwnUse = (f: string) => (cfg.matchWinStatKeys ?? []).includes(f) || cfg.mvpStatField === f;
  const retired = new Set([...winnerKeys].filter(f => !keepsOwnUse(f)));
  const winPoints = stats.filter(s => winnerKeys.has(s.field)).reduce((sum, s) => sum + (Number(s.pointsPer) || 0), 0);

  const out: TableScoringConfig = { ...cfg, tableScoring: true };
  delete out.winnerStatKeys;
  delete out.winnerSeriesStatKey;
  out.stats = stats.filter(s => !retired.has(s.field)).map(s => {
    const row = { ...s };
    delete row.eventPointsPer;
    delete row.isWinnerStat;
    return row;
  });
  if (cfg.eventStatFields) out.eventStatFields = cfg.eventStatFields.filter(f => !retired.has(f));
  if (cfg.winnerStatField === SUM_STAT || (cfg.winnerStatField && retired.has(cfg.winnerStatField))) delete out.winnerStatField;
  if (winPoints) {
    const table = cfg.eventPlacementPoints ?? [];
    out.eventPlacementPoints = table.some(p => p.place === 1)
      ? table.map(p => p.place === 1 ? { ...p, points: p.points + winPoints } : p)
      : [{ place: 1, points: winPoints }, ...table];
  }
  const triggers = cfg.dominionBonus?.triggerStats;
  if (triggers) {
    out.dominionBonus = { ...cfg.dominionBonus, triggerStats: [...new Set(triggers.map(t => retired.has(t) ? DOMINION_EVENT_WIN : t))] };
  }
  const allRetired = [...new Set([...(cfg.retiredWinnerStats ?? []), ...retired])]
    .filter(f => !out.stats!.some(s => s.field === f));
  if (allRetired.length > 0) out.retiredWinnerStats = allRetired;
  else delete out.retiredWinnerStats;
  return out as T;
}

/** Dominion-Streaks stehen unter "_streak_[Auslöser,…]" im gespeicherten Stand: Schlüssel auf die neuen Auslöser umbenennen */
export function renameStreakKeys(standingsJson: string | null, before: string[], after: string[]): string | null {
  const from = `_streak_[${before.join(",")}]`, to = `_streak_[${after.join(",")}]`;
  if (!standingsJson || from === to) return standingsJson;
  const standings = JSON.parse(standingsJson) as { raw?: Record<string, Record<string, number>> };
  for (const stats of Object.values(standings.raw ?? {})) {
    if (!(from in stats)) continue;
    stats[to] = stats[from];
    delete stats[from];
  }
  return JSON.stringify(standings);
}

/** Abgeschlossener Termin ohne gespeicherte Wertung: die bisherige einfrieren, damit seine Punkte bleiben. null = nichts zu tun */
export function freezeStatConfig(completionData: string | null, cfg: object): string | null {
  if (!completionData) return null;
  const cd = JSON.parse(completionData) as { gamePhaseComplete?: boolean; frozenStatConfig?: object | null };
  if (!cd.gamePhaseComplete || cd.frozenStatConfig) return null;
  return JSON.stringify({ ...cd, frozenStatConfig: cfg });
}
