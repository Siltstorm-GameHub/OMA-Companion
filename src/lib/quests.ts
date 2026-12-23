import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { dispatchNotification } from "./notify-dispatch";
import { isMinigameEnabled } from "./minigames-config";
import type { QuestType } from "./quests-meta";
import {
  berlinDay, CONDITIONAL_TYPES, ONCE_A_DAY, pickForSlot, pickWeek, questWeek, SURPRISE_SLOT, WEEK_BONUS_COINS, WEEK_BONUS_NEEDED,
  WEEK_QUEST_REWARD, WEEK_TEMPLATES, WEEKLY_QUESTS_START, weekQuestId, type QuestWeek, type WeekTemplate,
} from "./quest-week";
import { getBerlinDateParts } from "./time";

export type { QuestType } from "./quests-meta";
export { QUEST_TYPE_META } from "./quests-meta";

/** Quests, die zu einem Zeitpunkt laufen: die der Woche — und alte Monatsquests bis zum Monatsende. */
export function activeQuestWhere(at: Date = new Date()): Prisma.QuestWhereInput {
  const { month, year } = getBerlinDateParts(at);
  return { OR: [{ weekStart: questWeek(at).key }, { weekStart: null, month, year }] };
}

// ── Woche anlegen ─────────────────────────────────────────────────────────────

/** Welche Aufgaben sind diese Woche schaffbar? Alles ohne Bedingung immer, der Rest nur mit passendem Anlass. */
async function availableTypes(week: QuestWeek, now: Date): Promise<Set<string>> {
  const from = now > week.startsAt ? now : week.startsAt;
  const visible = { hidden: false, OR: [{ seriesId: null }, { series: { hidden: false } }] };
  const eventInWeek = { ...visible, status: { notIn: ["finished", "cancelled", "archived"] }, startAt: { gte: from, lt: week.endsAt } };
  const [events, polls, dailyPolls, proposals, ideas, reports, clip, news, duels, predictions] = await Promise.all([
    prisma.event.findMany({ where: eventInWeek, select: { seriesId: true, game: true, teamMode: true, type: true } }),
    prisma.eventPoll.count({ where: { startAt: { lt: week.endsAt }, endAt: { gt: from }, event: { hidden: false } } }),
    prisma.dailyPoll.count({ where: { startDate: { gte: new Date(from.getTime() - 7 * 86_400_000), lte: from } } }),
    prisma.eventProposal.count({ where: { status: "OPEN", hiddenByAdminAt: null } }),
    prisma.communityIdea.count({ where: { status: "OPEN", lifecycle: "OPEN", hiddenByAdminAt: null } }),
    prisma.jobReport.count({ where: { isDraft: false, hiddenByAdminAt: null, publishedAt: { gte: new Date(from.getTime() - 14 * 86_400_000) } } }),
    prisma.monthlyClipContest.count({ where: { status: "voting", votingEndsAt: { gt: new Date(from.getTime() + 2 * 86_400_000) } } }),
    prisma.newsIssue.count({ where: { hidden: false, publishedAt: { gte: new Date(from.getTime() - 14 * 86_400_000) } } }),
    // Blocks gegen andere: nur, wenn das zuletzt wirklich gespielt wurde
    prisma.blocksMatch.count({ where: { endedAt: { gte: new Date(from.getTime() - 30 * 86_400_000) } } }),
    isMinigameEnabled("prediction").catch(() => false),
  ]);
  const ok: Record<(typeof CONDITIONAL_TYPES)[number], boolean> = {
    EVENT_ATTEND: events.length > 0,
    EVENT_SERIES: events.some(e => e.seriesId),
    EVENT_NEW_GAME: new Set(events.map(e => e.game).filter(Boolean)).size >= 2,
    EVENT_TEAM: events.some(e => e.teamMode),
    PREDICTION_MADE: predictions && events.some(e => e.type === "tournament"),
    POLL_VOTE: polls > 0,
    DAILY_POLL_VOTE: dailyPolls >= 4,
    PROPOSAL_SUPPORT: proposals + ideas >= 3,
    COMMUNITY_JOB_VOTE: reports >= 3,
    CLIP_VOTE: clip > 0,
    NEWS_WATCHED: news > 0,
    BLOCKS_DUEL: duels > 0,
  };
  return new Set(WEEK_TEMPLATES.map(t => t.type).filter(t => (ok as Record<string, boolean>)[t] ?? true));
}

