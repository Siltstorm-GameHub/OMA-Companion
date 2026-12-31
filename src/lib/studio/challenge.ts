/**
 * Challenges in OMA Hub Studio: Jeder spielt und meldet, wann er will — die App braucht dafür keine Event-Leitung und
 * zeigt sie nur zurückhaltend. Was eine Challenge ist und bis wann man meldet, entscheidet lib/challenge.ts.
 */
import { isChallenge, lateJoinOpen, reportDeadline, type ReportWindowInput } from "@/lib/challenge";

/** Angaben für die App: challenge + Meldefrist (null = keine Challenge) */
export function studioChallenge(ev: ReportWindowInput, now: Date = new Date()) {
  const challenge = isChallenge(ev);
  return {
    challenge,
    reportUntil: challenge ? reportDeadline(ev)?.toISOString() ?? null : null,
    reportOpen: challenge ? ev.startAt <= now && lateJoinOpen(ev, now) : null,
  };
}

/**
 * Kann man für dieses Match (noch) melden? Normalerweise nur, solange es nicht gespielt ist. Bei einer Challenge
 * teilen sich alle dasselbe Match und melden nacheinander: Nach der ersten Meldung gilt es als gespielt, die
 * anderen müssen es trotzdem weiter sehen — bis zum Abschluss bzw. zur Meldefrist.
 */
export function matchReportable(m: { playedAt: Date | null; event: ReportWindowInput }, now: Date = new Date()): boolean {
  return isChallenge(m.event) ? lateJoinOpen(m.event, now) : !m.playedAt;
}
