import { activeQuestWhere } from "@/lib/quests";
import { isQuestHidden } from "@/lib/quest-week";
import { prisma } from "./prisma";
import { RANK_PREFIX } from "./points";
import { bookedEventRankPoints } from "./reward-recalc";
import { userEventPlace, userWinCount } from "./event-medals";
import { computeStatStandings, type LegacyStandingRow, type StatConfig } from "./series-event-points";
import { summarizeRankHistory } from "./rank-history";
import { getUserRecalcRuns } from "./reward-recalc-server";
import { getBerlinDateParts, formatBerlinDate } from "./time";
import { parseFavoriteGames, steamCoverUrl } from "./favorite-games";
import { IN_WHERE, favoriteMatchesGame } from "./games/service";
import { gameNameKey } from "./games/slug";
import { loadWanderpokalHolders } from "./wanderpokal-status";
import { loadNextWanderpokalEvents } from "./wanderpokal-vitrine";
import { seasonTrophies, sortTrophies, tournamentTrophies, wanderTrophies, type TournamentWinInput } from "./trophy-shelf";
import { WANDERPOKAL_SCOPE } from "./wanderpocal";
import { getAvailableReviewYears } from "./year-review";
import { parseEquipped, resolveLook } from "./cosmetics/catalog";

/** Eine Platzierung im Profil ("Platzierungen") */
export type ProfilePlacement = {
  eventId: string; title: string; startAt: string; game: string | null; seriesName: string | null;
  place: number; total: number;
};

/**
 * Gemeinsamer Daten-Loader für die eigene Profilseite (/profile) und fremde Profile
 * (/profile/[id]) — beide zeigen dieselben Abschnitte, das eigene Profil nur zusätzlich
 * Bearbeiten, Profil-Vervollständigung, Jahresrückblick, Community-Jobs und Einstellungen.
 * Alle Abfragen laufen parallel in EINER Runde.
 */
