import { prisma } from "@/lib/prisma";
import { getWeekBounds } from "@/lib/community-job-service";
import { eventMedalPlaces } from "@/lib/event-medals";
import { monthlyRanking } from "@/lib/leaderboard";
import { getGameCoverUrlAsync } from "@/lib/game-cover-server";
import { getWanderpokal } from "@/lib/wanderpocal";
import { getBerlinDateParts } from "@/lib/time";
import { COIN_PREFIX, RANK_PREFIX } from "@/lib/points";
import { monthBounds, personSelect, toPerson } from "./monthly-data";
import { appBaseUrl } from "@/lib/brand";
import type { NewsPerson } from "./types";
import { activeQuestWhere } from "@/lib/quests";
import { isMinigameEnabled } from "@/lib/minigames-config";
import { fmt, joinNames } from "./templates";
import { personalGameNews } from "./games";
import type { WeekData } from "./weekly-slides";

/**
 * Daten für „Dein Replay“ (Mo–So der Vorwoche). Ersetzt lib/weekly-recap.ts.
 * Sichtbar auf der Übersicht montags bis mittwochs (WEEK_STORY_DAYS).
 * Bestwerte, Offenes und Games lädt nur die Story selbst ({ full: true }) — die Kachel braucht sie nicht.
 */

/** Cookie: Woche, deren Story schon angesehen wurde (kein Story-Ring mehr). */
export const WEEK_STORY_SEEN_COOKIE = "week_story_seen";
/** Cookie: Woche, deren Kachel weggeklickt wurde (wie früher beim Wochenrückblick). */
export const WEEK_STORY_HIDE_COOKIE = "home_recap_hidden";
/** Wochentage (1 = Montag), an denen die Kachel erscheint. */
export const WEEK_STORY_DAYS = [1, 2, 3];

const MONTHS_SHORT = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."];

/** Wochentag in Berlin: 1 = Montag … 7 = Sonntag */
export function berlinWeekday(now: Date): number {
  const d = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "Europe/Berlin" }).format(now);
  return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(d) + 1;
}

/** Zurückliegende Woche (Mo–So) relativ zu `now`. */
export function lastWeek(now: Date): { start: Date; end: Date; weekKey: string; label: string } {
  const { weekStart } = getWeekBounds(now);
  const start = new Date(weekStart.getTime() - 7 * 86_400_000);
  const end = weekStart;
  const last = new Date(end.getTime() - 86_400_000);
  const label = start.getUTCMonth() === last.getUTCMonth()
    ? `${start.getUTCDate()}.–${last.getUTCDate()}. ${MONTHS_SHORT[last.getUTCMonth()]}`
    : `${start.getUTCDate()}. ${MONTHS_SHORT[start.getUTCMonth()]} – ${last.getUTCDate()}. ${MONTHS_SHORT[last.getUTCMonth()]}`;
  return { start, end, weekKey: start.toISOString().slice(0, 10), label };
}

