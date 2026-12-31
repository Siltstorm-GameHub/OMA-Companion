// ============================================
// Challenge — jeder spielt für sich und meldet sein Ergebnis selbst ("Spiel, wann du willst")
// ============================================
// Runden einer Challenge-Reihe (lib/series-schedule.ts) und einzelne Challenges (lib/own-time.ts) folgen
// denselben Regeln: Nach dem offiziellen Ende kann man noch nachträglich einsteigen und Ergebnisse melden —
// bis zum Abschluss durch die Verwalter oder bis zur Meldefrist (lib/report-grace.ts, höchstens 5 Tage nach dem
// Ende), je nachdem, was zuerst kommt. Das Community-Ziel wird deshalb erst mit dem Abschluss abgerechnet.
// Verwalter dürfen auch nach der Meldefrist noch Ergebnisse eintragen.
//
// Automatischer Abschluss (Schalter nur für Mods, an der Challenge oder für alle Runden einer Reihe): Nach der
// Meldefrist haben die Verwalter AUTO_REVIEW_HOURS Zeit zum Prüfen, dann schließt die App ab
// (lib/challenge-auto-complete.ts). Dort zählt eine Meldung nur mit Screenshot.

import { BLOCKS_GAME } from "@/lib/blocks/event-config";
import { gamePhaseDone, isPeriodEvent } from "@/lib/event-period";
import { isOwnTimeEvent } from "@/lib/own-time";
import { MAX_REPORT_GRACE_HOURS } from "@/lib/report-grace";
import { parseSchedule } from "@/lib/series-schedule";
import { formatBerlinDateTime } from "@/lib/time";
import { isStatFormat } from "@/lib/tournaments/stat-rounds";

/** Prüfzeit der Verwalter nach der Meldefrist, bevor die App selbst abschließt */
export const AUTO_REVIEW_HOURS = 48;

export type ChallengeInput = {
  startAt: Date;
  endAt: Date | null;
  format: string | null;
  game: string | null;
  teamMode: boolean;
  series: { scheduleMode: string | null; fixedGame: string | null } | null;
};
export type ReportWindowInput = ChallengeInput & {
  completionData: string | null;
  reportGraceHours: number | null;
  series: { scheduleMode: string | null; fixedGame: string | null; scheduleJson: string | null } | null;
};

export type AutoCompleteInput = ReportWindowInput & {
  autoComplete: boolean | null;
  autoCompleteNoticeAt: Date | null;
};

/** Alles, was die Funktionen hier vom Event brauchen (Prisma-Select) */
export const CHALLENGE_SELECT = {
  startAt: true, endAt: true, format: true, game: true, teamMode: true, completionData: true, reportGraceHours: true,
  autoComplete: true, autoCompleteHold: true, autoCompleteNoticeAt: true,
  series: { select: { scheduleMode: true, fixedGame: true, scheduleJson: true } },
} as const;

export function isChallenge(ev: ChallengeInput): boolean {
  return ev.series?.scheduleMode === "runden" || isOwnTimeEvent(ev);
}

/** Bis wann können Teilnehmer Ergebnisse melden? null = keine Challenge. */
export function reportDeadline(ev: ReportWindowInput): Date | null {
  if (!ev.endAt || !isChallenge(ev)) return null;
  const hours = ev.reportGraceHours
    ?? (ev.series?.scheduleMode === "runden" ? parseSchedule(ev.series.scheduleJson)?.reportGraceHours : null) ?? null;
  // "Bis zum Abschluss" endet spätestens nach MAX_REPORT_GRACE_HOURS
  const graceHours = hours == null || hours < 0 ? MAX_REPORT_GRACE_HOURS : Math.min(hours, MAX_REPORT_GRACE_HOURS);
  return new Date(ev.endAt.getTime() + graceHours * 60 * 60 * 1000);
}

/** Meldefrist einer Challenge abgelaufen? Dann melden nur noch die Verwalter. */
export function reportDeadlinePassed(ev: ReportWindowInput, now: Date = new Date()): boolean {
  const deadline = reportDeadline(ev);
  return !!deadline && deadline <= now;
}

