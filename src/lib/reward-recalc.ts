// ============================================
// Gebuchte Belohnungen eines Event-Abschlusses aus dem Ledger (completionData) lesen — rein, ohne DB
// ============================================
// Genutzt von Eventseite, Profil und Auszahlungsübersicht der Reihen. Kennt auch die Alt-Formate vor 2026-12.

import type { Reward } from "./reward-rules";

/** Eine Zeile der Aufschlüsselung einer früheren Neuberechnung (Profil): was eine Quelle vorher und nachher an Rang-Punkten gab */
export type RecalcDetailLine = {
  kind: "event" | "series" | "blocks" | "legacy" | "rest";
  title: string;
  /** ISO-Datum der Quelle (Event-Start, Saisonabschluss), falls bekannt */
  date: string | null;
  place: number | null;
  before: number;
  after: number;
};

type RewardMap = Record<string, Reward>;
type NumMap = Record<string, number>;

export type RecalcLedger = {
  participationCoins?: NumMap;
  participationRankPoints?: NumMap;
  spectatorRewards?: RewardMap;
  placementRewards?: RewardMap;
  version?: number;
  pollWinnerRewards?: RewardMap;
  voteRewards?: RewardMap;
  [k: string]: unknown;
};

export type RecalcCompletion = {
  rewardLedger?: RecalcLedger;
  finalRanking?: string[] | null;
  finalRankingGroups?: string[][] | null;
  excludedUserIds?: string[] | null;
  absentPlayerIds?: string[] | null;
  pollWinnerIds?: string[] | null;
  pollWinnerId?: string | null;
  pollBonusCoins?: number | null;
  pollBonusRankPoints?: number | null;
  pollResults?: { winnerIds?: string[]; coins?: number; rankPoints?: number }[] | null;
  eventPollRewards?: { pollId?: string; winnerIds?: string[]; voterIds?: string[]; winnerCoins?: number; winnerRankPoints?: number; participationSeriesPoints?: number; participationCoins?: number }[] | null;
  pollParticipationReward?: { userId: string; coins: number }[] | null;
  pollParticipationSeriesReward?: { userId: string; points: number }[] | null;
  seriesContrib?: {
    transferredParticipationPoints?: NumMap;
    transferredStatPoints?: NumMap;
    transferredSpectatorPoints?: NumMap;
    transferredPlacementPoints?: NumMap;
    [k: string]: unknown;
  } | null;
  dominionChanges?: Record<string, { seriesPoints?: number; coins?: number; bonusAwarded?: boolean; [k: string]: unknown }> | null;
  /** Beim Abschluss eingefrorene Reihen-Konfiguration (transferToGlobalRanking zum Zeitpunkt des Abschlusses) */
  frozenStatConfig?: { transferToGlobalRanking?: boolean } | null;
  [k: string]: unknown;
};

function add(map: NumMap, id: string, v: number) {
  if (!v) return;
  map[id] = (map[id] ?? 0) + v;
}

/** Bisher für ein Event gebuchte Rang-Punkte je User (laut Ledger). */
export function bookedEventRankPoints(cd: RecalcCompletion, opts: { dominionToRanking: boolean }): NumMap {
  const L = cd.rewardLedger ?? {};
  const out: NumMap = {};
  for (const [id, v] of Object.entries(L.participationRankPoints ?? {})) add(out, id, v);
  for (const [id, r] of Object.entries(L.placementRewards ?? {})) add(out, id, r.rankPoints ?? 0);
  for (const [id, r] of Object.entries(L.spectatorRewards ?? {})) add(out, id, r.rankPoints ?? 0);
  if (L.version === 2) {
    for (const [id, r] of Object.entries(L.pollWinnerRewards ?? {})) add(out, id, r.rankPoints ?? 0);
    for (const [id, r] of Object.entries(L.voteRewards ?? {})) add(out, id, r.rankPoints ?? 0);
  } else {
    // Alt-Abschlüsse: so, wie der damalige Abschluss tatsächlich gebucht hat — Einzel- und Mehrfach-Umfragen
    // immer; Sieger der DB-Umfragen und Abstimm-Punkte (Tabellenpunkte) nur bei Übertragung auf die Rangliste
    const transfer = cd.frozenStatConfig?.transferToGlobalRanking ?? opts.dominionToRanking;
    const excluded = new Set(cd.excludedUserIds ?? []);
    const legacyWinners = cd.pollWinnerIds ?? (cd.pollWinnerId ? [cd.pollWinnerId] : []);
    for (const id of legacyWinners) add(out, id, cd.pollBonusRankPoints ?? 0);
    for (const p of cd.pollResults ?? []) for (const id of p.winnerIds ?? []) if (!excluded.has(id)) add(out, id, p.rankPoints ?? 0);
    if (transfer) {
      for (const ep of cd.eventPollRewards ?? []) for (const id of ep.winnerIds ?? []) if (!excluded.has(id)) add(out, id, ep.winnerRankPoints ?? 0);
      for (const pr of cd.pollParticipationSeriesReward ?? []) add(out, pr.userId, pr.points ?? 0);
    }
  }
  const sc = cd.seriesContrib ?? {};
  for (const m of [sc.transferredParticipationPoints, sc.transferredStatPoints, sc.transferredSpectatorPoints, sc.transferredPlacementPoints]) {
    for (const [id, v] of Object.entries(m ?? {})) add(out, id, v);
  }
  // Dominion: dominionChanges enthält jede Streak-Änderung — gebucht wurde nur bei tatsächlichem Bonus
  if (opts.dominionToRanking) {
    for (const [id, c] of Object.entries(cd.dominionChanges ?? {})) if (c.bonusAwarded) add(out, id, c.seriesPoints ?? 0);
  }
  return out;
}

/** Summe der laut Ledger ausgezahlten Münzen und Rang-Punkte eines Event-Abschlusses (Auszahlungsübersicht). */
export function ledgerTotals(cd: RecalcCompletion): { coins: number; rankPoints: number; users: number } {
  const L = cd.rewardLedger ?? {};
  let coins = 0;
  let rankPoints = 0;
  const users = new Set<string>();
  const take = (id: string, c: number, r: number) => { coins += c; rankPoints += r; if (c || r) users.add(id); };
  for (const [id, v] of Object.entries(L.participationCoins ?? {})) take(id, v, 0);
  for (const [id, v] of Object.entries(L.participationRankPoints ?? {})) take(id, 0, v);
  for (const m of [L.placementRewards, L.spectatorRewards, L.pollWinnerRewards, L.voteRewards]) {
    for (const [id, r] of Object.entries(m ?? {})) take(id, r.coins ?? 0, r.rankPoints ?? 0);
  }
  return { coins, rankPoints, users: users.size };
}