/** ISO-Kalenderwoche eines Montags (UTC-Datum). */
export function isoWeek(monday: Date): number {
  const d = new Date(Date.UTC(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 3); // Donnerstag derselben Woche bestimmt das Jahr
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round((d.getTime() - firstThursday.getTime()) / 86_400_000 / 7 - ((firstThursday.getUTCDay() + 6) % 7 - 3) / 7);
}

/** Darf die Wochen-Kachel heute erscheinen? */
export function isWeekStoryDay(now: Date): boolean {
  return WEEK_STORY_DAYS.includes(berlinWeekday(now));
}

export async function loadWeekData(userId: string, now: Date, opts: { full?: boolean } = {}): Promise<WeekData | null> {
  const { start, end, weekKey, label } = lastWeek(now);
  const range = { gte: start, lt: end };
  const { year, month } = getBerlinDateParts(now);
  const monthStart = monthBounds(year, month).start;

  const [user, regs, coins, rankPoints, reports, ideas, proposals, quests, gainsNow, gainsBefore, weekEvents, reigns, upcoming] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: personSelect }),
    prisma.eventRegistration.findMany({
      where: { userId, role: "player", event: { startAt: range, hidden: false } },
      select: { event: { select: { id: true, title: true, game: true, coverImageUrl: true, completionData: true } } },
    }),
    prisma.pointTransaction.aggregate({ where: { userId, createdAt: range, amount: { gt: 0 }, reason: { startsWith: COIN_PREFIX } }, _sum: { amount: true } }),
    prisma.pointTransaction.aggregate({ where: { userId, createdAt: range, amount: { gt: 0 }, reason: { startsWith: RANK_PREFIX } }, _sum: { amount: true } }),
    prisma.jobReport.count({ where: { authorId: userId, isDraft: false, publishedAt: range } }),
    prisma.communityIdea.count({ where: { authorId: userId, createdAt: range } }),
    prisma.eventProposal.count({ where: { authorId: userId, createdAt: range } }),
    prisma.userQuestProgress.count({ where: { userId, completed: true, completedAt: range } }),
    prisma.pointTransaction.groupBy({ by: ["userId"], where: { createdAt: { gte: monthStart, lt: now }, reason: { startsWith: RANK_PREFIX } }, _sum: { amount: true } }),
    start >= monthStart
      ? prisma.pointTransaction.groupBy({ by: ["userId"], where: { createdAt: { gte: monthStart, lt: start }, reason: { startsWith: RANK_PREFIX } }, _sum: { amount: true } })
      : Promise.resolve(null),
    prisma.event.findMany({
      where: { hidden: false, hiddenByModAt: null, completedAt: { not: null }, startAt: range },
      select: { id: true, title: true, game: true, coverImageUrl: true, completionData: true, _count: { select: { registrations: { where: { role: "player" } } } } },
    }),
    prisma.wanderpokalReign.findMany({ where: { startedAt: range }, orderBy: { startedAt: "desc" }, take: 1 }),
    prisma.eventRegistration.findMany({
      where: { userId, role: "player", event: { hidden: false, completedAt: null, status: { not: "cancelled" }, startAt: { gte: now, lt: new Date(now.getTime() + 7 * 86_400_000) } } },
      orderBy: { event: { startAt: "asc" } }, take: 3,
      select: { event: { select: { id: true, title: true, startAt: true, game: true, coverImageUrl: true } } },
    }),
  ]);
  if (!user) return null;

  const wonRaw: typeof regs[number]["event"][] = [];
  for (const r of regs) {
    try { if (r.event.completionData && eventMedalPlaces(JSON.parse(r.event.completionData)).get(userId) === 1) wonRaw.push(r.event); } catch { /* übersprungen */ }
  }
  const wins = wonRaw.length;
  // Cover und Rangliste braucht nur die Story selbst, nicht die Kachel der Übersicht
  const wonEvents = !opts.full ? [] : await Promise.all(wonRaw.slice(0, 3).map(async e => ({
    id: e.id, title: e.title, game: e.game, image: e.coverImageUrl ?? await getGameCoverUrlAsync(e.game),
  })));
  const me = toPerson(user);
  const rankWindow = opts.full ? await loadRankWindow(gainsNow, userId) : [];
  const rankOf = (rows: { userId: string; _sum: { amount: number | null } }[] | null) =>
    rows ? monthlyRanking(new Map(rows.map(g => [g.userId, g._sum.amount ?? 0]))).find(r => r.id === userId)?.rank ?? null : null;

  // Community-Highlight: neuer Wanderpokal-Halter, sonst das größte Event mit Sieger
  let highlight: WeekData["highlight"] = null;
  let highlightPeople: NewsPerson[] = [];
  const nameOf = async (ids: string[]) => {
    const us = await prisma.user.findMany({ where: { id: { in: ids } }, select: personSelect });
    highlightPeople = ids.map(id => us.find(u => u.id === id)).filter(Boolean).slice(0, 4).map(u => toPerson(u!));
    return joinNames(ids.map(id => us.find(u => u.id === id)).filter(Boolean).map(u => u!.name ?? u!.username ?? "Mitglied"));
  };
  const reign = reigns[0];
  const trophy = reign ? getWanderpokal(reign.trophy) : null;
  if (reign && trophy) {
    highlight = {
      kicker: "WANDERPOKAL", title: `${await nameOf(reign.holderIds)} holt den Pokal`,
      text: `„${trophy.title}“ hat einen neuen Halter.`, image: null, href: "/leaderboard#pokalvitrine",
    };
    highlight.people = highlightPeople;
  } else {
    const best = weekEvents
      .map(e => {
        let winners: string[] = [];
        try { winners = e.completionData ? [...eventMedalPlaces(JSON.parse(e.completionData))].filter(([, p]) => p === 1).map(([id]) => id) : []; } catch { /* */ }
        return { e, winners };
      })
      .filter(x => x.winners.length > 0)
      .sort((a, b) => b.e._count.registrations - a.e._count.registrations)[0];
    if (best) {
      highlight = {
        kicker: "HIGHLIGHT DER WOCHE", title: `${await nameOf(best.winners)} gewinnt`,
        text: `${best.e.title}${best.e.game ? ` · ${best.e.game}` : ""} – mit ${best.e._count.registrations} Teilnehmenden.`,
        image: best.e.coverImageUrl ?? await getGameCoverUrlAsync(best.e.game), href: `/tournament/${best.e.id}`,
      };
      highlight.people = highlightPeople;
    }
  }

  const upcomingEvents = await Promise.all(upcoming.map(async r => ({
    id: r.event.id, title: r.event.title, startAt: r.event.startAt.toISOString(), game: r.event.game,
    image: r.event.coverImageUrl ?? await getGameCoverUrlAsync(r.event.game),
  })));

  const [bests, todos, games] = opts.full
    ? await Promise.all([
      loadBests(userId, start, end, weekKey).catch(err => { console.error("[replay] Bestwerte", err); return []; }),
      loadTodos(userId, now).catch(err => { console.error("[replay] Offenes", err); return []; }),
      personalGameNews(userId, now).catch(err => { console.error("[replay] Games", err); return []; }),
    ])
    : [[], [], []];

  return {
    weekKey, label, week: isoWeek(start), bests, todos, games, me, wonEvents, rankWindow,
    name: (user.name ?? user.username ?? "du").split(" ")[0],
    events: regs.length, wins,
    coins: Math.round(coins._sum.amount ?? 0), rankPoints: Math.round(rankPoints._sum.amount ?? 0),
    posts: reports + ideas + proposals, quests,
    rank: rankOf(gainsNow), rankBefore: rankOf(gainsBefore),
    highlight, upcoming: upcomingEvents,
  };
}

