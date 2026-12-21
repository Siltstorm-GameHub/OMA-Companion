// Lädt "Neu im Community-Board" für die Startseite (lib/board-news.ts). Nur Server.

import { prisma } from "./prisma";
import { parseFavoriteGames } from "./favorite-games";
import { gameNameKey } from "./games/slug";
import { BOARD_STORIES_MAX, boardNewsSince, boardStoryHref, type BoardNews, type BoardStory } from "./board-news";

const AUTHOR = { select: { id: true, username: true, name: true, image: true } } as const;
const nameOf = (u: { username: string | null; name: string | null }) => u.username ?? u.name ?? "Jemand";

export async function loadBoardNews(userId: string, now: Date): Promise<BoardNews | null> {
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { boardSeenAt: true, favoriteGamesJson: true } });
  if (!me) return null;
  const since = boardNewsSince(me.boardSeenAt, now);
  const others = { not: userId };

  const [reports, proposals, guides] = await Promise.all([
    prisma.jobReport.findMany({
      where: { hiddenByAdminAt: null, isDraft: false, publishedAt: { gt: since, lte: now }, authorId: others },
      orderBy: { publishedAt: "desc" }, take: 40,
      select: { id: true, title: true, publishedAt: true, eventId: true, event: { select: { title: true } }, author: AUTHOR },
    }),
    prisma.eventProposal.findMany({
      where: { hiddenByAdminAt: null, createdAt: { gt: since }, authorId: others },
      orderBy: { createdAt: "desc" }, take: 20,
      select: { id: true, title: true, game: true, createdAt: true, author: AUTHOR },
    }),
    prisma.coachGuide.findMany({
      where: { hiddenByAdminAt: null, createdAt: { gt: since }, authorId: others },
      orderBy: { createdAt: "desc" }, take: 20,
      select: { id: true, title: true, game: true, createdAt: true, author: AUTHOR },
    }),
  ]);

  const eventIds = [...new Set(reports.map(r => r.eventId).filter((id): id is string => !!id))];
  const myEvents = eventIds.length > 0
    ? new Set((await prisma.eventRegistration.findMany({ where: { userId, eventId: { in: eventIds } }, select: { eventId: true } })).map(r => r.eventId))
    : new Set<string>();
  const favorites = new Set(parseFavoriteGames(me.favoriteGamesJson).map(g => gameNameKey(g.name)).filter(Boolean));

  const stories: BoardStory[] = [
    ...reports.map(r => ({
      id: r.id, kind: "report" as const, href: boardStoryHref("report", r.id),
      title: r.title || (r.event ? `Beitrag zu ${r.event.title}` : "Neuer Beitrag"),
      authorId: r.author.id, authorName: nameOf(r.author), authorImage: r.author.image, at: r.publishedAt.toISOString(),
      reason: r.eventId && myEvents.has(r.eventId) ? "event" as const : null, eventTitle: r.event?.title ?? null,
    })),
    ...proposals.map(p => ({
      id: p.id, kind: "proposal" as const, href: boardStoryHref("proposal", p.id), title: p.title,
      authorId: p.author.id, authorName: nameOf(p.author), authorImage: p.author.image, at: p.createdAt.toISOString(),
      reason: p.game && favorites.has(gameNameKey(p.game)) ? "favorite" as const : null, game: p.game,
    })),
    ...guides.map(g => ({
      id: g.id, kind: "guide" as const, href: boardStoryHref("guide", g.id), title: g.title,
      authorId: g.author.id, authorName: nameOf(g.author), authorImage: g.author.image, at: g.createdAt.toISOString(),
      reason: null, game: g.game,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return {
    // Persönliches bleibt in der Liste, auch wenn es älter als die ersten 15 ist
    stories: [...stories.filter(s => s.reason), ...stories.filter(s => !s.reason)]
      .slice(0, BOARD_STORIES_MAX).sort((a, b) => b.at.localeCompare(a.at)),
    counts: { report: reports.length, proposal: proposals.length, guide: guides.length },
  };
}

/** Board geöffnet: ab jetzt ist alles bisherige "gesehen" */
export async function markBoardSeen(userId: string, now = new Date()): Promise<void> {
  await prisma.user.update({ where: { id: userId }, data: { boardSeenAt: now } });
}
