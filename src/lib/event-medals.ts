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
  finalRankingGroups?: string[][];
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
