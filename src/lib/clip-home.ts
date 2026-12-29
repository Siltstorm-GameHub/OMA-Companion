// Clip des Jahres auf der Übersicht: wie lange nach dem Ergebnis steht der Sieger wie präsent?
// Reine Funktion — getestet in clip-home.test.ts.

const DAY_MS = 24 * 60 * 60 * 1000;
/** So lange steht der Jahressieger groß in der Clip-Kachel (solange keine Monatsabstimmung läuft) */
export const YEAR_WINNER_BIG_DAYS = 14;
/** Danach bis hierhin als goldene erste Zeile, dann nur noch auf /clip-des-jahres */
export const YEAR_WINNER_ROW_DAYS = 45;

/**
 * Gleichstand: Welcher Sieger-Clip steht gerade vorne? Wechselt stündlich reihum. Dazu verschiebt sich die
 * Reihenfolge jeden Tag um eins — wer immer zur selben Uhrzeit vorbeischaut, sieht also auch jeden Tag einen anderen.
 * Nach Uhrzeit statt zufällig, damit das stille Nachladen der Übersicht nicht ständig den Clip austauscht.
 */
export function rotateTied<T>(clips: T[], now: Date): T[] {
  if (clips.length < 2) return clips;
  const day = Math.floor(now.getTime() / DAY_MS);
  const start = (day + now.getUTCHours()) % clips.length;
  return [...clips.slice(start), ...clips.slice(0, start)];
}

/**
 * "big" | "row" | null — gemessen ab dem Abstimmungsende. Hat ein Admin die Wahl vorzeitig beendet
 * (Ende liegt noch in der Zukunft), gilt sie als gerade erst entschieden.
 */
export function yearWinnerPhase(votingEndsAt: Date, now: Date): "big" | "row" | null {
  const elapsed = now.getTime() - votingEndsAt.getTime();
  if (elapsed < YEAR_WINNER_BIG_DAYS * DAY_MS) return "big";
  if (elapsed < YEAR_WINNER_ROW_DAYS * DAY_MS) return "row";
  return null;
}
