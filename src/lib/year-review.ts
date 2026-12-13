import { prisma } from "./prisma";
import { userWinCount } from "./event-medals";
import { getYearActivity } from "./activity-year";
import { getBerlinDateParts } from "./time";

/** Abgeschlossene Jahre, für die ein Rückblick sinnvoll ist (Beitrittsjahr bis letztes volles Jahr). */
export function getAvailableReviewYears(memberSince: Date): number[] {
  const currentYear = getBerlinDateParts().year;
  const startYear   = getBerlinDateParts(memberSince).year;
  const years: number[] = [];
  for (let y = currentYear - 1; y >= startYear; y--) years.push(y);
  return years;
}

export type YearReview = {
  year: number;

  coinsEarned: number;
  coinsSpent: number;

  rankPointsEarned: number;
  rankPointsStart: number;
  rankPointsEnd: number;

  eventsAttended: number;
  eventWins:      number;
  topGames:       string[];

  tournamentsPlayed: number;
  tournamentWins:    number;

  voiceHoursEstimate: number;
  messagesEstimate:   number;


  /** Im Jahr geholte Wanderpokale (neue Amtszeiten) und Verteidigungen in diesem Jahr. */
  wanderpokale: { trophy: string; startedAt: string; defenses: number }[];

  lul: { spieltage: number; points: number; wins: number } | null;
  predictions: { total: number; correct: number } | null;
  donationsTotal: number;

  biggestWin: { amount: number; reason: string } | null;
  busiestMonth: { month: number; count: number } | null;
};

export async function buildYearReview(userId: string, year: number): Promise<YearReview> {
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const yearEnd   = new Date(Date.UTC(year + 1, 0, 1));

  const [
    coinsEarnedAgg, coinsSpentAgg,
    rankPointsBeforeAgg, rankPointsThroughAgg,
    biggestWin, txInYear,
    eventRegs, tournamentParts,
    lulEntries, predictionRows,
    donationsAgg, reignsWon,
  ] = await Promise.all([
    prisma.pointTransaction.aggregate({
      where: { userId, amount: { gt: 0 }, reason: { startsWith: "[Münzen]" }, createdAt: { gte: yearStart, lt: yearEnd } },
      _sum: { amount: true },
    }),
    prisma.pointTransaction.aggregate({
      where: { userId, amount: { lt: 0 }, createdAt: { gte: yearStart, lt: yearEnd } },
      _sum: { amount: true },
    }),
    prisma.pointTransaction.aggregate({
      where: { userId, reason: { startsWith: "[Rang-Punkte]" }, createdAt: { lt: yearStart } },
      _sum: { amount: true },
    }),
    prisma.pointTransaction.aggregate({
      where: { userId, reason: { startsWith: "[Rang-Punkte]" }, createdAt: { lt: yearEnd } },
      _sum: { amount: true },
    }),
    prisma.pointTransaction.findFirst({
      where:   { userId, amount: { gt: 0 }, reason: { startsWith: "[Münzen]" }, createdAt: { gte: yearStart, lt: yearEnd } },
      orderBy: { amount: "desc" },
    }),
    prisma.pointTransaction.findMany({
      where:  { userId, reason: { startsWith: "[Münzen]" }, createdAt: { gte: yearStart, lt: yearEnd } },
      select: { amount: true, reason: true, createdAt: true },
    }),
    prisma.eventRegistration.findMany({
      where:   { userId, event: { startAt: { gte: yearStart, lt: yearEnd } } },
      select:  { event: { select: { game: true, finalRankingJson: true, completionData: true } } },
    }),
    prisma.tournamentParticipant.findMany({
      where:  { userId, event: { startAt: { gte: yearStart, lt: yearEnd } } },
      select: { finalRank: true },
    }),
    prisma.lulEntry.findMany({
      where:  { userId, spieltag: { scheduledAt: { gte: yearStart, lt: yearEnd } } },
      select: { lulPoints: true, gameWinner: true },
    }),
    prisma.eventWinnerPrediction.findMany({
      where:  { userId, resolved: true, createdAt: { gte: yearStart, lt: yearEnd } },
      select: { correct: true },
    }),
    prisma.donation.aggregate({
      where: { userId, year },
      _sum:  { amount: true },
    }),
    prisma.wanderpokalReign.findMany({
      where:   { holderIds: { has: userId }, startedAt: { gte: yearStart, lt: yearEnd } },
      orderBy: { startedAt: "asc" },
      select:  { trophy: true, startedAt: true, defenses: true },
    }),
  ]);

  const coinsEarned = coinsEarnedAgg._sum.amount ?? 0;
  const coinsSpent  = Math.abs(coinsSpentAgg._sum.amount ?? 0);

  const rankPointsBefore = rankPointsBeforeAgg._sum.amount ?? 0;
  const rankPointsThrough = rankPointsThroughAgg._sum.amount ?? 0;

  // Wie Gold in der Rangliste (lib/event-medals.ts): geteilter Platz 1, Team-Siege, Sieger per Wert
  const eventWins = userWinCount(eventRegs.map(r => r.event.completionData), userId);
  const gameCounts: Record<string, number> = {};
  for (const r of eventRegs) if (r.event.game) gameCounts[r.event.game] = (gameCounts[r.event.game] ?? 0) + 1;
  const topGames = Object.entries(gameCounts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g);

  const tournamentWins = tournamentParts.filter(p => p.finalRank === 1).length;

  // Aus den Jahreszählern des Bots (lib/activity-year.ts) — die Münz-Buchungen taugen dafür nicht mehr,
  // seit Nachrichten keine Münzen geben und Voice auf 2 Stunden am Tag gedeckelt ist.
  const activity = await getYearActivity(userId, year);
  const voiceHoursEstimate = Math.floor(activity.voiceMinutes / 60);
  const messagesEstimate   = activity.messages;

  const monthCounts: Record<number, number> = {};
  for (const t of txInYear) {
    const m = t.createdAt.getUTCMonth() + 1;
    monthCounts[m] = (monthCounts[m] ?? 0) + 1;
  }
  const busiestEntry = Object.entries(monthCounts).sort((a, b) => b[1] - a[1])[0];
  const busiestMonth = busiestEntry ? { month: Number(busiestEntry[0]), count: busiestEntry[1] } : null;

  const wanderpokale = reignsWon.map(r => ({ trophy: r.trophy, startedAt: r.startedAt.toISOString(), defenses: r.defenses }));

  const lul = lulEntries.length > 0 ? {
    spieltage: lulEntries.length,
    points:    lulEntries.reduce((s, e) => s + e.lulPoints, 0),
    wins:      lulEntries.filter(e => e.gameWinner).length,
  } : null;

  const predictions = predictionRows.length > 0 ? {
    total:   predictionRows.length,
    correct: predictionRows.filter(p => p.correct).length,
  } : null;

  return {
    year,
    coinsEarned,
    coinsSpent,
    rankPointsEarned: rankPointsThrough - rankPointsBefore,
    rankPointsStart: rankPointsBefore,
    rankPointsEnd: rankPointsThrough,
    eventsAttended: eventRegs.length,
    eventWins,
    topGames,
    tournamentsPlayed: tournamentParts.length,
    tournamentWins,
    voiceHoursEstimate,
    messagesEstimate,
    wanderpokale,
    lul,
    predictions,
    donationsTotal: donationsAgg._sum.amount ?? 0,
    biggestWin: biggestWin
      ? { amount: biggestWin.amount, reason: biggestWin.reason.replace(/^\[Münzen\]\s*/, "").replace(/\s*🎂×2$/, "") }
      : null,
    busiestMonth,
  };
}