const weekQuestRow = (week: QuestWeek, slot: number, t: WeekTemplate): Prisma.QuestCreateManyInput => {
  const { month, year } = getBerlinDateParts(week.startsAt);
  const surprise = slot === SURPRISE_SLOT;
  return {
    id: weekQuestId(week.key, slot), title: t.title, description: t.title, type: t.type, target: t.target,
    reward: surprise ? WEEK_QUEST_REWARD * 2 : WEEK_QUEST_REWARD, surprise, month, year, weekStart: week.key,
  };
};

/**
 * Wer eine einmalige Aufgabe vor dem Auslosen schon erledigt hat (Clip gewählt, Rewind angesehen, für ein
 * Event dieser Woche getippt oder abgestimmt), könnte sie nicht mehr schaffen — deshalb gleich gutschreiben.
 */
async function creditAlreadyDone(type: string, week: QuestWeek, now: Date): Promise<void> {
  let userIds: string[] = [];
  if (type === "CLIP_VOTE") {
    userIds = (await prisma.clipContestVote.findMany({ where: { contest: { status: "voting" } }, select: { userId: true } })).map(v => v.userId);
  } else if (type === "NEWS_WATCHED") {
    const issue = await prisma.newsIssue.findFirst({ where: { hidden: false }, orderBy: [{ year: "desc" }, { month: "desc" }], select: { id: true } });
    if (issue) userIds = (await prisma.newsIssueView.findMany({ where: { issueId: issue.id, completedAt: { not: null } }, select: { userId: true } })).map(v => v.userId);
  } else if (type === "PREDICTION_MADE") {
    const events = await prisma.event.findMany({ where: { type: "tournament", hidden: false, startAt: { gte: now, lt: week.endsAt } }, select: { id: true } });
    userIds = (await prisma.eventWinnerPrediction.findMany({ where: { eventId: { in: events.map(e => e.id) } }, select: { userId: true } })).map(v => v.userId);
  } else if (type === "POLL_VOTE") {
    userIds = (await prisma.eventPollVote.findMany({ where: { isManual: false, poll: { startAt: { lte: now }, endAt: { gt: now } } }, select: { voterId: true } })).map(v => v.voterId);
  }
  for (const id of new Set(userIds)) await updateQuestProgress(id, type as QuestType, 1, now).catch(() => {});
}

let ensuredWeek: string | null = null;

/** Legt die Quests der laufenden Woche an, falls sie noch fehlen. Mehrfach und parallel aufrufbar. */
export async function ensureWeekQuests(now: Date = new Date()): Promise<void> {
  const week = questWeek(now);
  if (week.key < WEEKLY_QUESTS_START || ensuredWeek === week.key) return;
  if (await prisma.quest.findFirst({ where: { weekStart: week.key }, select: { id: true } })) {
    ensuredWeek = week.key;
    return;
  }
  const lastWeek = questWeek(new Date(week.startsAt.getTime() - 86_400_000)).key;
  const [available, recent] = await Promise.all([
    availableTypes(week, now),
    prisma.quest.findMany({ where: { weekStart: lastWeek }, select: { type: true } }),
  ]);
  const picked = pickWeek(available, recent.map(q => q.type));
  // Feste ids + ein einziger INSERT: Von parallelen Aufrufen gewinnt genau einer mit der ganzen Woche.
  const { count } = await prisma.quest.createMany({ data: picked.map((t, slot) => weekQuestRow(week, slot, t)), skipDuplicates: true });
  ensuredWeek = week.key;
  if (count === picked.length) {
    for (const t of picked) await creditAlreadyDone(t.type, week, now);
  }
}

/**
 * Team: Wochenquests neu auslosen. Nur Quests, die noch niemand geschafft hat — wer schon Münzen bekommen
 * hat, behält seine Quest, und niemand kann für denselben Platz zweimal kassieren.
 */
