import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { rollbackResolvedPredictions } from "@/lib/predictions";
import { recomputeSeriesDominionBonus } from "@/lib/dominion-bonus";
import { unpinScoreFactors } from "@/lib/score-factor-active";
import { recomputeWanderpocalHolders } from "@/lib/recompute-wanderpocal";

type SeriesStatConfig = {
  participationPoints?: number;
  participationCoins?: number;
  spectatorParticipationCoins?: number;
  stats?: { field: string; pointsPer: number }[];
  mvpStatField?: string;
  aggregatedStatFields?: string[];
  winnerStatKeys?: string[];
  winnerSeriesStatKey?: string;
  matchWinStatKeys?: string[];
  eventPlacementCoins?: { place: number; coins: number }[];
  dominionBonus?: {
    triggerStats?: string[];
    triggerStat?: string;
  };
};

type PollResult = { label: string; winnerIds: string[]; coins: number; rankPoints: number };
type EventPollReward = {
  pollId: string; winnerIds: string[]; voterIds: string[];
  participationCoins: number; participationSeriesPoints: number;
  winnerCoins: number; winnerRankPoints: number; label: string;
};
type DominionChange = { streakBefore: number; streakAfter: number; bonusAwarded: boolean; coins: number; seriesPoints: number };

type CompletionData = {
  mvpUserId?: string | null;
  eventWinnerId?: string | null;
  eventWinnerIds?: string[] | null;
  seriesWinnerTargetField?: string | null;
  pollWinnerIds?: string[] | null;
  pollWinnerId?: string | null;
  pollLabel?: string | null;
  pollBonusCoins?: number | null;
  pollBonusRankPoints?: number | null;
  pollResults?: PollResult[] | null;
  spectatorAttendedIds?: string[] | null;
  appliedAggregatedStats?: Record<string, Record<string, number>> | null;
  eventPollRewards?: EventPollReward[] | null;
  pollParticipationReward?: { userId: string; coins: number }[] | null;
  pollParticipationSeriesReward?: { userId: string; points: number }[] | null;
  dominionChanges?: Record<string, DominionChange> | null;
  finalRanking?: string[] | null;
  finalRankingGroups?: string[][] | null;
  /** Ausgeschlossene (disqualifizierte) User — haben nie Basis-Belohnungen erhalten, dürfen beim
   *  Zurückbuchen also nicht mit angefasst werden (sonst rutscht ihr Guthaben unberechtigt ins Minus). */
  excludedUserIds?: string[] | null;
  /** Ledger der beim letzten Abschluss tatsächlich vergebenen Basis-Belohnungen (siehe
   *  /api/admin/events/[id]/complete) — pro User exakt die gebuchten Beträge. Ausgeschlossene
   *  User stehen gar nicht erst drin. */
  rewardLedger?: {
    participationCoins?: Record<string, number>;
    participationRankPoints?: Record<string, number>;
    spectatorRewards?:   Record<string, { coins: number; rankPoints: number }>;
    placementRewards?:   Record<string, { coins: number; rankPoints: number }>;
    /** 2 = feste Regeln (seit 2026-12): Umfrage-Belohnungen stehen mit im Ledger */
    version?: number;
    pollWinnerRewards?:  Record<string, { coins: number; rankPoints: number }>;
    voteRewards?:        Record<string, { coins: number; rankPoints: number }>;
  } | null;
  /** Ledger der Beträge, die direkt auf die globale Rangliste übertragen wurden (siehe
   *  /api/admin/events/[id]/complete) — für exaktes Zurückbuchen ohne die aktuelle Konfiguration
   *  neu interpretieren zu müssen. */
  seriesContrib?: {
    /** Spieler, denen beim Abschluss tatsächlich eine Teilnahme gutgeschrieben wurde */
    participations?: string[];
    transferredParticipationPoints?: Record<string, number>;
    transferredStatPoints?: Record<string, number>;
    transferredSpectatorPoints?: Record<string, number>;
    transferredPlacementPoints?: Record<string, number>;
  } | null;
};

