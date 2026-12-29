// Tatsächliche Wertung eines Events für das Panel "Wie wird gewertet?" (tournament/[id]/FfaView):
// statt allgemeiner Begriffe die konkret eingestellten Werte — Eventpunkte je Stat und je Platz,
// Tabellenpunkte der Reihe und Belohnungen je Platz.

import type { EventPayout } from "./placement-rewards";
import type { ScoreFactor } from "./score-factor";
import { resolveWinnerTargetKeys, type StatConfig } from "./series-event-points";

export type ScoringRow = { label: string; value: number };

export interface EventScoringSummary {
  /** Reihe mit festem Spiel: alle Punkte sind Tabellenpunkte (table-scoring.ts) */
  tableScoring: boolean;
  /** Eventpunkte je Einheit eines Stats (entscheiden die Platzierung in diesem Event) */
  eventStats: ScoringRow[];
  /** Multiplikator-Regeln (z.B. Rolle, Wellen), die die Eventpunkte multiplizieren */
  factors: ScoreFactor[];
  /** Eventpunkte je Platz in einer Runde */
  roundPlacement: ScoringRow[];
  /** Tabellenpunkte für die Eventreihe — null ohne Reihe */
  table: ScoringRow[] | null;
  /** Münzen / Rang-Punkte je Endplatzierung */
  rewards: { label: string; coins: number; rankPoints: number }[];
  /** Special-Bonus: Faktor, der in den Belohnungen schon steckt (1 = kein Bonus) */
  bonusFactor: number;
}

const placeLabel = (p: number | string) => `${p}. Platz`;
const byPlace = (a: [string, number], b: [string, number]) => Number(a[0]) - Number(b[0]);

/**
 * @param eventCfg  Reihen-Konfiguration mit Event-eigener Überschreibung (Grundlage der Eventpunkte,
 *                  siehe computeTurnierpunkte)
 * @param seriesCfg reine Reihen-Konfiguration (Grundlage der Tabellenpunkte, siehe computeEventPoints);
 *                  null bei Events ohne Reihe
 * @param factors  wirksame Multiplikator-Regeln (score-factor.ts)
 * @param usesEventPoints false, wenn ein Sieger-Stat statt Eventpunkten entscheidet
 */
export function buildEventScoringSummary(
  eventCfg: StatConfig,
  seriesCfg: StatConfig | null,
  payout: EventPayout,
  usesEventPoints: boolean,
  factors: ScoreFactor[] = [],
): EventScoringSummary {
  const winnerKeys = new Set(eventCfg.winnerStatKeys ?? []);
  const matchWinKeys = new Set(eventCfg.matchWinStatKeys ?? []);

  const eventStats: ScoringRow[] = usesEventPoints
    ? (eventCfg.stats ?? [])
        .filter(s => s.field && s.pointsPer && !winnerKeys.has(s.field))
        .map(s => ({ label: matchWinKeys.has(s.field) ? "Gewonnenes Match" : s.field, value: s.pointsPer }))
    : [];
  // Event-eigene Punkte je Match (siehe computeTurnierpunkte): Teilnahme immer, Match Win nur ohne ⚔️-Stat der Reihe
  if (usesEventPoints) {
    if (eventCfg.matchParticipationPoints) eventStats.unshift({ label: "Gespieltes Match", value: eventCfg.matchParticipationPoints });
    if (eventCfg.matchWinPoints && matchWinKeys.size === 0) eventStats.push({ label: "Gewonnenes Match", value: eventCfg.matchWinPoints });
  }
  const roundPlacement: ScoringRow[] = usesEventPoints
    ? Object.entries(eventCfg.placementPoints ?? {})
        .filter(([, v]) => Number(v) > 0).sort(byPlace)
        .map(([p, v]) => ({ label: placeLabel(p), value: Number(v) }))
    : [];

  let table: ScoringRow[] | null = null;
  if (seriesCfg) {
    const sWinner = new Set(resolveWinnerTargetKeys(seriesCfg, seriesCfg.defaultWinnerTargetField));
    const sMatchWin = new Set(seriesCfg.matchWinStatKeys ?? []);
    table = [];
    if (seriesCfg.participationPoints > 0) table.push({ label: "Teilnahme", value: seriesCfg.participationPoints });
    if ((seriesCfg.spectatorParticipationPoints ?? 0) > 0) table.push({ label: "Zuschauen", value: seriesCfg.spectatorParticipationPoints! });
    for (const { place, points } of [...(seriesCfg.eventPlacementPoints ?? [])].sort((a, b) => a.place - b.place)) {
      if (points > 0) table.push({ label: placeLabel(place), value: points });
    }
    for (const s of seriesCfg.stats ?? []) {
      if (!s.field || !s.pointsPer) continue;
      const label = sWinner.has(s.field) ? "Event-Sieg"
        : sMatchWin.has(s.field) ? "je gewonnenes Match"
          : s.field === seriesCfg.mvpStatField ? "MVP"
            : `je ${s.field}`;
      table.push({ label, value: s.pointsPer });
    }
    if (seriesCfg.tableScoring) {
      if (seriesCfg.matchParticipationPoints) table.push({ label: "je gespieltes Match", value: seriesCfg.matchParticipationPoints });
      if (seriesCfg.matchWinPoints && sMatchWin.size === 0) table.push({ label: "je gewonnenes Match", value: seriesCfg.matchWinPoints });
    }
    const dom = seriesCfg.dominionBonus;
    if (dom?.enabled && dom.seriesPoints > 0 && dom.threshold > 0) {
      table.push({ label: `Serie: ${dom.threshold}× in Folge`, value: dom.seriesPoints });
    }
  }

  const rewards = [
    ...(payout.participationCoins > 0 || payout.participationRankPoints > 0
      ? [{ label: "Teilnahme", coins: payout.participationCoins, rankPoints: payout.participationRankPoints }] : []),
    ...(payout.spectator && (payout.spectator.coins > 0 || payout.spectator.rankPoints > 0)
      ? [{ label: "Zuschauer", coins: payout.spectator.coins, rankPoints: payout.spectator.rankPoints }] : []),
    ...payout.placements.map(p => ({ label: placeLabel(p.place), coins: p.coins, rankPoints: p.rankPoints })),
  ];

  return { tableScoring: !!eventCfg.tableScoring, eventStats, factors, roundPlacement, table, rewards, bonusFactor: payout.bonusFactor ?? 1 };
}