export async function loadProfileData(userId: string) {
  const now = new Date();

  const [
    user, eventRegs, eventCount, startedEvents, questsWithProgress,
    wanderpocalTrophies, wanderpocalStats, coinsEarnedAgg, coinsSpentAgg, lulPollWins, squadMemberships,
    totalUsers, wanderpocalHolders, inReactions,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true, name: true, username: true, image: true, points: true, rankPoints: true, createdAt: true, deletedAt: true,
        favoriteGamesJson: true, birthday: true, bio: true, twitchLogin: true, voiceMinutesTotal: true, messagesTotal: true, shareCardHidden: true, officialMediaConsentAt: true,
        reputationLevel: true, reputationPoints: true, reputationPeakLevel: true, equippedCosmeticsJson: true,
      },
    }),
    prisma.eventRegistration.findMany({
      where: { userId },
      include: { event: { select: { id: true, title: true, startAt: true, game: true, status: true, finalRankingJson: true, completionData: true } } },
      orderBy: { joinedAt: "desc" }, take: 10,
    }),
    prisma.eventRegistration.count({ where: { userId } }),
    prisma.event.findMany({
      where: { startAt: { lte: now }, registrations: { some: { userId } } },
      select: { game: true, finalRankingJson: true, completionData: true },
    }),
    prisma.quest.findMany({
      where: activeQuestWhere(now),
      include: { progress: { where: { userId } } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
    prisma.wanderpocalHolder.findMany({ where: { userId, scopeType: WANDERPOKAL_SCOPE } }),
    prisma.wanderpocalStat.findMany({ where: { userId, scopeType: WANDERPOKAL_SCOPE } }),
    prisma.pointTransaction.aggregate({ where: { userId, amount: { gt: 0 } }, _sum: { amount: true } }),
    prisma.pointTransaction.aggregate({ where: { userId, amount: { lt: 0 } }, _sum: { amount: true } }),
    prisma.lulEntry.count({ where: { userId, communityChamp: true } }),
    prisma.squadMembership.findMany({
      where: { userId },
      orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
      select: { role: true, squad: { select: { id: true, name: true, icon: true } } },
    }),
    prisma.user.count({ where: { deletedAt: null } }),
    // Wer hält welchen Wanderpokal — der PROFILEIGENTÜMER steht vorn
    loadWanderpokalHolders(userId),
    // GameSwipe "Am Start" (öffentlich) — Bewertete zuerst, dann zuletzt entschieden
    prisma.gameReaction.findMany({
      where: { userId, ...IN_WHERE, game: { status: "APPROVED" } },
      orderBy: [{ rating: { sort: "desc", nulls: "last" } }, { updatedAt: "desc" }],
      select: { game: { select: { id: true, slug: true, name: true, coverUrl: true, steamAppId: true, nameKey: true, aliases: true } } },
    }),
  ]);
  if (!user || user.deletedAt) return null;

  // Rang + Wanderpokal-Ränge brauchen die Werte von oben — zweite (kleine) Runde, ebenfalls parallel.
  const [higherRanked, wanderpocalRankEntries, placementRegs, activeSeries, myReigns, wonSeries, nextPokalEvents] = await Promise.all([
    prisma.user.count({ where: { rankPoints: { gt: user.rankPoints ?? 0 }, deletedAt: null } }),
    Promise.all(wanderpocalStats.map(async stat => {
      const above = await prisma.wanderpocalStat.count({
        where: { scopeType: stat.scopeType, scopeValue: stat.scopeValue, winCount: { gt: stat.winCount } },
      });
      return [stat.scopeValue, above + 1] as const;
    })),
    // Platzierungen (öffentlich, auch auf fremden Profilen): abgeschlossene, sichtbare Events als Spieler
    prisma.eventRegistration.findMany({
      where: {
        userId, role: { not: "spectator" },
        event: {
          completionData: { not: null }, status: { in: ["finished", "umfrage", "archived"] }, hidden: false,
          OR: [{ seriesId: null }, { series: { hidden: false } }],
        },
      },
      select: {
        teamEntryId: true,
        event: { select: { id: true, title: true, startAt: true, game: true, completionData: true, category: true, genre: true, seriesId: true, series: { select: { id: true, name: true } } } },
      },
      orderBy: { event: { startAt: "desc" } },
      take: 300,
    }),
    loadProfileSeries(userId),
    // Trophäenregal: alle eigenen Wanderpokal-Amtszeiten, gewonnene Saisons, nächste Pokal-Events
    prisma.wanderpokalReign.findMany({
      where: { holderIds: { has: userId } },
      select: { trophy: true, startedAt: true, endedAt: true, defenses: true },
    }),
    // Vorfilter per Textsuche, die genaue Prüfung macht seasonTrophies()
    prisma.eventSeries.findMany({
      where: { status: "archived", hidden: false, seriesCompletionData: { contains: userId } },
      select: { id: true, name: true, category: true, genre: true, seasonNumber: true, archivedAt: true, seriesCompletionData: true },
    }),
    loadNextWanderpokalEvents(now),
  ]);
  const placements: ProfilePlacement[] = [];
  const placed: TournamentWinInput[] = [];
  for (const r of placementRegs) {
    let cd: Parameters<typeof userEventPlace>[0];
    try { cd = JSON.parse(r.event.completionData as string); } catch { continue; }
    const res = userEventPlace(cd, userId, r.teamEntryId);
    if (!res) continue;
    placements.push({
      eventId: r.event.id, title: r.event.title, startAt: r.event.startAt.toISOString(), game: r.event.game,
      seriesName: r.event.series?.name ?? null, place: res.place, total: res.total,
    });
    placed.push({
      eventId: r.event.id, title: r.event.title, startAt: r.event.startAt.toISOString(), category: r.event.category,
      genre: r.event.genre, seriesId: r.event.seriesId, place: res.place, total: res.total,
    });
  }

  // Trophäenregal (lib/trophy-shelf.ts)
  const [nextPokal] = [...nextPokalEvents].sort(([, a], [, b]) => a.startAt.localeCompare(b.startAt));
  const trophyShelf = {
    permanent: sortTrophies([...seasonTrophies(wonSeries, userId), ...tournamentTrophies(placed)]),
    wander: wanderTrophies({
      reigns: myReigns, userId, holders: wanderpocalHolders, next: nextPokalEvents, now,
      wins: new Map(wanderpocalStats.map(s => [s.scopeValue, s.winCount])),
      ranks: new Map(wanderpocalRankEntries),
    }),
    nextChance: nextPokal ? { id: nextPokal[1].id, title: nextPokal[1].title, startAt: nextPokal[1].startAt, motif: nextPokal[0] } : null,
  };

  // Wie Gold in der Rangliste (lib/event-medals.ts): geteilter Platz 1, Team-Siege, Sieger per Wert
  const eventWins = userWinCount(startedEvents.map(e => e.completionData), userId);
  const pollWinsFromEvents = startedEvents.filter(e => {
    try { const ids: string[] = (e.completionData ? JSON.parse(e.completionData) : {}).pollWinnerIds ?? []; return ids.includes(userId); }
    catch { return false; }
  }).length;
  const gameCounts = startedEvents.reduce<Record<string, number>>((acc, e) => {
    if (e.game) acc[e.game] = (acc[e.game] ?? 0) + 1;
    return acc;
  }, {});
  const topGames = Object.entries(gameCounts).sort((a, b) => b[1] - a[1]).map(([g]) => g);

  const favoriteGames = parseFavoriteGames(user.favoriteGamesJson);
  const inGames = inReactions.map(r => r.game);

  // "Zockt gerade" den Einträgen der Spieleliste zuordnen (Steam-ID oder Name/Alias) → Link + Cover.
  // Spiele, die (noch) nicht in der Liste stehen, bleiben mit Name und Steam-Cover sichtbar.
  const favCandidates = favoriteGames.length
    ? await prisma.game.findMany({
        where: {
          status: { not: "HIDDEN" },
          OR: [
            { steamAppId: { in: favoriteGames.map(g => g.appId).filter((x): x is number => x !== null) } },
            { nameKey: { in: favoriteGames.map(g => gameNameKey(g.name)) } },
            { aliases: { hasSome: favoriteGames.map(g => g.name) } },
          ],
        },
        select: { slug: true, name: true, coverUrl: true, steamAppId: true, nameKey: true, aliases: true },
      })
    : [];
  const currentGames: ProfileGameRef[] = favoriteGames.map(fav => {
    const g = favCandidates.find(c => favoriteMatchesGame(fav, c));
    return {
      name: g?.name ?? fav.name,
      slug: g?.slug ?? null,
      coverUrl: g?.coverUrl ?? (fav.appId ? steamCoverUrl(fav.appId) : null),
      appId: fav.appId,
    };
  });

  // Rang-Punkte je Event (laut Abschluss-Ledger) und Herkunft aller Rang-Punkte (Buchungen)
  const recentEvents = eventRegs.map(r => {
    const { completionData, ...event } = r.event;
    let rankPoints = 0;
    let place: number | null = null;
    if (completionData) {
      try {
        const cd = JSON.parse(completionData);
        rankPoints = bookedEventRankPoints(cd, { dominionToRanking: false })[userId] ?? 0;
        place = userEventPlace(cd, userId, r.teamEntryId)?.place ?? null;
      } catch { /* kaputt → 0 */ }
    }
    return { ...r, event, rankPoints, place };
  });
  const rankTxs = await prisma.pointTransaction.findMany({
    where: {
      userId,
      OR: [
        { reason: { startsWith: RANK_PREFIX } },
        { AND: [{ reason: { startsWith: "[Korrektur]" } }, { reason: { contains: "Rang-Punkte" } }] },
      ],
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, amount: true, reason: true, createdAt: true },
  });
  const rankHistory = { ...summarizeRankHistory(rankTxs), recalcRuns: await getUserRecalcRuns(userId) };

  return {
    user,
    displayName: user.username ?? user.name ?? "Unbekannt",
    memberSince: formatBerlinDate(user.createdAt, { month: "long", year: "numeric" }),
    totalPoints: user.points,
    rankPoints: user.rankPoints ?? 0,
    leaderboardRank: higherRanked + 1,
    totalUsers,
    reputation: { level: user.reputationLevel, points: user.reputationPoints, peakLevel: user.reputationPeakLevel },
    // Kosmetik-Shop: Rahmen/Aura (Avatar), Hintergrund (Kopfkarte), Namensfarbe, Titel
    look: resolveLook(parseEquipped(user.equippedCosmeticsJson), user.reputationPeakLevel),
    eventRegs: recentEvents, eventCount, eventWins, rankHistory,
    /** Platzierungen in vergangenen Events, neueste zuerst (lib/event-medals.ts → userEventPlace) */
    placements,
    /** Laufende Reihen, in denen der User mitspielt, mit Tabellenplatz */
    activeSeries,
    pollMasterCount: pollWinsFromEvents + lulPollWins,
    topGames,
    questsWithProgress: questsWithProgress.filter(q => !isQuestHidden({ ...q, completed: q.progress[0]?.completed }, now)),
    /** Aktuell gehaltene Wanderpokale (Kopf) */
    wanderpocalTrophies,
    /** Trophäenregal im Reiter "Erfolge" */
    trophyShelf,
    voiceHours: Math.floor((user.voiceMinutesTotal ?? 0) / 60),
    messageCount: user.messagesTotal ?? 0,
    coinsEarned: coinsEarnedAgg._sum.amount ?? 0,
    coinsSpent: Math.abs(coinsSpentAgg._sum.amount ?? 0),
    squads: squadMemberships.map(m => ({ ...m.squad, role: m.role })),
    favoriteGames,
    /** "Zockt gerade" (max. 5, selbst gewählt), aufgelöst gegen die Spieleliste */
    currentGames,
    /** GameSwipe "Am Start" — öffentlich */
    inGames: inGames.map(g => ({ id: g.id, slug: g.slug, name: g.name, coverUrl: g.coverUrl, appId: g.steamAppId })),
    reviewYears: getAvailableReviewYears(user.createdAt),
    profileCompletionDone: {
      bio: !!user.bio, birthday: !!user.birthday, twitch: !!user.twitchLogin, favoriteGames: favoriteGames.length > 0,
    },
    editorBirthday: user.birthday
      ? (() => { const b = getBerlinDateParts(user.birthday); return `${String(b.day).padStart(2, "0")}-${String(b.month).padStart(2, "0")}`; })()
      : null,
  };
}

