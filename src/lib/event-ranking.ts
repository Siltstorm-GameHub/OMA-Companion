// ============================================
// Rangliste eines Wertungs-Events aus den eingetragenen Werten (Skill-Index, Durchschnittswerte)
// ============================================
// Gemeinsame Quelle für die Abschluss-Seite (events/verwalten/[id]/complete) und den automatischen Abschluss
// von Challenges (lib/challenge-auto-complete.ts): gleiche Werte, gleicher Gewinner-Stat, gleiche Gleichstände.
// Rein, ohne Datenbank — läuft auch im Browser.

import { compareAvg, computeAvgTotals, resolveAvgDirection, resolveAvgPlacement, type AvgDirection } from "@/lib/avg-stats";
import { applyEventStatOverride, computeTurnierpunkte, eventPointsActive, resolveRankStatField, TURNIERPUNKTE_STAT } from "@/lib/series-event-points";

type RankingMatches = Parameters<typeof computeTurnierpunkte>[0] & Parameters<typeof computeAvgTotals>[0];
type RankingEntries = { entries: { userId: string | null; statsJson: string | null }[] }[];

export type RankingEventInput<S> = {
  format: string | null;
  statFields: string | null;
  statConfigJson: string | null;
  seriesEventConfigJson: string | null;
  completionData: string | null;
  matches: RankingMatches & RankingEntries;
  /** Geparste Reihen-Konfiguration (EventSeries.seriesStatConfig), null ohne Reihe */
  seriesStatConfig: S | null;
};

const parse = <T,>(json: string | null | undefined): T | null => {
  if (!json) return null;
  try { return JSON.parse(json) as T; } catch { return null; }
};

/** Summe je Wert und Spieler über alle Runden (ohne interne Marker wie "_team") */
export function sumUserStats(matches: RankingEntries): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const match of matches) {
    for (const entry of match.entries) {
      if (!entry.userId || !entry.statsJson) continue;
      const parsed = parse<Record<string, unknown>>(entry.statsJson);
      if (!parsed) continue;
      const row = (out[entry.userId] ??= {});
      for (const [field, val] of Object.entries(parsed)) {
        if (field.startsWith("_") || !Number.isFinite(Number(val))) continue;
        row[field] = (row[field] ?? 0) + Number(val);
      }
    }
  }
  return out;
}

/**
 * Wer hat in mindestens einer Runde mitgespielt? needsValue (Zeitraum-Events): ein leerer Rundeneintrag zählt
 * nicht, dort stehen alle Angemeldeten automatisch in den Runden — es braucht einen eingetragenen Wert.
 */
export function playedUserIds(matches: RankingEntries, needsValue: boolean): Set<string> {
  const out = new Set<string>();
  for (const match of matches) {
    for (const entry of match.entries) {
      if (!entry.userId) continue;
      if (!needsValue) { out.add(entry.userId); continue; }
      const parsed = parse<Record<string, unknown>>(entry.statsJson);
      if (parsed && Object.entries(parsed).some(([k, v]) => !k.startsWith("_") && v !== null && v !== "" && Number.isFinite(Number(v)))) {
        out.add(entry.userId);
      }
    }
  }
  return out;
}

