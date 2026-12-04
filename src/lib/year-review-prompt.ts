import { getBerlinDateParts } from "./time";

/**
 * Wann auf den Jahresrückblick hingewiesen wird. Reine Funktionen — getestet in year-review-prompt.test.ts.
 *
 *  - Januar-Hinweis bei "Heute für dich": den ganzen Januar, bis der Rückblick des Vorjahres geöffnet wurde.
 *  - Teilen-Overlay: beim ersten Öffnen eines Rückblicks (je Jahr einmal).
 *  - Discord-Meldung: Cron /api/cron/year-review in der ersten Januarwoche, einmal je Jahr.
 * "Geöffnet" merkt sich User.yearReviewSeenYear (höchstes geöffnetes Jahr).
 */

/** Jahr, dessen Rückblick gerade beworben wird (nur im Januar), sonst null. */
export function pendingYearReview(memberSince: Date, seenYear: number | null, now: Date = new Date()): number | null {
  const { year, month } = getBerlinDateParts(now);
  if (month !== 1) return null;
  const reviewYear = year - 1;
  if (getBerlinDateParts(memberSince).year > reviewYear) return null;
  if ((seenYear ?? 0) >= reviewYear) return null;
  return reviewYear;
}

/** Ist das der erste Besuch dieses Rückblick-Jahres? */
export function isFirstYearReviewVisit(year: number, seenYear: number | null): boolean {
  return (seenYear ?? 0) < year;
}

/** Discord-Meldung nur in der ersten Januarwoche (Berliner Zeit). */
export function isYearReviewAnnouncementWindow(now: Date = new Date()): { year: number } | null {
  const { year, month, day } = getBerlinDateParts(now);
  return month === 1 && day <= 7 ? { year: year - 1 } : null;
}
