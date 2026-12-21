// ============================================
// Termin-Vorlage einer Reihe — Einstellungen, die jeder neu angelegte Termin übernimmt
// ============================================
// Sichtbar und bearbeitbar im Reiter "Termine" der Reihen-Verwaltung (statt sie still vom letzten
// Termin zu erben). Datum und Dauer kommen aus der Terminplanung (lib/series-schedule.ts); Spiel,
// Format, Umfragen, Stat-Felder und Turniervorlage aus den übrigen Reihen-Einstellungen.
// Fehlt die Vorlage (ältere Reihen), gilt wie bisher der letzte Termin (lib/series-generate.ts).
// Reine Funktionen ohne DB, auch im Client nutzbar.

export type TermTemplate = {
  /** Höchstzahl Spieler je Termin (null = unbegrenzt) */
  maxPlayers: number | null;
  /** Zuschauer können sich anmelden */
  spectatorMode: boolean;
  /** Belohnung für Zuschauer (nur mit spectatorMode) */
  spectatorReward: { coins: number; rankPoints: number };
  /** Team-Modus (lib/team-entries.ts): Teams mit Lineup statt Einzelspieler. maxPlayers gilt dann als
   *  "Max. Teams". Fehlt = Einzelspieler. */
  team?: { size: number; maxRoster: number | null } | null;
};

export const DEFAULT_TERM_TEMPLATE: TermTemplate = { maxPlayers: null, spectatorMode: false, spectatorReward: { coins: 5, rankPoints: 0 } };

const nonNegInt = (v: unknown, max: number) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0;
};

export function sanitizeTermTemplate(raw: unknown): TermTemplate | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const mp = r.maxPlayers == null || r.maxPlayers === "" ? null : Math.floor(Number(r.maxPlayers));
  const sr = (r.spectatorReward && typeof r.spectatorReward === "object" ? r.spectatorReward : {}) as Record<string, unknown>;
  const team = sanitizeTeam(r.team);
  return {
    maxPlayers: mp != null && Number.isFinite(mp) && mp >= 2 ? Math.min(mp, 10_000) : null,
    spectatorMode: r.spectatorMode === true,
    spectatorReward: { coins: nonNegInt(sr.coins, 1_000_000), rankPoints: nonNegInt(sr.rankPoints, 1_000) },
    ...(team && { team }),
  };
}

function sanitizeTeam(raw: unknown): { size: number; maxRoster: number | null } | null {
  if (!raw || typeof raw !== "object") return null;
  const t = raw as Record<string, unknown>;
  const size = Math.floor(Number(t.size));
  if (!Number.isFinite(size) || size < 1) return null;
  const s = Math.min(size, 20);
  const roster = t.maxRoster == null || t.maxRoster === "" ? null : Math.floor(Number(t.maxRoster));
  return { size: s, maxRoster: roster != null && Number.isFinite(roster) && roster >= s ? Math.min(roster, 40) : null };
}

export function parseTermTemplate(json: string | null | undefined): TermTemplate | null {
  if (!json) return null;
  try { return sanitizeTermTemplate(JSON.parse(json)); } catch { return null; }
}

/** Vorlage aus einem bestehenden Termin ablesen (Vorbelegung des Formulars bei älteren Reihen). */
export function templateFromEvent(ev: { maxPlayers: number | null; spectatorMode: boolean; spectatorRewardJson: string | null } | null | undefined): TermTemplate {
  if (!ev) return DEFAULT_TERM_TEMPLATE;
  let reward = DEFAULT_TERM_TEMPLATE.spectatorReward;
  try {
    const r = ev.spectatorRewardJson ? JSON.parse(ev.spectatorRewardJson) as { coins?: number; rankPoints?: number } : null;
    if (r) reward = { coins: nonNegInt(r.coins, 1_000_000), rankPoints: nonNegInt(r.rankPoints, 1_000) };
  } catch { /* Standard */ }
  const tm = ev as { teamMode?: boolean; teamSize?: number | null; teamMaxRoster?: number | null; maxTeams?: number | null };
  if (tm.teamMode) {
    return {
      maxPlayers: tm.maxTeams ?? null, spectatorMode: ev.spectatorMode, spectatorReward: reward,
      team: { size: tm.teamSize ?? 1, maxRoster: tm.teamMaxRoster ?? null },
    };
  }
  return { maxPlayers: ev.maxPlayers ?? null, spectatorMode: ev.spectatorMode, spectatorReward: reward };
}

/** Team-Modus-Felder eines Termins aus der Vorlage (immer vollständig, auch zum Ausschalten). */
export function templateTeamFields(t: TermTemplate): { teamMode: boolean; teamSize: number | null; teamMaxRoster: number | null; maxTeams: number | null } {
  return t.team
    ? { teamMode: true, teamSize: t.team.size, teamMaxRoster: t.team.maxRoster, maxTeams: t.maxPlayers }
    : { teamMode: false, teamSize: null, teamMaxRoster: null, maxTeams: null };
}

/** Event-Felder, die ein neuer Termin aus der Vorlage bekommt. */
export function templateTermFields(t: TermTemplate): {
  maxPlayers: number | null; spectatorMode: boolean; spectatorRewardJson: string | null;
  teamMode?: boolean; teamSize?: number | null; teamMaxRoster?: number | null; maxTeams?: number | null;
} {
  return {
    ...(t.team && templateTeamFields(t)),
    maxPlayers: t.team ? null : t.maxPlayers,
    spectatorMode: t.spectatorMode,
    spectatorRewardJson: t.spectatorMode ? JSON.stringify(t.spectatorReward) : null,
  };
}

/** Werte eines Reihen-Termins, die aus der Reihe kommen, solange der Termin nicht ausdrücklich abweicht:
 *  Spiel (feste Spiel der Reihe), Spielerzahl/Team-Modus (Termin-Vorlage), Regelwerk, Discord-Kanal. */
export const SERIES_INHERIT_KEYS = ["game", "players", "rules", "discord"] as const;
export type SeriesInheritKey = (typeof SERIES_INHERIT_KEYS)[number];

/** Liste aus dem Request ("inheritFromSeries") → gültige Schlüssel; alles andere wird ignoriert. */
export function seriesInheritKeys(raw: unknown): Set<SeriesInheritKey> {
  if (!Array.isArray(raw)) return new Set();
  return new Set(raw.filter((k): k is SeriesInheritKey => (SERIES_INHERIT_KEYS as readonly unknown[]).includes(k)));
}

/** Formularwerte eines neuen Termins aus der Reihe (Wizard) — Zahlen als Text wie in den Eingabefeldern. */
export function seriesTermDefaults(s: { fixedGame?: string | null; termTemplateJson?: string | null }): {
  game: string | null; maxPlayers: string; teamMode: boolean; teamSize: string; teamMaxRoster: string;
} {
  const t = parseTermTemplate(s.termTemplateJson);
  return {
    game: s.fixedGame ?? null,
    maxPlayers: t?.maxPlayers != null ? String(t.maxPlayers) : "",
    teamMode: !!t?.team,
    teamSize: t?.team ? String(t.team.size) : "",
    teamMaxRoster: t?.team?.maxRoster != null ? String(t.team.maxRoster) : "",
  };
}