/**
 * Kann man nach dem Start noch einsteigen (anmelden, Ergebnis melden)? Challenges bis zum Abschluss bzw. zur
 * Meldefrist, andere Zeitraum-Events bis zum Ende.
 */
export function lateJoinOpen(ev: ReportWindowInput, now: Date = new Date()): boolean {
  if (isChallenge(ev)) return !gamePhaseDone(ev.completionData) && !reportDeadlinePassed(ev, now);
  return isPeriodEvent(ev) && !!ev.endAt && ev.endAt > now;
}

/** Challenge zu Ende, aber noch nicht abgeschlossen (Ergebnisse gehen noch, solange lateJoinOpen gilt). */
export function isAfterChallengeEnd(ev: ReportWindowInput, now: Date = new Date()): boolean {
  return !!ev.endAt && ev.endAt <= now && isChallenge(ev) && !gamePhaseDone(ev.completionData);
}

/** Lässt sich der Abschluss automatisieren? Nur Challenges, in denen jeder eigene Werte meldet. */
export function canAutoComplete(ev: ChallengeInput): boolean {
  return isChallenge(ev) && !ev.teamMode && isStatFormat(ev.format) && (ev.game ?? ev.series?.fixedGame) !== BLOCKS_GAME;
}

/** Schließt die App diese Challenge selbst ab? Eigene Einstellung, sonst die der Reihe. */
export function autoCompletes(ev: AutoCompleteInput): boolean {
  if (!canAutoComplete(ev)) return false;
  return ev.autoComplete ?? (ev.series?.scheduleMode === "runden" && parseSchedule(ev.series.scheduleJson)?.autoComplete === true);
}

/** Wurden die Verwalter schon über den Beginn der (aktuellen) Prüfzeit informiert? Eine verlängerte Frist zählt neu. */
export function reviewAnnounced(ev: AutoCompleteInput): boolean {
  const deadline = reportDeadline(ev);
  return !!deadline && !!ev.autoCompleteNoticeAt && ev.autoCompleteNoticeAt >= deadline;
}

/**
 * Wann schließt die App ab? AUTO_REVIEW_HOURS nach der Meldefrist — frühestens aber so lange, nachdem die Verwalter
 * informiert wurden (z. B. wenn der Schalter erst nachträglich angeht). null = kein automatischer Abschluss.
 */
export function autoCompleteAt(ev: AutoCompleteInput): Date | null {
  const deadline = autoCompletes(ev) ? reportDeadline(ev) : null;
  if (!deadline) return null;
  const from = reviewAnnounced(ev) ? ev.autoCompleteNoticeAt! : deadline;
  return new Date(from.getTime() + AUTO_REVIEW_HOURS * 60 * 60 * 1000);
}

export const HOLD_MANUAL = "manual";
const HOLD_BUSY = "busy:";
/** Nach dieser Zeit gilt ein laufender automatischer Abschluss als abgebrochen */
const BUSY_TIMEOUT_MS = 15 * 60 * 1000;
export const busyHold = (now: Date) => HOLD_BUSY + now.toISOString();

/** Event.autoCompleteHold lesen: läuft gerade, abgebrochen, von Hand angehalten oder wegen eines Fehlers. */
export function holdState(hold: string | null | undefined, now: Date = new Date()): { kind: "none" | "busy" | "stale" | "manual" | "error"; text: string } {
  if (!hold) return { kind: "none", text: "" };
  if (hold === HOLD_MANUAL) return { kind: "manual", text: "Von der Event-Leitung angehalten" };
  if (hold.startsWith(HOLD_BUSY)) {
    const since = new Date(hold.slice(HOLD_BUSY.length)).getTime();
    return now.getTime() - since < BUSY_TIMEOUT_MS
      ? { kind: "busy", text: "Wird gerade abgeschlossen" }
      : { kind: "stale", text: "Der letzte Versuch wurde unterbrochen" };
  }
  return { kind: "error", text: hold };
}

/** "So., 3. Jan., 23:59" */
export const formatReportDeadline = (d: Date) =>
  formatBerlinDateTime(d, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