/** Monatsrangliste rund um den eigenen Platz: einer davor, du, einer danach (oben: die ersten drei). */
async function loadRankWindow(gains: { userId: string; _sum: { amount: number | null } }[], userId: string): Promise<NewsPerson[]> {
  const ranking = monthlyRanking(new Map(gains.map(g => [g.userId, g._sum.amount ?? 0])));
  const i = ranking.findIndex(r => r.id === userId);
  if (i < 0) return [];
  const from = Math.max(0, Math.min(i - 1, ranking.length - 3));
  const slice = ranking.slice(from, from + 3);
  const users = await prisma.user.findMany({ where: { id: { in: slice.map(r => r.id) } }, select: personSelect });
  return slice.flatMap(r => {
    const u = users.find(x => x.id === r.id);
    return u ? [{ ...toPerson(u, `${fmt(Math.round(r.points))} Rang-Punkte`), place: r.rank, ...(r.id === userId ? { me: true } : {}) }] : [];
  });
}

/** Pokal-Symbol als absolute Adresse (Folienbild und Teilen-Karte laden es von außen). */
const trophyIcon = (icon: string) => (icon.startsWith("http") ? icon : `${appBaseUrl()}${icon}`);

const fmtDay = (d: Date) => new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", timeZone: "Europe/Berlin" }).format(d);

/** Persönliche Bestwerte der Woche: Blocks-Rekord, Tipp-Serie, geholter bzw. verteidigter Wanderpokal. */
async function loadBests(userId: string, start: Date, end: Date, weekKey: string): Promise<WeekData["bests"]> {
  const range = { gte: start, lt: end };
  const [blocks, streak, reigns] = await Promise.all([
    prisma.blocksBest.findFirst({ where: { userId, reachedAt: range }, orderBy: { score: "desc" }, select: { score: true, lines: true } }),
    prisma.predictionStreak.findUnique({ where: { userId } }),
    prisma.wanderpokalReign.findMany({ where: { holderIds: { has: userId }, endedAt: null }, select: { trophy: true, startedAt: true, defenseEventIds: true } }),
  ]);
  const defendedThisWeek = new Set(
    (await prisma.event.findMany({ where: { id: { in: reigns.flatMap(r => r.defenseEventIds) }, startAt: range }, select: { id: true } })).map(e => e.id),
  );
  const out: WeekData["bests"] = [];
  if (blocks) out.push({ title: `Blocks-Rekord: ${fmt(blocks.score)} Punkte`, subtitle: `Neuer persönlicher Bestwert · ${fmt(blocks.lines)} Reihen` });
  if (streak && streak.current >= 3 && streak.current === streak.best && (streak.lastPlayedDay ?? "") >= weekKey) {
    out.push({ title: `${streak.current} Tipps in Folge richtig`, subtitle: "Deine längste Tipp-Serie bisher" });
  }
  for (const r of reigns) {
    const t = getWanderpokal(r.trophy);
    if (!t) continue;
    if (r.startedAt >= start && r.startedAt < end) out.push({ title: `Pokal geholt: ${t.title}`, subtitle: "Jetzt gilt es, ihn zu verteidigen.", image: trophyIcon(t.icon) });
    else if (r.defenseEventIds.some(id => defendedThisWeek.has(id))) out.push({ title: `Pokal verteidigt: ${t.title}`, subtitle: `Du hältst ihn seit dem ${fmtDay(r.startedAt)}.`, image: trophyIcon(t.icon) });
  }
  return out;
}

