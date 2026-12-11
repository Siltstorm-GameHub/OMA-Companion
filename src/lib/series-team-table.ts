// ============================================
// Team-Tabelle einer Reihe (Team-Modus, lib/team-entries.ts)
// ============================================
// Wertet die abgeschlossenen Termine einer Reihe aus, bei denen Teams angetreten sind. Je Termin zählt der
// Platz des Teams in der finalen Platzierung (Gleichstand = gleicher Platz). Teams werden über das Team
// (Squad) zusammengefasst, damit dasselbe Team über alle Termine eine Zeile hat; aufgelöste Teams über
// ihren Namen. Reine Anzeige: Die Tabelle zahlt nichts aus.
// Reine Funktionen ohne DB, auch im Client nutzbar.

/** Punkte je Platz (Platz 1 bis 4), jedes weitere Team bekommt TEAM_TABLE_PARTICIPATION. */
export const TEAM_TABLE_PLACE_POINTS = [10, 7, 5, 3] as const;
export const TEAM_TABLE_PARTICIPATION = 1;

export function teamTablePoints(place: number): number {
  return TEAM_TABLE_PLACE_POINTS[place - 1] ?? TEAM_TABLE_PARTICIPATION;
}

export type TeamTableTerm = {
  /** Platzierung als Gruppen (Gleichstand in einer Gruppe), IDs von Team-Meldungen oder Spielern */
  groups: string[][];
  entries: { id: string; squadId: string | null; name: string }[];
  /** Spieler → Team-Meldung (für Formate, die Spieler platzieren, z. B. Punktewertung) */
  teamOfUser: Map<string, string>;
};

export type TeamTableRow = {
  key: string; squadId: string | null; name: string;
  points: number; played: number; wins: number; podiums: number; bestPlace: number | null;
};

/** Platzierung eines Termins aus completionData.finalRankingGroups bzw. finalRankingJson. */
export function termRankingGroups(completionData: string | null, finalRankingJson: string | null): string[][] {
  try {
    const c = completionData ? JSON.parse(completionData) as { finalRankingGroups?: unknown } : null;
    if (Array.isArray(c?.finalRankingGroups) && c.finalRankingGroups.length > 0) {
      return (c.finalRankingGroups as unknown[]).filter(Array.isArray).map(g => (g as unknown[]).filter((x): x is string => typeof x === "string"));
    }
  } catch { /* weiter mit finalRankingJson */ }
  try {
    const r = finalRankingJson ? JSON.parse(finalRankingJson) as unknown : null;
    return Array.isArray(r) ? r.filter((x): x is string => typeof x === "string").map(id => [id]) : [];
  } catch { return []; }
}

/** Platz je Team-Meldung in einem Termin (Gleichstand = gleicher Platz). Ungewertete Teams fehlen. */
export function termPlaces(term: TeamTableTerm): Map<string, number> {
  const ids = new Set(term.entries.map(e => e.id));
  const placeOf = new Map<string, number>();
  let place = 1;
  for (const group of term.groups) {
    const teams = new Set(group.map(id => (ids.has(id) ? id : term.teamOfUser.get(id))).filter((x): x is string => !!x && !placeOf.has(x)));
    for (const t of teams) placeOf.set(t, place);
    place += teams.size;
  }
  return placeOf;
}

export function computeTeamTable(terms: TeamTableTerm[]): TeamTableRow[] {
  const rows = new Map<string, TeamTableRow>();
  for (const term of terms) {
    const placeOf = termPlaces(term);
    for (const entry of term.entries) {
      const key = entry.squadId ?? `name:${entry.name}`;
      const row = rows.get(key) ?? { key, squadId: entry.squadId, name: entry.name, points: 0, played: 0, wins: 0, podiums: 0, bestPlace: null };
      row.name = entry.name;
      row.played += 1;
      const p = placeOf.get(entry.id);
      row.points += p ? teamTablePoints(p) : TEAM_TABLE_PARTICIPATION;
      if (p === 1) row.wins += 1;
      if (p && p <= 3) row.podiums += 1;
      if (p && (row.bestPlace === null || p < row.bestPlace)) row.bestPlace = p;
      rows.set(key, row);
    }
  }
  return [...rows.values()].sort((a, b) =>
    b.points - a.points || b.wins - a.wins || b.podiums - a.podiums || a.name.localeCompare(b.name));
}
