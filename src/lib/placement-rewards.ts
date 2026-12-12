// Platzierungsbelohnungen — was ein Event auszahlt, beschreibt eventPayout() unten nach den festen Regeln
// (lib/reward-rules.ts). parsePlacementRewards liest nur noch Alt-Daten (placementRewardsJson.placements).

import { eventHasPlacement } from "./event-placement";
import {
  participationCoinsFor, participationRankPointsFor, seasonBonusPayout, PLACEMENT_RANK_PLACES, hasWinnerFor, parseSeasonBonus,
  parseSpecialRewards, placementRewardFor, rewardEventTypeOf,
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
  /** Nur Special-Reihen: Saisonbonus Platz 1–3 zum Abschluss der Reihe (sonst null) */
  seriesFinal: PlacementReward[] | null;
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
  const seasonBonus = ev.seriesId && rewardType === "special"
    ? seasonBonusPayout(parseSeasonBonus(ev.series?.placementRewardsJson)).filter(p => p.coins > 0 || p.rankPoints > 0)
    : [];
  return {
    participationCoins: participationCoinsFor(rewardType),
    participationRankPoints: participationRankPointsFor(rewardType, hasWinner),
    placements,
    seriesFinal: seasonBonus.length ? seasonBonus.map(p => ({ place: p.place, coins: p.coins, rankPoints: p.rankPoints })) : null,
  };
}

/** Was DIESES Event für einen Platz auszahlt (siehe eventPayout) — 0/0, wenn der Platz nichts bringt. */
export function payoutForPlace(payout: EventPayout, place: number): { coins: number; rankPoints: number } {
  const hit = payout.placements.find(p => p.place === place);
  return { coins: hit?.coins ?? 0, rankPoints: hit?.rankPoints ?? 0 };
}

