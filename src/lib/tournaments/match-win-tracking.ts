/**
 * Wird in diesem Event pro Match ein "Match Win" erfasst (gemeinsam oder Team A/B)?
 *
 * Gleiche Regel wie in der Turnierverwaltung der Website (TournamentManager.tsx, `trackMatchWin`):
 *   - nur Punktewertung / Durchschnittswerte (supportsMatchWin),
 *   - und entweder baut die Reihe einen Stat darauf auf (matchWinStatKeys),
 *   - oder das Event gehört zu keiner Reihe (dann immer erfassbar),
 *   - oder es gibt Punkte je Match Win (Reihe bzw. Event-eigene Abweichung) bei aktiven Eventpunkten.
 * Die Widget-API nutzt diese Funktion, damit Website und Widget dieselben Eingabefelder zeigen.
 */
import { supportsMatchWin } from "@/lib/tournaments/stat-rounds";
import { applyEventStatOverride, eventPointsActive } from "@/lib/series-event-points";

type SeriesCfg = {
  tableScoring?: boolean;
  stats?: { field: string; pointsPer: number; eventPointsPer?: number }[];
  placementPoints?: Record<string, number>;
  matchWinStatKeys?: string[];
  matchParticipationPoints?: number;
  matchWinPoints?: number;
  winnerStatField?: string;
  defaultWinnerStatField?: string;
};

export function tracksMatchWin(ev: {
  format: string | null;
  seriesId: string | null;
  statFields: string | null;
  statConfigJson: string | null;
  seriesEventConfigJson: string | null;
  completionData: string | null;
  seriesStatConfig: string | null;
}): boolean {
  if (!supportsMatchWin(ev.format)) return false;
  if (!ev.seriesId) return true;

  let raw: SeriesCfg | null = null;
  try { raw = ev.seriesStatConfig ? JSON.parse(ev.seriesStatConfig) : null; } catch { raw = null; }
  if ((raw?.matchWinStatKeys ?? []).length > 0) return true;

  let statFields: string[] = [];
  try { statFields = ev.statFields ? JSON.parse(ev.statFields) : []; } catch { statFields = []; }
  const cfg = applyEventStatOverride({ ...(raw ?? {}), stats: raw?.stats ?? [] }, ev.statConfigJson);
  const pointsActive = raw?.tableScoring || eventPointsActive(cfg, {
    statFields,
    seriesEventConfigJson: ev.seriesEventConfigJson,
    seriesCfg: raw,
    completionData: ev.completionData,
  });
  return pointsActive && !!cfg.matchWinPoints;
}
