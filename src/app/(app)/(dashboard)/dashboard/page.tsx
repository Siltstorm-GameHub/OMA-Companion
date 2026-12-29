import { prisma } from "@/lib/prisma";
import { pendingYearReview } from "@/lib/year-review-prompt";
import CommunityGoalsBanner from "@/components/CommunityGoalsBanner";
import { isEventRunning } from "@/lib/event-display";
import { participationRewardOf } from "@/lib/event-placement";
import { getSessionUser } from "@/lib/roles";
import { unstable_cache } from "next/cache";
import { cachedInMemory } from "@/lib/memory-cache";
import Link from "next/link";
import LiveStreamsBanner from "@/components/LiveStreamsBanner";
import WatchTogetherTeaser from "@/components/watch/WatchTogetherTeaser";
import { getEventEndedAt, isRecentlyFinished, isNotHeld } from "@/lib/event-completion";
import { getBerlinDateParts, fromDatetimeLocalBerlin, formatBerlinDate } from "@/lib/time";
import { monthlyRanking, myStanding, overallRanking, rankDelta } from "@/lib/leaderboard";
import { RANK_PREFIX } from "@/lib/points";
import { syncDueEventActivations } from "@/lib/event-lifecycle";
import { resolveSeriesColor } from "@/lib/series-icons";
import { spinDateKey } from "@/lib/daily-spin";
import { getSwipeSummary } from "@/lib/games/deck";
import StyledUserName from "@/components/cosmetics/StyledUserName";
import ClipOfMonthTile, { type ActiveClipContest, type YearWinner } from "@/components/ClipOfMonthTile";
import { YEAR_WINNER_ROW_DAYS, yearWinnerPhase } from "@/lib/clip-home";
import EventsTile from "@/components/EventsTile";
import { EVENT_CARD_INCLUDE, isUserRegistered, playersOf } from "@/lib/event-card-data";
import { loadEventViewerContext } from "@/lib/event-viewer";
import { friendsFirst, parseRanking, rankingWithTies, relevanceTags, startsInLabel } from "@/lib/event-display";
import { activeQuestWhere, ensureWeekQuests } from "@/lib/quests";
import { daysLeftInWeek, isQuestHidden, WEEK_BONUS_NEEDED } from "@/lib/quest-week";
import { SpecialGoalsSection } from "@/components/goals/SpecialGoals";
import { MonthGoalHome } from "@/components/quests/MonthGoalCard";
import { buildHomeTasks, closestQuests, parseHiddenResults, pickWanderpokalTask, RESULTS_HIDE_COOKIE } from "@/lib/home-tasks";
import { loadCommunityTaskInputs } from "@/lib/home-task-sources";
import { loadHomeNewsTiles } from "@/lib/news/home";
import NewsHomeTiles from "@/components/news/NewsHomeTiles";
import QuietRefresh from "@/components/QuietRefresh";
import { cookies, headers } from "next/headers";
import { getShopConfig } from "@/lib/shop-config";
import HomeTaskBar from "./HomeTaskBar";
import FirstSteps from "./FirstSteps";
import { FIRST_STEPS_COOKIE } from "@/lib/first-steps";
import { loadFirstSteps } from "@/lib/first-steps-load";
import { loadDailyPolls } from "@/lib/daily-poll";
import { DailyMessageBanner } from "@/components/DailyMessageBanner";
import WhatsAppCommunityBanner from "@/components/WhatsAppCommunityBanner";
import { GuestWelcome } from "@/components/GuestGate";
import { eventPayout } from "@/lib/placement-rewards";
import { homeRows, pickHomeFeature, runningPeriodEvents, weekCount, type HomeEventCandidate, type HomeResult } from "@/lib/home-event-feature";
import { isOmaOriginal, isOmaOriginalSeries } from "@/lib/oma-original";
import { computeStatStandings, type StatConfig, type LegacyStandingRow } from "@/lib/series-event-points";
import HomeGameservers from "./HomeGameservers";
import { Suspense } from "react";
import CommunityBoardWidget from "./CommunityBoardWidget";
import BoardStories from "./BoardStories";
import EventChatModule from "./EventChatModule";
import {
  ModuleHeader, MyMatchModule, QuestsModule, RankingModule, SeriesModule, SquadsModule, UpcomingEventsModule,
  type HomeMatch, type HomeRankRow, type HomeRanking, type HomeSeriesRow, type HomeSquad, type HomeUpcoming,
} from "./HomeModules";
import { getScopeTitle } from "@/lib/wanderpocal";
import { effectiveGate } from "@/lib/registration-gate";
import { loadHomeWanderpokale } from "@/lib/wanderpokal-vitrine";

/** Kürzlich abgeschlossenes Event mit Ergebnis — Chip "Ergebnisse: …" in der Aufgabenleiste */
type RecentResultEvent = { id: string; title: string; game: string | null; href: string };

function parseJsonObject<T extends object>(raw: string | null | undefined): Partial<T> {
  if (!raw) return {};
  try { const v = JSON.parse(raw); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch { return {}; }
}
function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try { const v = JSON.parse(raw); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; } catch { return []; }
}

const MONTH_NAMES = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

const ROLE_STYLE: Record<string, string> = {
  admin:     "text-primary-fg bg-primary/10 border border-primary/20",
  moderator: "text-cyan-300 bg-cyan-500/10 border border-cyan-500/20",
  user:      "text-gray-400 bg-line border border-line",
};
const ROLE_LABEL: Record<string, string> = {
  admin: "Admin", moderator: "Moderator", user: "Mitglied",
};

