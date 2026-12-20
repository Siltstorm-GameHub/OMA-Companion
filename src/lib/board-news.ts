// "Neu im Community-Board" auf der Startseite: Stories-Leiste unter der Begrüßung und ein Hinweis in
// "Heute für dich". Neu = seit dem letzten Besuch im Board (User.boardSeenAt), höchstens 7 Tage zurück,
// ohne eigene Einträge. Reine Funktionen — getestet in board-news.test.ts; geladen in board-news-server.ts.

export type BoardStoryKind = "report" | "proposal" | "guide";

export interface BoardStory {
  id: string;
  kind: BoardStoryKind;
  href: string;
  title: string;
  authorId: string;
  authorName: string;
  authorImage: string | null;
  /** ISO-Zeitpunkt der Veröffentlichung */
  at: string;
  /** Warum der Eintrag dich besonders angeht: Vorschlag zu einem Lieblingsspiel, Beitrag zu einem Event von dir */
  reason: "favorite" | "event" | null;
  game?: string | null;
  eventTitle?: string | null;
}

export interface BoardNews {
  stories: BoardStory[];
  counts: Record<BoardStoryKind, number>;
}

/** Weiter zurück zählt nichts als "neu" — wer lange weg war, bekommt keinen Riesenstapel */
export const BOARD_NEWS_MAX_DAYS = 7;
/** Höchstens so viele Kreise in der Stories-Leiste */
export const BOARD_STORIES_MAX = 15;

export function boardNewsSince(seenAt: Date | null, now: Date): Date {
  const floor = now.getTime() - BOARD_NEWS_MAX_DAYS * 86_400_000;
  return new Date(Math.max(seenAt?.getTime() ?? 0, floor));
}

export function boardStoryHref(kind: BoardStoryKind, id: string): string {
  return kind === "report" ? `/community-board/report/${id}` : `/community-board#${kind}-${id}`;
}

const WORDS: Record<BoardStoryKind, [string, string]> = {
  report: ["Beitrag", "Beiträge"],
  proposal: ["Eventvorschlag", "Eventvorschläge"],
  guide: ["Anleitung", "Anleitungen"],
};

/** "3 Beiträge, 1 Eventvorschlag und 2 Anleitungen" */
export function boardCountsText(counts: Record<BoardStoryKind, number>): string {
  const parts = (Object.keys(WORDS) as BoardStoryKind[])
    .filter(k => counts[k] > 0)
    .map(k => `${counts[k]} ${counts[k] === 1 ? WORDS[k][0] : WORDS[k][1]}`);
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} und ${parts[parts.length - 1]}`;
}

export const boardNewsTotal = (news: BoardNews) => news.counts.report + news.counts.proposal + news.counts.guide;

/**
 * Hinweis für "Heute für dich": Persönliches zuerst (Vorschlag zu einem Lieblingsspiel, dann Beitrag zu einem
 * Event, bei dem du dabei warst), sonst die Zahl der neuen Einträge. Ohne Neues: null.
 */
export function boardNewsTask(news: BoardNews | null | undefined): { label: string; sub: string; href: string } | null {
  if (!news) return null;
  const total = boardNewsTotal(news);
  if (total === 0) return null;
  const personal = news.stories.find(s => s.reason === "favorite") ?? news.stories.find(s => s.reason === "event");
  const more = total - 1;
  const moreText = more > 0 ? ` · +${more} weitere neu` : "";
  if (personal?.reason === "favorite") {
    return {
      label: `Neuer Eventvorschlag zu ${personal.game}`, href: personal.href,
      sub: `${personal.title} · von ${personal.authorName}${moreText}`,
    };
  }
  if (personal?.reason === "event") {
    return {
      label: "Neuer Beitrag zu deinem Event", href: personal.href,
      sub: `${personal.authorName} über ${personal.eventTitle}${moreText}`,
    };
  }
  return { label: "Neu im Community-Board", href: "/community-board", sub: `${boardCountsText(news.counts)} seit deinem letzten Besuch` };
}
