import { prisma } from "@/lib/prisma";
import { getAppEraStart } from "@/lib/app-era";
import { eventMedalPlaces } from "@/lib/event-medals";
import { getGameCoverUrlAsync } from "@/lib/game-cover-server";
import { cachedInMemory } from "@/lib/memory-cache";
import { visibleEvent } from "@/lib/news/monthly-data";
import { NEWS_MONTHS, type NewsPerson } from "@/lib/news/types";
import { formatBerlinDate, fromDatetimeLocalBerlin, getBerlinDateParts } from "@/lib/time";
import type { StoryGame, WirData, YearData } from "./story-slides";

/**
 * Daten der OMA Stories. Personen kommen NUR über consentingPeople() hinein: Wer nicht zugestimmt hat
 * (User.officialMediaConsentAt = null), taucht weder mit Namen noch mit Bild oder Clip auf — auch nicht als „Mitglied“.
 * Kurzer Cache (1 Minute), damit eine zurückgezogene Zustimmung schnell wirkt.
 */

const CACHE_MS = 60_000;

/** Alle Mitglieder, die zugestimmt haben, nach ID. */
export async function consentingPeople(): Promise<{ people: Map<string, NewsPerson>; byTwitch: Map<string, NewsPerson> }> {
  const rows = await prisma.user.findMany({
    where: { officialMediaConsentAt: { not: null }, deletedAt: null },
    select: { id: true, name: true, username: true, image: true, twitchLogin: true },
    orderBy: { name: "asc" },
  });
  const people = new Map<string, NewsPerson>();
  const byTwitch = new Map<string, NewsPerson>();
  for (const u of rows) {
    const p: NewsPerson = { id: u.id, name: u.name ?? u.username ?? "Mitglied", image: u.image };
    people.set(u.id, p);
    if (u.twitchLogin) byTwitch.set(u.twitchLogin.toLowerCase(), p);
  }
  return { people, byTwitch };
}

const eventSelect = {
  title: true, game: true, startAt: true, coverImageUrl: true, completionData: true,
  registrations: { where: { role: "player" }, select: { userId: true } },
} as const;

async function finishedEvents(start: Date, end: Date) {
  return prisma.event.findMany({
    where: { ...visibleEvent, completedAt: { not: null }, startAt: { gte: start, lt: end } },
    select: eventSelect, orderBy: { startAt: "asc" },
  });
}
type EventRow = Awaited<ReturnType<typeof finishedEvents>>[number];

const playersOf = (events: EventRow[]) => new Set(events.flatMap(e => e.registrations.map(r => r.userId)));
const gamesOf = (events: EventRow[]) => new Set(events.map(e => e.game).filter((g): g is string => !!g));

async function topGames(events: EventRow[]): Promise<StoryGame[]> {
  const counts = new Map<string, number>();
  for (const e of events) if (e.game) counts.set(e.game, (counts.get(e.game) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4);
  return Promise.all(top.map(async ([name, n]) => ({ name, events: n, image: await getGameCoverUrlAsync(name).catch(() => null) })));
}

export function loadWirData(now = new Date()): Promise<WirData> {
  return cachedInMemory("stories:wir", CACHE_MS, async () => {
    const events = await finishedEvents(new Date(now.getTime() - 90 * 86_400_000), now);
    return { events: events.length, players: playersOf(events).size, gameCount: gamesOf(events).size, games: await topGames(events) };
  });
}

export function loadYearData(year: number): Promise<YearData> {
  return cachedInMemory(`stories:year:${year}`, CACHE_MS, () => buildYearData(year));
}

async function buildYearData(year: number): Promise<YearData> {
  const start = fromDatetimeLocalBerlin(`${year}-01-01T00:00`);
  const end = fromDatetimeLocalBerlin(`${year + 1}-01-01T00:00`);
  const [events, era, voice, contests, { people, byTwitch }] = await Promise.all([
    finishedEvents(start, end),
    getAppEraStart(),
    prisma.userActivityYear.aggregate({ where: { year }, _sum: { voiceMinutes: true } }),
    prisma.monthlyClipContest.findMany({
      where: { year, status: "finished" }, orderBy: { month: "asc" },
      select: {
        winnerNominationIds: true,
        nominations: { select: { id: true, thumbnailUrl: true, clipTitle: true, customTitle: true, submittedByUserId: true, partnerTwitchLogin: true } },
      },
    }),
    consentingPeople(),
  ]);

  // Neustart der App mitten im Jahr: Davor wurde gelöscht. Die Zahlen beginnen dann erst dort, damit sie stimmen.
  const partial = !!era && era > start && era < end;
  const counted = partial ? events.filter(e => e.startAt >= era) : events;

  const perMonth = new Array<number>(12).fill(0);
  for (const e of events) perMonth[getBerlinDateParts(e.startAt).month - 1]++;
  const best = perMonth.indexOf(Math.max(...perMonth));

  const cover = async (e: EventRow) => e.coverImageUrl ?? (e.game ? await getGameCoverUrlAsync(e.game).catch(() => null) : null);
  const biggest = [...events].filter(e => e.registrations.length > 1).sort((a, b) => b.registrations.length - a.registrations.length).slice(0, 4);

  // Sieger: nur, wenn ALLE auf Platz 1 zugestimmt haben (sonst wäre die Angabe falsch oder unvollständig)
  const winners = [...events].sort((a, b) => b.registrations.length - a.registrations.length).flatMap(e => {
    let ids: string[] = [];
    try { ids = e.completionData ? [...eventMedalPlaces(JSON.parse(e.completionData))].filter(([, p]) => p === 1).map(([id]) => id) : []; } catch { ids = []; }
    const all = ids.map(id => people.get(id)).filter((p): p is NewsPerson => !!p);
    return all.length > 0 && all.length === ids.length ? [{ e, people: all }] : [];
  }).slice(0, 4);

  const clips = contests.flatMap(c => c.nominations.filter(n => c.winnerNominationIds.includes(n.id)).flatMap(n => {
    const by = n.partnerTwitchLogin ? byTwitch.get(n.partnerTwitchLogin.toLowerCase()) : n.submittedByUserId ? people.get(n.submittedByUserId) : undefined;
    return by ? [{ title: n.customTitle ?? n.clipTitle ?? "Clip", image: n.thumbnailUrl, by: by.name }] : [];
  })).slice(-4);

  const activity = new Map<string, number>();
  for (const e of events) for (const r of e.registrations) activity.set(r.userId, (activity.get(r.userId) ?? 0) + 1);
  const faces = [...activity.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([id]) => people.get(id)).filter((p): p is NewsPerson => !!p).slice(0, 10);

  return {
    year,
    countedSince: partial ? NEWS_MONTHS[getBerlinDateParts(era).month - 1] : null,
    coverImage: biggest.find(e => e.coverImageUrl)?.coverImageUrl ?? null,
    events: counted.length, players: playersOf(counted).size, gameCount: gamesOf(counted).size,
    voiceHours: Math.round((voice._sum.voiceMinutes ?? 0) / 60),
    games: await topGames(counted),
    topMonth: !partial && perMonth[best] >= 3 ? { name: NEWS_MONTHS[best], events: perMonth[best] } : null,
    biggest: await Promise.all(biggest.map(async e => ({
      title: e.title, image: await cover(e), date: formatBerlinDate(e.startAt, { day: "numeric", month: "long" }), players: e.registrations.length,
    }))),
    winners: await Promise.all(winners.map(async w => ({ title: w.e.title, image: await cover(w.e), people: w.people }))),
    clips, faces,
  };
}
