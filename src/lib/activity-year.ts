// Discord-Aktivität je Kalenderjahr (Berliner Zeit) — Grundlage für den Jahresrückblick.
//
// User.messagesTotal / voiceMinutesTotal laufen über alle Jahre weiter und taugen daher nicht für ein
// einzelnes Jahr. Der Bot zählt deshalb zusätzlich je Jahr in UserActivityYear mit.
// 2026: Die Gesamtzähler wurden beim Reset (13.11.2026) auf 0 gesetzt, alles darin stammt also aus 2026.
// Die Jahreszeile für 2026 startet deshalb mit den Gesamtzählern (SEED_YEAR).

import { prisma } from "./prisma";
import { getBerlinDateParts } from "./time";

/** Jahr, in dem die Gesamtzähler bei 0 begonnen haben (Reset v1.0) */
export const ACTIVITY_SEED_YEAR = 2026;

type Delta = { messages?: number; voiceMinutes?: number };

/** Nach dem Hochzählen der Gesamtzähler aufrufen: zählt dieselbe Menge im laufenden Jahr mit. */
export async function bumpYearActivity(userId: string, delta: Delta): Promise<void> {
  const messages = delta.messages ?? 0;
  const voiceMinutes = delta.voiceMinutes ?? 0;
  if (messages === 0 && voiceMinutes === 0) return;
  const year = getBerlinDateParts().year;
  const where = { userId_year: { userId, year } };
  const updated = await prisma.userActivityYear.updateMany({
    where: { userId, year },
    data: { messages: { increment: messages }, voiceMinutes: { increment: voiceMinutes } },
  });
  if (updated.count > 0) return;

  // Erste Aktivität im Jahr. Im Startjahr die Gesamtzähler übernehmen (enthalten das Delta schon).
  let seed = { messages, voiceMinutes };
  if (year === ACTIVITY_SEED_YEAR) {
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { messagesTotal: true, voiceMinutesTotal: true } });
    if (u) seed = { messages: u.messagesTotal, voiceMinutes: u.voiceMinutesTotal };
  }
  await prisma.userActivityYear.upsert({
    where,
    create: { userId, year, ...seed },
    // Gleichzeitig angelegt (zwei Ereignisse im selben Moment): nur noch das Delta dazuzählen
    update: { messages: { increment: messages }, voiceMinutes: { increment: voiceMinutes } },
  });
}

/** Nachrichten und Voice-Minuten eines Jahres; im Startjahr ohne Zeile die Gesamtzähler. */
export async function getYearActivity(userId: string, year: number): Promise<{ messages: number; voiceMinutes: number }> {
  const row = await prisma.userActivityYear.findUnique({ where: { userId_year: { userId, year } } });
  if (row) return { messages: row.messages, voiceMinutes: row.voiceMinutes };
  if (year === ACTIVITY_SEED_YEAR) {
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { messagesTotal: true, voiceMinutesTotal: true } });
    if (u) return { messages: u.messagesTotal, voiceMinutes: u.voiceMinutesTotal };
  }
  return { messages: 0, voiceMinutes: 0 };
}