// Cached queries for non-user-specific data (5 min revalidation)
const getGlobalDashboardData = unstable_cache(
  async () => {
    const [memberCount, activeSeries, recentSummaries, recentlyFinishedCandidates] = await Promise.all([
      prisma.user.count(),
      prisma.eventSeries.findMany({
        where: { hidden: false, status: "active", events: { some: { status: { in: ["open", "active", "closed"] } } } },
        select: {
          id: true, name: true, icon: true, fixedGame: true, category: true, coverImageUrl: true, omaOriginal: true,
          seriesStatConfig: true, legacyStandings: true,
          events: {
            orderBy: { startAt: "asc" },
            select: {
              id: true, startAt: true, status: true, game: true, coverImageUrl: true,
              completionData: true, finalRankingJson: true, goalStateJson: true,
              registrations: { select: { userId: true, role: true } },
              matches: { select: { entries: { select: { userId: true, statsJson: true } } } },
            },
          },
        },
        take: 5,
      }),
      prisma.event.findMany({
        where:   {
          hidden: false, status: "finished", summary: { not: null },
          // Still beendete Events ohne Teilnehmer (siehe complete/route.ts) haben keine
          // sinnvollen Ergebnisse/Berichte, die hier gezeigt werden könnten.
          registrations: { some: { role: "player" } },
          OR: [{ seriesId: null }, { series: { hidden: false } }],
        },
        orderBy: { startAt: "desc" },
        take:    3,
        select:  { id: true, title: true, game: true, startAt: true, summary: true },
      }),
      // Kandidaten für den "Ergebnisse sind da"-Banner — die exakte 3-Tage-Grenze (basierend auf
      // completionData.lockedAt) wird pro Request außerhalb des Caches geprüft (isRecentlyFinished).
      prisma.event.findMany({
        where: {
          hidden: false, status: "finished",
          startAt: { gte: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000) },
          // Events, die ganz ohne Spieler-Anmeldung "still" beendet wurden (siehe complete/route.ts),
          // sollen nicht als "Ergebnisse sind da" auftauchen — es gibt schlicht keine Ergebnisse.
          registrations: { some: { role: "player" } },
          // Community-Events haben keine Platzierung (lib/event-placement.ts) → keine "Ergebnisse sind da"-Kachel
          type: { not: "community" },
          OR: [{ seriesId: null }, { series: { hidden: false } }],
        },
        orderBy: { startAt: "desc" },
        take:    10,
        select:  { id: true, title: true, game: true, startAt: true, completionData: true, seriesId: true },
      }),
    ]);
    // Pro Reihe: nächstes offenes/laufendes/volles Event, Season-Fortschritt (fertige/gesamte Events)
    // und aktueller Spitzenreiter (via computeStatStandings, dieselbe Logik wie die Reihentabelle).
    const enrichedSeries = activeSeries.map(series => {
      const nextEv = series.events
        .filter(ev => ["open", "active", "closed"].includes(ev.status))
        .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())[0] ?? null;
      const finishedCount = series.events.filter(ev => ev.status === "finished").length;
      const totalCount = series.events.length;

      let leaderUserId: string | null = null;
      let leaderPoints = 0;
      // Reihenfolge der Tabelle (nur wer Punkte hat) — für "Deine Reihen" (eigener Platz) auf Home
      let standingUserIds: string[] = [];
      if (series.seriesStatConfig) {
        try {
          const statCfg = JSON.parse(series.seriesStatConfig) as StatConfig;
          const legacyRows: LegacyStandingRow[] = series.legacyStandings ? JSON.parse(series.legacyStandings) : [];
          const { rows } = computeStatStandings(series.events, statCfg, legacyRows);
          standingUserIds = rows.filter(r => r.totalPoints > 0 || r.participations > 0).map(r => r.userId);
          if (rows[0] && rows[0].totalPoints > 0) {
            leaderUserId = rows[0].userId;
            leaderPoints = rows[0].totalPoints;
          }
        } catch { /* seriesStatConfig/legacyStandings kaputt — kein Spitzenreiter anzeigen */ }
      }

      return {
        id: series.id, name: series.name, icon: series.icon, fixedGame: series.fixedGame, category: series.category,
        coverImageUrl: series.coverImageUrl,
        omaOriginal: isOmaOriginalSeries(series),
        finishedCount, totalCount, leaderUserId, leaderPoints, standingUserIds,
        nextEvent: nextEv ? {
          startAt: nextEv.startAt, status: nextEv.status, game: nextEv.game, coverImageUrl: nextEv.coverImageUrl,
          registeredUserIds: nextEv.registrations.map(r => r.userId),
        } : null,
      };
    });

    return { memberCount, activeSeries: enrichedSeries, recentSummaries, recentlyFinishedCandidates };
  },
  ["dashboard-global"],
  { revalidate: 300, tags: ["dashboard-global"] }
);

/**
 * Nicht nutzerbezogene Werte der Übersicht (laufende Quests, Tagesnachricht, Clip des Monats,
 * Rangliste Top 5, Wanderpokal). Kamen früher bei JEDEM Render einzeln aus der DB — jetzt
 * höchstens einmal pro Minute und Server-Instanz (lib/memory-cache). Nutzerbezogenes (eigener
 * Quest-Fortschritt, eigene Stimme, eigener Rang …) wird weiterhin pro Request geladen.
 */
function getHomeGlobals(month: number, year: number) {
  return cachedInMemory(`dashboard-home-globals:${year}-${month}`, 60_000, async () => {
    const now = new Date();
    const monthStart = fromDatetimeLocalBerlin(`${year}-${String(month).padStart(2, "0")}-01T00:00`);
    const [activeQuests, activeDailyMessage, finishedClipContest, activeClipContest, monthRankGains, homeWanderpokale, activeYearContest, finishedYearContest, rankUsers] = await Promise.all([
      ensureWeekQuests(now).catch(err => console.error("[quests]", err)).then(() => prisma.quest.findMany({ where: activeQuestWhere(now), orderBy: [{ reward: "desc" }, { id: "asc" }] })),
      prisma.dailyMessage.findFirst({
        where: { isActive: true, startDate: { lte: now }, endDate: { gte: now } },
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, content: true, endDate: true },
      }),
      prisma.monthlyClipContest.findFirst({
        where:   { status: "finished" },
        orderBy: [{ year: "desc" }, { month: "desc" }],
        select:  { id: true, month: true, year: true, winnerNominationIds: true },
      }),
      prisma.monthlyClipContest.findFirst({
        where:   { status: "voting" },
        orderBy: [{ year: "desc" }, { month: "desc" }],
        select:  { id: true, month: true, year: true, votingEndsAt: true, _count: { select: { nominations: true } } },
      }),
      // Monatsrangliste: Rang-Punkte dieses Monats je Mitglied (wie /leaderboard, Ansicht "Diesen Monat")
      prisma.pointTransaction.groupBy({
        by: ["userId"],
        where: { reason: { startsWith: RANK_PREFIX }, createdAt: { gte: monthStart } },
        _sum: { amount: true },
      }),
      // Mini-Regal, jüngste Übergabe und nächstes Event je Pokal (lib/wanderpokal-vitrine.ts)
      loadHomeWanderpokale(now),
      // Laufende Wahl zum Clip des Jahres — steht auf der Übersicht genauso groß wie die Monatswahl
      prisma.yearlyClipContest.findFirst({
        where:   { status: "voting" },
        orderBy: { year: "desc" },
        select:  { id: true, year: true, votingEndsAt: true, nominationIds: true },
      }),
      // Frisch entschiedene Wahl zum Clip des Jahres — ihr Sieger steht ein paar Wochen in der Clip-Kachel (lib/clip-home.ts)
      prisma.yearlyClipContest.findFirst({
        where:   { status: "finished", votingEndsAt: { gte: new Date(now.getTime() - YEAR_WINNER_ROW_DAYS * 24 * 60 * 60 * 1000) } },
        orderBy: { year: "desc" },
        select:  { id: true, year: true, votingEndsAt: true, winnerNominationIds: true },
      }),
      // All-Time-Rangliste (wie /leaderboard, Ansicht "All-Time")
      prisma.user.findMany({ where: { deletedAt: null, rankPoints: { gt: 0 } }, select: { id: true, rankPoints: true } }),
    ]);

    // Bei Gleichstand gibt es mehrere Gewinner-Clips — die Kachel zeigt den ersten und nennt den Gleichstand
    const winnerNominationIds = finishedClipContest?.winnerNominationIds ?? [];
    const yearWinnerIds = finishedYearContest?.winnerNominationIds ?? [];
    const [winnerClipsUnordered, clipRankingRows, yearWinnerClipsUnordered, yearWinnerVotes] = await Promise.all([
      winnerNominationIds.length > 0
        ? prisma.clipNomination.findMany({
            where:  { id: { in: winnerNominationIds } },
            select: { id: true, clipUrl: true, thumbnailUrl: true, clipTitle: true, customTitle: true, twitchCreatorLogin: true, submittedBy: { select: { name: true, username: true } } },
          })
        : Promise.resolve([]),
      finishedClipContest
        ? prisma.clipNomination.findMany({
            where:   { contestId: finishedClipContest.id },
            orderBy: { votes: { _count: "desc" } },
            take:    3,
            select:  { id: true, clipTitle: true, customTitle: true, _count: { select: { votes: true } } },
          })
        : Promise.resolve([]),
      yearWinnerIds.length > 0
        ? prisma.clipNomination.findMany({
            where:  { id: { in: yearWinnerIds } },
            select: { id: true, clipUrl: true, thumbnailUrl: true, clipTitle: true, customTitle: true, twitchCreatorLogin: true, submittedBy: { select: { name: true, username: true } } },
          })
        : Promise.resolve([]),
      // Stimmen des (ersten) Jahressiegers — bei Gleichstand haben alle Sieger gleich viele
      finishedYearContest && yearWinnerIds.length > 0
        ? prisma.yearlyClipContestVote.count({ where: { contestId: finishedYearContest.id, nominationId: yearWinnerIds[0] } })
        : Promise.resolve(null),
    ]);

    // Gelöschte Konten raus, dann Plätze mit Gleichstand (1, 1, 3) — lib/leaderboard.ts
    const gainIds = monthRankGains.map(g => g.userId);
    const deleted = gainIds.length
      ? new Set((await prisma.user.findMany({ where: { id: { in: gainIds }, deletedAt: { not: null } }, select: { id: true } })).map(u => u.id))
      : new Set<string>();
    const monthRanking = monthlyRanking(new Map(
      monthRankGains.filter(g => !deleted.has(g.userId)).map(g => [g.userId, g._sum.amount ?? 0] as [string, number]),
    ));
    const totalRanking = overallRanking(
      rankUsers.map(u => ({ id: u.id, points: u.rankPoints })),
      new Map(monthRankGains.map(g => [g.userId, g._sum.amount ?? 0] as [string, number])),
    );
    const topIds = [...new Set([...monthRanking.slice(0, 5), ...totalRanking.slice(0, 5)].map(e => e.id))];
    const topPeople = topIds.length
      ? await prisma.user.findMany({ where: { id: { in: topIds } }, select: { id: true, username: true, name: true, image: true } })
      : [];
    const topOf = (ranking: typeof monthRanking) => ranking.slice(0, 5).flatMap(e => {
      const u = topPeople.find(p => p.id === e.id);
      return u ? [{ ...u, rankPoints: e.points }] : [];
    });
    const topRankUsers = topOf(monthRanking);
    const topTotalUsers = topOf(totalRanking);

    return {
      activeQuests, activeDailyMessage, finishedClipContest, activeClipContest, topRankUsers, monthRanking, topTotalUsers, totalRanking,
      homeWanderpokale, winnerNominationIds, winnerClipsUnordered, clipRankingRows, activeYearContest,
      finishedYearContest, yearWinnerIds, yearWinnerClipsUnordered, yearWinnerVotes,
    };
  });
}

