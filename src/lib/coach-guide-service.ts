import { prisma } from "./prisma";
import { canWorkCommunityJobs, recordContribution } from "./community-job-access";
import { onCommunityJobVoteCast } from "./community-job-vote-incentives";

/**
 * Coach-Anleitungen: kurze Einsteiger-Guides (z.B. "Erste Schritte in R6 Siege"), die im
 * Community-Board erscheinen und wie Beiträge per Daumen-hoch bewertet werden.
 */

const JOB_KEY = "coach";
export const GUIDE_TITLE_MAX = 120;
export const GUIDE_BODY_MAX = 6000;
const GUIDE_GAME_MAX = 40;

/** Offene Jobs: jeder (nicht gelöschte) User darf diesen Job ausüben. */
async function requireActiveCoach(userId: string): Promise<boolean> {
  return canWorkCommunityJobs(userId);
}

export type CreateGuideResult = { ok: true; guideId: string } | { error: string };
export type MutationResult = { ok: true } | { error: string };
export type VoteResult = { ok: true } | { error: string };

function validate(data: { title: string; bodyMarkdown: string; game?: string | null }): string | null {
  if (!data.title.trim() || !data.bodyMarkdown.trim()) return "Titel und Text erforderlich";
  if (data.title.trim().length > GUIDE_TITLE_MAX) return `Titel ist zu lang (max. ${GUIDE_TITLE_MAX} Zeichen)`;
  if (data.bodyMarkdown.length > GUIDE_BODY_MAX) return `Text ist zu lang (max. ${GUIDE_BODY_MAX} Zeichen)`;
  if (data.game && data.game.trim().length > GUIDE_GAME_MAX) return `Spielname ist zu lang (max. ${GUIDE_GAME_MAX} Zeichen)`;
  return null;
}

export async function createGuide(
  authorId: string, data: { title: string; bodyMarkdown: string; game?: string },
): Promise<CreateGuideResult> {
  if (!(await requireActiveCoach(authorId))) return { error: "Das ist für dein Konto nicht verfügbar" };
  const invalid = validate(data);
  if (invalid) return { error: invalid };

  const guide = await prisma.coachGuide.create({
    data: { authorId, title: data.title.trim(), bodyMarkdown: data.bodyMarkdown, game: data.game?.trim() || null },
  });
  await recordContribution(authorId, JOB_KEY, "guide", [guide.id]);
  return { ok: true, guideId: guide.id };
}

/** Autor ODER Admin darf bearbeiten. */
export async function updateGuide(
  authorId: string, guideId: string, data: { title: string; bodyMarkdown: string; game?: string | null },
  opts: { isAdmin?: boolean } = {},
): Promise<MutationResult> {
  const guide = await prisma.coachGuide.findUnique({ where: { id: guideId } });
  if (!guide) return { error: "Anleitung nicht gefunden" };
  if (guide.authorId !== authorId && !opts.isAdmin) return { error: "Keine Berechtigung, diese Anleitung zu bearbeiten" };
  const invalid = validate(data);
  if (invalid) return { error: invalid };

  await prisma.coachGuide.update({
    where: { id: guideId },
    data: { title: data.title.trim(), bodyMarkdown: data.bodyMarkdown, game: data.game?.trim() || null },
  });
  return { ok: true };
}

export async function deleteGuide(authorId: string, guideId: string, opts: { isAdmin?: boolean } = {}): Promise<MutationResult> {
  const guide = await prisma.coachGuide.findUnique({ where: { id: guideId } });
  if (!guide) return { error: "Anleitung nicht gefunden" };
  if (guide.authorId !== authorId && !opts.isAdmin) return { error: "Keine Berechtigung, diese Anleitung zu löschen" };

  await prisma.coachGuide.delete({ where: { id: guideId } });
  return { ok: true };
}

export async function voteGuide(voterId: string, guideId: string): Promise<VoteResult> {
  const guide = await prisma.coachGuide.findUnique({ where: { id: guideId } });
  if (!guide || guide.hiddenByAdminAt) return { error: "Anleitung nicht gefunden" };
  if (guide.authorId === voterId) return { error: "Du kannst deine eigene Anleitung nicht bewerten" };

  const existing = await prisma.coachGuideVote.findUnique({ where: { guideId_voterId: { guideId, voterId } } }).catch(() => null);
  if (existing) return { error: "Du hast diese Anleitung bereits bewertet" };

  await prisma.coachGuideVote.create({ data: { guideId, voterId } });
  onCommunityJobVoteCast(voterId).catch(() => {});
  return { ok: true };
}

export async function unvoteGuide(voterId: string, guideId: string): Promise<VoteResult> {
  await prisma.coachGuideVote.deleteMany({ where: { guideId, voterId } });
  return { ok: true };
}
