// Platzierungsbelohnungen — was ein Event auszahlt, beschreibt eventPayout() unten nach den festen Regeln
// (lib/reward-rules.ts). parsePlacementRewards liest nur noch Alt-Daten (placementRewardsJson.placements).

import { eventHasPlacement } from "./event-placement";
import {
  participationCoinsFor, participationRankPointsFor, seasonBonusPayout, PLACEMENT_RANK_PLACES, hasWinnerFor, parseSeasonBonus,
  parseSpecialRewards, placementRewardFor, pollWinnerRewardFor, rewardEventTypeOf, rewardFactor, spectatorRewardFor, voteRewardFor,
} from "./reward-rules";

export type PlacementReward = { place: number; coins: number; rankPoints: number };

export function parsePlacementRewards(json: string | null | undefined): PlacementReward[] | null {
  if (!json) return null;
  try {
    const raw = JSON.parse(json) as { placements?: unknown };
    if (!Array.isArray(raw.placements)) return null;
    return raw.placements
      .filter((p): p is PlacementReward => !!p && typeof p === "object" && Number.isFinite(Number((p as PlacementReward).place)))
      .map(p => ({ place: Number(p.place), coins: Number(p.coins) || 0, rankPoints: Number(p.rankPoints) || 0 }));
  } catch { return null; }
}

export interface EventPayout {
  /** Münzen fürs Mitspielen in DIESEM Event */
  participationCoins: number;
  /** Rang-Punkte fürs Mitmachen (ohne Sieger bzw. Training) */
  participationRankPoints: number;
  /** Was die Platzierung in DIESEM Event bringt (Münzen und Rang-Punkte, nur Plätze mit Belohnung) */
  placements: PlacementReward[];
  /** Turnier- und Special-Reihen: optionaler Saisonbonus Platz 1–3 zum Abschluss der Reihe (sonst null) */
  seriesFinal: PlacementReward[] | null;
  /** Special-Bonus: Faktor, der in allen Werten oben schon steckt (Special 2, sonst 1) */
  bonusFactor?: number;
  /** Belohnung je anwesendem Zuschauer (nur Specials, sonst 0/0) */
  spectator?: { coins: number; rankPoints: number };
}

/**
 * Was ein Event auszahlt — nach den festen Regeln (lib/reward-rules.ts), genau wie der Event-Abschluss
 * (/api/admin/events/[id]/complete). Einzel-Event und Reihen-Termin zahlen gleich aus.
 * category muss mitgegeben werden (sonst gilt Spieleabend: Platzierung ohne Belohnung).
 */
export function eventPayout(ev: {
  seriesId: string | null;
  placementRewardsJson: string | null;
  pointReward?: number | null;
  category: string | null | undefined;
  type?: string | null;
  squadId?: string | null;
  series?: { seriesStatConfig?: string | null; placementRewardsJson?: string | null; squadId?: string | null; category?: string | null } | null;
}): EventPayout {
  const rewardType = rewardEventTypeOf({ category: ev.category ?? ev.series?.category, teamBound: !!(ev.squadId ?? ev.series?.squadId) });
  const special = rewardType === "special" ? parseSpecialRewards(ev.placementRewardsJson ?? ev.series?.placementRewardsJson) : undefined;
  const hasWinner = hasWinnerFor(rewardType, eventHasPlacement(ev));
  const placements: PlacementReward[] = hasWinner
    ? Array.from({ length: PLACEMENT_RANK_PLACES }, (_, i) => ({ place: i + 1, ...placementRewardFor(rewardType, i + 1, special) }))
        .filter(p => p.coins > 0 || p.rankPoints > 0)
    : [];
  const seasonBonus = ev.seriesId
    ? seasonBonusPayout(parseSeasonBonus(ev.series?.placementRewardsJson), rewardType).filter(p => p.coins > 0 || p.rankPoints > 0)
    : [];
  return {
    participationCoins: participationCoinsFor(rewardType),
    participationRankPoints: participationRankPointsFor(rewardType, hasWinner),
    placements,
    seriesFinal: seasonBonus.length ? seasonBonus.map(p => ({ place: p.place, coins: p.coins, rankPoints: p.rankPoints })) : null,
    bonusFactor: rewardFactor(rewardType),
    spectator: spectatorRewardFor(rewardType),
  };
}

/** Was DIESES Event für einen Platz auszahlt (siehe eventPayout) — 0/0, wenn der Platz nichts bringt. */
export function payoutForPlace(payout: EventPayout, place: number): { coins: number; rankPoints: number } {
  const hit = payout.placements.find(p => p.place === place);
  return { coins: hit?.coins ?? 0, rankPoints: hit?.rankPoints ?? 0 };
}


/**
 * Umfrage-Belohnungen eines Events nach den festen Regeln — genau wie der Abschluss
 * (/api/admin/events/[id]/complete). Die an einer EventPoll gespeicherten Münzen/Rang-Punkte sind Altwerte
 * und werden nicht mehr ausgezahlt; EventPoll.winnerRankPoints sind Tabellenpunkte der Reihentabelle.
 */
export function eventPollRewards(ev: Parameters<typeof eventPayout>[0]): {
  vote: { coins: number; rankPoints: number };
  winner: { coins: number; rankPoints: number };
} {
  const rewardType = rewardEventTypeOf({ category: ev.category ?? ev.series?.category, teamBound: !!(ev.squadId ?? ev.series?.squadId) });
  const special = rewardType === "special" ? parseSpecialRewards(ev.placementRewardsJson ?? ev.series?.placementRewardsJson) : undefined;
  const hasWinner = hasWinnerFor(rewardType, eventHasPlacement(ev));
  return { vote: voteRewardFor(rewardType, special), winner: pollWinnerRewardFor(rewardType, hasWinner, special) };
}

/** Feste Umfrage-Werte für die Anzeige einer einzelnen Umfrage (eigene Antworten: kein Sieger). */
export function pollRewardView(rewards: ReturnType<typeof eventPollRewards>, poll: { answerType: string; winnerRankPoints: number }) {
  const noWinner = poll.answerType === "custom";
  return {
    participationCoins: rewards.vote.coins,
    winnerCoins: noWinner ? 0 : rewards.winner.coins,
    winnerRankPoints: noWinner ? 0 : rewards.winner.rankPoints,
    winnerTablePoints: poll.winnerRankPoints,
  };
}