/** Werte je Spieler, wählbare Gewinner-Stats und die Vorbelegung (Event → Reihe → automatisch) */
export function resolveEventRanking<S extends { participationPoints: number; stats: { field: string; pointsPer: number }[] }>(event: RankingEventInput<S>) {
  const statFields = parse<string[]>(event.statFields) ?? [];
  const userStats = sumUserStats(event.matches);

  // Durchschnittswerte: kombinierter Ø pro Runde, mit "Endplatzierung tracken" zusätzlich der Ø Platz (entscheidet dann)
  const userAvgScore: Record<string, number> = {};
  const avgPlacement = event.format === "avg_stats" && resolveAvgPlacement(event.statConfigJson);
  const userAvgPlace: Record<string, number> | null = avgPlacement ? {} : null;
  if (event.format === "avg_stats") {
    for (const [uid, t] of computeAvgTotals(event.matches, statFields, avgPlacement)) {
      if (t.combined !== null) userAvgScore[uid] = t.combined;
      if (userAvgPlace && t.placement !== null) userAvgPlace[uid] = t.placement;
    }
  }

  // Eventpunkte (Stats × Punkte + Platzierungspunkte) als zusätzlicher Gewinner-Stat — nur, wenn sie laut
  // Einstellungen den Sieger bestimmen (eventPointsActive). Event-eigene Punkte gehen vor.
  const pointsCfg = applyEventStatOverride(event.seriesStatConfig ?? { participationPoints: 0, stats: [] }, event.statConfigJson);
  const seriesCfg = event.seriesStatConfig as { winnerStatField?: string; defaultWinnerStatField?: string } | null;
  const pointsActive = eventPointsActive(pointsCfg, {
    statFields, seriesEventConfigJson: event.seriesEventConfigJson, seriesCfg, completionData: event.completionData,
  });
  if (pointsActive) {
    const points = computeTurnierpunkte(event.matches, pointsCfg, event.format ?? undefined);
    for (const uid of Object.keys(userStats)) userStats[uid][TURNIERPUNKTE_STAT] = points[uid] ?? 0;
  }
  const winnerStatFieldOptions = pointsActive ? [...statFields, TURNIERPUNKTE_STAT] : statFields;

  // Vorbelegung: Einstellung am Event → Sieger-Ermittlung der Reihe → Altfeld → gleiche Regel wie die Endtabelle
  const eventCfg = parse<{ winnerStatField?: string }>(event.seriesEventConfigJson);
  const valid = (f: string | undefined): f is string => !!f && winnerStatFieldOptions.includes(f);
  const seriesWinnerStatField = [seriesCfg?.winnerStatField, seriesCfg?.defaultWinnerStatField].find(valid) ?? null;
  const winnerStatSource: "event" | "series" | "auto" = valid(eventCfg?.winnerStatField) ? "event" : seriesWinnerStatField ? "series" : "auto";
  const defaultWinnerStatField = [eventCfg?.winnerStatField, seriesCfg?.winnerStatField, seriesCfg?.defaultWinnerStatField].find(valid)
    ?? (pointsActive ? TURNIERPUNKTE_STAT : resolveRankStatField(statFields, event.seriesEventConfigJson, seriesCfg))
    ?? "";

  return {
    statFields, userStats, userAvgScore, userAvgPlace,
    defaultAvgDirection: resolveAvgDirection(null, event.statConfigJson),
    winnerStatFieldOptions, defaultWinnerStatField, winnerStatSource, seriesWinnerStatField,
  };
}

export type AutoRankingInput = {
  isAvg: boolean;
  /** Gewinner-Stat (nicht bei Durchschnittswerten) */
  field: string;
  direction: AvgDirection;
  userStats: Record<string, Record<string, number>>;
  userAvgScore: Record<string, number>;
  userAvgPlace: Record<string, number> | null;
};

/** Vergleich zweier Spieler bei Durchschnittswerten: ohne Wert ans Ende, dann Ø Platz, dann kombinierter Ø */
export function compareAvgUsers(a: string, b: string, i: Pick<AutoRankingInput, "direction" | "userAvgScore" | "userAvgPlace">): number {
  const unscored = (uid: string) => Number((i.userAvgPlace ? i.userAvgPlace[uid] : i.userAvgScore[uid]) === undefined);
  return (unscored(a) - unscored(b))
    || (i.userAvgPlace ? compareAvg(i.userAvgPlace[a], i.userAvgPlace[b], "low") : 0)
    || compareAvg(i.userAvgScore[a], i.userAvgScore[b], i.direction);
}

/** Sortiert nach dem Gewinner-Stat; tied = teilt sich den Platz mit dem Eintrag darüber */
export function autoRanking(order: string[], i: AutoRankingInput): { sorted: string[]; tied: Set<string> } {
  const cmp = i.isAvg
    ? (a: string, b: string) => compareAvgUsers(a, b, i)
    : (a: string, b: string) => (i.userStats[b]?.[i.field] ?? 0) - (i.userStats[a]?.[i.field] ?? 0);
  const sorted = [...order].sort(cmp);
  const tied = new Set<string>();
  for (let n = 1; n < sorted.length; n++) if (cmp(sorted[n], sorted[n - 1]) === 0) tied.add(sorted[n]);
  return { sorted, tied };
}

/** Platzierungsgruppen aus einer Reihenfolge und den Gleichständen mit dem Eintrag darüber */
export function computeGroups(order: string[], tiedAbove: Set<string>): string[][] {
  const groups: string[][] = [];
  for (const uid of order) {
    if (tiedAbove.has(uid) && groups.length > 0) groups[groups.length - 1].push(uid);
    else groups.push([uid]);
  }
  return groups;
}
