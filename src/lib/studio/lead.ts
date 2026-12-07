/**
 * Event-Leitung aus OMA Hub Studio (Desktop-App): Wer ein Event verwalten darf (Ersteller, Captain, Mod/Admin),
 * kann es in der App "leiten" — Runden/Matches ansehen und anlegen, Ergebnisse direkt endgültig eintragen
 * (z. B. aus einem Scoreboard-Screenshot). Die Rechte prüft canManageEvent wie auf der Website.
 *
 * Reine Logik (buildRoundEntries) ist ohne Datenbank testbar.
 */
import { TEAM_KEY, teamOf } from "@/lib/tournaments/match-teams";

export type LeadRelation = "own" | "enemy";
export type LeadWinner = "own" | "enemy" | "draw";
export type LeadPlayer = { userId: string; stats: Record<string, number>; team?: LeadRelation | null };

const LETTER: Record<LeadRelation, "A" | "B"> = { own: "A", enemy: "B" };

function cleanNumbers(stats: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!stats || typeof stats !== "object" || Array.isArray(stats)) return out;
  for (const [k, v] of Object.entries(stats as Record<string, unknown>)) {
    if (k.startsWith("_") || k === "Match Win") continue; // Team und Sieg bestimmt die Leitung selbst
    const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
    if (Number.isFinite(n) && n >= 0 && n <= 1_000_000) out[k.slice(0, 40)] = Math.round(n);
  }
  return out;
}

export function isLeadWinner(v: unknown): v is LeadWinner {
  return v === "own" || v === "enemy" || v === "draw";
}

/**
 * Neue Stats aller Einträge einer Runde (wie die Turnierverwaltung der Website, buildFfaEntries):
 *  - gemeldete Spieler: Werte übernehmen (bestehende andere Felder bleiben)
 *  - Match Win mit Teams: "Eigenes Team" = A, Gegner = B; Sieger bekommen 1, alle anderen 0
 *    (auch Einträge, die nicht im Bild waren, aber schon ein Team haben)
 *  - Match Win ohne Teams: alle zusammen — Sieg ("own") = 1 für alle, sonst 0
 *  - ohne Sieger-Angabe bleibt Match Win unverändert
 */
export function buildRoundEntries(opts: {
  entries: { id: string; userId: string | null; stats: Record<string, unknown> | null }[];
  players: LeadPlayer[];
  trackMatchWin: boolean;
  winner: LeadWinner | null;
}): { id: string; statsJson: Record<string, number | string> | null }[] {
  const { entries, players, trackMatchWin, winner } = opts;
  const byUser = new Map(players.map((p) => [p.userId, p]));
  const usesTeams = trackMatchWin && players.some((p) => p.team === "own" || p.team === "enemy");
  const winLetter = winner === "own" || winner === "enemy" ? LETTER[winner] : null;
  return entries.map((e) => {
    const out: Record<string, number | string> = { ...((e.stats ?? {}) as Record<string, number | string>) };
    const p = e.userId ? byUser.get(e.userId) : undefined;
    if (p) Object.assign(out, cleanNumbers(p.stats));
    if (trackMatchWin) {
      if (usesTeams) {
        if (p?.team === "own" || p?.team === "enemy") out[TEAM_KEY] = LETTER[p.team];
        const t = teamOf(out);
        if (winner && t) out["Match Win"] = winLetter && t === winLetter ? 1 : 0;
      } else if (winner) {
        delete out[TEAM_KEY];
        out["Match Win"] = winner === "own" ? 1 : 0;
      }
    }
    return { id: e.id, statsJson: Object.keys(out).length ? out : null };
  });
}

/** Spieler-Angaben aus der Anfrage säubern */
export function cleanLeadPlayers(v: unknown): LeadPlayer[] {
  if (!Array.isArray(v)) return [];
  const out: LeadPlayer[] = [];
  for (const raw of v.slice(0, 64)) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    if (typeof r.userId !== "string" || !r.userId) continue;
    out.push({
      userId: r.userId,
      stats: cleanNumbers(r.stats),
      team: r.team === "own" || r.team === "enemy" ? r.team : null,
    });
  }
  return out;
}
