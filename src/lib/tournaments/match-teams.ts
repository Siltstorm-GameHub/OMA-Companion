/**
 * Team A/B einer Runde aus einer Spieler-Meldung ableiten (Match Win mit zwei Teams).
 *
 * Die Turnierverwaltung speichert das Team je Spieler als "_team" ("A"/"B") im statsJson des Eintrags und gibt
 * "Match Win" 1 nur dem Siegerteam. Meldungen aus der Desktop-App kennen kein A/B, sondern nur, ob der gemeldete
 * Spieler im Team des Melders war ("own") oder im gegnerischen ("enemy") — das Scoreboard zeigt es aus Sicht des
 * Melders. Damit alle Meldungen einer Runde dieselben Buchstaben nutzen, wird an bereits Bekanntem ausgerichtet:
 *   1. Hat der Melder in dieser Runde schon ein Team: eigenes Team = sein Buchstabe, Gegner = der andere.
 *   2. Sonst, wenn schon ein Siegerteam bekannt ist (Eintrag mit Team und Match Win > 0) und die Meldung einen
 *      Sieg-Wert hat: Sieger bekommen dessen Buchstaben, Verlierer den anderen.
 *   3. Sonst: eigenes Team = A, Gegner = B.
 */
export const TEAM_KEY = "_team";
export type TeamLetter = "A" | "B";
export type TeamRelation = "own" | "enemy";

const other = (t: TeamLetter): TeamLetter => (t === "A" ? "B" : "A");

export function teamOf(stats: Record<string, unknown> | null | undefined): TeamLetter | null {
  const t = stats?.[TEAM_KEY];
  return t === "A" || t === "B" ? t : null;
}

export function teamForReport(opts: {
  /** Einträge der Runde (geparstes statsJson je Spieler) */
  entries: { userId: string | null; stats: Record<string, unknown> | null }[];
  submitterId: string;
  relation: TeamRelation;
  /** Match Win des gemeldeten Spielers (0/1), falls gemeldet */
  matchWin: number | null;
}): TeamLetter {
  const { entries, submitterId, relation, matchWin } = opts;
  const mine = teamOf(entries.find((e) => e.userId === submitterId)?.stats);
  if (mine) return relation === "own" ? mine : other(mine);
  if (matchWin != null) {
    const winner = entries.map((e) => (Number(e.stats?.["Match Win"]) > 0 ? teamOf(e.stats) : null)).find((t) => t);
    if (winner) return matchWin > 0 ? winner : other(winner);
  }
  return relation === "own" ? "A" : "B";
}

export function isTeamRelation(v: unknown): v is TeamRelation {
  return v === "own" || v === "enemy";
}
