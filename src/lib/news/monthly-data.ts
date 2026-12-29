import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cachedInMemory } from "@/lib/memory-cache";
import { eventMedalPlaces } from "@/lib/event-medals";
import { monthlyRanking } from "@/lib/leaderboard";
import { getGameCoverUrlAsync } from "@/lib/game-cover-server";
import { getWanderpokal } from "@/lib/wanderpocal";
import { appBaseUrl } from "@/lib/brand";
import { clipCredit } from "@/lib/clip-display";
import { fromDatetimeLocalBerlin, getBerlinDateParts } from "@/lib/time";
import { COIN_PREFIX, RANK_PREFIX } from "@/lib/points";
import { fmt, hashSeed } from "./templates";
import { crossedMilestone, type MonthData, type MonthMilestone, type MonthNumbers, type MonthRecord, type PersonalMonth } from "./monthly-slides";
import type { NewsPerson } from "./types";

/**
 * Daten der Monatsausgabe aus der eigenen Datenbank (kein externer Dienst). Die Community-Daten sind
 * für alle gleich und werden pro Server-Instanz 10 Minuten gehalten; nur "Dein Monat" ist persönlich.
 */

const pad = (n: number) => String(n).padStart(2, "0");

/** Jahr und Monat eines Zeitpunkts in Berliner Zeit. */
function getBerlinMonth(d: Date): { year: number; month: number } {
  const p = getBerlinDateParts(d);
  return { year: p.year, month: p.month };
}

/** Monatsgrenzen in Berliner Zeit. */
export function monthBounds(year: number, month: number): { start: Date; end: Date } {
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return {
    start: fromDatetimeLocalBerlin(`${year}-${pad(month)}-01T00:00`),
    end: fromDatetimeLocalBerlin(`${nextYear}-${pad(nextMonth)}-01T00:00`),
  };
}

