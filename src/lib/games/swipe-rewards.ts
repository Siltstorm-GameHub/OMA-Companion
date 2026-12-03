/**
 * GameSwipe-Belohnungen — nur serverseitig (reine Teile: swipe-streak.ts, Tests in swipe-more.test.ts).
 *
 * - Swipe-Serie: Tage in Folge (Berliner Kalendertag) mit mindestens einer Entscheidung. Bei 3, 7, 14 und
 *   30 Tagen gibt es Münzen, danach alle 30 Tage wieder den 30-Tage-Bonus.
 * - Tagesbonus: Wer an einem Tag DAILY_GOAL verschiedene Spiele entschieden hat, bekommt einmal am Tag Münzen.
 *   Rückgängig nimmt das Spiel wieder aus der Tageszählung.
 *
 * Beides wird über bedingte Updates auf GameSwipeState "beansprucht" — gleichzeitige Swipes oder
 * Rückgängig + erneut wischen können nichts doppelt auszahlen.
 */

import { prisma } from "@/lib/prisma";
import { POINT_RULES, awardPoints } from "@/lib/points";
import { DAILY_GOAL, berlinDayKey, nextDayGames, nextStreak, streakRule } from "./swipe-streak";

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

/** Spiel in die Tageszählung aufnehmen bzw. (Rückgängig) herausnehmen. Ergebnis: Anzahl heute. */
async function countDay(userId: string, key: string, add: boolean, today: string): Promise<number> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const st = await stateOf(userId);
    const next = nextDayGames(st.dayKey, st.dayGames, today, key, add);
    // Nur übernehmen, wenn sich der Stand inzwischen nicht geändert hat (gleichzeitige Swipes)
    const done = await prisma.gameSwipeState.updateMany({
      where: { userId, dayKey: st.dayKey, dayGames: { equals: st.dayGames } },
      data: { dayKey: today, dayGames: next },
    });
    if (done.count > 0) return next.length;
  }
  return todayCount(await stateOf(userId), today);
}

export function todayCount(st: { dayKey: string | null; dayGames: string[] } | null, today: string): number {
  return st && st.dayKey === today ? st.dayGames.length : 0;
}

/** Tagesziel erreicht? Dann einmal am Tag Münzen. */
async function claimDailyReward(userId: string, today: string): Promise<SwipeReward | null> {
  const claimed = await prisma.gameSwipeState.updateMany({
    where: { userId, OR: [{ dayRewardDay: null }, { dayRewardDay: { not: today } }] },
    data: { dayRewardDay: today },
  });
  if (claimed.count === 0) return null;
  const res = await awardPoints(userId, "GAMESWIPE_DAILY", `${POINT_RULES.GAMESWIPE_DAILY.reason} (${today}) 🔥`);
  return res ? { coins: res.transaction.amount, label: `${DAILY_GOAL} Spiele heute gewischt — Tagesbonus` } : null;
}

/**
 * Nach einer Entscheidung: Serie, Tageszählung und ggf. Tagesbonus. Mit undo=true (Rückgängig) wird das Spiel
 * nur aus der Tageszählung genommen. `key`: Spiel (gameId bzw. "steam:…"/"igdb:…").
 * Fehler hier dürfen den Swipe nicht scheitern lassen.
 */
export async function rewardSwipe(userId: string, key: string, undo = false): Promise<{ streak: number | null; today: number | null; rewards: SwipeReward[] }> {
  const rewards: SwipeReward[] = [];
  let streak: number | null = null;
  let count: number | null = null;
  try {
    const now = new Date();
    const today = berlinDayKey(now);
    count = await countDay(userId, key, !undo, today);
    if (undo) return { streak, today: count, rewards };
    const s = await recordStreak(userId, now);
    streak = s.streak;
    if (s.reward) rewards.push(s.reward);
    if (count >= DAILY_GOAL) {
      const d = await claimDailyReward(userId, today);
      if (d) rewards.push(d);
    }
  } catch (err) {
    console.error("[games] GameSwipe-Belohnung", err);
  }
  return { streak, today: count, rewards };
}
