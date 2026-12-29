/**
 * Welche Multiplikator-Regeln gelten in diesem Event tatsächlich? Nur im Skill-Index-Modus und nur, wenn
 * Eventpunkte über die Platzierung entscheiden oder die Punkte in die Reihentabelle zählen (tableScoring) — sonst hätte die Auswahl keine Wirkung, und die
 * Spieler werden auch nicht danach gefragt.
 */
import { applyEventStatOverride, eventPointsActive, type StatConfig } from "@/lib/series-event-points";
import { sanitizeScoreFactors, SCORE_FACTOR_FORMAT, type ScoreFactor } from "@/lib/score-factor";

export function activeScoreFactors(ev: {
  format: string | null;
  statFields: string | null;
  statConfigJson: string | null;
  seriesEventConfigJson: string | null;
  completionData: string | null;
  seriesStatConfig: string | null;
}): ScoreFactor[] {
  if (ev.format !== SCORE_FACTOR_FORMAT) return [];
  let raw: (Partial<StatConfig> & { winnerStatField?: string }) | null = null;
  try { raw = ev.seriesStatConfig ? JSON.parse(ev.seriesStatConfig) : null; } catch { raw = null; }
  let statFields: string[] = [];
  try { statFields = ev.statFields ? JSON.parse(ev.statFields) : []; } catch { statFields = []; }
  const cfg = applyEventStatOverride({ ...(raw ?? {}), stats: raw?.stats ?? [] }, ev.statConfigJson);
  const factors = sanitizeScoreFactors(cfg.scoreFactors);
  if (factors.length === 0) return [];
  // Festes Spiel: Die Punkte zählen in die Reihentabelle, auch wenn ein einzelner Stat den Platz entscheidet
  if (raw?.tableScoring) return factors;
  return eventPointsActive(cfg, {
    statFields, seriesEventConfigJson: ev.seriesEventConfigJson, seriesCfg: raw, completionData: ev.completionData,
  }) ? factors : [];
}

/**
 * Beim Abschluss: die geltenden Faktoren der Reihe fest im Event speichern, damit spätere Änderungen
 * an der Reihe die Eventpunkte abgeschlossener Events nicht verschieben. "scoreFactorsPinned" merkt
 * sich, dass sie geerbt waren — wird der Abschluss zurückgenommen, erbt das Event wieder (unpin).
 */
export function pinScoreFactors(statConfigJson: string | null, seriesStatConfig: string | null | undefined): string | null {
  let own: Record<string, unknown> = {};
  let series: Record<string, unknown> = {};
  try { own = (statConfigJson && JSON.parse(statConfigJson)) || {}; } catch { return statConfigJson; }
  if (Array.isArray(own.scoreFactors)) return statConfigJson;
  try { series = (seriesStatConfig && JSON.parse(seriesStatConfig)) || {}; } catch { return statConfigJson; }
  const factors = sanitizeScoreFactors(series.scoreFactors);
  if (factors.length === 0) return statConfigJson;
  return JSON.stringify({ ...own, scoreFactors: factors, scoreFactorsPinned: true });
}

export function unpinScoreFactors(statConfigJson: string | null): string | null {
  if (!statConfigJson?.includes("scoreFactorsPinned")) return statConfigJson;
  try {
    const cfg = JSON.parse(statConfigJson) as Record<string, unknown>;
    if (!cfg.scoreFactorsPinned) return statConfigJson;
    delete cfg.scoreFactors;
    delete cfg.scoreFactorsPinned;
    return Object.keys(cfg).length > 0 ? JSON.stringify(cfg) : null;
  } catch { return statConfigJson; }
}

/** Neue Stat-Konfiguration mit den bisher gespeicherten Faktoren (nach dem Abschluss nicht mehr änderbar) */
export function keepScoreFactors(next: unknown, storedJson: string | null): Record<string, unknown> | null {
  const out: Record<string, unknown> = next && typeof next === "object" ? { ...(next as Record<string, unknown>) } : {};
  delete out.scoreFactors;
  let stored: Record<string, unknown> = {};
  try { stored = (storedJson && JSON.parse(storedJson)) || {}; } catch { stored = {}; }
  for (const k of ["scoreFactors", "scoreFactorsPinned"]) if (k in stored) out[k] = stored[k];
  return Object.keys(out).length > 0 ? out : null;
}
