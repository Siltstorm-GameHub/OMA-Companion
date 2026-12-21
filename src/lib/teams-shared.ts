// Teams (im Code/DB: Squad) — Konstanten und Helfer, die Server und Client gemeinsam nutzen.
// In der Oberfläche heißt das Feature „Teams“. Das Prisma-Modell `Team` ist etwas anderes
// (Team A/B innerhalb eines einzelnen Turniers) und hat mit diesen Teams nichts zu tun.

/** Ein User darf in höchstens so vielen Teams sein — egal in welcher Rolle. */
export const MAX_TEAMS_PER_USER = 5;

export type TeamRole = "member" | "co_captain" | "captain";
export type TeamJoinMode = "open" | "request" | "invite";

export const TEAM_ROLE_LABELS: Record<TeamRole, string> = {
  captain: "Captain",
  co_captain: "Co-Captain",
  member: "Mitglied",
};

export const TEAM_JOIN_MODES: { value: TeamJoinMode; label: string; desc: string }[] = [
  { value: "open", label: "Offen", desc: "Jeder kann sofort beitreten." },
  { value: "request", label: "Auf Anfrage", desc: "Interessierte fragen an, Captain oder Co-Captain nehmen an." },
  { value: "invite", label: "Nur mit Einladung", desc: "Beitritt nur über eine Einladung oder den Einladungslink." },
];

export const TEAM_JOIN_MODE_LABELS: Record<TeamJoinMode, string> =
  Object.fromEntries(TEAM_JOIN_MODES.map(m => [m.value, m.label])) as Record<TeamJoinMode, string>;

export function normalizeJoinMode(value: unknown): TeamJoinMode {
  return value === "open" || value === "invite" ? value : "request";
}

export function normalizeTeamRole(value: unknown): TeamRole {
  return value === "captain" || value === "co_captain" ? value : "member";
}

/** Captain oder Co-Captain: verwalten Mitglieder und dürfen Events für das Team anlegen. */
export function isTeamLead(role: string | null | undefined): boolean {
  return role === "captain" || role === "co_captain";
}

/** Sortierung im Roster: Captain, Co-Captains, Mitglieder. */
export function teamRoleRank(role: string): number {
  return role === "captain" ? 0 : role === "co_captain" ? 1 : 2;
}

export const TEAM_NAME_MAX = 40;
export const TEAM_DESCRIPTION_MAX = 500;

// ─── Team-Modus von Events (lib/team-entries.ts) ─────────────────────────────

export const TEAM_SIZE_MAX = 20;

/** Eingaben des Team-Modus prüfen (Assistent, Editor, API). null = in Ordnung. */
export function teamModeProblem(v: { teamMode: boolean; teamSize: number | null; teamMaxRoster: number | null; maxTeams: number | null }): string | null {
  if (!v.teamMode) return null;
  if (!v.teamSize || !Number.isInteger(v.teamSize) || v.teamSize < 1 || v.teamSize > TEAM_SIZE_MAX) {
    return `Spieler je Team: eine ganze Zahl von 1 bis ${TEAM_SIZE_MAX}.`;
  }
  if (v.teamMaxRoster != null && (!Number.isInteger(v.teamMaxRoster) || v.teamMaxRoster < v.teamSize || v.teamMaxRoster > TEAM_SIZE_MAX * 2)) {
    return "Das Lineup (inkl. Ersatz) muss mindestens so groß sein wie ein Team.";
  }
  if (v.maxTeams != null && (!Number.isInteger(v.maxTeams) || v.maxTeams < 2)) return "Max. Teams muss eine ganze Zahl ab 2 sein.";
  return null;
}

/** "3 gegen 3, Lineup bis 5" — kurze Beschreibung für Karten und Zusammenfassungen. */
export function teamModeLabel(v: { teamSize: number | null; teamMaxRoster: number | null }): string {
  const size = v.teamSize ?? 1;
  const base = `${size} gegen ${size}`;
  return v.teamMaxRoster && v.teamMaxRoster > size ? `${base}, Lineup bis ${v.teamMaxRoster}` : base;
}

const intOrNull = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));

/** Team-Modus-Felder aus einem Request-Body (Anlegen/Bearbeiten). allowed=false → Team-Modus aus. */
export function parseTeamModeFields(body: Record<string, unknown>, allowed = true):
  { teamMode: boolean; teamSize: number | null; teamMaxRoster: number | null; maxTeams: number | null } | { error: string } {
  const teamMode = allowed && body.teamMode === true;
  if (!teamMode) return { teamMode: false, teamSize: null, teamMaxRoster: null, maxTeams: null };
  const v = { teamMode, teamSize: intOrNull(body.teamSize), teamMaxRoster: intOrNull(body.teamMaxRoster), maxTeams: intOrNull(body.maxTeams) };
  const problem = teamModeProblem(v);
  return problem ? { error: problem } : v;
}

/**
 * Rangliste aus Team-Meldungen auf Spieler übertragen: jede Team-Meldung wird zur Gruppe ihrer
 * Lineup-Spieler (alle teilen sich den Platz). Spieler-IDs in der Liste bleiben Einzelgruppen.
 */
export function expandTeamRanking(
  ranking: string[] | undefined, groups: string[][] | undefined, lineups: Map<string, string[]>,
): string[][] | undefined {
  const expand = (ids: string[]) => ids.flatMap(id => lineups.get(id) ?? [id]);
  if (groups?.length) return groups.map(expand).filter(g => g.length > 0);
  if (ranking?.length) return ranking.map(id => lineups.get(id) ?? [id]).filter(g => g.length > 0);
  return undefined;
}
