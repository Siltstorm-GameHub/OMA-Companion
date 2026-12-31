/**
 * Vorschläge im Büro ("Vorschläge für dich"): Typen, Reihenfolge und "Neu"-Punkt. Reiner Code ohne Prisma,
 * geladen werden die Vorschläge in lib/office-tips-server.ts.
 */

/** you = betrifft dich direkt · request = jemand bittet darum · idea = allgemeine Anregung */
export type OfficeTipGroup = "you" | "request" | "idea";
export type OfficeTipIcon = "draft" | "photo" | "promo" | "recap" | "help";

export interface OfficeTip {
  /** Fester Schlüssel: zum Ausblenden und für den Punkt "neue Vorschläge" */
  key: string;
  group: OfficeTipGroup;
  icon: OfficeTipIcon;
  title: string;
  reason: string;
  /** "Heute", "Morgen", "in 3 Tagen", "vor 2 Tagen" */
  when?: string;
  urgent?: boolean;
  /** Event, um das es geht — je Event erscheint nur der wichtigste Vorschlag */
  eventId?: string;
  /** Knopf: entweder ein Link oder eine Vorbelegung fürs Verfassen-Feld (ComposeRequest) */
  action: { label: string; href?: string; compose?: OfficeTipCompose };
}

export interface OfficeTipCompose {
  kind: "post";
  eventId?: string;
  tool?: "photo" | "event";
  prefill?: { recap?: "week" | "month"; template?: string; trainingSessionId?: string; photoRequestId?: string; collage?: boolean; title?: string };
}

const GROUP_ORDER: Record<OfficeTipGroup, number> = { you: 0, request: 1, idea: 2 };

/**
 * Persönliches zuerst, dann Bitten anderer, dann Anregungen; innerhalb davon Dringendes vorn, sonst bleibt die
 * Reihenfolge. Je Event nur ein Vorschlag. Ausgeblendetes fällt weg — `dismissed` enthält auch alte Schlüssel,
 * bei denen die Event-ID allein stand.
 */
export function rankTips(tips: OfficeTip[], dismissed: ReadonlySet<string>): OfficeTip[] {
  const seenEvents = new Set<string>();
  return tips
    .filter(t => !dismissed.has(t.key) && !(t.eventId && dismissed.has(t.eventId)))
    .map((tip, index) => ({ tip, index }))
    .sort((a, b) =>
      GROUP_ORDER[a.tip.group] - GROUP_ORDER[b.tip.group]
      || Number(!!b.tip.urgent) - Number(!!a.tip.urgent)
      || a.index - b.index)
    .map(x => x.tip)
    .filter(t => {
      if (!t.eventId) return true;
      if (seenEvents.has(t.eventId)) return false;
      seenEvents.add(t.eventId);
      return true;
    });
}

/** Punkt am Menüeintrag: gibt es einen Vorschlag, der beim letzten Besuch im Büro noch nicht da war? */
export function hasNewTips(keys: string[], seen: readonly string[]): boolean {
  const known = new Set(seen);
  return keys.some(k => !known.has(k));
}

function berlinDay(d: Date): number {
  const [y, m, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(d).split("-").map(Number);
  return Date.UTC(y, m - 1, day) / 86_400_000;
}

/** Abstand in Berliner Kalendertagen: "Heute", "Morgen", "in 3 Tagen", "Gestern", "vor 4 Tagen" */
export function dayDistance(at: Date, now: Date): { days: number; label: string } {
  const days = berlinDay(at) - berlinDay(now);
  if (days === 0) return { days, label: "Heute" };
  if (days === 1) return { days, label: "Morgen" };
  if (days === -1) return { days, label: "Gestern" };
  return { days, label: days > 0 ? `in ${days} Tagen` : `vor ${-days} Tagen` };
}

/** Berliner Monat und ob er in den nächsten zwei Tagen endet (Zeit für Rückblick und Collage) */
export function monthEnd(now: Date): { key: string; soon: boolean } {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(now).split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { key: `${y}-${m}`, soon: d >= last - 2 };
}