export type ProfileGameRef = { name: string; slug: string | null; coverUrl: string | null; appId: number | null };

/**
 * Was Betrachter und Profil-Inhaber verbindet (nur fremde Profile): gemeinsam gespielte Events und
 * Spiele, bei denen beide in GameSwipe "Am Start" sind.
 */
export async function loadProfileRelation(viewerId: string, userId: string, profileInGameIds: string[]) {
  const [sharedEvents, viewerIn, sharedDone] = await Promise.all([
    prisma.event.count({
      where: { AND: [
        { registrations: { some: { userId: viewerId, role: "player" } } },
        { registrations: { some: { userId, role: "player" } } },
      ] },
    }),
    profileInGameIds.length
      ? prisma.gameReaction.findMany({ where: { userId: viewerId, gameId: { in: profileInGameIds }, ...IN_WHERE }, select: { gameId: true } })
      : Promise.resolve([]),
    // Gemeinsame abgeschlossene Events: wer lag vorne? (Platz wie in der Rangliste, lib/event-medals.ts)
    prisma.event.findMany({
      where: { AND: [
        { completionData: { not: null } },
        { registrations: { some: { userId: viewerId, role: "player" } } },
        { registrations: { some: { userId, role: "player" } } },
      ] },
      select: { completionData: true, registrations: { where: { userId: { in: [viewerId, userId] } }, select: { userId: true, teamEntryId: true } } },
    }),
  ]);
  const headToHead = { viewerAhead: 0, profileAhead: 0, ties: 0 };
  for (const ev of sharedDone) {
    let cd: Parameters<typeof userEventPlace>[0];
    try { cd = JSON.parse(ev.completionData as string); } catch { continue; }
    const team = (uid: string) => ev.registrations.find(r => r.userId === uid)?.teamEntryId ?? null;
    const a = userEventPlace(cd, viewerId, team(viewerId));
    const b = userEventPlace(cd, userId, team(userId));
    if (!a || !b) continue;
    if (a.place < b.place) headToHead.viewerAhead++;
    else if (b.place < a.place) headToHead.profileAhead++;
    else headToHead.ties++;
  }
  return { sharedEvents, sharedInGameIds: viewerIn.map(r => r.gameId), headToHead };
}

