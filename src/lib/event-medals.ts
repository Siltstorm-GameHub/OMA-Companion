// ============================================
// Medaillen je Mitglied (Rangliste): wie oft Platz 1, 2 und 3 bei abgeschlossenen Events
// ============================================
// Gold = Event-Sieger (wie bisher bei "Siege": eventWinnerIds → eventWinnerId → erste Platzierungsgruppe),
// Silber/Bronze = Platz 2/3 der Endplatzierung. Gleichstand wie im Sport (1, 1, 3): wer sich Platz 2 teilt,
// bekommt beide Silber, Platz 3 entfällt dann nicht. Team-Events speichern die Platzierung schon je Spieler.
// Reine Funktionen — getestet in event-medals.test.ts.

export type Medals = { gold: number; silver: number; bronze: number };

type Completion = {
  eventWinnerIds?: string[];
  eventWinnerId?: string;
  finalRankingGroups?: string[][] | null;
  finalRanking?: string[];
};

/** Platz 1–3 je User für EIN Event (andere Plätze fehlen in der Map) */
export function eventMedalPlaces(data: Completion): Map<string, 1 | 2 | 3> {
  const groups = Array.isArray(data.finalRankingGroups) && data.finalRankingGroups.length
    ? data.finalRankingGroups.filter(g => Array.isArray(g) && g.length > 0)
    : (Array.isArray(data.finalRanking) ? data.finalRanking : []).map(id => [id]);
  const winners: string[] =
    data.eventWinnerIds ??
    (data.eventWinnerId ? [data.eventWinnerId] : null) ??
    groups[0] ??
    [];

  const out = new Map<string, 1 | 2 | 3>();
  for (const id of winners) out.set(id, 1);
  let pos = 1;
  for (const g of groups) {
    if (pos > 3) break;
    // Platz 2/3 aus der Endplatzierung; Gold kommt nur von den Siegern (Sieger-Ermittlung kann z.B. per Wert entscheiden)
    if (pos >= 2) for (const id of g) if (!out.has(id)) out.set(id, pos as 2 | 3);
    pos += g.length;
  }
  return out;
}

/** Medaillen aller User über viele Events (completionData als JSON-Text, kaputte Einträge werden übersprungen) */
export function medalCounts(completions: (string | null)[]): Map<string, Medals> {
  const out = new Map<string, Medals>();
  for (const raw of completions) {
    if (!raw) continue;
    let data: Completion;
    try { data = JSON.parse(raw); } catch { continue; }
    if (!data || typeof data !== "object") continue;
    for (const [uid, place] of eventMedalPlaces(data)) {
      const m = out.get(uid) ?? { gold: 0, silver: 0, bronze: 0 };
      if (place === 1) m.gold++; else if (place === 2) m.silver++; else m.bronze++;
      out.set(uid, m);
    }
  }
  return out;
}

type PlaceCompletion = Completion & { excludedUserIds?: string[] | null; absentPlayerIds?: string[] | null; notHeld?: boolean };

/**
 * Platz EINES Users in EINEM Event — dieselbe Logik wie die Medaillen der Rangliste (eventMedalPlaces):
 * Sieger (eventWinnerIds …) sind Platz 1, sonst zählt die Endplatzierung mit Gleichstand wie im Sport.
 * Team-Events speichern die Platzierung je Team: teamId = die Team-Meldung des Users.
 * null = nicht platziert (keine Platzierung, nicht da, ausgeschlossen, "Fand nicht statt").
 * total = Anzahl gewerteter Plätze (Spieler bzw. Teams).
 */
export function userEventPlace(data: PlaceCompletion, userId: string, teamId?: string | null): { place: number; total: number } | null {
  if (!data || data.notHeld === true) return null;
  if (data.excludedUserIds?.includes(userId) || data.absentPlayerIds?.includes(userId)) return null;
  const groups = Array.isArray(data.finalRankingGroups) && data.finalRankingGroups.length
    ? data.finalRankingGroups.filter(g => Array.isArray(g) && g.length > 0)
    : (Array.isArray(data.finalRanking) ? data.finalRanking : []).map(id => [id]);
  const total = groups.reduce((n, g) => n + g.length, 0);
  const winners: string[] | null = data.eventWinnerIds ?? (data.eventWinnerId ? [data.eventWinnerId] : null);
  if (winners?.includes(userId)) return { place: 1, total: Math.max(total, 1) };
  let pos = 1;
  for (const g of groups) {
    if (g.includes(userId) || (!!teamId && g.includes(teamId))) {
      // Bestimmt ein Wert den Sieger, ist der Erste der Liste nicht automatisch Sieger
      return { place: winners && pos === 1 ? 2 : pos, total };
    }
    pos += g.length;
  }
  return null;
}

/** Siege eines Users über viele Events (wie Gold in der Rangliste) */
export function userWinCount(completions: (string | null)[], userId: string): number {
  let n = 0;
  for (const raw of completions) {
    if (!raw) continue;
    try { if (eventMedalPlaces(JSON.parse(raw)).get(userId) === 1) n++; } catch { /* kaputt */ }
  }
  return n;
}
