// ============================================
// OMAgeddon — Feedback zur Testversion in der Datenbank
// ============================================
// Je Lauf höchstens eine Rückmeldung; wer nochmal sendet, ersetzt die alte. Lesen dürfen nur Admins.

import { prisma } from "@/lib/prisma";
import { FEEDBACK_PER_DAY, isEmptyDraft, TOPIC_IDS, type FeedbackDraft } from "./feedback-shared";
import type { Failure } from "./service";

export interface FeedbackInput extends FeedbackDraft { runId: string; wave: number; won: boolean; version: number }

const topics = (list: string[]) => TOPIC_IDS.filter((id) => list.includes(id));

export async function saveFeedback(userId: string, input: FeedbackInput): Promise<{ ok: true } | Failure> {
  if (isEmptyDraft(input)) return { error: "Tipp etwas an oder schreib ein paar Worte.", status: 400 };
  // Figur und Waffe kennt der Server; der Lauf muss der letzte dieses Mitglieds sein
  const run = await prisma.omageddonPlayer.findUnique({ where: { userId }, select: { runId: true, runHero: true, runWeapon: true, runDanger: true, runScenario: true } });
  if (!run || run.runId !== input.runId) return { error: "Dieser Lauf ist nicht mehr dein letzter. Gib deine Rückmeldung nach dem nächsten.", status: 409 };
  const today = await prisma.omageddonFeedback.count({ where: { userId, runId: { not: input.runId }, createdAt: { gt: new Date(Date.now() - 86_400_000) } } });
  if (today >= FEEDBACK_PER_DAY) return { error: "Für heute hast du uns schon viel geschrieben. Danke! Morgen geht es weiter.", status: 429 };
  const data = {
    likedTopics: topics(input.likedTopics), liked: input.liked.trim(), dislikedTopics: topics(input.dislikedTopics), disliked: input.disliked.trim(),
    ideas: input.ideas.trim(), hero: run.runHero ?? "", weapon: run.runWeapon ?? "", danger: run.runDanger, scenario: run.runScenario, wave: input.wave, won: input.won, version: input.version,
  };
  await prisma.omageddonFeedback.upsert({ where: { runId: input.runId }, create: { userId, runId: input.runId, ...data }, update: data });
  return { ok: true };
}

/** Die neuesten Rückmeldungen für die Auswertung (nur Admins) */
export async function listFeedback(limit: number) {
  const [total, rows] = await Promise.all([
    prisma.omageddonFeedback.count(),
    prisma.omageddonFeedback.findMany({ orderBy: { createdAt: "desc" }, take: limit, include: { user: { select: { username: true, name: true, image: true } } } }),
  ]);
  return { total, rows };
}
