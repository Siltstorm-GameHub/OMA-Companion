import { prisma } from "@/lib/prisma";
import { updateQuestProgress } from "@/lib/quests";
import { awardPoints } from "@/lib/points";
import { getBerlinDateParts } from "@/lib/time";
import { collectGameNews, parseGamesJson } from "./games";
import { loadMonthData, loadPersonalMonth, previousMonth } from "./monthly-data";
import { withLooks } from "./looks";
import { activeGameNews, buildMonthlySlides, featuredUserIds } from "./monthly-slides";
import { newsLabel, newsSlug, type NewsIssueData } from "./types";

/**
 * „OMA Rewind“ — Monatsausgaben der Community-News: anlegen (Cron am 1.), laden, Belohnung fürs Ansehen.
 * Veröffentlicht wird automatisch — Admins können danach einzelne Folien oder die ganze Ausgabe ausblenden.
 */

/** So lange steht die neue Ausgabe groß auf der Übersicht. */
export const NEWS_HOME_DAYS = 14;

export type IssueRow = NonNullable<Awaited<ReturnType<typeof prisma.newsIssue.findFirst>>>;

/** Legt die Ausgabe für den Vormonat an (idempotent). Gibt die Ausgabe zurück und ob sie neu ist. */
export async function publishMonthlyIssue(now = new Date()): Promise<{ issue: IssueRow; created: boolean }> {
  const { year, month } = getBerlinDateParts(now);
  const target = previousMonth(year, month);
  const existing = await prisma.newsIssue.findUnique({ where: { year_month: target } });
  if (existing) return { issue: existing, created: false };
  const games = await collectGameNews(now).catch(err => { console.error("[news] Games-News", err); return []; });
  try {
    const issue = await prisma.newsIssue.create({ data: { ...target, publishedAt: now, gamesJson: JSON.stringify(games) } });
    return { issue, created: true };
  } catch {
    // Gleichzeitiger Lauf hat sie schon angelegt
    const again = await prisma.newsIssue.findUnique({ where: { year_month: target } });
    if (!again) throw new Error("Ausgabe konnte nicht angelegt werden");
    return { issue: again, created: false };
  }
}

export function getIssue(year: number, month: number, opts: { includeHidden?: boolean } = {}) {
  return prisma.newsIssue.findFirst({ where: { year, month, ...(opts.includeHidden ? {} : { hidden: false }) } });
}

export function listIssues(opts: { includeHidden?: boolean } = {}) {
  return prisma.newsIssue.findMany({
    where: opts.includeHidden ? {} : { hidden: false },
    orderBy: [{ year: "desc" }, { month: "desc" }],
    select: { id: true, year: true, month: true, publishedAt: true, hidden: true },
  });
}

export function latestIssue() {
  return prisma.newsIssue.findFirst({ where: { hidden: false }, orderBy: [{ year: "desc" }, { month: "desc" }] });
}

/** Im Januar (Ausgabe Dezember): Hinweis auf den Jahresrückblick. */
function yearReviewFor(issue: Pick<IssueRow, "year" | "month">): number | null {
  return issue.month === 12 ? issue.year : null;
}

/** Folien einer Ausgabe — für Mitglieder mit "Dein Monat", sonst die öffentliche Fassung. */
export async function buildIssue(issue: IssueRow, viewerId: string | null, opts: { audience?: "member" | "public"; withHidden?: boolean } = {}): Promise<NewsIssueData> {
  const audience = opts.audience ?? (viewerId ? "member" : "public");
  const [data, personal, number] = await Promise.all([
    loadMonthData(issue.year, issue.month),
    audience === "member" && viewerId ? loadPersonalMonth(viewerId, issue.year, issue.month).catch(() => null) : null,
    issueNumber(issue),
  ]);
  const slides = await withLooks(buildMonthlySlides(data, activeGameNews(parseGamesJson(issue.gamesJson), new Date()), {
    audience, personal, hiddenKeys: opts.withHidden ? [] : issue.hiddenSlides, yearReview: yearReviewFor(issue), issueNumber: number,
  }));
  return {
    slug: newsSlug(issue.year, issue.month), year: issue.year, month: issue.month,
    label: newsLabel(issue.year, issue.month), number, publishedAt: issue.publishedAt.toISOString(), slides,
  };
}

/** Fortlaufende Nummer ("Rewind #3"): Ausgaben bis einschließlich dieser, zurückgezogene mitgezählt. */
export function issueNumber(issue: Pick<IssueRow, "year" | "month">): Promise<number> {
  return prisma.newsIssue.count({
    where: { OR: [{ year: { lt: issue.year } }, { year: issue.year, month: { lte: issue.month } }] },
  });
}

export async function markIssueOpened(issueId: string, userId: string) {
  await prisma.newsIssueView.upsert({
    where: { issueId_userId: { issueId, userId } },
    create: { issueId, userId },
    update: {},
  });
}

/**
 * Bis zum Ende angesehen: einmal je Ausgabe NEWS_WATCH_COINS Münzen. Das bedingte Update auf
 * rewardedAt = null verhindert Doppelbuchungen bei gleichzeitigen Aufrufen.
 */
export async function completeIssue(issue: Pick<IssueRow, "id" | "year" | "month">, userId: string): Promise<{ rewarded: boolean }> {
  await prisma.newsIssueView.upsert({
    where: { issueId_userId: { issueId: issue.id, userId } },
    create: { issueId: issue.id, userId, completedAt: new Date() },
    update: { completedAt: new Date() },
  });
  const claim = await prisma.newsIssueView.updateMany({
    where: { issueId: issue.id, userId, rewardedAt: null },
    data: { rewardedAt: new Date() },
  });
  if (claim.count === 0) return { rewarded: false };
  await awardPoints(userId, "NEWS_WATCHED", `OMA Rewind ${newsLabel(issue.year, issue.month)} angesehen ⏪`);
  await updateQuestProgress(userId, "NEWS_WATCHED", 1).catch(() => {});
  return { rewarded: true };
}

export interface HomeNewsState {
  slug: string;
  label: string;
  /** "Rewind #3" */
  number: number;
  opened: boolean;
  rewarded: boolean;
  /** Kommt der Viewer in der Ausgabe vor? */
  featured: boolean;
  cover: string | null;
}

/** Kachel auf der Übersicht: die neueste Ausgabe in den ersten NEWS_HOME_DAYS Tagen. */
export async function loadHomeNews(userId: string | null, now = new Date()): Promise<HomeNewsState | null> {
  const issue = await latestIssue();
  if (!issue || now.getTime() - issue.publishedAt.getTime() > NEWS_HOME_DAYS * 86_400_000) return null;
  const [view, built] = await Promise.all([
    userId ? prisma.newsIssueView.findUnique({ where: { issueId_userId: { issueId: issue.id, userId } } }) : null,
    buildIssue(issue, null, { audience: "member" }),
  ]);
  return {
    slug: newsSlug(issue.year, issue.month), label: newsLabel(issue.year, issue.month), number: built.number,
    opened: !!view, rewarded: !!view?.rewardedAt,
    featured: !!userId && featuredUserIds(built.slides).has(userId),
    cover: built.slides[0]?.image ?? null,
  };
}
