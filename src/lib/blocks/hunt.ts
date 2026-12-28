// ============================================
// OMA Blocks — Jagd auf den nächsten Platz (rein, für Anzeige im Spiel und Endbildschirm)
// ============================================
// Während der Runde zeigt die Kopfzeile immer das nächste Etappenziel: erst den eigenen Monatsbestwert,
// danach den nächsten Spieler der Monatsrangliste oder das nächste Monatsziel, je nachdem, was näher liegt.

export interface Rival { userId: string; name: string; image: string | null; score: number }
export interface HuntGoal { score: number; label: string }

export type Milestone =
  | { kind: "best"; at: number }
  | { kind: "rival"; at: number; place: number; rival: Rival }
  | { kind: "goal"; at: number; goal: HuntGoal };

/** Alle Etappenziele, aufsteigend. `rivals`: Monatsrangliste ohne einen selbst. */
export function milestones(best: number, rivals: Rival[], goals: HuntGoal[]): Milestone[] {
  const list: Milestone[] = best > 0 ? [{ kind: "best", at: best + 1 }] : [];
  for (const r of rivals) {
    if (r.score < best) continue; // schon überholt
    list.push({ kind: "rival", at: r.score + 1, place: placeFor(r.score + 1, rivals), rival: r });
  }
  for (const g of goals) if (g.score > best) list.push({ kind: "goal", at: g.score, goal: g });
  return list.sort((a, b) => a.at - b.at);
}

/** Platz mit diesem Punktestand. Bei Gleichstand liegt vorn, wer ihn zuerst hatte, also die anderen. */
export function placeFor(score: number, rivals: Rival[]): number {
  return 1 + rivals.filter((r) => r.score >= score).length;
}

export function nextMilestone(score: number, list: Milestone[]): { next: Milestone; left: number; pct: number } | null {
  const next = list.find((m) => m.at > score);
  if (!next) return null;
  const from = list.reduce((max, m) => (m.at <= score ? Math.max(max, m.at) : max), 0);
  return { next, left: next.at - score, pct: Math.max(0, Math.min(100, ((score - from) / (next.at - from)) * 100)) };
}

const WEIGHT = { rival: 3, goal: 2, best: 1 } as const;

/** Wichtigstes Etappenziel, das zwischen zwei Punkteständen geschafft wurde (ein Zug kann mehrere bringen) */
export function passedMilestone(before: number, after: number, list: Milestone[]): Milestone | null {
  const passed = list.filter((m) => m.at > before && m.at <= after);
  return passed.sort((a, b) => WEIGHT[b.kind] - WEIGHT[a.kind] || b.at - a.at)[0] ?? null;
}

export interface RankRow { place: number; rival: Rival | null; score: number }

/** Ausschnitt der Rangliste um den eigenen Platz (rival = null ist man selbst) */
export function rankAround(score: number, rivals: Rival[], size = 3): RankRow[] {
  const place = placeFor(score, rivals), sorted = [...rivals].sort((a, b) => b.score - a.score);
  const rows: RankRow[] = sorted.map((r, i) => ({ place: i + 1 + (i + 1 >= place ? 1 : 0), rival: r, score: r.score }));
  rows.splice(place - 1, 0, { place, rival: null, score });
  const start = Math.max(0, Math.min(place - 1 - (size - 2), rows.length - size));
  return rows.slice(start, start + size);
}
