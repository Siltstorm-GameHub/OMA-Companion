// ============================================
// Rückwirkende Rang-Punkte-Neuberechnung (neues festes Belohnungssystem, 2026-12) — reine Rechenregeln
// ============================================
// Für jedes abgeschlossene Event seit dem Reset wird verglichen:
//   alt = was laut Abschluss-Ledger (completionData) an Rang-Punkten gebucht ist
//         (Teilnahme, Platzierung, Zuschauer, Umfragen, Übertragung der Reihentabelle, Dominion)
//   neu = was die festen Regeln (lib/reward-rules.ts) dafür geben
// Die Differenz wird je User als eine Korrekturbuchung gebucht. Münzen bleiben unverändert.
// Das Ledger wird danach auf den neuen Stand gebracht, damit spätere Bearbeitungen eines Abschlusses
// sauber gegen die neuen Werte rechnen (und eine zweite Neuberechnung nichts mehr bucht).

import {
  computeEventRewards, pollWinnerRewardFor, spectatorRewardFor, voteRewardFor,
  type RankedGroup, type Reward, type RewardEventType, type SpecialRewards,
} from "./reward-rules";

export const RECALC_REASON = "[Korrektur] Neuberechnung neues Belohnungssystem (Rang-Punkte)";
/** Buchung des Resets v1.0: Rang-Punkte aus den behaltenen Reihen (vor dem Reset) */
export const LEGACY_TRANSFER_REASON = "[Rang-Punkte] Übernahme aus fortgeführten Reihen (Neustart v1.0)";
/** Eine Zeile der Aufschlüsselung je User: was eine Quelle vorher und nachher an Rang-Punkten gab */
export type RecalcDetailLine = {
  kind: "event" | "series" | "blocks" | "legacy" | "rest";
  title: string;
  /** ISO-Datum der Quelle (Event-Start, Saisonabschluss), falls bekannt */
  date: string | null;
  place: number | null;
  before: number;
  after: number;
};

/** Entfernt Rang-Punkte, die keinem Termin, Reihen-Abschluss oder OMA-Blocks-Monat zuzuordnen sind */
export const RECALC_REST_REASON = "[Korrektur] Neuberechnung: nicht zuzuordnende Rang-Punkte entfernt";

/**
 * Rest je User: aktueller Stand minus Summe aller zugeordneten Quellen (vorher). Rein, damit testbar.
 * Ergebnis ≠ 0 heißt: so viele Rang-Punkte stammen aus keiner bekannten Quelle und fallen weg.
 */
export function unassignedRest(current: NumMap, assignedBefore: NumMap): NumMap {
  const out: NumMap = {};
  for (const id of new Set([...Object.keys(current), ...Object.keys(assignedBefore)])) {
    const r = (current[id] ?? 0) - (assignedBefore[id] ?? 0);
    if (r !== 0) out[id] = r;
  }
  return out;
}

/** Korrektur dieser Übernahme nach den festen Regeln */
export const LEGACY_RECALC_REASON = "[Korrektur] Neuberechnung Übernahme vor Reset 1.0 (Rang-Punkte)";
/** Fallback, falls BotConfig app_era_start fehlt: Reset auf v1.0 am 13.11.2026 */
export const RECALC_FALLBACK_START = new Date("2026-11-13T00:00:00+01:00");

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
function addR(map: RewardMap, id: string, r: Partial<Reward>) {
  const o = map[id] ?? { coins: 0, rankPoints: 0 };
  map[id] = { coins: o.coins + (r.coins ?? 0), rankPoints: o.rankPoints + (r.rankPoints ?? 0) };
}