export async function rerollOpenWeekQuests(now: Date = new Date()): Promise<{ replaced: number; kept: number }> {
  await ensureWeekQuests(now);
  const week = questWeek(now);
  const quests = await prisma.quest.findMany({
    where: { weekStart: week.key },
    select: { id: true, type: true, _count: { select: { progress: { where: { completed: true } } } } },
  });
  const available = await availableTypes(week, now);
  const current = new Map(quests.map(q => [q.id, q.type]));
  const oldTypes = quests.map(q => q.type);
  let replaced = 0;
  for (const q of quests) {
    if (q._count.progress > 0) continue;
    const slot = Number(q.id.split("-").pop()) - 1;
    const others = [...current].filter(([id]) => id !== q.id).map(([, type]) => type);
    const t = pickForSlot(slot, available, others, oldTypes);
    if (!t || t.type === q.type) continue;
    const swapped = await prisma.$transaction(async tx => {
      const del = await tx.quest.deleteMany({ where: { id: q.id, progress: { none: { completed: true } } } });
      if (del.count === 0) return false;
      await tx.quest.create({ data: weekQuestRow(week, slot, t) });
      return true;
    });
    if (!swapped) continue;
    current.set(q.id, t.type);
    replaced++;
    await creditAlreadyDone(t.type, week, now);
  }
  return { replaced, kept: quests.length - replaced };
}

/** Montagmorgens (Cron): neue Wochenquests melden — je Woche einmal. Die Überraschung bleibt geheim. */
export async function announceWeekQuests(now: Date = new Date()): Promise<boolean> {
  const week = questWeek(now);
  const quests = await prisma.quest.findMany({ where: { weekStart: week.key }, orderBy: { id: "asc" }, select: { title: true, surprise: true } });
  if (quests.length === 0 || !(await claimOnce("quest_week_announced", week.key))) return false;
  const users = await prisma.user.findMany({ where: { deletedAt: null, leftServerAt: null }, select: { id: true } });
  await dispatchNotification("quest_week_new", {
    users: users.map(u => u.id),
    placeholders: {
      "{questTitles}": quests.map(q => `• ${q.surprise ? "Überraschung (ab Mittwoch sichtbar, doppelte Münzen)" : q.title}`).join("\n"),
      "{needed}": String(WEEK_BONUS_NEEDED), "{bonus}": String(WEEK_BONUS_COINS),
    },
  });
  return true;
}

/** true nur beim ersten Aufruf mit diesem Wert (Merker in BotConfig) */
async function claimOnce(key: string, value: string): Promise<boolean> {
  await prisma.botConfig.createMany({ data: [{ key, value: "" }], skipDuplicates: true });
  const { count } = await prisma.botConfig.updateMany({ where: { key, value: { not: value } }, data: { value } });
  return count === 1;
}

// ── Fortschritt ───────────────────────────────────────────────────────────────

/**
 * Fortschritt eines Mitglieds für alle laufenden Quests einer Art.
 * `at` = wann es passiert ist: Ein Event vom Sonntag, das erst am Montag abgeschlossen wird, zählt für
 * die Woche, in der es stattfand. Alles atomar — gleichzeitige Aufrufe verlieren nichts und zahlen nie doppelt.
 */