/** Eine laufende Reihe im Profil: Tabellenplatz des Users (null = noch nicht in der Tabelle) */
export type ProfileSeriesEntry = { id: string; name: string; icon: string | null; rank: number | null; points: number; size: number };

/** Laufende, sichtbare Reihen, in denen der User mitspielt — Tabelle wie auf der Reihenseite (computeStatStandings) */
async function loadProfileSeries(userId: string): Promise<ProfileSeriesEntry[]> {
  const series = await prisma.eventSeries.findMany({
    where: { hidden: false, status: "active", events: { some: { registrations: { some: { userId, role: { not: "spectator" } } } } } },
    select: {
      id: true, name: true, icon: true, seriesStatConfig: true, legacyStandings: true,
      events: {
        orderBy: { startAt: "asc" },
        select: {
          id: true, startAt: true, status: true, completionData: true, finalRankingJson: true, goalStateJson: true,
          registrations: { select: { userId: true, role: true } },
          matches: { select: { entries: { select: { userId: true, statsJson: true } } } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 6,
  });
  return series.map(s => {
    let rank: number | null = null;
    let points = 0;
    let size = 0;
    if (s.seriesStatConfig) {
      try {
        const statCfg = JSON.parse(s.seriesStatConfig) as StatConfig;
        const legacyRows: LegacyStandingRow[] = s.legacyStandings ? JSON.parse(s.legacyStandings) : [];
        const rows = computeStatStandings(s.events, statCfg, legacyRows).rows.filter(r => r.totalPoints > 0 || r.participations > 0);
        size = rows.length;
        const i = rows.findIndex(r => r.userId === userId);
        if (i >= 0) { rank = i + 1; points = rows[i].totalPoints; }
      } catch { /* Konfiguration kaputt → ohne Platz */ }
    }
    return { id: s.id, name: s.name, icon: s.icon, rank, points, size };
  });
}

export type ProfileRelation = Awaited<ReturnType<typeof loadProfileRelation>>;

export type ProfileData = NonNullable<Awaited<ReturnType<typeof loadProfileData>>>;
