import { unstable_cache } from "next/cache";
import { prisma } from "./prisma";
import { allocatePool } from "./donation-pool";
import { getBerlinDateParts } from "./time";
import type { SupportGlobal } from "@/components/shell/Sidebar";

/**
 * Spendenpool für die Support-Karte in der Seitenleiste: worauf das Guthaben gerade hinarbeitet
 * (erst die laufenden Kosten, dann die Ziele der Reihe nach — lib/donation-pool.ts). Für alle gleich,
 * 10 min gecacht. Beträge werden nicht gezeigt, nur der Fortschritt in Prozent.
 * Dazu für die Rotation der Karte: wie viele diesen Monat gespendet haben (nur die Zahl, keine Namen/Beträge) und
 * was zuletzt auf der Roadmap umgesetzt wurde (letzte 30 Tage).
 */
export const getSupportProgress = unstable_cache(
  async (): Promise<SupportGlobal> => {
    const now = new Date();
    const since = new Date(now.getTime() - 30 * 86_400_000);
    const [donations, expenses, ideas, fixedCosts, monthDonors, doneItem, doneIdea] = await Promise.all([
      prisma.donation.aggregate({ _sum: { amount: true } }),
      prisma.poolExpense.aggregate({ _sum: { amount: true } }),
      prisma.poolIdea.findMany({ orderBy: { createdAt: "asc" } }),
      prisma.poolFixedCost.findMany({ where: { active: true }, orderBy: { nextDueAt: "asc" } }),
      prisma.donation.groupBy({ by: ["userId"], where: { month: getBerlinDateParts(now).month, year: getBerlinDateParts(now).year } }),
      prisma.roadmapItem.findFirst({ where: { status: "DONE", doneAt: { gte: since } }, orderBy: { doneAt: "desc" }, select: { id: true, title: true, doneAt: true } }),
      prisma.communityIdea.findFirst({
        where: { lifecycle: "DONE", hiddenByAdminAt: null, lifecycleAt: { gte: since } },
        orderBy: { lifecycleAt: "desc" }, select: { id: true, title: true, lifecycleAt: true },
      }),
    ]);
    const pool = allocatePool((donations._sum.amount ?? 0) - (expenses._sum.amount ?? 0), fixedCosts, ideas, now);
    const next = pool.next;
    const progress = next.kind === "none" || next.target <= 0 ? null : {
      label: next.kind === "fixed" ? "Laufende Kosten" : next.goal.title,
      percent: Math.max(0, Math.min(100, Math.round((next.covered / next.target) * 100))),
    };
    const itemAt = doneItem?.doneAt?.getTime() ?? 0;
    const ideaAt = doneIdea?.lifecycleAt?.getTime() ?? 0;
    const latestDone = itemAt === 0 && ideaAt === 0 ? null
      : itemAt >= ideaAt
        ? { title: doneItem!.title, href: `/community-board/roadmap#item-${doneItem!.id}` }
        : { title: doneIdea!.title, href: `/community-board/idea/${doneIdea!.id}` };
    return { progress, supportersThisMonth: monthDonors.length, latestDone };
  },
  ["sidebar-support-progress-v2"], // v2: mit Spendern im Monat und zuletzt Umgesetztem (anderes Format)
  { revalidate: 600 },
);
