// Nachmeldung bei Zeitraum-Events (> 24 h, lib/event-period.ts) in Punktewertung/Durchschnittswerten:
// Wer sich nach dem Start anmeldet, wird automatisch Turnier-Teilnehmer und in die laufende Runde
// aufgenommen — so kann er sofort eigene Ergebnisse melden (Ergebnis-Meldungen setzen einen Eintrag
// in der Runde voraus). Bei Challenges (lib/challenge.ts) gilt das auch noch nach dem Ende, solange
// Ergebnisse gemeldet werden dürfen. "Laufende Runde": die neueste als "läuft gerade" markierte Runde, sonst die
// Runde mit der höchsten Nummer.

import { prisma } from "@/lib/prisma";
import { CHALLENGE_SELECT, isChallenge, lateJoinOpen } from "@/lib/challenge";
import { isPeriodEvent } from "@/lib/event-period";
import { isStatFormat, supportsMatchWin } from "@/lib/tournaments/stat-rounds";

/** Reine Auswahl (testbar): welche Runde bekommt den Nachzügler? */
export function pickCurrentRound<T extends { id: string; position: number; startedAt: Date | null }>(rounds: T[]): T | null {
  if (rounds.length === 0) return null;
  const live = rounds.filter(r => r.startedAt);
  const pool = live.length > 0 ? live : rounds;
  return pool.reduce((best, r) => (r.position > best.position ? r : best));
}

/** Nach dem Anmelden: läuft das Zeitraum-Event schon, den Spieler gleich in die laufende Runde aufnehmen. */
export async function joinRunningRound(eventId: string, userId: string, now = new Date()): Promise<void> {
  const ev = await prisma.event.findUnique({ where: { id: eventId }, select: CHALLENGE_SELECT });
  if (ev && isPeriodEvent(ev) && ev.startAt <= now && lateJoinOpen(ev, now)) {
    await addLateJoinerToCurrentRound(eventId, userId, ev.format);
  }
}

/**
 * Nimmt einen (gerade angemeldeten) Spieler in die laufende Runde auf. No-op, wenn das Format nicht
 * passt, es noch keine Runde gibt oder er schon drinsteht. Wirft nie.
 */
export async function addLateJoinerToCurrentRound(eventId: string, userId: string, format: string | null | undefined): Promise<void> {
  // Gleiche Formate wie Match Win: Punktewertung (coop_stats) und Durchschnittswerte (avg_stats) —
  // in Challenges alle Wertungsformate, bei Freier Wertung außerhalb einer Reihe nur, wenn es genau ein
  // Match gibt (sonst entscheidet der Verwalter, in welches der Nachzügler gehört)
  let onlySingleMatch = false;
  if (!supportsMatchWin(format)) {
    if (!isStatFormat(format)) return;
    const ev = await prisma.event.findUnique({ where: { id: eventId }, select: CHALLENGE_SELECT }).catch(() => null);
    if (!ev || !isChallenge(ev)) return;
    onlySingleMatch = ev.series?.scheduleMode !== "runden";
  }
  try {
    const rounds = await prisma.match.findMany({
      where: { eventId },
      select: { id: true, position: true, startedAt: true, entries: { where: { userId }, select: { id: true } } },
    });
    if (onlySingleMatch && rounds.length !== 1) return;
    const round = pickCurrentRound(rounds);
    if (!round || round.entries.length > 0) return;

    const participant = await prisma.tournamentParticipant.findUnique({
      where: { eventId_userId: { eventId, userId } },
      select: { userId: true },
    });
    if (!participant) {
      const count = await prisma.tournamentParticipant.count({ where: { eventId } });
      await prisma.tournamentParticipant.create({ data: { eventId, userId, seed: count + 1 } });
    }
    await prisma.matchEntry.create({ data: { matchId: round.id, userId } });
  } catch (err) {
    console.error("[late-join] Aufnahme in laufende Runde fehlgeschlagen", eventId, userId, err);
  }
}
