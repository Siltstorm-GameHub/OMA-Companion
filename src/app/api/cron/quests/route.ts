import { NextRequest, NextResponse } from "next/server";
import { announceWeekQuests, ensureWeekQuests } from "@/lib/quests";
import { announceMonthGoal, settleMonthGoal } from "@/lib/month-goal-service";
import { monthKey, shiftMonth } from "@/lib/month-goal";
import { getBerlinDateParts } from "@/lib/time";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(req: NextRequest): boolean {
  return req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`;
}

/** Täglich morgens: Wochenquests anlegen und melden, Monatsziel anlegen, melden und auszahlen. */
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const now = new Date();
  const month = monthKey(now);
  const errors: string[] = [];
  const step = async <T,>(name: string, fn: () => Promise<T>): Promise<T | null> => {
    try { return await fn(); } catch (err) { console.error(`[cron/quests] ${name}`, err); errors.push(name); return null; }
  };

  const weekAnnounced = await step("week", async () => { await ensureWeekQuests(now); return announceWeekQuests(now); });
  // Vormonat zuerst: Beiträge der letzten Tage zählen noch, bevor das neue Ziel gemeldet wird
  const previous = getBerlinDateParts(now).day <= 5 ? await step("previous-month", () => settleMonthGoal(shiftMonth(month, -1))) : null;
  const goalAnnounced = await step("month-new", () => announceMonthGoal(month));
  const current = await step("month", () => settleMonthGoal(month));

  return NextResponse.json({ ok: errors.length === 0, errors, weekAnnounced, goalAnnounced, previous, current }, { status: errors.length ? 500 : 200 });
}
