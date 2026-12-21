// Herkunft der Rang-Punkte eines Users (Profil → „Letzte Events“): Summen je Quelle und die letzten Buchungen.
// Rein, damit testbar — die Buchungen lädt lib/profile-data.ts.

export type RankSource = "events" | "series" | "blocks" | "legacy" | "recalc" | "other";

export const RANK_SOURCE_LABELS: Record<RankSource, string> = {
  events: "Events",
  series: "Eventreihen",
  blocks: "OMA Blocks",
  legacy: "Vor Reset 1.0",
  recalc: "Neuberechnung",
  other: "Sonstiges",
};

/** Lesbarer Text einer Rang-Punkte-Buchung (ohne Präfix). */
export function rankLabel(reason: string): string {
  return reason.replace(/^\[(Rang-Punkte|Korrektur)\]\s*/, "").replace(/\s*🎂×2$/, "").trim();
}

export function rankSourceOf(reason: string): RankSource {
  const s = rankLabel(reason);
  if (/Übernahme|vor Reset 1\.0/i.test(s)) return "legacy";
  if (/Neuberechnung neues Belohnungssystem|Neuberechnung: nicht zuzuordnende/i.test(s)) return "recalc";
  if (/OMA Blocks/i.test(s)) return "blocks";
  if (/Saisonbonus|Saison-Poll|Endplatzierung|Reihentabelle|Dominion/i.test(s)) return "series";
  if (/Teilnahme|Platzierung|Zuschauer|Umfrage|Poll|Turnier|Event|Abschluss/i.test(s)) return "events";
  return "other";
}

export type RankRecalcRun = {
  appliedAt: string;
  before: number;
  after: number;
  lines: { kind: "event" | "series" | "blocks" | "legacy" | "rest"; title: string; date: string | null; place: number | null; before: number; after: number }[];
};

export type RankHistory = {
  /** Neuberechnungen nach dem festen Belohnungssystem mit Aufschlüsselung (neueste zuerst) */
  recalcRuns?: RankRecalcRun[];
  totals: { source: RankSource; label: string; amount: number }[];
  recent: { id: string; amount: number; label: string; source: RankSource; createdAt: string }[];
};

export function summarizeRankHistory(
  txs: { id: string; amount: number; reason: string; createdAt: Date | string }[],
  recentCount = 8,
): RankHistory {
  const sums = new Map<RankSource, number>();
  for (const t of txs) {
    const src = rankSourceOf(t.reason);
    sums.set(src, (sums.get(src) ?? 0) + t.amount);
  }
  const order: RankSource[] = ["events", "series", "blocks", "legacy", "recalc", "other"];
  return {
    totals: order.filter(s => (sums.get(s) ?? 0) !== 0).map(s => ({ source: s, label: RANK_SOURCE_LABELS[s], amount: sums.get(s)! })),
    recent: txs.slice(0, recentCount).map(t => ({
      id: t.id, amount: t.amount, label: rankLabel(t.reason), source: rankSourceOf(t.reason),
      createdAt: new Date(t.createdAt).toISOString(),
    })),
  };
}
