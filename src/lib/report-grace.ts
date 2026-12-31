// ============================================
// Meldefrist einer Challenge — wie lange nach dem Ende noch Ergebnisse gemeldet werden dürfen
// ============================================
// Gespeichert als Abstand zum Ende in Stunden, damit die Frist beim Verschieben mitwandert. Am Event steht sie
// in Event.reportGraceHours, bei Challenge-Reihen in der Terminplanung (SeriesSchedule.reportGraceHours):
// Spätestens 5 Tage nach dem Ende ist immer Schluss, auch bei "bis zum Abschluss".
//   null = am Event: wie die Reihe (Einzel-Challenge: bis zum Abschluss) · an der Reihe: bis zum Abschluss
//   -1   = ausdrücklich bis zum Abschluss (Runde weicht von der Frist ihrer Reihe ab)
//   0    = nur bis zum Ende · sonst Stunden nach dem Ende
// Die Regeln dazu stehen in lib/challenge.ts.

export const GRACE_UNTIL_DONE = -1;
export const REPORT_GRACE_HOURS = [0, 6, 12, 24, 48, 72, 96, 120];
export const MAX_REPORT_GRACE_HOURS = 120;

/** Eingabe aus Formular/JSON: ganze Stunden von 0 bis 120, -1 oder null. Unbrauchbares wird null. */
export function sanitizeReportGrace(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isInteger(raw)) return null;
  if (raw === GRACE_UNTIL_DONE) return raw;
  return raw >= 0 && raw <= MAX_REPORT_GRACE_HOURS ? raw : null;
}

/** "Bis zum Abschluss, höchstens 5 Tage" / "Nur bis zum Ende" / "2 Tage nach dem Ende" */
export function reportGraceLabel(hours: number | null): string {
  if (hours == null || hours < 0) return `Bis zum Abschluss, höchstens ${MAX_REPORT_GRACE_HOURS / 24} Tage`;
  if (hours === 0) return "Nur bis zum Ende";
  if (hours % 24 === 0) return `${hours / 24} ${hours === 24 ? "Tag" : "Tage"} nach dem Ende`;
  return `${hours} ${hours === 1 ? "Stunde" : "Stunden"} nach dem Ende`;
}
