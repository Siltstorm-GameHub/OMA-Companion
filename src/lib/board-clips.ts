import { prisma } from "./prisma";
import { clipCredit } from "./clip-display";
import { clipRefOf, parseClipRef, type BoardClip } from "./clip-ref";

/*
 * Clips im Community-Board (Server): Clip-Karten zu Verweisen laden (lib/clip-ref.ts), Beiträge je Clip zählen und
 * Clips als eigene Feed-Einträge liefern — freigegebene Studio-Clips und die Sieger von Clip des Monats/Jahres.
 */

const MONTH_NAMES = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const userName = (u: { name: string | null; username: string | null } | null) => u?.username ?? u?.name ?? null;

const STUDIO_SELECT = {
  id: true, videoUrl: true, thumbnailUrl: true, title: true, game: true, createdAt: true, userId: true,
  user: { select: { id: true, name: true, username: true, image: true, rankPoints: true } },
} as const;
const NOMINATION_SELECT = {
  id: true, clipUrl: true, thumbnailUrl: true, clipTitle: true, customTitle: true, twitchCreatorLogin: true, partnerTwitchLogin: true,
  submittedByUserId: true,
  submittedBy: { select: { id: true, name: true, username: true, image: true, rankPoints: true } },
} as const;

type StudioRow = { id: string; videoUrl: string; thumbnailUrl: string | null; title: string; game: string | null; userId: string; user: { name: string | null; username: string | null } };
type NominationRow = {
  id: string; clipUrl: string; thumbnailUrl: string | null; clipTitle: string | null; customTitle: string | null;
  twitchCreatorLogin: string | null; partnerTwitchLogin: string | null; submittedByUserId: string | null;
  submittedBy: { name: string | null; username: string | null } | null;
};

function studioCard(c: StudioRow): BoardClip {
  return {
    ref: clipRefOf("studio", c.id), title: c.title, thumbnailUrl: c.thumbnailUrl, videoUrl: c.videoUrl, game: c.game,
    by: userName(c.user), byUserId: c.userId, award: null,
  };
}

function nominationCard(n: NominationRow, award: string | null): BoardClip {
  const credit = clipCredit(n);
  return {
    ref: clipRefOf("nomination", n.id), title: n.customTitle ?? n.clipTitle ?? "Clip", thumbnailUrl: n.thumbnailUrl, videoUrl: n.clipUrl,
    game: null, by: credit.creator ? `${credit.creator} bei ${credit.channel}` : credit.channel, byUserId: n.submittedByUserId, award,
  };
}

/** Auszeichnung je Nominierung (Clip des Jahres vor Clip des Monats) */
async function awardsFor(nominationIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (nominationIds.length === 0) return out;
  const [monthly, yearly] = await Promise.all([
    prisma.monthlyClipContest.findMany({ where: { status: "finished", winnerNominationIds: { hasSome: nominationIds } }, select: { month: true, year: true, winnerNominationIds: true } }),
    prisma.yearlyClipContest.findMany({ where: { status: "finished", winnerNominationIds: { hasSome: nominationIds } }, select: { year: true, winnerNominationIds: true } }),
  ]);
  for (const m of monthly) for (const id of m.winnerNominationIds) out.set(id, `Clip des Monats ${MONTH_NAMES[m.month - 1]} ${m.year}`);
  for (const y of yearly) for (const id of y.winnerNominationIds) out.set(id, `Clip des Jahres ${y.year}`);
  return out;
}

export async function clipExists(ref: string): Promise<boolean> {
  const p = parseClipRef(ref);
  if (!p) return false;
  if (p.source === "studio") return !!(await prisma.studioClip.findFirst({ where: { id: p.id, status: "approved" }, select: { id: true } }));
  return !!(await prisma.clipNomination.findUnique({ where: { id: p.id }, select: { id: true } }));
}

/** Clip-Karten zu Verweisen (unbekannte/nicht freigegebene fehlen in der Map) */
export async function loadClipCards(refs: (string | null | undefined)[]): Promise<Map<string, BoardClip>> {
  const parsed = [...new Set(refs.filter((r): r is string => !!r))].map(parseClipRef).filter((p): p is NonNullable<typeof p> => !!p);
  const studioIds = parsed.filter(p => p.source === "studio").map(p => p.id);
  const nominationIds = parsed.filter(p => p.source === "nomination").map(p => p.id);
  const [studio, nominations, awards] = await Promise.all([
    studioIds.length ? prisma.studioClip.findMany({ where: { id: { in: studioIds }, status: "approved" }, select: STUDIO_SELECT }) : [],
    nominationIds.length ? prisma.clipNomination.findMany({ where: { id: { in: nominationIds } }, select: NOMINATION_SELECT }) : [],
    awardsFor(nominationIds),
  ]);
  const out = new Map<string, BoardClip>();
  for (const c of studio) { const card = studioCard(c); out.set(card.ref, card); }
  for (const n of nominations) { const card = nominationCard(n, awards.get(n.id) ?? null); out.set(card.ref, card); }
  return out;
}

/** Beiträge je Clip (veröffentlicht, nicht ausgeblendet) */
export async function clipPostCounts(refs: string[]): Promise<Map<string, number>> {
  if (refs.length === 0) return new Map();
  const rows = await prisma.jobReport.groupBy({
    by: ["clipRef"], where: { clipRef: { in: refs }, isDraft: false, hiddenByAdminAt: null }, _count: { _all: true },
  });
  return new Map(rows.map(r => [r.clipRef ?? "", r._count._all]));
}

