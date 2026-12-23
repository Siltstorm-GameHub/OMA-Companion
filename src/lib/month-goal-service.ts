// Monatsziel der Community: anlegen, Stand berechnen, auszahlen, abstimmen. Regeln in lib/month-goal.ts.

import { prisma } from "./prisma";
import { cachedInMemory } from "./memory-cache";
import { dispatchNotification } from "./notify-dispatch";
import {
  CAMPFIRE_DAY_MAX, goalOptions, goalPercent, goalPitch, goalTarget, isMonthGoalType, MONTH_GOAL_META, MONTH_GOAL_STEPS, MONTH_GOALS_START,
  monthKey, monthName, monthRange, reachedSteps, shiftMonth, winningGoal, type MonthGoalType,
} from "./month-goal";

/** Beitrag je Mitglied in einem Monat (nur Beiträge über 0) */
export async function monthContributions(type: MonthGoalType, month: string): Promise<Map<string, number>> {
  const { start, end } = monthRange(month);
  const range = { gte: start, lt: end };
  const out = new Map<string, number>();
  const add = (userId: string | null, n: number) => { if (userId && n > 0) out.set(userId, (out.get(userId) ?? 0) + n); };

  switch (type) {
    case "FULL_HOUSE": {
      const events = await prisma.event.findMany({
        where: { completedAt: range },
        select: { completionData: true, registrations: { where: { role: "player" }, select: { userId: true } } },
      });
      for (const e of events) {
        // Wer dabei war, steht im Abschluss; ältere Abschlüsse ohne die Liste zählen die Angemeldeten
        let ids: string[] = e.registrations.map(r => r.userId);
        try {
          const credited = e.completionData ? JSON.parse(e.completionData).questCreditedIds : null;
          if (Array.isArray(credited)) ids = credited;
        } catch { /* Angemeldete nehmen */ }
        for (const id of new Set(ids)) add(id, 1);
      }
      break;
    }
    case "BLOCKS_LINES":
      for (const r of await prisma.blocksRun.groupBy({ by: ["userId"], where: { finishedAt: range }, _sum: { lines: true } })) add(r.userId, r._sum.lines ?? 0);
      break;
    case "CAMPFIRE": {
      const minutes = new Map<string, number>();
      for (const d of await prisma.voiceDay.findMany({ where: { date: { startsWith: `${month}-` } } })) {
        minutes.set(d.userId, (minutes.get(d.userId) ?? 0) + Math.min(CAMPFIRE_DAY_MAX, d.minutes));
      }
      for (const [id, min] of minutes) add(id, min / 60);
      break;
    }
    case "GAME_CHECK":
      for (const r of await prisma.gameReaction.groupBy({ by: ["userId"], where: { firstDecidedAt: range }, _count: { _all: true } })) add(r.userId, r._count._all);
      break;
    case "VOICE_OF_OMA": {
      const [daily, event] = await Promise.all([
        prisma.dailyPollVote.groupBy({ by: ["userId"], where: { createdAt: range }, _count: { _all: true } }),
        prisma.eventPollVote.groupBy({ by: ["voterId"], where: { createdAt: range, isManual: false }, _count: { _all: true } }),
      ]);
      for (const r of daily) add(r.userId, r._count._all);
      for (const r of event) add(r.voterId, r._count._all);
      break;
    }
    case "IDEAS": {
      const [ideas, proposals, ideaSupport, proposalSupport] = await Promise.all([
        prisma.communityIdea.findMany({ where: { createdAt: range, hiddenByAdminAt: null }, select: { authorId: true } }),
        prisma.eventProposal.findMany({ where: { createdAt: range, hiddenByAdminAt: null }, select: { authorId: true } }),
        prisma.ideaInterest.findMany({ where: { createdAt: range }, select: { ideaId: true, userId: true, idea: { select: { authorId: true } } }, distinct: ["ideaId", "userId"] }),
        prisma.eventProposalInterest.findMany({ where: { createdAt: range }, select: { userId: true, proposal: { select: { authorId: true } } } }),
      ]);
      for (const i of [...ideas, ...proposals]) add(i.authorId, 1);
      for (const s of ideaSupport) if (s.idea.authorId !== s.userId) add(s.userId, 1);
      for (const s of proposalSupport) if (s.proposal.authorId !== s.userId) add(s.userId, 1);
      break;
    }
    case "LUCKY_STREAK":
      for (const s of await prisma.dailySpin.findMany({ where: { date: { startsWith: `${month}-` }, prizeType: "points" }, select: { userId: true, prizeValue: true } })) {
        add(s.userId, Number(s.prizeValue) || 0);
      }
      break;
  }
  return out;
}