/** Was man jetzt noch tun kann — Stand heute, nicht der Vorwoche. */
async function loadTodos(userId: string, now: Date): Promise<WeekData["todos"]> {
  const weekAhead = new Date(now.getTime() + 7 * 86_400_000);
  const [contest, quests, predictionsOn, tournaments, gameVotes] = await Promise.all([
    prisma.monthlyClipContest.findFirst({
      where: { status: "voting", votingEndsAt: { gt: now } }, orderBy: { votingEndsAt: "asc" },
      select: { votingEndsAt: true, participationCoins: true, votes: { where: { userId }, select: { id: true }, take: 1 } },
    }),
    prisma.quest.findMany({ where: activeQuestWhere(now), select: { reward: true, progress: { where: { userId, completed: true }, select: { id: true } } } }),
    isMinigameEnabled("prediction").catch(() => false),
    prisma.event.findMany({
      where: { type: "tournament", hidden: false, status: { notIn: ["finished", "cancelled", "archived"] }, startAt: { gt: now, lt: weekAhead } },
      orderBy: { startAt: "asc" }, select: { id: true, title: true, game: true, coverImageUrl: true },
    }),
    prisma.gameVote.findMany({
      where: { status: "open", closesAt: { gt: now }, ballots: { none: { userId } } },
      orderBy: { closesAt: "asc" }, take: 1, select: { closesAt: true, event: { select: { id: true, title: true, game: true, coverImageUrl: true } } },
    }),
  ]);
  const out: WeekData["todos"] = [];
  if (contest && contest.votes.length === 0) {
    out.push({ title: "Clip des Monats wählen", subtitle: `Bis ${fmtDay(contest.votingEndsAt)} · +${contest.participationCoins} Münzen`, href: "/clip-des-monats", image: `${appBaseUrl()}/clip-contest-voting.png` });
  }
  const open = quests.filter(q => q.progress.length === 0);
  if (open.length > 0) {
    const coins = open.reduce((n, q) => n + q.reward, 0);
    out.push({ title: open.length === 1 ? "1 Quest offen" : `${open.length} Quests offen`, subtitle: `Bis Sonntag · bis zu ${fmt(coins)} Münzen`, href: "/quests" });
  }
  if (predictionsOn && tournaments.length > 0) {
    const tipped = new Set((await prisma.eventWinnerPrediction.findMany({
      where: { userId, eventId: { in: tournaments.map(t => t.id) } }, select: { eventId: true },
    })).map(p => p.eventId));
    const untipped = tournaments.filter(t => !tipped.has(t.id));
    if (untipped.length > 0) {
      out.push({
        title: "Sieger tippen",
        subtitle: untipped.length === 1 ? untipped[0].title : `${untipped.length} Turniere in den nächsten 7 Tagen`,
        href: `/tournament/${untipped[0].id}`,
        image: untipped[0].coverImageUrl ?? await getGameCoverUrlAsync(untipped[0].game),
      });
    }
  }
  const vote = gameVotes[0];
  if (vote?.event) {
    out.push({
      title: "Spiel mitbestimmen", subtitle: `${vote.event.title} · bis ${fmtDay(vote.closesAt)}`, href: `/tournament/${vote.event.id}`,
      image: vote.event.coverImageUrl ?? await getGameCoverUrlAsync(vote.event.game),
    });
  }
  return out;
}