export default async function DashboardPage() {
  // Lazy Auto-Aktivierung fälliger Events (nur bei Spieler-Anmeldungen) — muss abgeschlossen
  // sein, bevor unten Event-Status gelesen wird (siehe src/lib/event-lifecycle.ts).
  await syncDueEventActivations();

  const sessionUser = await getSessionUser();
  const userId      = sessionUser?.id;
  const userRole    = sessionUser?.role ?? "user";

  const now   = new Date();
  const nowParts = getBerlinDateParts(now);
  const month = nowParts.month;
  const year  = nowParts.year;

  // Zusätzlich 60 s im Speicher: spart pro Render den Data-Cache-Lesezugriff samt JSON-Parse
  // (revalidateTag("dashboard-global") greift dadurch bis zu 60 s später).
  const { activeSeries, recentSummaries, recentlyFinishedCandidates } =
    await cachedInMemory("dashboard-global", 60_000, getGlobalDashboardData);

  // Namen der Spitzenreiter außerhalb des globalen Caches auflösen, damit Namensänderungen sofort
  // sichtbar sind, ohne den 5-Minuten-Cache der (teuren) Standings-Berechnung zu invalidieren.
  const leaderUserIds = [...new Set(activeSeries.map(s => s.leaderUserId).filter((id): id is string => !!id))];
  const leaderUsers = leaderUserIds.length
    ? await prisma.user.findMany({ where: { id: { in: leaderUserIds } }, select: { id: true, name: true, username: true, image: true } })
    : [];
  const leaderMap = new Map(leaderUsers.map(u => [u.id, u]));

  const recentResultEvents: RecentResultEvent[] = recentlyFinishedCandidates
    // completionData wird nur beim Abschluss-Flow (Turnierbaum/Ergebnisse eintragen) gesetzt —
    // ein Event, das nur manuell auf "finished" gesetzt wurde, hat hier keine Ergebnisse zu zeigen.
    .filter(ev => ev.completionData && !isNotHeld(ev.completionData) && isRecentlyFinished(ev, now))
    .sort((a, b) => getEventEndedAt(b).getTime() - getEventEndedAt(a).getTime())
    .map(ev => ({
      id:    ev.id,
      title: ev.title,
      game:  ev.game,
      // Bewusst immer die Einzel-Event-Seite, auch bei Eventreihen — die Reihen-Übersicht zeigt
      // keine Einzel-Ergebnisse, sondern nur die Gesamtstandings.
      href:  `/tournament/${ev.id}`,
    }));

  const [
    homeGlobals,
    myQuestProgress,
    homeEventRows,
    spunToday,
    swipe,
    communityTasks,
    newsTiles,
    firstSteps,
  ] = await Promise.all([
    getHomeGlobals(month, year),
    userId
      ? prisma.userQuestProgress.findMany({
          where: { userId, quest: activeQuestWhere(now) },
          select: { questId: true, completed: true, current: true },
        })
      : Promise.resolve([]),
    // Kandidaten für die Startseiten-Event-Kachel (lib/home-event-feature.ts) — pro Request, weil
    // Anmeldung, offene Stimmen und Relevanz vom Betrachter abhängen.
    prisma.event.findMany({
      where: {
        hidden: false,
        status: { in: ["open", "active", "closed", "umfrage"] },
        AND: [
          { OR: [{ seriesId: null }, { series: { hidden: false } }] },
          { OR: [{ status: { in: ["active", "umfrage"] } }, { startAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) } }] },
        ],
      },
      orderBy: { startAt: "asc" },
      take: 30,
      include: {
        ...EVENT_CARD_INCLUDE,
        gameVote: { select: { status: true, ballots: { where: { userId: userId ?? "" }, select: { userId: true }, take: 1 } } },
        polls: {
          where: { startAt: { lte: now }, endAt: { gt: now } },
          orderBy: { endAt: "asc" },
          select: { endAt: true, voterEligibility: true, votes: { where: { voterId: userId ?? "" }, select: { id: true }, take: 1 } },
        },
      },
    }),
    // Tägliches Glücksrad schon gedreht? Sonst weist Home darauf hin (gedreht wird im Shop-Reiter).
    userId
      ? prisma.dailySpin.findUnique({ where: { userId_date: { userId, date: spinDateKey() } }, select: { id: true } }).then(Boolean).catch(() => true)
      : true,
    // GameSwipe: wie viele Spiele warten auf eine Entscheidung, läuft ein Drop der Woche? (Hinweis unter dem Kopf)
    userId ? getSwipeSummary(userId).catch(() => null) : null,
    // Ideen kurz vor dem Ziel, Event-Vorschlag sucht Organisator, Neu umgesetzt, Blocks-Monatsende
    loadCommunityTaskInputs(userId, now),
    // News: Monatsausgabe (14 Tage nach Erscheinen) und "Deine Woche" (Mo–Mi, ersetzt den Wochenrückblick)
    (async () => { const jar = await cookies(); return loadHomeNewsTiles(userId ?? null, now, name => jar.get(name)?.value).catch(() => ({ monthly: null, week: null })); })(),
    // "Erste Schritte": nur für neue Mitglieder bis zum ersten Event, wegklickbar
    userId ? cookies().then(jar => (jar.has(FIRST_STEPS_COOKIE) ? null : loadFirstSteps(userId, now).catch(() => null))) : null,
  ]);

  const {
    activeQuests, activeDailyMessage, finishedClipContest, activeClipContest, topRankUsers, monthRanking, topTotalUsers, totalRanking,
    homeWanderpokale, winnerNominationIds, winnerClipsUnordered, clipRankingRows, activeYearContest,
    finishedYearContest, yearWinnerIds, yearWinnerClipsUnordered, yearWinnerVotes,
  } = homeGlobals;
  // Eigener Fortschritt zu den (gecachten) laufenden Quests: Wochenquests, dazu alte Monatsquests bis Monatsende
  const progressByQuest = new Map(myQuestProgress.map(p => [p.questId, p]));
  const myActiveQuests = activeQuests.map(q => {
    const p = progressByQuest.get(q.id);
    return { ...q, progress: p ? [{ completed: p.completed, current: p.current }] : [] };
  });


  const pad2 = (n: number) => String(n).padStart(2, "0");
  const lastMonth = month === 1 ? 12 : month - 1;
  const lastMonthYear = month === 1 ? year - 1 : year;
  const startOfThisMonth = fromDatetimeLocalBerlin(`${year}-${pad2(month)}-01T00:00`);
  const startOfLastMonth = fromDatetimeLocalBerlin(`${lastMonthYear}-${pad2(lastMonth)}-01T00:00`);

  // Unabhängige Follow-up-Queries parallelisieren
  const [rankGainThisMonth, rankGainLastMonth] = await Promise.all([
    userId
      ? prisma.pointTransaction.aggregate({
          where: { userId, reason: { startsWith: "[Rang-Punkte]" }, createdAt: { gte: startOfThisMonth } },
          _sum: { amount: true },
        }).then(r => r._sum.amount ?? 0)
      : 0,
    userId
      ? prisma.pointTransaction.aggregate({
          where: { userId, reason: { startsWith: "[Rang-Punkte]" }, createdAt: { gte: startOfLastMonth, lt: startOfThisMonth } },
          _sum: { amount: true },
        }).then(r => r._sum.amount ?? 0)
      : 0,
  ]);

  // ── Module der Übersicht (Designentwurf): Rangliste, Squads, dein laufendes Match, Wanderpokal ──
  // (Top 5, Top-Squads und Wanderpokal kommen aus getHomeGlobals)
  const [mySquadRows, myOpenMatch] = await Promise.all([
    userId
      ? prisma.squadMembership.findMany({
          where: { userId },
          take: 4,
          select: { squad: { select: { id: true, name: true, _count: { select: { memberships: true } } } } },
        })
      : Promise.resolve([]),
    // Offenes 1-gegen-1-Match in einem laufenden Turnier (beide Gegner stehen fest, noch kein Ergebnis)
    userId
      ? prisma.match.findFirst({
          where: {
            winnerId: null, playedAt: null,
            player1Id: { not: null }, player2Id: { not: null },
            OR: [{ player1Id: userId }, { player2Id: userId }],
            event: { status: "active", hidden: false },
          },
          orderBy: [{ startedAt: { sort: "desc", nulls: "last" } }, { round: "asc" }],
          select: {
            round: true, title: true, groupIndex: true, startedAt: true, score1: true, score2: true, player1Id: true, player2Id: true,
            event: { select: { id: true, title: true, game: true, coverImageUrl: true } },
          },
        })
      : Promise.resolve(null),
  ]);
  const matchUsers = myOpenMatch
    ? await prisma.user.findMany({
        where: { id: { in: [myOpenMatch.player1Id!, myOpenMatch.player2Id!] } },
        select: { id: true, username: true, name: true, image: true },
      })
    : [];
  const uName = (u: { username: string | null; name: string | null } | undefined) => u?.username ?? u?.name ?? "Mitglied";
  let homeMatch: HomeMatch | null = null;
  if (myOpenMatch && userId) {
    const iAmP1 = myOpenMatch.player1Id === userId;
    const meU = matchUsers.find(u => u.id === userId);
    const oppU = matchUsers.find(u => u.id === (iAmP1 ? myOpenMatch.player2Id : myOpenMatch.player1Id));
    homeMatch = {
      eventId: myOpenMatch.event.id,
      eventTitle: myOpenMatch.event.title,
      game: myOpenMatch.event.game,
      coverUrl: myOpenMatch.event.coverImageUrl,
      roundLabel: myOpenMatch.title ?? (myOpenMatch.groupIndex != null ? `Gruppe ${String.fromCharCode(65 + myOpenMatch.groupIndex)} · Spieltag ${myOpenMatch.round}` : `Runde ${myOpenMatch.round}`),
      live: !!myOpenMatch.startedAt,
      me: { name: uName(meU), image: meU?.image ?? null, score: iAmP1 ? myOpenMatch.score1 : myOpenMatch.score2 },
      opponent: { name: uName(oppU), image: oppU?.image ?? null, score: iAmP1 ? myOpenMatch.score2 : myOpenMatch.score1 },
    };
  }
  const rankRow = (u: (typeof topRankUsers)[number]): HomeRankRow => ({ id: u.id, name: uName(u), image: u.image, rankPoints: u.rankPoints });
  // Nur die eigenen Squads — wer in keinem ist, findet sie unter Community (kein Baustein auf der Startseite)
  const homeSquads: HomeSquad[] = mySquadRows.map(m => ({ id: m.squad.id, name: m.squad.name, memberCount: m.squad._count.memberships, mine: true }));

  // Reihenfolge der Gewinner-Nominierungen beibehalten (findMany garantiert das nicht)
  const winnerClips = winnerNominationIds
    .map(id => winnerClipsUnordered.find(c => c.id === id))
    .filter((c): c is NonNullable<typeof c> => !!c)
    .map(({ customTitle, ...c }) => ({ ...c, clipTitle: customTitle ?? c.clipTitle }));

  // Clip des Jahres: erst groß in der Kachel, dann als goldene Zeile, dann nicht mehr (lib/clip-home.ts)
  const yearPhase = finishedYearContest ? yearWinnerPhase(finishedYearContest.votingEndsAt, now) : null;
  const yearWinner: YearWinner | null = finishedYearContest && yearPhase && yearWinnerIds.length > 0 ? {
    contestId: finishedYearContest.id,
    year: finishedYearContest.year,
    clips: yearWinnerIds
      .map(id => yearWinnerClipsUnordered.find(c => c.id === id))
      .filter((c): c is NonNullable<typeof c> => !!c)
      .map(({ customTitle, ...c }) => ({ ...c, clipTitle: customTitle ?? c.clipTitle })),
    votes: yearWinnerVotes,
    phase: yearPhase,
  } : null;

  // ── Startseiten-Kacheln: Events (eine Priorität statt Karussell) + Clip-Platzierung ──
  const [viewer, myRecentResult, myClipVote, dailyPolls, myCommunityEvents, myYearClipVote, embedParent] = await Promise.all([
    loadEventViewerContext(userId),
    // Ergebnis eines Events, bei dem du in den letzten 24 Std mitgespielt hast
    userId
      ? prisma.event.findFirst({
          where: {
            // Community-Events haben keine Platzierung (lib/event-placement.ts) → keine "Dein Ergebnis"-Kachel
            hidden: false, status: "finished", finalRankingJson: { not: null }, type: { not: "community" },
            completedAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
            registrations: { some: { userId, role: "player" } },
          },
          orderBy: { completedAt: "desc" },
          select: {
            id: true, title: true, game: true, coverImageUrl: true, omaOriginal: true, finalRankingJson: true, completionData: true, completedAt: true,
            series: { select: { coverImageUrl: true, omaOriginal: true, fixedGame: true } },
            _count: { select: { registrations: { where: { role: "player" } } } },
            // Ausgewertete Umfragen (winnerIds gesetzt) — "Umfrage gewonnen" auf der Ergebnis-Kachel
            polls: { where: { winnerIds: { not: null } }, select: { label: true, winnerIds: true } },
          },
        })
      : null,
    // Aufgabenleiste: schon für den Clip des Monats abgestimmt?
    userId && activeClipContest
      ? prisma.clipContestVote.findUnique({ where: { contestId_userId: { contestId: activeClipContest.id, userId } }, select: { id: true } })
      : null,
    // Community-Umfragen, direkt aufgeklappt — serverseitig, damit die Startseite nicht nachträglich springt
    loadDailyPolls({ userId }),
    // Kürzlich abgeschlossene Community-Events, bei denen du mitgespielt hast (keine Platzierung):
    // "Danke fürs Mitmachen" in "Heute für dich" (3 Tage) und "Du warst dabei" auf der Event-Kachel (24 Std)
    userId
      ? prisma.event.findMany({
          where: {
            hidden: false, status: "finished", type: "community",
            // "Fand nicht statt" (lib/event-completion.ts): kein "Danke fürs Mitmachen"
            NOT: { completionData: { contains: '"notHeld":true' } },
            completedAt: { gte: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000) },
            registrations: { some: { userId, role: "player" } },
          },
          orderBy: { completedAt: "desc" },
          take: 5,
          select: {
            id: true, title: true, game: true, coverImageUrl: true, omaOriginal: true, completionData: true, completedAt: true,
            series: { select: { coverImageUrl: true, omaOriginal: true, fixedGame: true } },
            registrations: {
              where: { role: "player" },
              select: { user: { select: { id: true, name: true, username: true, image: true, rankPoints: true } } },
            },
            polls: { where: { winnerIds: { not: null } }, select: { label: true, winnerIds: true } },
          },
        })
      : Promise.resolve([]),
    // Aufgabenleiste: schon für den Clip des Jahres abgestimmt?
    userId && activeYearContest
      ? prisma.yearlyClipContestVote.findUnique({ where: { contestId_userId: { contestId: activeYearContest.id, userId } }, select: { id: true } })
      : null,
    // Host für den Twitch-Player auf der Clip-Kachel (parent=…)
    headers().then(h => (h.get("host") ?? "localhost").split(":")[0]),
  ]);

  const ranking = parseRanking(myRecentResult?.finalRankingJson);
  const resultCompletion = parseJsonObject<{
    finalRankingGroups?: string[][] | null; pollWinnerIds?: string[] | null; pollLabel?: string | null;
  }>(myRecentResult?.completionData);
  const { place: myPlace, winnerIds: firstPlaceIds } = myRecentResult && userId
    ? rankingWithTies(ranking, resultCompletion.finalRankingGroups, userId)
    : { place: 0, winnerIds: [] };
  // Alle Erstplatzierten (Gleichstand) außer dir selbst
  const otherWinnerIds = firstPlaceIds.filter(id => id !== userId);
  const winnerUsers = myPlace > 0 && otherWinnerIds.length > 0
    ? await prisma.user.findMany({ where: { id: { in: otherWinnerIds } }, select: { id: true, username: true, name: true } })
    : [];
  const winnerNames = otherWinnerIds
    .map(id => winnerUsers.find(u => u.id === id))
    .filter((u): u is NonNullable<typeof u> => !!u)
    .map(u => u.username ?? u.name ?? "?");
  // Gewonnene Umfragen: DB-Umfragen (EventPoll.winnerIds) + Legacy-Einzelumfrage aus completionData
  const pollWins = userId && myRecentResult
    ? [
        ...myRecentResult.polls.filter(p => parseJsonArray(p.winnerIds).includes(userId)).map(p => p.label),
        ...(resultCompletion.pollWinnerIds?.includes(userId) ? [resultCompletion.pollLabel || "Umfrage"] : []),
      ]
    : [];
  // Community-Events: Disqualifizierte und als "nicht da" Markierte bekommen weder Dank noch Kachel
  const myCommunityDone = myCommunityEvents.filter(ev => {
    const cd = parseJsonObject<{ excludedUserIds?: string[] | null; absentPlayerIds?: string[] | null }>(ev.completionData);
    return ![...(cd.excludedUserIds ?? []), ...(cd.absentPlayerIds ?? [])].includes(userId ?? "");
  });
  const communityThanks = myCommunityDone.map(ev => {
    const r = participationRewardOf(ev.completionData, userId);
    return { id: ev.id, title: ev.title, href: `/tournament/${ev.id}`, coins: r?.coins ?? 0, rankPoints: r?.rankPoints ?? 0 };
  });
  // "Du warst dabei" auf der Event-Kachel: neuestes Community-Event der letzten 24 Std, sofern es nach
  // dem letzten Turnier-Ergebnis abgeschlossen wurde
  const latestCommunity = myCommunityDone.find(ev => ev.completedAt && ev.completedAt.getTime() >= now.getTime() - 24 * 60 * 60 * 1000);
  const communityIsNewer = !!latestCommunity && (!myRecentResult || myPlace <= 0
    || (latestCommunity.completedAt?.getTime() ?? 0) > (myRecentResult.completedAt?.getTime() ?? 0));
  const communityHomeResult: HomeResult | null = latestCommunity && communityIsNewer
    ? {
        id: latestCommunity.id,
        title: latestCommunity.title,
        game: latestCommunity.game,
        coverUrl: latestCommunity.coverImageUrl ?? latestCommunity.series?.coverImageUrl ?? null,
        omaOriginal: isOmaOriginal(latestCommunity),
        place: 0,
        total: latestCommunity.registrations.length,
        winnerNames: [],
        pollWins: [...new Set(latestCommunity.polls.filter(p => parseJsonArray(p.winnerIds).includes(userId ?? "")).map(p => p.label))],
        kind: "participation",
        reward: participationRewardOf(latestCommunity.completionData, userId),
        avatars: friendsFirst(latestCommunity.registrations.map(r => r.user).filter(u => u.id !== userId), viewer.friendIds).slice(0, 5),
      }
    : null;

  const homeResult: HomeResult | null = communityHomeResult ?? (myRecentResult && myPlace > 0
    ? {
        id: myRecentResult.id,
        title: myRecentResult.title,
        game: myRecentResult.game,
        coverUrl: myRecentResult.coverImageUrl ?? myRecentResult.series?.coverImageUrl ?? null,
        omaOriginal: isOmaOriginal(myRecentResult),
        place: myPlace,
        total: Math.max(ranking.length, myRecentResult._count.registrations),
        winnerNames,
        pollWins: [...new Set(pollWins)],
      }
    : null);

  const homeCandidates: HomeEventCandidate[] = homeEventRows.map(ev => {
    const players = playersOf(ev);
    const isRegistered = isUserRegistered(ev, userId);
    const restrictedSquadId = ev.squadId ?? ev.series?.squadId ?? null;
    const squadOk = restrictedSquadId ? viewer.mySquadIds.has(restrictedSquadId) : true;
    const others = friendsFirst(players.map(p => p.user).filter(u => u.id !== userId), viewer.friendIds);
    // Abstimmung: "all" darf jeder, sonst nur wer angemeldet war (Spieler/Zuschauer). Fehlt die
    // Stimme in irgendeiner laufenden Umfrage, zählt die, die zuerst endet (polls sind nach endAt sortiert)
    const votable = ev.polls.filter(p => p.voterEligibility === "all" || isRegistered);
    const openPoll = votable.find(p => p.votes.length === 0) ?? votable[0];
    return {
      id: ev.id,
      title: ev.title,
      game: ev.game,
      coverUrl: ev.coverImageUrl ?? ev.series?.coverImageUrl ?? null,
      omaOriginal: isOmaOriginal(ev),
      status: ev.status,
      startAt: ev.startAt,
      endAt: ev.endAt,
      maxPlayers: ev.maxPlayers,
      playerCount: players.length,
      isRegistered,
      canSelfRegister: !(ev.registrationLocked || ev.series?.registrationLocked) && squadOk,
      gated: !!effectiveGate(ev),
      request: effectiveGate(ev) ? viewer.requests.get(ev.id) ?? null : null,
      gameVoteOpen: ev.gameVote?.status === "open",
      gameVoteMissing: !!userId && ev.gameVote?.status === "open" && squadOk && (ev.gameVote?.ballots.length ?? 0) === 0,
      pollMissingVote: !!userId && !!openPoll && openPoll.votes.length === 0,
      pollEndsAt: openPoll?.endAt ?? null,
      relevance: relevanceTags({ game: ev.game, squadId: restrictedSquadId }, viewer),
      coins: eventPayout(ev).participationCoins,
      avatars: others.slice(0, 3),
      friendNames: others.filter(u => viewer.friendIds.has(u.id)).slice(0, 2).map(u => u.username ?? u.name ?? "Mitglied"),
      discordUrl: ev.discordEventId && process.env.DISCORD_GUILD_ID
        ? `https://discord.com/events/${process.env.DISCORD_GUILD_ID}/${ev.discordEventId}` : null,
    };
  });
  const homeFeature = pickHomeFeature(homeCandidates, homeResult, now);
  const homeFeatureId = homeFeature.kind === "result" ? homeFeature.result.id : homeFeature.kind === "none" ? null : homeFeature.ev.id;
  // Offene Abstimmungen für "Heute für dich" — ohne die, die schon groß in der Event-Kachel steht
  const pollsOpen = homeCandidates
    .filter(e => e.status === "umfrage" && e.pollMissingVote && e.pollEndsAt && !(homeFeature.kind === "poll" && homeFeature.ev.id === e.id))
    .map(e => ({ id: e.id, title: e.title, href: `/tournament/${e.id}#abstimmung`, endsAt: e.pollEndsAt! }));
  // Laufende Wochen-/Monats-Events teilen sich eine Zeile → dann nur noch ein fester Termin darunter
  const homePeriodEvents = runningPeriodEvents(homeCandidates, homeFeatureId);
  const homeEventRowsShown = homeRows(homeCandidates, homeFeatureId, now).slice(0, homePeriodEvents.length > 0 ? 1 : 2);
  const homeWeekCount = weekCount(homeCandidates, now);
  const stageIds = new Set([homeFeatureId, ...homeEventRowsShown.map(r => r.id), ...homePeriodEvents.map(p => p.id)]);
  const upcomingCovers: HomeUpcoming[] = homeCandidates
    .filter(e => !stageIds.has(e.id) && e.startAt.getTime() > now.getTime() && ["open", "closed"].includes(e.status))
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())
    .slice(0, 6) // "Kommende Events" auf der Übersicht: bis zu sechs, seitlich scrollbar; der Rest steht unter /events
    .map(e => ({
      id: e.id, title: e.title, game: e.game, coverUrl: e.coverUrl, omaOriginal: e.omaOriginal, startAt: e.startAt,
      startsIn: startsInLabel(e.startAt, now), playerCount: e.playerCount, maxPlayers: e.maxPlayers, isRegistered: e.isRegistered,
    }));
  const clipRanking = clipRankingRows.map(n => ({ id: n.id, title: n.customTitle ?? n.clipTitle ?? "Clip", votes: n._count.votes }));
  // Laufende Clip-Abstimmungen: Jahreswahl zuerst, dann Monatswahl — beide gleich präsent
  const clipVotings: ActiveClipContest[] = [
    ...(activeYearContest ? [{
      kind: "year" as const, id: activeYearContest.id, label: String(activeYearContest.year),
      votingEndsAt: activeYearContest.votingEndsAt.toISOString(), nominationCount: activeYearContest.nominationIds.length,
    }] : []),
    ...(activeClipContest ? [{
      kind: "month" as const, id: activeClipContest.id, label: MONTH_NAMES[activeClipContest.month - 1],
      votingEndsAt: activeClipContest.votingEndsAt.toISOString(), nominationCount: activeClipContest._count.nominations,
    }] : []),
  ];

  const displayName = sessionUser?.username ?? sessionUser?.name ?? "dort";
  const firstName   = displayName.split(" ")[0];

  // ── Aufgabenleiste ("Heute für dich") ──
  type QuestRow = (typeof myActiveQuests)[number] & { progress?: { completed: boolean; current: number }[] };
  const questRows = (myActiveQuests as QuestRow[]).map(q => ({
    id: q.id, title: q.title, reward: q.reward, target: q.target,
    current: q.progress?.[0]?.current ?? 0, completed: q.progress?.[0]?.completed ?? false,
    weekStart: q.weekStart, surprise: q.surprise,
  }));
  // Die Überraschungsquest bleibt bis Mittwoch verdeckt
  const visibleQuests = questRows.filter(q => !isQuestHidden(q, now));
  // Höchster Münz-Gewinn am Glücksrad — nur laden, wenn heute noch gedreht werden kann
  const spinMaxCoins = userId && !spunToday
    ? Math.max(0, ...(await getShopConfig()).wheelPrizes.filter(p => p.type === "points").map(p => Number(p.value) || 0))
    : 0;
  // Wanderpokal: eigener Pokal steht bald auf dem Spiel, sonst die nächste Chance (lib/home-tasks.ts)
  const wpPick = userId ? pickWanderpokalTask(userId, homeWanderpokale.shelf, homeWanderpokale.next, now.getTime()) : null;
  // Januar: "Dein Jahr … bei OMA ist da", bis der Rückblick geöffnet wurde (lib/year-review-prompt.ts)
  const reviewUser = userId && getBerlinDateParts(now).month === 1
    ? await prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true, yearReviewSeenYear: true } })
    : null;
  const yearReview = reviewUser ? pendingYearReview(reviewUser.createdAt, reviewUser.yearReviewSeenYear, now) : null;
  const homeTasks = buildHomeTasks({
    loggedIn: !!userId,
    spunToday,
    spinMaxCoins,
    swipe,
    pollsOpen,
    clipVotingOpen: !!activeClipContest,
    clipVoted: !!myClipVote,
    clipVotingEndsAt: activeClipContest?.votingEndsAt ?? null,
    clipYearVotingOpen: !!activeYearContest,
    clipYearVoted: !!myYearClipVote,
    clipYearVotingEndsAt: activeYearContest?.votingEndsAt ?? null,
    recentResults: recentResultEvents.map(r => ({ id: r.id, title: r.title, href: r.href })),
    communityThanks,
    hiddenResultIds: parseHiddenResults((await cookies()).get(RESULTS_HIDE_COOKIE)?.value),
    quests: visibleQuests,
    now: now.getTime(),
    wanderpokal: wpPick ? {
      kind: wpPick.kind, trophyTitle: getScopeTitle("trophy", wpPick.trophy), eventTitle: wpPick.eventTitle,
      href: `/tournament/${wpPick.eventId}`, startsIn: startsInLabel(new Date(wpPick.startAt), now), eventId: wpPick.eventId,
    } : null,
    yearReview,
    ...communityTasks,
  });
  const nextQuests = closestQuests(visibleQuests, 2);
  const weekQuests = questRows.filter(q => q.weekStart);
  const questsDone = (weekQuests.length > 0 ? weekQuests : questRows).filter(q => q.completed).length;
  const questGoal = weekQuests.length > 0 ? Math.min(WEEK_BONUS_NEEDED, weekQuests.length) : questRows.length;
  const weekDays = daysLeftInWeek(now);
  const questHeadline = weekQuests.length === 0 ? `${questsDone} von ${questGoal} erledigt`
    : (questsDone >= WEEK_BONUS_NEEDED ? `Wochenbonus geholt · ${questsDone} von ${weekQuests.length} erledigt` : `${questsDone} von ${WEEK_BONUS_NEEDED} für den Wochenbonus`)
      + (weekDays === 1 ? " · endet heute" : ` · noch ${weekDays} Tage`);
  const questCoinsEarned = questRows.filter(q => q.completed).reduce((s, q) => s + q.reward, 0);

  // ── Deine Reihen: Reihen, in denen du Punkte hast oder für den nächsten Termin angemeldet bist ──
  const seriesRows = activeSeries.map(s => {
    const place = userId ? s.standingUserIds.indexOf(userId) + 1 : 0;
    const registered = !!(userId && s.nextEvent?.registeredUserIds.includes(userId));
    return { s, place, registered, mine: place > 0 || registered };
  });
  const mySeriesRows = seriesRows.filter(r => r.mine);
  const shownSeries = (mySeriesRows.length > 0 ? mySeriesRows : seriesRows)
    .sort((a, b) => Number(b.mine) - Number(a.mine) || (a.place || 999) - (b.place || 999));

  const trendOf = (diff: number) => diff > 0 ? "up" as const : diff < 0 ? "down" as const : "same" as const;
  const homeMonthRanking: HomeRanking = {
    top: topRankUsers.map(rankRow),
    memberCount: monthRanking.length,
    me: userId ? { rank: myStanding(monthRanking, userId)?.entry.rank ?? null, rankPoints: rankGainThisMonth, trend: trendOf(rankGainThisMonth - rankGainLastMonth) } : null,
  };
  const myTotal = myStanding(totalRanking, userId)?.entry ?? null;
  const homeTotalRanking: HomeRanking = {
    top: topTotalUsers.map(rankRow),
    memberCount: totalRanking.length,
    me: userId ? { rank: myTotal?.rank ?? null, rankPoints: myTotal?.points ?? 0, trend: trendOf(myTotal ? rankDelta(myTotal) ?? 0 : 0) } : null,
  };
  const homeSeriesRows: HomeSeriesRow[] = shownSeries.map(({ s, place, registered }) => {
    const nextEv = s.nextEvent;
    const leader = s.leaderUserId ? leaderMap.get(s.leaderUserId) : null;
    return {
      id: s.id,
      name: s.name,
      color: resolveSeriesColor(s.icon),
      game: nextEv?.game ?? s.fixedGame,
      coverUrl: nextEv?.coverImageUrl ?? s.coverImageUrl ?? null,
      omaOriginal: s.omaOriginal,
      status: nextEv
        ? isEventRunning(nextEv)
          ? { kind: "live" as const, label: "läuft gerade" }
          : { kind: "next" as const, label: `nächster Termin ${startsInLabel(new Date(nextEv.startAt), now) ?? "bald"}` }
        : { kind: "none" as const, label: "keine Termine geplant" },
      registered,
      place,
      leaderName: leader ? leader.username ?? leader.name : null,
    };
  });

  // Läuft gerade etwas für dich (Event in den nächsten 2 Std, läuft, dein offenes Match)? Dann still mitaktualisieren.
  const stageLive = !!homeMatch || homeCandidates.some(e =>
    e.status === "active" || (e.startAt.getTime() > now.getTime() && e.startAt.getTime() - now.getTime() < 2 * 3_600_000));

  // Clip-Kachel: während einer Abstimmung mit "Abstimmen", sonst groß der Sieger-Clip mit startbarem Player
  const clipTile = (active: ActiveClipContest | null) => (
    <ClipOfMonthTile
      winners={winnerClips}
      monthLabel={finishedClipContest ? MONTH_NAMES[finishedClipContest.month - 1] : "Clip des Monats"}
      finishedContestId={finishedClipContest?.id ?? null}
      active={active}
      ranking={clipRanking}
      yearWinner={yearWinner}
      nowIso={now.toISOString()}
      embedParent={embedParent}
    />
  );
  // Überschrift über der Clip-Kachel — passend zu dem, was sie gerade groß zeigt
  const clipIsYear = clipVotings.length === 1 ? clipVotings[0].kind === "year" : clipVotings.length === 0 && yearWinner?.phase === "big";
  const clipTitle = clipVotings.length === 2 ? "Clips" : clipIsYear ? "Clip des Jahres" : "Clip des Monats";
  const clipHref = clipIsYear ? "/clip-des-jahres" : "/clip-des-monats";
  const sideModules = (
    <>
      {userId && (
        <QuestsModule
          done={questsDone}
          goal={questGoal}
          headline={questHeadline}
          hasOpen={questRows.some(q => !q.completed)}
          coinsEarned={questCoinsEarned}
          quests={nextQuests.map(q => ({ id: q.id, title: q.title, current: q.current, target: q.target, reward: q.reward }))}
        />
      )}
      {/* Gameserver laden für sich nach (Belegung je Server) — die Seite wartet nicht darauf */}
      {userId && (
        <Suspense fallback={null}>
          <HomeGameservers userId={userId} />
        </Suspense>
      )}
    </>
  );

  return (
    <div className="animate-fade-in">
      {stageLive && <QuietRefresh intervalMs={60_000} />}
      <div className="px-4 sm:px-6 pb-6 max-w-7xl mx-auto space-y-6">

        {/* ── Handy: "Gerade live" als wischbare Leiste (Desktop: in der Seitenleiste) ── */}
        <div className="lg:hidden empty:hidden"><LiveStreamsBanner /></div>

        {/* ── Begrüßung (Münzen stehen in der Kopfzeile, Rang in der Ranglisten-Karte) ── */}
        {userId ? (
          <section aria-label="Begrüßung" className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-fg leading-tight tracking-tight">
              Hey <StyledUserName userId={userId} name={firstName} />
            </h1>
            {userRole !== "user" && (
              <span className={`text-[0.6875rem] font-semibold px-2 py-0.5 rounded-full ${ROLE_STYLE[userRole] ?? ROLE_STYLE.user}`}>
                {ROLE_LABEL[userRole] ?? "Mitglied"}
              </span>
            )}
          </section>
        ) : (
          /* Gäste: ein Willkommen mit beiden Wegen (Discord beitreten, Anmelden) — der allgemeine Vorschau-Hinweis
             ist auf der Übersicht ausgeblendet, damit nichts doppelt dasteht */
          <GuestWelcome />
        )}

        {/* ── Erste Schritte für neue Mitglieder (lib/first-steps.ts) ── */}
        {firstSteps && <FirstSteps view={firstSteps} />}

        {/* ── Neu im Community-Board seit deinem letzten Besuch (Stories, lib/board-news.ts) ── */}
        {communityTasks.boardNews && <BoardStories stories={communityTasks.boardNews.stories} />}

        <NewsHomeTiles tiles={newsTiles} loggedIn={!!userId} />

        {/* ── Mitteilung des Teams (nur wenn es eine gibt, wegklickbar) ── */}
        {activeDailyMessage && (
          <DailyMessageBanner message={{ ...activeDailyMessage, endDate: activeDailyMessage.endDate.toISOString() }} />
        )}

        {/* ── Heute für dich ── */}
        <HomeTaskBar tasks={homeTasks} polls={dailyPolls} loggedIn={!!userId} />

        {/* ── Zwei durchgehende Spalten: links Events, Rangliste und Clips, rechts alles Persönliche — kein zweites Raster darunter,
             sonst reißt die kürzere Spalte in der Seitenmitte eine Lücke. Am Handy lösen sich die Spalten auf
             ("contents") und die Blöcke stehen nach `order` untereinander: Events · Reihen · Chat · Rangliste · Teams · Clip · Quests … ── */}
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-3 lg:items-start">
          <div className="contents lg:col-span-2 lg:block lg:min-w-0 lg:space-y-6">
          {/* ── Hauptspalte: Bühne · dein Match · Community-Ziel · kommende Events ── */}
          <div className="order-1 min-w-0 space-y-6">
            {/* Bühne: das eine Event, das für dich gerade zählt (lib/home-event-feature.ts) */}
            <EventsTile
              stage
              feature={homeFeature}
              rows={homeEventRowsShown}
              periodEvents={homePeriodEvents}
              weekCount={homeWeekCount}
              nowIso={now.toISOString()}
              loggedIn={!!userId}
            />
            {homeMatch && <MyMatchModule match={homeMatch} />}
            {/* Special Community-Ziele aus OMAgeddon (lib/game-goals) */}
            <Suspense fallback={null}>
              <SpecialGoalsSection userId={userId ?? null} />
            </Suspense>
            {/* Laufende Community-Ziele: "Gemeinsam schaffen wir …" mit Fortschritt */}
            <Suspense fallback={<div className="h-16 animate-pulse rounded-card border border-line bg-surface" aria-hidden />}>
              <CommunityGoalsBanner userId={userId} />
            </Suspense>
            {/* Monatsziel der ganzen Community (lib/month-goal.ts) */}
            <Suspense fallback={null}>
              <MonthGoalHome userId={userId ?? null} />
            </Suspense>
            <UpcomingEventsModule events={upcomingCovers} />
          </div>
          {/* Clips: laufende Abstimmungen (Clip des Jahres / des Monats) mit "Abstimmen", sonst der Sieger-Clip */}
          <div className="order-4 min-w-0">
            <RankingModule
              month={homeMonthRanking}
              total={homeTotalRanking}
              monthLabel={MONTH_NAMES[month - 1]}
              wanderpokale={homeWanderpokale}
              viewerId={userId ?? null}
            />
          </div>
          <section aria-label="Clips" className="order-6 min-w-0">
            <ModuleHeader title={clipTitle} href={clipHref} linkLabel="Alle Clips" />
            <div className="space-y-4">
              {clipVotings.length > 0
                ? clipVotings.map(v => <div key={v.id}>{clipTile(v)}</div>)
                : clipTile(null)}
            </div>
          </section>
          </div>

          {/* ── Seitenspalte: Reihen · Event-Chat · Teams · Quests · Gameserver ── */}
          <div className="contents lg:block lg:min-w-0 lg:space-y-6">
          <div className="order-2 min-w-0 empty:hidden"><SeriesModule rows={homeSeriesRows} mine={mySeriesRows.length > 0} /></div>
          <div className="order-3 min-w-0 empty:hidden">{userId && <EventChatModule />}</div>
          <div className="order-5 min-w-0 empty:hidden">{homeSquads.length > 0 && <SquadsModule squads={homeSquads} />}</div>
          <div className="order-7 min-w-0 space-y-6 empty:hidden">{sideModules}</div>
          </div>
        </div>

        {/* Unter den beiden Spalten, damit der Hinweis sie nicht trennt */}
        <WatchTogetherTeaser />

        {/* ── Aus der Community: Feed, neueste Berichte, WhatsApp ───────── */}
        <section aria-label="Aus der Community" className="space-y-3">
          <ModuleHeader title="Aus der Community" href="/community-board" />
          <CommunityBoardWidget />
          {recentSummaries.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {recentSummaries.map(ev => (
                <Link key={ev.id} href={`/tournament/${ev.id}`}
                  className="rounded-card border border-line bg-surface card-hover group block p-4">
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-primary-fg mb-1">Eventbericht</p>
                  <p className="text-sm font-bold text-fg leading-snug line-clamp-2">{ev.title}</p>
                  <p className="text-sm text-muted line-clamp-3 leading-relaxed mt-1.5">{ev.summary}</p>
                  <p className="text-xs text-subtle mt-2">
                    {formatBerlinDate(ev.startAt, { day: "numeric", month: "short", year: "numeric" })}
                    {ev.game ? ` · ${ev.game}` : ""}
                  </p>
                </Link>
              ))}
            </div>
          )}
          <WhatsAppCommunityBanner />
        </section>

      </div>
    </div>
  );
}