const sum = (m: Map<string, number>) => Math.floor([...m.values()].reduce((a, b) => a + b, 0) + 1e-9);

/** Ziel des Monats; legt es beim ersten Aufruf an (Gewinner der Abstimmung, sonst Jahresplan). */
export async function ensureMonthGoal(month: string) {
  if (month < MONTH_GOALS_START) return null;
  const existing = await prisma.monthGoal.findUnique({ where: { month } });
  if (existing) return existing;
  const [prev, votes] = await Promise.all([
    prisma.monthGoal.findUnique({ where: { month: shiftMonth(month, -1) }, select: { type: true } }),
    prisma.monthGoalVote.findMany({ where: { month }, select: { type: true } }),
  ]);
  const type = winningGoal(goalOptions(month, isMonthGoalType(prev?.type) ? prev.type : null), votes.map(v => v.type));
  const past = await Promise.all([1, 2, 3].map(async n => sum(await monthContributions(type, shiftMonth(month, -n)))));
  await prisma.monthGoal.createMany({ data: [{ month, type, target: goalTarget(type, past) }], skipDuplicates: true });
  return prisma.monthGoal.findUnique({ where: { month } });
}

async function loadStanding(month: string) {
  const goal = await ensureMonthGoal(month);
  if (!goal || !isMonthGoalType(goal.type)) return null;
  const by = await monthContributions(goal.type, month);
  const total = sum(by);
  return { month, type: goal.type, target: goal.target, total, percent: goalPercent(total, goal.target), by };
}

export interface MonthGoalView {
  month: string;
  type: MonthGoalType;
  target: number;
  total: number;
  percent: number;
  contributors: number;
  mine: number;
  /** Abstimmung über den nächsten Monat — sobald das Ziel geschafft ist */
  vote: { month: string; options: { type: MonthGoalType; votes: number }[]; mine: MonthGoalType | null } | null;
}

/** Stand für Übersicht und Quests-Seite (höchstens eine Minute alt). */
export async function getMonthGoalView(userId: string | null, now: Date = new Date()): Promise<MonthGoalView | null> {
  const month = monthKey(now);
  if (month < MONTH_GOALS_START) return null;
  const s = await cachedInMemory(`month-goal:${month}`, 60_000, () => loadStanding(month));
  if (!s) return null;
  let vote: MonthGoalView["vote"] = null;
  if (s.percent >= 100) {
    const next = shiftMonth(month, 1);
    const votes = await prisma.monthGoalVote.findMany({ where: { month: next }, select: { userId: true, type: true } });
    const mine = votes.find(v => v.userId === userId)?.type;
    vote = {
      month: next,
      options: goalOptions(next, s.type).map(type => ({ type, votes: votes.filter(v => v.type === type).length })),
      mine: isMonthGoalType(mine) ? mine : null,
    };
  }
  return {
    month, type: s.type, target: s.target, total: s.total, percent: s.percent, contributors: s.by.size,
    mine: Math.round((userId ? s.by.get(userId) ?? 0 : 0) * 10) / 10, vote,
  };
}