/** Umfrage-Belohnungen, die ein Abschluss vor 2026-12 (Ledger ohne version 2) gebucht hat — wie revert-event-completion.ts. */
export function legacyPollRewards(cd: RecalcCompletion): { winners: RewardMap; voters: RewardMap } {
  const winners: RewardMap = {};
  const voters: RewardMap = {};
  const legacyWinners = cd.pollWinnerIds ?? (cd.pollWinnerId ? [cd.pollWinnerId] : []);
  for (const id of legacyWinners) addR(winners, id, { coins: cd.pollBonusCoins ?? 0, rankPoints: cd.pollBonusRankPoints ?? 0 });
  for (const p of cd.pollResults ?? []) for (const id of p.winnerIds ?? []) addR(winners, id, { coins: p.coins ?? 0, rankPoints: p.rankPoints ?? 0 });
  for (const ep of cd.eventPollRewards ?? []) for (const id of ep.winnerIds ?? []) addR(winners, id, { coins: ep.winnerCoins ?? 0, rankPoints: ep.winnerRankPoints ?? 0 });
  for (const pr of cd.pollParticipationReward ?? []) addR(voters, pr.userId, { coins: pr.coins ?? 0 });
  if (cd.pollParticipationSeriesReward) {
    for (const pr of cd.pollParticipationSeriesReward) addR(voters, pr.userId, { rankPoints: pr.points ?? 0 });
  } else {
    for (const ep of cd.eventPollRewards ?? []) for (const id of ep.voterIds ?? []) addR(voters, id, { rankPoints: ep.participationSeriesPoints ?? 0 });
  }
  return { winners, voters };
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

export type EventRecalcInput = {
  type: RewardEventType;
  hasWinner: boolean;
  /** Spieler-Anmeldungen (role player) */
  playerIds: string[];
  /** Nicht eingecheckt und nicht im Turnier (No-Show) */
  noShowIds: string[];
  /** Team-Meldung → Lineup (nur Team-Modus) */
  teamLineups?: Map<string, string[]>;
  special?: SpecialRewards;
  /** Turnier: am Termin gespeicherte Umfragesieger-Belohnung */
  pollWinner?: Reward;
};

export type EventRecalcResult = {
  /** neue Rang-Punkte je User (Summe) */
  rankPoints: NumMap;
  /** neues Ledger (Münzen-Beträge unverändert übernommen) */
  ledger: RecalcLedger;
  places: NumMap;
};

/** Rang-Punkte eines Events nach den festen Regeln — und das passende neue Ledger. */
export function recalcEvent(cd: RecalcCompletion, input: EventRecalcInput): EventRecalcResult {
  const L = cd.rewardLedger ?? {};
  const expand = (ids: string[] | null | undefined) =>
    (ids ?? []).flatMap(id => input.teamLineups?.get(id) ?? [id]);
  const excluded = new Set(expand(cd.excludedUserIds));
  const absent = new Set(expand(cd.absentPlayerIds));
  const noShow = new Set(input.noShowIds);
  const registered = new Set(input.playerIds);

  // Wer Teilnahme-Münzen bekommen hat, war da (deckt auch No-Shows bei Runden-Formaten ab)
  const paid = Object.keys(L.participationCoins ?? {});
  let players = input.playerIds.filter(id => !excluded.has(id) && !absent.has(id) && !noShow.has(id));
  if (paid.length > 0) {
    const paidSet = new Set(paid);
    players = players.filter(id => paidSet.has(id));
  }

  const groupsRaw = cd.finalRankingGroups?.length ? cd.finalRankingGroups : (cd.finalRanking ?? []).map(id => [id]);
  const ranking: RankedGroup[] = groupsRaw
    .map(g => ({ userIds: g.flatMap(id => input.teamLineups?.get(id) ?? [id]).filter(id => registered.has(id)), units: g.length }))
    .filter(g => g.userIds.length > 0);

  const computed = computeEventRewards({
    type: input.type,
    hasWinner: input.hasWinner,
    players,
    spectators: [],
    ranking,
    ineligible: new Set([...excluded, ...absent]),
    special: input.special,
  });

  const rankPoints: NumMap = {};
  for (const [id, v] of Object.entries(computed.participationRankPoints)) add(rankPoints, id, v);
  for (const [id, r] of Object.entries(computed.placementRewards)) add(rankPoints, id, r.rankPoints);

  // Platzierung: Münzen wie gebucht lassen, Rang-Punkte neu
  const placementRewards: RewardMap = {};
  for (const id of new Set([...Object.keys(L.placementRewards ?? {}), ...Object.keys(computed.placementRewards)])) {
    const coins = L.placementRewards?.[id]?.coins ?? 0;
    const rp = computed.placementRewards[id]?.rankPoints ?? 0;
    if (coins !== 0 || rp !== 0) placementRewards[id] = { coins, rankPoints: rp };
  }
  // Zuschauer: Münzen wie gebucht, Rang-Punkt fürs Mitmachen nach den neuen Regeln (nur Specials, ×2)
  const spectatorRewards: RewardMap = {};
  const spectatorRp = spectatorRewardFor(input.type).rankPoints;
  for (const [id, r] of Object.entries(L.spectatorRewards ?? {})) {
    if (!r.coins || excluded.has(id)) continue;
    spectatorRewards[id] = { coins: r.coins, rankPoints: spectatorRp };
    if (spectatorRp) add(rankPoints, id, spectatorRp);
  }

  // Umfragen: bisher gebuchte Münzen übernehmen, Rang-Punkte nach den neuen Regeln
  const oldPoll = L.version === 2
    ? { winners: { ...(L.pollWinnerRewards ?? {}) }, voters: { ...(L.voteRewards ?? {}) } }
    : legacyPollRewards(cd);
  const winnerReward = pollWinnerRewardFor(input.type, input.hasWinner, input.special, input.pollWinner);
  const voteReward = voteRewardFor(input.type, input.special);
  const newWinnerRp: NumMap = {};
  const winnerLists: string[][] = [];
  const legacyWinners = cd.pollWinnerIds ?? (cd.pollWinnerId ? [cd.pollWinnerId] : []);
  if (legacyWinners.length) winnerLists.push(legacyWinners);
  for (const p of cd.pollResults ?? []) if (p.winnerIds?.length) winnerLists.push(p.winnerIds);
  for (const ep of cd.eventPollRewards ?? []) if (ep.winnerIds?.length) winnerLists.push(ep.winnerIds);
  for (const list of winnerLists) {
    for (const id of new Set(list)) if (!excluded.has(id)) add(newWinnerRp, id, winnerReward.rankPoints);
  }
  const voters = new Set((cd.eventPollRewards ?? []).flatMap(ep => ep.voterIds ?? []).filter(id => !excluded.has(id)));
  const newVoteRp: NumMap = {};
  for (const id of voters) add(newVoteRp, id, voteReward.rankPoints);

  const pollWinnerRewards: RewardMap = {};
  for (const id of new Set([...Object.keys(oldPoll.winners), ...Object.keys(newWinnerRp)])) {
    pollWinnerRewards[id] = { coins: oldPoll.winners[id]?.coins ?? 0, rankPoints: newWinnerRp[id] ?? 0 };
  }
  const voteRewards: RewardMap = {};
  for (const id of new Set([...Object.keys(oldPoll.voters), ...Object.keys(newVoteRp)])) {
    voteRewards[id] = { coins: oldPoll.voters[id]?.coins ?? 0, rankPoints: newVoteRp[id] ?? 0 };
  }
  for (const [id, v] of Object.entries(newWinnerRp)) add(rankPoints, id, v);
  for (const [id, v] of Object.entries(newVoteRp)) add(rankPoints, id, v);

  return {
    rankPoints,
    places: computed.places,
    ledger: {
      ...L,
      participationRankPoints: computed.participationRankPoints,
      placementRewards,
      spectatorRewards,
      version: 2,
      pollWinnerRewards,
      voteRewards,
      rewardType: input.type,
      places: computed.places,
    },
  };
}

/** Differenz neu − alt je User (nur ≠ 0). */
export function diffMaps(oldMap: NumMap, newMap: NumMap): NumMap {
  const out: NumMap = {};
  for (const id of new Set([...Object.keys(oldMap), ...Object.keys(newMap)])) {
    const d = (newMap[id] ?? 0) - (oldMap[id] ?? 0);
    if (d !== 0) out[id] = d;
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