type PlacementReward = { place: number; coins: number; rankPoints: number };
type RewardsConfig = { participationCoins: number; placements: PlacementReward[] };
const DEFAULT_REWARDS: RewardsConfig = {
  participationCoins: 10,
  placements: [
    { place: 1, coins: 500, rankPoints: 3 },
    { place: 2, coins: 250, rankPoints: 2 },
    { place: 3, coins: 100, rankPoints: 1 },
  ],
};
function parseRewards(json: string | null | undefined): RewardsConfig {
  if (!json) return DEFAULT_REWARDS;
  try { return { ...DEFAULT_REWARDS, ...JSON.parse(json) }; } catch { return DEFAULT_REWARDS; }
}

type RevertOptions = {
  // Welche Währungen tatsächlich zurückgebucht werden sollen
  revertCoins?: boolean;
  revertRankPoints?: boolean;
  // Auch Teilnahme-/Platzierungs-/Zuschauer-Basis-Belohnungen zurückbuchen (siehe Hinweis unten)
  includeBaseRewards?: boolean;
  // Label für die PointTransaction-Begründung, z.B. "Status zurückgesetzt" oder "Reihe gelöscht"
  reasonLabel?: string;
};

/**
 * Macht alle Punkte-Effekte eines vorherigen Event-Abschlusses rückgängig:
 * Umfrage-Belohnungen (legacy + Multi-Poll + DB-Umfragen), Dominion-Bonus,
 * sowie die Reihen-Standings (Teilnahmen, Stats, MVP, Sieger-Stats, Umfrage-Felder,
 * Dominion-Streak). Wird aufgerufen, wenn ein Event von "finished"/"umfrage"
 * zurück auf "active" gesetzt wird, damit die Reihentabelle das Event nicht
 * mehr zählt (computeStatStandings prüft nur completionData.gamePhaseComplete).
 *
 * Die Reihen-Standings-Bereinigung läuft immer, unabhängig von den revert-Flags,
 * da das Event so oder so nicht mehr in der Reihentabelle auftauchen soll.
 *
 * Mit `includeBaseRewards: true` werden zusätzlich Teilnahme-/Platzierungs-/
 * Zuschauer-Basis-Münzen und -Rang-Punkte zurückgebucht. Grundlage dafür ist der beim
 * Abschluss geschriebene `completionData.rewardLedger` mit den tatsächlich gebuchten
 * Beträgen pro User — eine zwischenzeitliche Änderung der Belohnungs-Konfiguration
 * verfälscht die Rückbuchung dadurch nicht.
 *
 * Nur für Events, die vor Einführung des Ledgers abgeschlossen wurden, greift der
 * Fallback: dort werden die Beträge aus dem aktuellen event.placementRewardsJson /
 * event.series.placementRewardsJson rekonstruiert und können vom ursprünglich
 * vergebenen Betrag abweichen, wenn die Konfiguration seitdem geändert wurde.
 *
 * Für den regulären Status-Revert (kein includeBaseRewards) bleibt das Verhalten
 * unverändert, da dort bewusst auf diese Rückbuchung verzichtet wird.
 */