/** Stimme für das Ziel des nächsten Monats; eine Stimme je Mitglied, änderbar bis zum Monatsende. */
export async function voteMonthGoal(userId: string, type: unknown, now: Date = new Date()): Promise<{ ok: true } | { error: string }> {
  const view = await getMonthGoalView(userId, now);
  if (!view?.vote) return { error: "Die Abstimmung ist noch nicht offen" };
  if (!isMonthGoalType(type) || !view.vote.options.some(o => o.type === type)) return { error: "Dieses Ziel steht nicht zur Wahl" };
  const month = view.vote.month;
  await prisma.monthGoalVote.upsert({ where: { month_userId: { month, userId } }, create: { month, userId, type }, update: { type } });
  return { ok: true };
}

/**
 * Täglich (Cron): zahlt erreichte Stufen an alle aus, die mitgemacht haben. Wer erst nach einer Stufe
 * dazukommt, bekommt sie am nächsten Tag nach. Der Primärschlüssel verhindert doppelte Auszahlungen.
 */
export async function settleMonthGoal(month: string): Promise<{ percent: number; paid: number } | null> {
  const s = await loadStanding(month);
  if (!s) return null;
  const steps = reachedSteps(s.percent);
  if (steps.length === 0) return { percent: s.percent, paid: 0 };

  const meta = MONTH_GOAL_META[s.type];
  const [users, rewards] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: [...s.by.keys()] }, deletedAt: null }, select: { id: true } }),
    prisma.monthGoalReward.findMany({ where: { month }, select: { userId: true, step: true } }),
  ]);
  const has = new Set(rewards.map(r => `${r.userId}:${r.step}`));
  let paid = 0;
  for (const { id: userId } of users) {
    for (const step of steps) {
      if (has.has(`${userId}:${step.pct}`)) continue;
      const ok = await prisma.$transaction(async tx => {
        const { count } = await tx.monthGoalReward.createMany({ data: [{ month, userId, step: step.pct, coins: step.coins }], skipDuplicates: true });
        if (count === 0) return false;
        await tx.user.update({ where: { id: userId }, data: { points: { increment: step.coins } } });
        await tx.pointTransaction.create({ data: { userId, amount: step.coins, reason: `🤝 Monatsziel ${meta.title}: ${step.pct} %` } });
        return true;
      });
      if (ok) paid++;
    }
  }

  // Meldung nur für die höchste neue Stufe
  const top = steps[steps.length - 1].pct;
  const claimed = await prisma.monthGoal.updateMany({ where: { month, notifiedPct: { lt: top } }, data: { notifiedPct: top } });
  if (claimed.count === 1) {
    const voteOpen = top === 100 && month === monthKey(new Date());
    await dispatchNotification("month_goal_step", {
      users: users.map(u => u.id),
      placeholders: {
        "{goal}": meta.title, "{percent}": String(top),
        "{total}": s.total.toLocaleString("de-DE"), "{target}": s.target.toLocaleString("de-DE"), "{unit}": meta.unit,
        "{next}": voteOpen ? "Auf der Quests-Seite könnt ihr jetzt über das nächste Monatsziel abstimmen."
          : top === 100 ? "Danke an alle, die mitgemacht haben!"
          : `Bei ${MONTH_GOAL_STEPS.find(x => x.pct > top)!.pct} % gibt es die nächste Belohnung.`,
      },
    });
  }
  return { percent: s.percent, paid };
}

/** Am Monatsanfang (Cron): neues Ziel melden — je Monat einmal. */
export async function announceMonthGoal(month: string): Promise<boolean> {
  const goal = await ensureMonthGoal(month);
  if (!goal || !isMonthGoalType(goal.type)) return false;
  const key = "month_goal_announced";
  await prisma.botConfig.createMany({ data: [{ key, value: "" }], skipDuplicates: true });
  const { count } = await prisma.botConfig.updateMany({ where: { key, value: { not: month } }, data: { value: month } });
  if (count === 0) return false;
  const users = await prisma.user.findMany({ where: { deletedAt: null, leftServerAt: null }, select: { id: true } });
  await dispatchNotification("month_goal_new", {
    users: users.map(u => u.id),
    placeholders: { "{month}": monthName(month), "{goal}": MONTH_GOAL_META[goal.type].title, "{pitch}": goalPitch(goal.type, goal.target) },
  });
  return true;
}
