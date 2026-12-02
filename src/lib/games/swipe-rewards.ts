/**
 * GameSwipe-Belohnungen — nur serverseitig (reine Teile: swipe-streak.ts, Tests in swipe-more.test.ts).
 *
 * - Swipe-Serie: Tage in Folge (Berliner Kalendertag) mit mindestens einer Entscheidung. Bei 3, 7, 14 und
 *   30 Tagen gibt es Münzen, danach alle 30 Tage wieder den 30-Tage-Bonus.
 * - Drop der Woche: Wer alle Drop-Karten einer Woche entschieden hat, bekommt einmal je Woche Münzen.
 *
 * Beides wird über bedingte Updates auf GameSwipeState "beansprucht" — gleichzeitige Swipes oder
 * Rückgängig + erneut wischen können nichts doppelt auszahlen.
 */

import { prisma } from "@/lib/prisma";
import { POINT_RULES, awardPoints } from "@/lib/points";
import { getSwipeSummary } from "./deck";
import { berlinDayKey, nextStreak, streakRule } from "./swipe-streak";

export interface SwipeReward {
  coins: number;
  label: string;
}

async function stateOf(userId: string) {
  return prisma.gameSwipeState.upsert({ where: { userId }, create: { userId }, update: {} });
}

/** Entscheidung gezählt: Serie fortschreiben (einmal je Tag), ggf. Meilenstein-Münzen. */
async function recordStreak(userId: string, now: Date): Promise<{ streak: number; reward: SwipeReward | null }> {
  const today = berlinDayKey(now);
  const st = await stateOf(userId);
  if (st.streakDay === today) return { streak: st.streakDays, reward: null };
  const next = nextStreak(st.streakDay, st.streakDays, today);
  const claimed = await prisma.gameSwipeState.updateMany({
    where: { userId, streakDay: st.streakDay },
    data: { streakDay: today, streakDays: next },
  });
  if (claimed.count === 0) {
    // Gleichzeitiger Swipe war schneller — dessen Stand gilt
    const fresh = await stateOf(userId);
    return { streak: fresh.streakDays, reward: null };
  }
  const rule = streakRule(next);
  if (!rule) return { streak: next, reward: null };
  const res = await awardPoints(userId, rule, `${POINT_RULES[rule].reason} 🔥`);
  return { streak: next, reward: res ? { coins: res.transaction.amount, label: `${next} Tage in Folge gewischt` } : null };
}

/** Drop der Woche komplett entschieden? Dann einmal je Woche Münzen. */
async function claimDropReward(userId: string): Promise<SwipeReward | null> {
  const { drop } = await getSwipeSummary(userId);
  if (!drop || drop.total === 0 || drop.open > 0) return null;
  const claimed = await prisma.gameSwipeState.updateMany({
    where: { userId, OR: [{ dropRewardWeek: null }, { dropRewardWeek: { not: drop.week } }] },
    data: { dropRewardWeek: drop.week },
  });
  if (claimed.count === 0) return null;
  const res = await awardPoints(userId, "GAMESWIPE_DROP", `${POINT_RULES.GAMESWIPE_DROP.reason} (${drop.week}) 🔥`);
  return res ? { coins: res.transaction.amount, label: "Drop der Woche abgeschlossen" } : null;
}

/**
 * Nach einer Entscheidung (nicht nach "Zurücknehmen"): Serie und ggf. Drop-Belohnung.
 * `dropCard`: die entschiedene Karte gehörte zum Drop — nur dann lohnt die (teurere) Drop-Prüfung.
 * Fehler hier dürfen den Swipe nicht scheitern lassen.
 */
export async function rewardSwipe(userId: string, dropCard: boolean): Promise<{ streak: number; rewards: SwipeReward[] }> {
  const rewards: SwipeReward[] = [];
  let streak = 0;
  try {
    const s = await recordStreak(userId, new Date());
    streak = s.streak;
    if (s.reward) rewards.push(s.reward);
    if (dropCard) {
      const d = await claimDropReward(userId);
      if (d) rewards.push(d);
    }
  } catch (err) {
    console.error("[games] GameSwipe-Belohnung", err);
  }
  return { streak, rewards };
}