export async function revertEventCompletion(eventId: string, opts: RevertOptions = {}) {
  const {
    revertCoins = true,
    revertRankPoints = true,
    includeBaseRewards = false,
    reasonLabel = "Status zurückgesetzt",
  } = opts;

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true, title: true, seriesId: true, completionData: true, statConfigJson: true,
      placementRewardsJson: true, spectatorRewardJson: true,
      registrations: { select: { userId: true, role: true } },
      matches: { select: { entries: { select: { userId: true, statsJson: true } } } },
      series: { select: { seriesStandingsJson: true, seriesStatConfig: true, placementRewardsJson: true } },
    },
  });
  if (!event?.completionData) return;

  let cd: CompletionData;
  try { cd = JSON.parse(event.completionData); } catch { return; }

  const reason = `[Korrektur] ${reasonLabel}: ${event.title}`;
  const txns: Prisma.PrismaPromise<unknown>[] = [];

  function reverse(userId: string, coins: number, rankPoints: number) {
    if (revertCoins && coins > 0) {
      txns.push(
        prisma.user.update({ where: { id: userId }, data: { points: { increment: -coins } } }),
        prisma.pointTransaction.create({ data: { userId, amount: -coins, reason } })
      );
    }
    if (revertRankPoints && rankPoints > 0) {
      txns.push(
        prisma.user.update({ where: { id: userId }, data: { rankPoints: { increment: -rankPoints } } }),
        prisma.pointTransaction.create({ data: { userId, amount: -rankPoints, reason } })
      );
    }
  }

  // Seit 2026-12 (rewardLedger.version 2) stehen alle Umfrage-Belohnungen im Ledger — die Felder der
  // alten Umfrage-Auszahlung (pollBonusCoins, eventPollRewards …) sind dort nur noch Anzeige.
  const isV2 = cd.rewardLedger?.version === 2;
  if (isV2) {
    for (const [userId, r] of Object.entries(cd.rewardLedger?.pollWinnerRewards ?? {})) reverse(userId, r.coins ?? 0, r.rankPoints ?? 0);
    for (const [userId, r] of Object.entries(cd.rewardLedger?.voteRewards ?? {})) reverse(userId, r.coins ?? 0, r.rankPoints ?? 0);
  } else {
  // Legacy Einzel-Umfrage
  const legacyWinners = cd.pollWinnerIds ?? (cd.pollWinnerId ? [cd.pollWinnerId] : []);
  for (const userId of legacyWinners) {
    reverse(userId, cd.pollBonusCoins ?? 0, cd.pollBonusRankPoints ?? 0);
  }

  // Multi-Poll-Ergebnisse (body.pollResults)
  for (const poll of cd.pollResults ?? []) {
    for (const userId of poll.winnerIds ?? []) {
      reverse(userId, poll.coins ?? 0, poll.rankPoints ?? 0);
    }
  }

  // DB-basierte EventPoll-Belohnungen (Sieger-Münzen + Tabellenpunkte je Umfragesieg)
  for (const ep of cd.eventPollRewards ?? []) {
    for (const userId of ep.winnerIds ?? []) {
      reverse(userId, ep.winnerCoins ?? 0, ep.winnerRankPoints ?? 0);
    }
  }

  // Einmalige, event-weite Umfrage-Teilnahme-Belohnung (Münzen, nicht pro Umfrage)
  for (const pr of cd.pollParticipationReward ?? []) {
    reverse(pr.userId, pr.coins ?? 0, 0);
  }

  // Einmalige, event-weite Umfrage-Teilnahme-Tabellenpunkte (nicht pro Umfrage, siehe complete/route.ts).
  // Fallback für Alt-Daten (vor dem Dedup-Fix): dort wurden die Punkte noch je Umfrage einzeln vergeben.
  if (cd.pollParticipationSeriesReward) {
    for (const pr of cd.pollParticipationSeriesReward) {
      reverse(pr.userId, 0, pr.points ?? 0);
    }
  } else {
    for (const ep of cd.eventPollRewards ?? []) {
      for (const userId of ep.voterIds ?? []) {
        reverse(userId, 0, ep.participationSeriesPoints ?? 0);
      }
    }
  }
  }

  // Ausgeschlossene (disqualifizierte) User haben nie Basis-Belohnungen erhalten (siehe
  // /api/admin/events/[id]/complete) — beim Zurückbuchen dürfen sie daher nicht angefasst werden,
  // sonst würde ihnen fälschlich etwas abgezogen, das sie nie bekommen haben.
  const excludedSet = new Set(cd.excludedUserIds ?? []);

  // Teilnahme-/Platzierungs-/Zuschauer-Basis-Belohnungen (nur wenn explizit angefordert, siehe Docstring)
  //
  // Bevorzugt wird der beim Abschluss geschriebene rewardLedger: er enthält die tatsächlich
  // gebuchten Beträge pro User. Nur für Events, die vor Einführung des Ledgers abgeschlossen
  // wurden, wird auf die Rekonstruktion aus der aktuellen Konfiguration zurückgefallen.
  const ledger = cd.rewardLedger;
  if (includeBaseRewards && ledger) {
    for (const [userId, coins] of Object.entries(ledger.participationCoins ?? {})) {
      reverse(userId, coins, 0);
    }
    for (const [userId, rankPoints] of Object.entries(ledger.participationRankPoints ?? {})) {
      reverse(userId, 0, rankPoints);
    }
    for (const [userId, r] of Object.entries(ledger.placementRewards ?? {})) {
      reverse(userId, r.coins ?? 0, r.rankPoints ?? 0);
    }
    for (const [userId, r] of Object.entries(ledger.spectatorRewards ?? {})) {
      reverse(userId, r.coins ?? 0, r.rankPoints ?? 0);
    }
  } else if (includeBaseRewards) {
    const rewards = parseRewards(event.placementRewardsJson ?? event.series?.placementRewardsJson);
    const registeredSet = new Set(event.registrations.map(r => r.userId));
    // Event-eigene statConfigJson fließt bewusst nicht ein — siehe complete/route.ts.
    const statCfg: SeriesStatConfig = (() => {
      try { return event.series?.seriesStatConfig ? JSON.parse(event.series.seriesStatConfig) : {}; }
      catch { return {} as SeriesStatConfig; }
    })();

    // Teilnahme-Münzen: bei Events innerhalb einer Reihe seriesweit fix aus der
    // Reihentabellen-Konfiguration, sonst aus den Event-Belohnungen
    const effectiveParticipationCoins = event.seriesId ? (statCfg.participationCoins ?? 0) : rewards.participationCoins;
    if (effectiveParticipationCoins > 0) {
      for (const { userId, role } of event.registrations) {
        if (role !== "player" || excludedSet.has(userId)) continue;
        reverse(userId, effectiveParticipationCoins, 0);
      }
    }

    // Platzierungs-Belohnungen (Münzen + Rang-Punkte) werden bei Events innerhalb einer Reihe nicht
    // mehr beim Einzel-Event vergeben (sondern erst bei Abschluss der Reihe, siehe
    // /api/admin/series/[id]/complete) — dort gibt es höchstens die seriesweit konfigurierten
    // zusätzlichen Platzierungs-Münzen (statCfg.eventPlacementCoins), die hier zurückgebucht werden.
    if (!event.seriesId) {
      if (cd.finalRankingGroups?.length) {
        let place = 1;
        for (const group of cd.finalRankingGroups) {
          const reward = rewards.placements.find(p => p.place === place);
          if (reward) {
            for (const userId of group.filter(id => registeredSet.has(id) && !excludedSet.has(id))) {
              reverse(userId, reward.coins, reward.rankPoints);
            }
          }
          place += group.length;
        }
      } else if (cd.finalRanking?.length) {
        const ranking = cd.finalRanking.filter(id => registeredSet.has(id));
        ranking.forEach((userId, i) => {
          if (excludedSet.has(userId)) return;
          const reward = rewards.placements.find(p => p.place === i + 1);
          if (reward) reverse(userId, reward.coins, reward.rankPoints);
        });
      }
    } else {
      const eventPlacementCoins = statCfg.eventPlacementCoins ?? [];
      if (eventPlacementCoins.some(p => p.coins > 0)) {
        if (cd.finalRankingGroups?.length) {
          let place = 1;
          for (const group of cd.finalRankingGroups) {
            const reward = eventPlacementCoins.find(p => p.place === place);
            if (reward) {
              for (const userId of group.filter(id => registeredSet.has(id) && !excludedSet.has(id))) {
                reverse(userId, reward.coins, 0);
              }
            }
            place += group.length;
          }
        } else if (cd.finalRanking?.length) {
          const ranking = cd.finalRanking.filter(id => registeredSet.has(id));
          ranking.forEach((userId, i) => {
            if (excludedSet.has(userId)) return;
            const reward = eventPlacementCoins.find(p => p.place === i + 1);
            if (reward) reverse(userId, reward.coins, 0);
          });
        }
      }
    }

    if (cd.spectatorAttendedIds?.length) {
      const spectatorRankPoints = (() => {
        if (!event.spectatorRewardJson) return 0;
        try { return (JSON.parse(event.spectatorRewardJson) as { rankPoints: number }).rankPoints ?? 0; }
        catch { return 0; }
      })();
      const spectatorCoins = event.seriesId
        ? (statCfg.spectatorParticipationCoins ?? 0)
        : (() => {
            if (!event.spectatorRewardJson) return 0;
            try { return (JSON.parse(event.spectatorRewardJson) as { coins: number }).coins ?? 0; }
            catch { return 0; }
          })();
      for (const userId of cd.spectatorAttendedIds) {
        if (excludedSet.has(userId)) continue;
        reverse(userId, spectatorCoins, spectatorRankPoints);
      }
    }
  }

  // Tabellenpunkte, die direkt auf die globale Rangliste übertragen wurden (Teilnahme + Stats + Zuschauer,
  // siehe statCfg.transferToGlobalRanking in /api/admin/events/[id]/complete): exakt anhand des dort
  // gespeicherten Ledgers zurückbuchen — der enthält bereits keine ausgeschlossenen User, da für sie
  // beim Abschluss nie etwas übertragen wurde.
  const transferredParticipationPoints = cd.seriesContrib?.transferredParticipationPoints ?? {};
  const transferredStatPoints          = cd.seriesContrib?.transferredStatPoints ?? {};
  const transferredSpectatorPoints     = cd.seriesContrib?.transferredSpectatorPoints ?? {};
  const transferredPlacementPoints     = cd.seriesContrib?.transferredPlacementPoints ?? {};
  for (const userId of new Set([
    ...Object.keys(transferredParticipationPoints),
    ...Object.keys(transferredStatPoints),
    ...Object.keys(transferredSpectatorPoints),
    ...Object.keys(transferredPlacementPoints),
  ])) {
    const total = (transferredParticipationPoints[userId] ?? 0)
      + (transferredStatPoints[userId] ?? 0)
      + (transferredSpectatorPoints[userId] ?? 0)
      + (transferredPlacementPoints[userId] ?? 0);
    reverse(userId, 0, total);
  }

  // Dominion-Bonus
  for (const [userId, change] of Object.entries(cd.dominionChanges ?? {})) {
    if (!change.bonusAwarded) continue;
    reverse(userId, change.coins ?? 0, change.seriesPoints ?? 0);
  }

  if (txns.length > 0) await prisma.$transaction(txns);

  // Reihen-Standings-Snapshot bereinigen (Teilnahmen/Stats/MVP/Sieger/Umfragen/Dominion-Streak)
  if (event.seriesId && event.series?.seriesStandingsJson) {
    try {
      const standings = JSON.parse(event.series.seriesStandingsJson) as {
        raw: Record<string, Record<string, number>>;
        lastUpdated: string;
        processedEventIds: string[];
      };

      if (standings.processedEventIds.includes(eventId)) {
        // Event-eigene statConfigJson fließt bewusst nicht ein — siehe complete/route.ts.
        const statCfg: SeriesStatConfig = event.series.seriesStatConfig ? JSON.parse(event.series.seriesStatConfig) : {};

        function sub(uid: string, field: string, val: number) {
          if (!standings.raw[uid]) return;
          standings.raw[uid][field] = (standings.raw[uid][field] ?? 0) - val;
          if (standings.raw[uid][field] <= 0) delete standings.raw[uid][field];
          if (Object.keys(standings.raw[uid]).length === 0) delete standings.raw[uid];
        }

        const userStats: Record<string, Record<string, number>> = {};
        for (const match of event.matches) {
          for (const entry of match.entries) {
            if (!entry.userId || !entry.statsJson) continue;
            let parsed: Record<string, number> = {};
            try { parsed = JSON.parse(entry.statsJson); } catch { continue; }
            if (!userStats[entry.userId]) userStats[entry.userId] = {};
            for (const [field, val] of Object.entries(parsed)) {
              userStats[entry.userId][field] = (userStats[entry.userId][field] ?? 0) + Number(val);
            }
          }
        }

        // Nur die beim Abschluss wirklich gutgeschriebenen Teilnahmen zurücknehmen — ausgeschlossene
        // Spieler und (Punktewertung/Durchschnitt) Angemeldete ohne gespielte Runde haben keine erhalten.
        // Ältere Abschlüsse ohne diese Liste: wie bisher alle angemeldeten Spieler.
        const credited = cd.seriesContrib?.participations ? new Set(cd.seriesContrib.participations) : null;
        for (const { userId, role } of event.registrations) {
          if (role !== "player") continue;
          if (!credited || credited.has(userId)) sub(userId, "participations", 1);
          for (const { field } of statCfg.stats ?? []) {
            const val = statCfg.matchWinStatKeys?.includes(field)
              ? (userStats[userId]?.["Match Win"] ?? 0)
              : (userStats[userId]?.[field] ?? 0);
            if (val > 0) sub(userId, field, val);
          }
        }
        for (const userId of cd.spectatorAttendedIds ?? []) {
          sub(userId, "Zuschauer-Teilnahmen", 1);
        }
        for (const [userId, fields] of Object.entries(cd.appliedAggregatedStats ?? {})) {
          for (const [field, val] of Object.entries(fields)) {
            if (val > 0) sub(userId, field, val);
          }
        }
        if (cd.mvpUserId && statCfg.mvpStatField) {
          sub(cd.mvpUserId, statCfg.mvpStatField, 1);
        }

        // Siegeszähler der Wertung, mit der abgeschlossen wurde (nach Umstellung auf tableScoring fehlen sie in der Reihe)
        const frozen = (cd as { frozenStatConfig?: { tableScoring?: boolean; winnerStatKeys?: string[] } | null }).frozenStatConfig;
        const winnerTargetKeys: string[] = frozen?.tableScoring ? [] : frozen?.winnerStatKeys ?? statCfg.winnerStatKeys
          ?? (statCfg.winnerSeriesStatKey ? [statCfg.winnerSeriesStatKey] : (cd.seriesWinnerTargetField ? [cd.seriesWinnerTargetField] : []));
        const eventWinnerIds = cd.eventWinnerIds ?? (cd.eventWinnerId ? [cd.eventWinnerId] : []);
        for (const uid of eventWinnerIds) {
          for (const key of winnerTargetKeys) sub(uid, key, 1);
        }

        for (const uid of cd.pollWinnerIds ?? (cd.pollWinnerId ? [cd.pollWinnerId] : [])) {
          if (cd.pollLabel) sub(uid, cd.pollLabel, 1);
        }
        for (const poll of cd.pollResults ?? []) {
          if (!poll.label) continue;
          for (const uid of poll.winnerIds ?? []) sub(uid, poll.label, 1);
        }

        const pollVoterSet = new Set<string>();
        for (const ep of cd.eventPollRewards ?? []) {
          for (const uid of ep.voterIds ?? []) {
            sub(uid, `${ep.label}_Abstimmungen`, 1);
            pollVoterSet.add(uid);
          }
          for (const uid of ep.winnerIds ?? []) {
            sub(uid, ep.label, 1);
            if (ep.winnerRankPoints > 0) sub(uid, `${ep.label}_Siegerpunkte`, ep.winnerRankPoints);
          }
        }
        for (const uid of pollVoterSet) sub(uid, "Umfrage-Teilnahmen", 1);
        // Einmalige Teilnahme-Tabellenpunkte (nicht pro Umfrage); Fallback für Alt-Daten vor dem Dedup-Fix
        if (cd.pollParticipationSeriesReward) {
          for (const { userId, points } of cd.pollParticipationSeriesReward) {
            sub(userId, "Umfrage-Teilnahmepunkte", points);
          }
        } else {
          for (const ep of cd.eventPollRewards ?? []) {
            for (const uid of ep.voterIds ?? []) {
              if (ep.participationSeriesPoints > 0) sub(uid, `${ep.label}_Teilnahmepunkte`, ep.participationSeriesPoints);
            }
          }
        }

        // Dominion-Bonus/Streak wird NICHT mehr hier per Delta zurückgerechnet — das würde bei
        // nachträglich außer der Reihe editierten Events zur selben falschen Reihenfolge führen,
        // die dieser komplette Umbau beheben soll. Stattdessen baut recomputeSeriesDominionBonus()
        // weiter unten (nach dem Löschen von completionData) _streak_[...] und "Dominion Bonus
        // Punkte" komplett neu auf, chronologisch über die verbleibende Event-Historie.

        standings.processedEventIds = standings.processedEventIds.filter(id => id !== eventId);
        standings.lastUpdated = new Date().toISOString();
        await prisma.eventSeries.update({
          where: { id: event.seriesId },
          data: { seriesStandingsJson: JSON.stringify(standings) },
        });
      }
    } catch { /* ungültige JSON-Daten - ignorieren */ }
  }

  // Betroffene EventPoll-Reihen zurücksetzen, damit sie beim nächsten Abschluss neu ausgewertet werden
  const pollIds = (cd.eventPollRewards ?? []).map(ep => ep.pollId).filter(Boolean);
  if (pollIds.length > 0) {
    await prisma.eventPoll.updateMany({ where: { id: { in: pollIds } }, data: { rewardsPaid: false, winnerIds: null } });
  }

  // Event-Gesamtsieger-Vorhersagen zurücksetzen: eine bereits vergebene Pott-Auszahlung wird
  // vollständig rückgebucht (inkl. Streak-Wiederherstellung) und die Tipps bleiben unaufgelöst
  // (resolved: false) stehen — der Sieger ist mit Rücksetzen der Spielphase wieder offen, nicht
  // "falsch", daher keine volle Neu-Auflösung mit winnerUserId=null (das würde alle Tipps dauerhaft
  // als falsch markieren). Wird das Event später erneut abgeschlossen, wertet resolveEventPredictions()
  // die Tipps ganz normal mit dem dann feststehenden Sieger neu aus.
  try {
    await rollbackResolvedPredictions(eventId);
  } catch (err) {
    console.error("[Predictions] Rücksetzen fehlgeschlagen:", err);
  }

  // completionData löschen, damit die Reihentabelle (computeStatStandings) das Event
  // nicht mehr zählt — die Anzeige liest ausschließlich aus event.completionData. Die Finale
  // Platzierung gehört zum Abschluss und fällt mit weg — sonst tauchte sie beim erneuten Abschließen
  // als "manuell geänderte" Platzierung (ohne Gleichstände) wieder auf und Profil/Reihe zeigten
  // weiterhin Plätze eines nicht mehr abgeschlossenen Events.
  await prisma.event.update({ where: { id: eventId }, data: { completionData: null, finalRankingJson: null, statConfigJson: unpinScoreFactors(event.statConfigJson) } });

  // Dominion Bonus der ganzen Reihe chronologisch neu berechnen — das Event fällt jetzt aus der
  // Historie heraus, was verschieben kann, welches (spätere) Event einen Bonus auslöst.
  if (event.seriesId) {
    try {
      await recomputeSeriesDominionBonus(event.seriesId);
    } catch (err) {
      console.error("[Dominion Bonus] Neuberechnung fehlgeschlagen:", err);
    }
  }

  // Wanderpokale: Der Sieg dieses Events zählt nicht mehr — Halter und Historie neu aufbauen.
  await recomputeWanderpocalHolders().catch(err => console.error("[Wanderpokal] Neuberechnung fehlgeschlagen:", err));
}
