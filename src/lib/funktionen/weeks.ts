// Bündelt das Änderungsprotokoll für /funktionen nach Wochen: Highlights, eine Zeile je Funktion, behobene Fehler.
import type { ChangelogEntry } from "./changelog";

const DAY = 86_400_000;
export const MAX_HIGHLIGHTS = 3;

export interface FeatureChanges {
  feature: string;
  neu: number;
  update: number;
  entries: ChangelogEntry[];
}

export interface ChangeWeek {
  /** Montag (YYYY-MM-DD) */
  start: string;
  total: number;
  highlights: ChangelogEntry[];
  /** Je Funktion, die mit den meisten neuen Dingen zuerst (ohne Highlights und Fehler) */
  features: FeatureChanges[];
  fixes: ChangelogEntry[];
}

/** Montag der Woche eines Tages (YYYY-MM-DD) */
export function weekStart(day: string): string {
  const t = Date.parse(`${day}T00:00:00Z`);
  return new Date(t - ((new Date(t).getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);
}

/** Einträge (neueste zuerst) → Wochen (neueste zuerst) */
export function groupByWeek(entries: ChangelogEntry[]): ChangeWeek[] {
  const weeks = new Map<string, ChangeWeek>();
  for (const e of entries) {
    const start = weekStart(e.date);
    let w = weeks.get(start);
    if (!w) weeks.set(start, (w = { start, total: 0, highlights: [], features: [], fixes: [] }));
    w.total++;
    if (e.highlight && w.highlights.length < MAX_HIGHLIGHTS) { w.highlights.push(e); continue; }
    if (e.kind === "fix") { w.fixes.push(e); continue; }
    let f = w.features.find((x) => x.feature === e.feature);
    if (!f) w.features.push((f = { feature: e.feature, neu: 0, update: 0, entries: [] }));
    f[e.kind]++;
    f.entries.push(e);
  }
  for (const w of weeks.values()) w.features.sort((a, b) => b.neu - a.neu || b.update - a.update);
  return [...weeks.values()];
}

/** "Diese Woche", "Letzte Woche" oder "14. bis 20. Dezember" */
export function weekLabel(start: string, today: string): string {
  const diff = (Date.parse(weekStart(today)) - Date.parse(start)) / (7 * DAY);
  if (diff === 0) return "Diese Woche";
  if (diff === 1) return "Letzte Woche";
  const from = new Date(`${start}T12:00:00Z`);
  const to = new Date(from.getTime() + 6 * DAY);
  const month = (d: Date) => d.toLocaleDateString("de-DE", { month: "long", timeZone: "UTC" });
  const sameMonth = from.getUTCMonth() === to.getUTCMonth();
  return `${from.getUTCDate()}.${sameMonth ? "" : ` ${month(from)}`} bis ${to.getUTCDate()}. ${month(to)}`;
}