export async function updateQuestProgress(userId: string, type: QuestType, increment: number, at: Date = new Date()): Promise<void> {
  if (increment <= 0) return;
  await ensureWeekQuests();
  const quests = await prisma.quest.findMany({ where: { type, ...activeQuestWhere(at) } });
  for (const quest of quests) {
    const key = { userId, questId: quest.id };
    await prisma.userQuestProgress.createMany({ data: [key], skipDuplicates: true });
    // Alte Monatsquests zählten Tagesaktionen einzeln — bei ihnen gilt die Tagesgrenze nicht
    const day = quest.weekStart && ONCE_A_DAY.has(type) ? berlinDay(at) : null;
    const counted = await prisma.userQuestProgress.updateMany({
      where: { ...key, completed: false, ...(day && { OR: [{ lastDay: null }, { lastDay: { not: day } }] }) },
      data: { current: { increment }, ...(day && { lastDay: day }) },
    });
    if (counted.count === 0) continue;

    // Quest-Belohnung = Münzen (user.points), KEINE rankPoints
    const paid = await prisma.$transaction(async tx => {
      const done = await tx.userQuestProgress.updateMany({
        where: { ...key, completed: false, current: { gte: quest.target } },
        data: { current: quest.target, completed: true, completedAt: new Date(), rewarded: true },
      });
      if (done.count === 0) return false;
      await tx.user.update({ where: { id: userId }, data: { points: { increment: quest.reward } } });
      await tx.pointTransaction.create({ data: { userId, amount: quest.reward, reason: `🎯 Quest: ${quest.title}` } });
      return true;
    });
    if (!paid) continue;
    dispatchNotification("quest_completed", {
      users: [userId],
      placeholders: { "{questTitle}": quest.title, "{reward}": String(quest.reward) },
    }).catch(() => {});
    if (quest.weekStart) await payWeekBonus(userId, quest.weekStart);
  }
}

/** Wochenbonus, sobald drei Quests der Woche geschafft sind (Primärschlüssel verhindert doppelte Auszahlung). */
async function payWeekBonus(userId: string, weekStart: string): Promise<void> {
  const done = await prisma.userQuestProgress.count({ where: { userId, completed: true, quest: { weekStart } } });
  if (done < WEEK_BONUS_NEEDED) return;
  const paid = await prisma.$transaction(async tx => {
    const { count } = await tx.questWeekBonus.createMany({ data: [{ userId, weekStart, coins: WEEK_BONUS_COINS }], skipDuplicates: true });
    if (count === 0) return false;
    await tx.user.update({ where: { id: userId }, data: { points: { increment: WEEK_BONUS_COINS } } });
    await tx.pointTransaction.create({ data: { userId, amount: WEEK_BONUS_COINS, reason: "🎯 Quest-Wochenbonus" } });
    return true;
  });
  if (paid) {
    dispatchNotification("quest_week_bonus", { users: [userId], placeholders: { "{bonus}": String(WEEK_BONUS_COINS) } }).catch(() => {});
  }
}

/** Event abgeschlossen: Quests aller, die dabei waren — gezählt für die Woche, in der das Event stattfand. */
export async function creditEventQuests(eventId: string, userIds: string[]): Promise<void> {
  if (userIds.length === 0) return;
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { startAt: true, game: true, seriesId: true } });
  if (!event) return;
  const now = new Date();
  // Zeitraum-Events und späte Abschlüsse (über 14 Tage her) zählen für jetzt statt für eine längst vergangene Woche
  const at = event.startAt < now && now.getTime() - event.startAt.getTime() <= 14 * 86_400_000 ? event.startAt : now;
  const [veterans, players] = await Promise.all([
    event.game
      ? prisma.eventRegistration.findMany({
          where: { userId: { in: userIds }, eventId: { not: eventId }, role: "player", event: { game: event.game, completedAt: { not: null }, startAt: { lt: event.startAt } } },
          select: { userId: true }, distinct: ["userId"],
        })
      : Promise.resolve([]),
    prisma.eventRegistration.findMany({ where: { eventId, userId: { in: userIds }, role: "player" }, select: { userId: true, teamEntryId: true } }),
  ]);
  const knows = new Set(veterans.map(v => v.userId));
  const played = new Set(players.map(v => v.userId));
  const inTeam = new Set(players.filter(v => v.teamEntryId).map(v => v.userId));
  for (const userId of userIds) {
    try {
      await updateQuestProgress(userId, "EVENT_ATTEND", 1, at);
      if (event.seriesId) await updateQuestProgress(userId, "EVENT_SERIES", 1, at);
      if (event.game && played.has(userId) && !knows.has(userId)) await updateQuestProgress(userId, "EVENT_NEW_GAME", 1, at);
      if (inTeam.has(userId)) await updateQuestProgress(userId, "EVENT_TEAM", 1, at);
    } catch (err) {
      console.error("[quests] Event-Quests", userId, err);
    }
  }
}
