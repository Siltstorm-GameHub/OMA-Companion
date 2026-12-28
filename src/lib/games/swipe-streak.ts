/**
 * GameSwipe-Serie — reine Logik (client-sicher, ohne DB; Tests in swipe-more.test.ts).
 * Ein Tag ist der Berliner Kalendertag als "YYYY-MM-DD".
 */

import { getBerlinDateParts } from "@/lib/time";
import type { PointRule } from "@/lib/points";

const pad = (n: number) => String(n).padStart(2, "0");

export function berlinDayKey(date: Date = new Date()): string {
  const { year, month, day } = getBerlinDateParts(date);
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Vortag eines Tages-Schlüssels (reine Kalenderrechnung, unabhängig von Sommerzeit) */
export function previousDayKey(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d - 1));
  return `${prev.getUTCFullYear()}-${pad(prev.getUTCMonth() + 1)}-${pad(prev.getUTCDate())}`;
}

/** Neue Serienlänge, wenn heute (zum ersten Mal) gewischt wird */
export function nextStreak(lastDay: string | null, lastDays: number, today: string): number {
  if (lastDay === today) return Math.max(1, lastDays);
  return lastDay === previousDayKey(today) ? lastDays + 1 : 1;
}

/** Münz-Meilensteine der Serie: 3, 7, 14, 30 Tage, danach alle 30 Tage wieder */
export function streakRule(days: number): PointRule | null {
  if (days === 3) return "GAMESWIPE_STREAK_3";
  if (days === 7) return "GAMESWIPE_STREAK_7";
  if (days === 14) return "GAMESWIPE_STREAK_14";
  if (days >= 30 && days % 30 === 0) return "GAMESWIPE_STREAK_30";
  return null;
}

// ── Tagesbonus ─────────────────────────────────────────────────────────────────

/** So viele verschiedene Spiele muss man an einem (Berliner) Tag entscheiden für den Tagesbonus */
export const DAILY_GOAL = 15;
/** Münzen dafür (POINT_RULES.GAMESWIPE_DAILY — hier ohne Datenbank-Import, ein Test hält beide gleich) */
export const DAILY_BONUS_COINS = 10;

/**
 * Heute entschiedene Spiele fortschreiben: neuer Tag → von vorn; dasselbe Spiel zählt nur einmal;
 * Rückgängig (add=false) nimmt es wieder heraus.
 */
export function nextDayGames(lastDay: string | null, games: readonly string[], today: string, key: string, add: boolean): string[] {
  const cur = lastDay === today ? games : [];
  if (add) return cur.includes(key) ? [...cur] : [...cur, key];
  return cur.filter(k => k !== key);
}