export function previousMonth(year: number, month: number): { year: number; month: number } {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

export const personSelect = { id: true, name: true, username: true, image: true, shareCardHidden: true } as const;
type PersonRow = { id: string; name: string | null; username: string | null; image: string | null; shareCardHidden: boolean };

export function toPerson(u: PersonRow, note?: string): NewsPerson {
  return { id: u.id, name: u.name ?? u.username ?? "Mitglied", image: u.image, hidden: u.shareCardHidden, ...(note ? { note } : {}) };
}

/** Sichtbare, nicht ausgeblendete Events (wie auf der Event-Seite). */
export const visibleEvent: Prisma.EventWhereInput = {
  hidden: false,
  hiddenByModAt: null,
  OR: [{ seriesId: null }, { series: { hidden: false } }],
};

async function loadNumbers(start: Date, end: Date): Promise<MonthNumbers> {
  const [events, active, coins, rank, newMembers] = await Promise.all([
    prisma.event.count({ where: { ...visibleEvent, completedAt: { not: null }, startAt: { gte: start, lt: end } } }),
    prisma.pointTransaction.groupBy({ by: ["userId"], where: { createdAt: { gte: start, lt: end }, amount: { gt: 0 } } }),
    prisma.pointTransaction.aggregate({ where: { createdAt: { gte: start, lt: end }, amount: { gt: 0 }, reason: { startsWith: COIN_PREFIX } }, _sum: { amount: true } }),
    prisma.pointTransaction.aggregate({ where: { createdAt: { gte: start, lt: end }, amount: { gt: 0 }, reason: { startsWith: RANK_PREFIX } }, _sum: { amount: true } }),
    prisma.user.count({ where: { createdAt: { gte: start, lt: end }, deletedAt: null } }),
  ]);
  return {
    events, activeMembers: active.length, coins: Math.round(coins._sum.amount ?? 0),
    rankPoints: Math.round(rank._sum.amount ?? 0), newMembers,
  };
}

export function loadMonthData(year: number, month: number): Promise<MonthData> {
  return cachedInMemory(`news:month:${year}-${month}`, 10 * 60_000, () => buildMonthData(year, month));
}

async function buildMonthData(year: number, month: number): Promise<MonthData> {
  const { start, end } = monthBounds(year, month);
  const prev = previousMonth(year, month);
  const prevBounds = monthBounds(prev.year, prev.month);
  const now = new Date();

  const [numbers, previous, events, reigns, rankGains, contest, newUsers, report, polls, outlook, quests, predictions] = await Promise.all([
    loadNumbers(start, end),
    loadNumbers(prevBounds.start, prevBounds.end).catch(() => null),
    prisma.event.findMany({
      where: { ...visibleEvent, completedAt: { not: null }, startAt: { gte: start, lt: end } },
      select: {
        id: true, title: true, game: true, coverImageUrl: true, completionData: true,
        _count: { select: { registrations: { where: { role: "player" } } } },
        registrations: { where: { role: "player" }, select: { userId: true } },
      },
    }),
    prisma.wanderpokalReign.findMany({
      where: { OR: [{ startedAt: { gte: start, lt: end } }, { defenses: { gt: 0 }, endedAt: null, startedAt: { lt: start } }] },
      orderBy: { startedAt: "desc" },
    }),
    prisma.pointTransaction.groupBy({
      by: ["userId"], where: { createdAt: { gte: start, lt: end }, reason: { startsWith: RANK_PREFIX } }, _sum: { amount: true },
    }),
    prisma.monthlyClipContest.findFirst({
      where: { month, year }, orderBy: { createdAt: "desc" },
      include: {
        nominations: {
          include: { submittedBy: { select: { name: true, username: true } }, _count: { select: { votes: true } } },
        },
      },
    }),
    prisma.user.findMany({ where: { createdAt: { gte: start, lt: end }, deletedAt: null }, select: personSelect, orderBy: { createdAt: "asc" }, take: 12 }),
    prisma.jobReport.findFirst({
      where: {
        isDraft: false, hiddenByAdminAt: null, publishedAt: { gte: start, lt: end },
        category: { in: ["news", "turnierbericht", "interview"] }, title: { not: "" },
      },
      orderBy: { votes: { _count: "desc" } },
      select: { id: true, title: true, bodyMarkdown: true, gameCoverUrl: true, coverAsset: { select: { url: true } }, author: { select: personSelect } },
    }),
    prisma.dailyPoll.findMany({
      where: { startDate: { gte: start, lt: end }, allowFreeText: false },
      select: { question: true, options: { select: { id: true, label: true }, orderBy: { order: "asc" } }, votes: { select: { optionIds: true } } },
    }),
    prisma.event.findMany({
      where: { ...visibleEvent, completedAt: null, startAt: { gte: now, lt: new Date(now.getTime() + 21 * 86_400_000) }, status: { not: "cancelled" } },
      orderBy: { startAt: "asc" }, take: 4,
      select: { id: true, title: true, startAt: true, game: true, coverImageUrl: true },
    }),
    prisma.userQuestProgress.groupBy({ by: ["userId"], where: { completed: true, completedAt: { gte: start, lt: end } }, _count: { _all: true } }),
    prisma.eventWinnerPrediction.groupBy({ by: ["userId"], where: { resolved: true, correct: true, createdAt: { gte: start, lt: end } }, _count: { _all: true } }),
  ]);
  const [roadmapDone, roadmapNews, eventsBefore, eventsAfter, membersBefore, membersAfter, members, servers] = await Promise.all([
    prisma.roadmapItem.findMany({
      where: { status: "DONE", doneAt: { gte: start, lt: end } }, orderBy: { doneAt: "asc" }, take: 8,
      select: { id: true, title: true, description: true, ideaIds: true },
    }),
    prisma.roadmapNews.findMany({ where: { createdAt: { gte: start, lt: end } }, select: { kind: true, summary: true, itemId: true } }),
    prisma.event.count({ where: { ...visibleEvent, completedAt: { not: null }, startAt: { lt: start } } }),
    prisma.event.count({ where: { ...visibleEvent, completedAt: { not: null }, startAt: { lt: end } } }),
    prisma.user.count({ where: { deletedAt: null, createdAt: { lt: start } } }),
    prisma.user.count({ where: { deletedAt: null, createdAt: { lt: end } } }),
    // Jahrestage: wer in diesem Kalendermonat eines früheren Jahres dazukam (kleine Community — Filter im Code)
    prisma.user.findMany({ where: { deletedAt: null, createdAt: { lt: monthBounds(year - 1, month).end } }, select: { ...personSelect, createdAt: true } }),
    prisma.gameServer.findMany({ where: { isOnline: true, createdAt: { gte: start, lt: end } }, select: { name: true, game: true } }),
  ]);
  const ideas = await prisma.communityIdea.findMany({
    where: { id: { in: roadmapDone.flatMap(r => r.ideaIds) }, hiddenByAdminAt: null },
    select: { id: true, author: { select: personSelect } },
  });

  // Personen gesammelt laden
  const ids = new Set<string>();
  const winnersByEvent = events.map(e => {
    let winners: string[] = [];
    try { winners = e.completionData ? [...eventMedalPlaces(JSON.parse(e.completionData))].filter(([, p]) => p === 1).map(([id]) => id) : []; } catch { winners = []; }
    winners.forEach(id => ids.add(id));
    return { e, winners };
  }).filter(x => x.winners.length > 0);
  reigns.forEach(r => r.holderIds.forEach(id => ids.add(id)));
  const ranking = monthlyRanking(new Map(rankGains.map(g => [g.userId, g._sum.amount ?? 0]))).slice(0, 3);
  ranking.forEach(r => ids.add(r.id));
  const eventsPerUser = new Map<string, number>();
  for (const e of events) for (const r of e.registrations) eventsPerUser.set(r.userId, (eventsPerUser.get(r.userId) ?? 0) + 1);
  const topPlayer = [...eventsPerUser.entries()].sort((a, b) => b[1] - a[1])[0];
  const topQuester = [...quests].sort((a, b) => b._count._all - a._count._all)[0];
  const topTipper = [...predictions].sort((a, b) => b._count._all - a._count._all)[0];
  // Spotlight: rotiert jeden Monat durch die aktiven Mitglieder (fester Zufall je Monat)
  const activeIds = [...eventsPerUser.keys()].sort();
  const spotlightId = activeIds.length > 0 ? activeIds[hashSeed(`${year}-${month}:spotlight`) % activeIds.length] : null;
  // Gesichter des Monats: wer bei den meisten Events dabei war
  const faceIds = [...eventsPerUser.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10).map(([id]) => id);
  for (const id of [topPlayer?.[0], topQuester?.userId, topTipper?.userId, spotlightId, ...faceIds]) if (id) ids.add(id);

  const users = new Map((await prisma.user.findMany({ where: { id: { in: [...ids] }, deletedAt: null }, select: personSelect })).map(u => [u.id, u]));
  const p = (id: string, note?: string): NewsPerson | null => { const u = users.get(id); return u ? toPerson(u, note) : null; };
  const nonNull = <X,>(x: X | null): x is X => x !== null;

  // Cover der Spiele (eine Suche je Spiel)
  const gameNames = [...new Set([...events.map(e => e.game), ...outlook.map(e => e.game)].filter((g): g is string => !!g))];
  const covers = new Map(await Promise.all(gameNames.slice(0, 12).map(async g => [g, await getGameCoverUrlAsync(g)] as const)));
  const coverOf = (custom: string | null, game: string | null) => custom ?? (game ? covers.get(game) ?? null : null);

  const gameCounts = new Map<string, number>();
  for (const e of events) if (e.game) gameCounts.set(e.game, (gameCounts.get(e.game) ?? 0) + 1);
  const topGameEntry = [...gameCounts.entries()].sort((a, b) => b[1] - a[1])[0];

  // Wanderpokale: neue Halter dieses Monats, sonst Verteidigungen laufender Amtszeiten
  const trophies: MonthData["trophies"] = [];
  const seenTrophies = new Set<string>();
  for (const r of reigns) {
    if (seenTrophies.has(r.trophy)) continue;
    const def = getWanderpokal(r.trophy);
    if (!def) continue;
    const isNew = r.startedAt >= start && r.startedAt < end;
    const holders = r.holderIds.map(id => p(id)).filter(nonNull);
    if (holders.length === 0) continue;
    seenTrophies.add(r.trophy);
    trophies.push({ trophy: r.trophy, title: def.title, color: def.color, icon: def.icon.startsWith("http") ? def.icon : `${appBaseUrl()}${def.icon}`, holders, kind: isNew ? "new" : "defended", defenses: r.defenses });
  }
  trophies.sort((a, b) => Number(b.kind === "new") - Number(a.kind === "new") || b.defenses - a.defenses);

  // Clip des Monats
  let clip: MonthData["clip"] = null;
  if (contest && contest.nominations.length > 0) {
    const label = (n: (typeof contest.nominations)[number]) => n.customTitle ?? n.clipTitle ?? "Clip";
    const winnerNom = contest.status === "finished" ? contest.nominations.find(n => contest.winnerNominationIds.includes(n.id)) : undefined;
    const byVotes = [...contest.nominations].sort((a, b) => b._count.votes - a._count.votes);
    const credit = winnerNom ? clipCredit(winnerNom) : null;
    clip = {
      status: contest.status === "finished" ? "finished" : "voting",
      votingEndsAt: contest.votingEndsAt.toISOString(),
      nominations: contest.nominations.length,
      top: byVotes.slice(0, 3).map(n => ({ title: label(n), image: n.thumbnailUrl })),
      winner: winnerNom && credit ? {
        title: label(winnerNom), image: winnerNom.thumbnailUrl, url: winnerNom.clipUrl,
        credit: credit.creator ? `${credit.channel} · geclippt von ${credit.creator}` : credit.channel,
      } : null,
    };
  }

  // Bestwerte
  const records: MonthRecord[] = [];
  if (topPlayer && topPlayer[1] >= 3) { const x = p(topPlayer[0]); if (x) records.push({ label: "Meiste Events", value: `${fmt(topPlayer[1])} Events`, person: x }); }
  if (topQuester && topQuester._count._all >= 2) { const x = p(topQuester.userId); if (x) records.push({ label: "Meiste Quests", value: `${fmt(topQuester._count._all)} Quests`, person: x }); }
  if (topTipper && topTipper._count._all >= 2) { const x = p(topTipper.userId); if (x) records.push({ label: "Treffsicherste Tipps", value: `${fmt(topTipper._count._all)} richtige Tipps`, person: x }); }
  if (topGameEntry && topGameEntry[1] >= 3) records.push({ label: "Meistgespieltes Spiel", value: topGameEntry[0] });

  // Umfrage mit den meisten Stimmen
  let poll: MonthData["poll"] = null;
  for (const d of polls) {
    const counts = new Map<string, number>();
    for (const v of d.votes) {
      let chosen: string[] = [];
      try { const parsed = JSON.parse(v.optionIds ?? "[]"); chosen = Array.isArray(parsed) ? parsed.map(String) : [String(parsed)]; } catch { chosen = v.optionIds ? [v.optionIds] : []; }
      for (const id of chosen) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    const total = d.votes.length;
    if (!poll || total > poll.total) {
      poll = {
        question: d.question, total,
        options: d.options.map(o => ({ label: o.label, votes: counts.get(o.id) ?? 0 })).sort((a, b) => b.votes - a.votes),
      };
    }
  }

  // Neu in der App: umgesetzte Roadmap-Punkte, dazu Update-Meldungen ohne eigenen Punkt
  const ideaAuthor = new Map(ideas.map(i => [i.id, toPerson(i.author)]));
  const doneIds = new Set(roadmapDone.map(r => r.id));
  const oneLine = (t: string | null | undefined, max = 90) => {
    const x = (t ?? "").replace(/[#>*_`~]/g, "").replace(/\s+/g, " ").trim();
    return x ? (x.length > max ? x.slice(0, max - 1).trimEnd() + "…" : x) : undefined;
  };
  const appUpdates: MonthData["appUpdates"] = [
    ...roadmapDone.map(r => {
      const by = [...new Map(r.ideaIds.map(id => ideaAuthor.get(id)).filter((x): x is NewsPerson => !!x).map(x => [x.id, x])).values()];
      return { title: r.title, text: oneLine(r.description), ...(by.length > 0 ? { ideaBy: by } : {}) };
    }),
    ...roadmapNews.filter(n => n.kind === "update" && !(n.itemId && doneIds.has(n.itemId))).map(n => ({ title: oneLine(n.summary, 70) ?? "Update" })),
  ];
  const appFixes = roadmapNews.filter(n => n.kind === "fix").length;

  // Meilensteine
  const milestones: MonthMilestone[] = [];
  const eventMark = crossedMilestone(eventsBefore, eventsAfter);
  if (eventMark) {
    // Bild: das Jubiläums-Event selbst
    const nth = await prisma.event.findFirst({
      where: { ...visibleEvent, completedAt: { not: null } }, orderBy: { startAt: "asc" }, skip: eventMark - 1,
      select: { title: true, game: true, coverImageUrl: true },
    }).catch(() => null);
    milestones.push({
      title: `Das ${fmt(eventMark)}. Event!`,
      subtitle: nth ? `Es war „${nth.title}“ – so viele Events hat die Community seit dem Start gemeinsam gespielt.` : "So viele Events hat die Community seit dem Start gemeinsam gespielt.",
      big: true, href: "/events", image: nth ? nth.coverImageUrl ?? await getGameCoverUrlAsync(nth.game) : null,
    });
  }
  const memberMark = crossedMilestone(membersBefore, membersAfter);
  if (memberMark) milestones.push({ title: `${fmt(memberMark)} Mitglieder!`, subtitle: "Die Community wächst – danke an alle, die dabei sind.", big: true, people: newUsers.slice(0, 8).map(u => toPerson(u)) });
  const byYears = new Map<number, NewsPerson[]>();
  for (const u of members) {
    const joined = getBerlinMonth(u.createdAt);
    if (joined.month !== month || joined.year >= year) continue;
    const years = year - joined.year;
    byYears.set(years, [...(byYears.get(years) ?? []), toPerson(u)]);
  }
  for (const [years, people] of [...byYears.entries()].sort((a, b) => b[0] - a[0])) {
    milestones.push({ title: years === 1 ? "1 Jahr dabei" : `${years} Jahre dabei`, people });
  }
  for (const sv of servers) milestones.push({ title: `Neuer Gameserver: ${sv.name}`, subtitle: sv.game, href: "/servers" });

  const excerpt = (md: string) => {
    const plain = md.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[#>*_`~]/g, "").replace(/\s+/g, " ").trim();
    return plain.length > 160 ? plain.slice(0, 159).trimEnd() + "…" : plain;
  };

  return {
    year, month, numbers, previous,
    topGame: topGameEntry ? { name: topGameEntry[0], image: covers.get(topGameEntry[0]) ?? null, events: topGameEntry[1] } : null,
    winners: winnersByEvent
      .map(({ e, winners }) => ({
        eventId: e.id, title: e.title, game: e.game, image: coverOf(e.coverImageUrl, e.game),
        participants: e._count.registrations, winners: winners.map(id => p(id)).filter(nonNull),
      }))
      .filter(w => w.winners.length > 0),
    trophies,
    ranking: ranking.map(r => p(r.id, `+${fmt(r.points)} Rang-Punkte`)).filter(nonNull),
    clip,
    records,
    newMembers: newUsers.map(u => toPerson(u)),
    active: faceIds.map(id => p(id)).filter(nonNull),
    spotlight: spotlightId ? (() => { const x = p(spotlightId); return x ? { person: x, events: eventsPerUser.get(spotlightId) ?? 0 } : null; })() : null,
    report: report ? {
      id: report.id, title: report.title, excerpt: excerpt(report.bodyMarkdown),
      image: report.gameCoverUrl ?? report.coverAsset?.url ?? null, author: toPerson(report.author),
    } : null,
    poll,
    outlook: outlook.map(e => ({ id: e.id, title: e.title, startAt: e.startAt.toISOString(), game: e.game, image: coverOf(e.coverImageUrl, e.game) })),
    appUpdates, appFixes, milestones,
  };
}

/** "Dein Monat" — persönliche Zahlen (nur für eingeloggte Mitglieder). */
export async function loadPersonalMonth(userId: string, year: number, month: number): Promise<PersonalMonth | null> {
  const { start, end } = monthBounds(year, month);
  const [user, regs, coins, rankGains, quests] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: personSelect }),
    prisma.eventRegistration.findMany({
      where: { userId, role: "player", event: { ...visibleEvent, completedAt: { not: null }, startAt: { gte: start, lt: end } } },
      select: { event: { select: { completionData: true } } },
    }),
    prisma.pointTransaction.aggregate({ where: { userId, createdAt: { gte: start, lt: end }, amount: { gt: 0 }, reason: { startsWith: COIN_PREFIX } }, _sum: { amount: true } }),
    prisma.pointTransaction.groupBy({ by: ["userId"], where: { createdAt: { gte: start, lt: end }, reason: { startsWith: RANK_PREFIX } }, _sum: { amount: true } }),
    prisma.userQuestProgress.count({ where: { userId, completed: true, completedAt: { gte: start, lt: end } } }),
  ]);
  if (!user) return null;
  let wins = 0;
  for (const r of regs) {
    try { if (r.event.completionData && eventMedalPlaces(JSON.parse(r.event.completionData)).get(userId) === 1) wins++; } catch { /* kaputte Daten überspringen */ }
  }
  const ranking = monthlyRanking(new Map(rankGains.map(g => [g.userId, g._sum.amount ?? 0])));
  const mine = ranking.find(r => r.id === userId);
  return {
    name: (user.name ?? user.username ?? "du").split(" ")[0],
    person: toPerson(user),
    events: regs.length, wins, coins: Math.round(coins._sum.amount ?? 0),
    rankPoints: Math.round(mine?.points ?? 0), rank: mine?.rank ?? null, quests,
  };
}