/** Hängt an Board-Beiträge mit clipRef die Clip-Karte an (`clip: null`, wenn der Clip nicht mehr da ist) */
export async function withClipCards<T extends { clipRef?: string | null }>(entries: T[]): Promise<(T & { clip: BoardClip | null })[]> {
  const cards = await loadClipCards(entries.map(e => e.clipRef));
  return entries.map(e => ({ ...e, clip: e.clipRef ? cards.get(e.clipRef) ?? null : null }));
}

type FeedAuthor = { id: string; username: string | null; name: string | null; image: string | null; rankPoints: number };
export type ClipFeedEntry = {
  kind: "clip"; id: string; publishedAt: Date; clip: BoardClip; postCount: number; author: FeedAuthor; votedByMe: false;
  /** Clip des Monats mit mehreren Siegern: die weiteren Sieger (ein Eintrag je Abstimmung) */
  moreClips?: BoardClip[];
};

const anonymous = (name: string | null): FeedAuthor => ({ id: "", username: null, name, image: null, rankPoints: 0 });

/**
 * Clips als Feed-Einträge: freigegebene Studio-Clips (Zeitpunkt = Einreichung) und je Abstimmung zum Clip des
 * Monats ein Eintrag mit allen Siegern (Zeitpunkt = Ende der Abstimmung). Clip des Jahres: kein eigener Eintrag. Gleiche Zeitfilter wie die übrigen Quellen des Feeds.
 */
export async function loadFeedClips(opts: { take: number; before?: Date | null; since?: Date | null; authorId?: string | null }): Promise<ClipFeedEntry[]> {
  const range = (field: string) => ({
    ...(opts.before ? { [field]: { lt: opts.before } } : {}),
    ...(opts.since ? { [field]: { gte: opts.since } } : {}),
  });
  const [studio, monthly] = await Promise.all([
    prisma.studioClip.findMany({
      where: { status: "approved", ...(opts.authorId ? { userId: opts.authorId } : {}), ...range("createdAt") },
      orderBy: { createdAt: "desc" }, take: opts.take, select: STUDIO_SELECT,
    }),
    // Nur Clip des Monats: der Clip des Jahres stand schon als Clip des Monats im Feed und bekommt keinen weiteren Eintrag
    prisma.monthlyClipContest.findMany({
      where: { status: "finished", ...range("votingEndsAt") }, orderBy: { votingEndsAt: "desc" }, take: opts.take,
      select: { month: true, year: true, votingEndsAt: true, winnerNominationIds: true },
    }),
  ]);
  const winnerIds = [...new Set(monthly.flatMap(c => c.winnerNominationIds))];
  const nominations = winnerIds.length
    ? await prisma.clipNomination.findMany({ where: { id: { in: winnerIds }, ...(opts.authorId ? { submittedByUserId: opts.authorId } : {}) }, select: NOMINATION_SELECT })
    : [];
  const byId = new Map(nominations.map(n => [n.id, n]));

  // Ein Eintrag je Abstimmung, auch bei mehreren Siegern (die übrigen stehen in moreClips)
  const seen = new Set<string>();
  const monthEntries = monthly.flatMap(c => {
    const award = `Clip des Monats ${MONTH_NAMES[c.month - 1]} ${c.year}`;
    const winners = c.winnerNominationIds
      .map(id => byId.get(id))
      .filter((n): n is NonNullable<typeof n> => !!n && !seen.has(n.id));
    if (winners.length === 0) return [];
    winners.forEach(n => seen.add(n.id));
    const [main, ...rest] = winners;
    const card = nominationCard(main, award);
    return [{
      kind: "clip" as const, id: card.ref, publishedAt: c.votingEndsAt, clip: card, moreClips: rest.map(n => nominationCard(n, award)),
      author: main.submittedBy ?? anonymous(card.by), votedByMe: false as const,
    }];
  });

  const entries: Omit<ClipFeedEntry, "postCount">[] = [
    ...studio.map(c => ({ kind: "clip" as const, id: clipRefOf("studio", c.id), publishedAt: c.createdAt, clip: studioCard(c), author: c.user, votedByMe: false as const })),
    ...monthEntries,
  ];
  const counts = await clipPostCounts(entries.map(e => e.id));
  return entries.map(e => ({ ...e, postCount: counts.get(e.id) ?? 0 }));
}

/** Läuft gerade die Abstimmung zum Clip des Monats oder des Jahres? (Hinweis oben im Feed) */
export async function runningClipVote(): Promise<{ label: string; href: string; endsAt: Date } | null> {
  const [monthly, yearly] = await Promise.all([
    prisma.monthlyClipContest.findFirst({ where: { status: "voting" }, orderBy: { votingEndsAt: "asc" }, select: { month: true, year: true, votingEndsAt: true } }),
    prisma.yearlyClipContest.findFirst({ where: { status: "voting" }, orderBy: { votingEndsAt: "asc" }, select: { year: true, votingEndsAt: true } }),
  ]);
  if (yearly) return { label: `Clip des Jahres ${yearly.year}`, href: "/clip-des-jahres", endsAt: yearly.votingEndsAt };
  if (monthly) return { label: `Clip des Monats ${MONTH_NAMES[monthly.month - 1]}`, href: "/clip-des-monats", endsAt: monthly.votingEndsAt };
  return null;
}
