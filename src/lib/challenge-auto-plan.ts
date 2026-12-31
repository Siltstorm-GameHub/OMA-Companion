// ============================================
// Automatischer Abschluss einer Challenge — Entscheidungen (rein, ohne Datenbank)
// ============================================
// Ablauf und Datenbank: lib/challenge-auto-complete.ts. Wann abgeschlossen wird: lib/challenge.ts.

import { eventHasPlacement } from "@/lib/event-placement";
import { parsePollsConfigJson } from "@/lib/event-polls";
import { hasWinnerFor, rewardEventTypeOfEvent } from "@/lib/reward-rules";
import { autoRanking, computeGroups, playedUserIds, resolveEventRanking, type RankingEventInput } from "@/lib/event-ranking";

export type OpenReport = { id: string; matchId: string; userId: string; forUserId: string; updatedAt: Date; hasProof: boolean };

/**
 * Was passiert mit den noch offenen Meldungen, wenn die Prüfzeit um ist? Je Match und Spieler zählt eine Meldung mit
 * Screenshot: die eigene vor der eines anderen, sonst die neueste. Ohne Screenshot zählt nichts.
 */
export function sortOpenReports<R extends OpenReport>(reports: R[]): { apply: R[]; superseded: R[]; withoutProof: R[] } {
  const subject = (r: R) => r.forUserId || r.userId;
  const own = (r: R) => Number(r.userId === subject(r));
  const best = new Map<string, R>();
  const valid = reports.filter(r => r.hasProof);
  for (const r of valid) {
    const key = `${r.matchId}:${subject(r)}`;
    const other = best.get(key);
    if (!other || own(r) > own(other) || (own(r) === own(other) && r.updatedAt > other.updatedAt)) best.set(key, r);
  }
  const chosen = new Set(best.values());
  return {
    apply: [...chosen].sort((a, b) => a.updatedAt.getTime() - b.updatedAt.getTime()),
    superseded: valid.filter(r => !chosen.has(r)),
    withoutProof: reports.filter(r => !r.hasProof),
  };
}

export type AutoStatConfig = {
  participationPoints: number; stats: { field: string; pointsPer: number }[]; defaultWinnerTargetField?: string;
};

export type AutoPlanEvent = Omit<RankingEventInput<AutoStatConfig>, "seriesStatConfig"> & {
  category: string | null;
  squadId: string | null;
  type: string | null;
  pollConfigJson: string | null;
  pollsConfigJson: string | null;
  series: { seriesStatConfig: string | null; pollConfigJson: string | null; pollsConfigJson: string | null; category: string | null; squadId: string | null } | null;
  registrations: { userId: string; role: string }[];
};

const parse = <T,>(json: string | null | undefined): T | null => {
  if (!json) return null;
  try { return JSON.parse(json) as T; } catch { return null; }
};

/** Warum hier ein Mensch entscheiden muss (null = geht automatisch). */
export function autoCompleteBlocker(event: AutoPlanEvent): string | null {
  const modernPolls = parsePollsConfigJson(event.pollsConfigJson).length > 0 || parsePollsConfigJson(event.series?.pollsConfigJson).length > 0;
  if (!modernPolls && parse<{ enabled?: boolean }>(event.pollConfigJson ?? event.series?.pollConfigJson)?.enabled) {
    return "Der Sieger der Umfrage muss von Hand gewählt werden";
  }
  const mode = parse<{ winnerMode?: string }>(event.seriesEventConfigJson)?.winnerMode;
  if (mode && mode !== "stat") return "Der Sieger wird bei diesem Event von Hand festgelegt";
  return null;
}

export type AutoPlan = { kind: "complete"; body: Record<string, unknown> } | { kind: "hold"; reason: string };

/** Angaben für den Abschluss (api/admin/events/[id]/complete) — dieselben, die die Abschluss-Seite vorbelegt. */
export function autoCompletePlan(event: AutoPlanEvent): AutoPlan {
  const blocker = autoCompleteBlocker(event);
  if (blocker) return { kind: "hold", reason: blocker };

  // Nur wer etwas gemeldet hat, bekommt einen Platz. Gar kein Ergebnis: "Fand nicht statt"
  const played = playedUserIds(event.matches, true);
  if (played.size === 0) return { kind: "complete", body: { notHeld: true, finalRanking: [], finalRankingGroups: [], absentPlayerIds: [] } };

  const spectatorAttendedIds = event.registrations.filter(r => r.role === "spectator").map(r => r.userId);
  const base = { rankingManual: false, absentPlayerIds: [] as string[], ...(spectatorAttendedIds.length > 0 && { spectatorAttendedIds }) };
  // Gleiche Regel wie in der Abschluss-Route
  if (!hasWinnerFor(rewardEventTypeOfEvent(event), eventHasPlacement(event))) return { kind: "complete", body: { ...base, finalRanking: [], finalRankingGroups: [] } };

  const seriesStatConfig = parse<AutoStatConfig>(event.series?.seriesStatConfig);
  const r = resolveEventRanking({ ...event, seriesStatConfig });
  const isAvg = event.format === "avg_stats";
  if (!isAvg && !r.defaultWinnerStatField) return { kind: "hold", reason: "Es ist kein Wert festgelegt, der über den Sieg entscheidet" };
  const players = event.registrations.filter(x => x.role !== "spectator" && played.has(x.userId)).map(x => x.userId);
  const { sorted, tied } = autoRanking(players, {
    isAvg, field: r.defaultWinnerStatField, direction: r.defaultAvgDirection,
    userStats: r.userStats, userAvgScore: r.userAvgScore, userAvgPlace: r.userAvgPlace,
  });
  return {
    kind: "complete",
    body: {
      ...base,
      ...(isAvg ? { avgWinnerDirection: r.defaultAvgDirection } : { winnerStatField: r.defaultWinnerStatField }),
      ...(seriesStatConfig?.defaultWinnerTargetField && { seriesWinnerTargetField: seriesStatConfig.defaultWinnerTargetField }),
      finalRanking: sorted, finalRankingGroups: computeGroups(sorted, tied),
    },
  };
}
