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
