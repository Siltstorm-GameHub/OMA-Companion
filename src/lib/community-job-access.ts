import { prisma } from "./prisma";
import { COMMUNITY_JOBS, CONTENT_AREAS, CONTENT_CREATOR_KEY, type CommunityJobDef } from "./community-jobs";

/**
 * Werkzeuge des Büros (Beiträge, Coaching): Jeder eingeloggte, nicht gelöschte User darf alles nutzen.
 * Gehalt, Ansehen und Tageslimit gibt es seit 2026-12 nicht mehr — vermerkt wird nur noch, wer zuletzt
 * beigetragen hat (Empfänger von Bild- und Werbe-Anfragen, Liste der Coaches).
 */

export type ContributionKind =
  | "report" | "contribution" | "asset" | "marketing_post" | "idea" | "guide" | "training";

/** Darf dieser User das Büro und seine Werkzeuge nutzen? (Gelöschte/anonymisierte Konten nicht.) */
export async function canWorkCommunityJobs(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { deletedAt: true } }).catch(() => null);
  return !!user && !user.deletedAt;
}

/** Vermerkt einen Beitrag. Fehler dürfen das eigentliche Veröffentlichen nie blockieren. */
export async function recordContribution(userId: string, jobKey: string, kind: ContributionKind, entityIds: string[]): Promise<void> {
  await prisma.communityJobContribution.create({ data: { userId, jobKey, kind, entityIds, counted: true } }).catch(() => {});
}

/**
 * Wer in einem Bereich zuletzt beigetragen hat — Empfänger für Bild-/Werbe-Anfragen,
 * Anzeige im Katalog.
 */
export async function getRecentJobContributors(jobKey: string, days = 30, kinds?: ContributionKind[]): Promise<string[]> {
  const since = new Date(Date.now() - days * 86_400_000);
  const rows = await prisma.communityJobContribution.findMany({
    where: { jobKey, createdAt: { gte: since }, ...(kinds ? { kind: { in: kinds } } : {}) },
    select: { userId: true }, distinct: ["userId"],
  });
  return rows.map(r => r.userId);
}

/**
 * Coaches, die man finden/bewerten/um Hilfe bitten kann: wer Spezialgebiete gesetzt
 * hat, gerade verfügbar ist oder in den letzten 60 Tagen als Coach beigetragen hat.
 */
export async function listKnownCoaches(): Promise<{ userId: string; username: string | null; availableUntil: string | null; specialties: string[] }[]> {
  const recent = await getRecentJobContributors("coach", 60);
  const now = new Date();
  const users = await prisma.user.findMany({
    where: {
      deletedAt: null,
      OR: [
        { id: { in: recent } },
        { coachSpecialties: { isEmpty: false } },
        { coachAvailableUntil: { gt: now } },
      ],
    },
    select: { id: true, username: true, name: true, coachAvailableUntil: true, coachSpecialties: true },
  });
  return users.map(u => ({
    userId: u.id,
    username: u.username ?? u.name,
    availableUntil: u.coachAvailableUntil && u.coachAvailableUntil > now ? u.coachAvailableUntil.toISOString() : null,
    specialties: u.coachSpecialties,
  }));
}

export interface CommunityJobCatalogEntry extends CommunityJobDef {
  /** Coaching: bekannte Coaches. Beiträge: wer in den letzten 30 Tagen etwas geteilt hat. */
  holders: { userId: string; username: string | null; availableUntil: string | null; specialties: string[] }[];
}

/** Bereiche des Büros mit den Leuten, die dort gerade aktiv sind. */
export async function getCommunityJobCatalog(): Promise<CommunityJobCatalogEntry[]> {
  return Promise.all(COMMUNITY_JOBS.map(async job => {
    if (job.key === "coach") return { ...job, holders: await listKnownCoaches() };
    const users = await prisma.user.findMany({
      where: { id: { in: await getRecentJobContributors(job.key) }, deletedAt: null }, select: { id: true, username: true, name: true },
    });
    return { ...job, holders: users.map(u => ({ userId: u.id, username: u.username ?? u.name, availableUntil: null, specialties: [] })) };
  }));
}

/** Liest und prüft den `jobKey`-Query-Parameter der Büro-Routen (offene Jobs: der Job kommt vom gewählten Tab). */
export function jobKeyFromRequest(req: Request): string | null {
  const jobKey = new URL(req.url).searchParams.get("jobKey");
  return jobKey && COMMUNITY_JOBS.some(j => j.key === jobKey) ? jobKey : null;
}

/**
 * Wie {@link jobKeyFromRequest}, aber für Werkzeuge/Empfehlungen je Inhaltstyp: Beim Content Creator
 * entscheidet zusätzlich `area` (journalist | fotograf | marketing_manager) — ohne `area` bleibt es beim Job.
 */
export function workKeyFromRequest(req: Request): string | null {
  const jobKey = jobKeyFromRequest(req);
  if (jobKey !== CONTENT_CREATOR_KEY) return jobKey;
  const area = new URL(req.url).searchParams.get("area");
  return area && CONTENT_AREAS.some(a => a.key === area) ? area : jobKey;
}
