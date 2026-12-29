// Saisons einer Eventreihe (EventSeries mit gemeinsamer groupId): eingefrorene Endtabelle,
// Endplatzierungen, All-Time-Tabelle über alle Saisons, Stat-Aliase und die Turniervorlage, die neue
// Termine der Reihe übernehmen. Reine Funktionen ohne DB-Zugriff (siehe series-seasons.test.ts).

import {
  computeStatStandings, mergeStandingRows,
  type LegacyStandingRow, type SeriesEventForStandings, type SeriesStandingRow, type StatConfig,
  EVENT_WINS_FIELD,
} from "./series-event-points";
import { winnerCounterFields, type TableScoringConfig } from "./table-scoring";
import { parseGroupStageConfig, type GroupStageConfig } from "./tournaments/groupStage";
import { sanitizeCheckInMinutes } from "./checkin";
import { sanitizeCommunityGoal, type CommunityGoal } from "./community-goal";

/** Beim Abschluss gespeicherte Endtabelle der Saison (seriesCompletionData.finalStandings). */
export type SeasonSnapshot = {
  rows: SeriesStandingRow[];
  capturedAt: string;
};

export type SeriesCompletion = {
  overallWinnerIds?: string[] | null;
  finalRanking?: string[] | null;
  finalRankingGroups?: string[][] | null;
  pollWinnerIds?: string[] | null;
  pollLabel?: string | null;
  pollBonusCoins?: number | null;
  pollBonusRankPoints?: number | null;
  pollExcludedUserIds?: string[] | null;
  pollPhaseComplete?: boolean;
  placementRewards?: { userId: string; place: number; coins: number; rankPoints: number }[] | null;
  lockedAt?: string;
  finalStandings?: SeasonSnapshot | null;
  /** Offene Termine, die beim Anlegen der nächsten Saison in diese verschoben werden */
  pendingMoveEventIds?: string[] | null;
};

export function parseSeriesCompletion(json: string | null | undefined): SeriesCompletion {
  if (!json) return {};
  try {
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === "object" ? parsed as SeriesCompletion : {};
  } catch { return {}; }
}

// ── Vorbereitete Folgesaison (status "planned", lib/series-planned-season.ts) ──

/** Was der Assistent beim Vorbereiten festgelegt hat, aber nicht an der Reihe selbst steht.
 *  Gespeichert in seriesCompletionData der vorbereiteten Saison (dort sonst leer), beim Start gelöscht. */
export type PlannedStart = {
  /** Art der Termine: Community-Event oder Turnier */
  eventType: "community" | "tournament";
  /** Nur ohne feste Regel: beim Start gleich einen ersten Termin anlegen */
  createFirstEvent: boolean;
};

export function serializePlannedStart(p: PlannedStart): string {
  return JSON.stringify({ plannedStart: p });
}

export function parsePlannedStart(json: string | null | undefined): PlannedStart {
  let raw: Partial<PlannedStart> = {};
  try { raw = (json ? (JSON.parse(json) as { plannedStart?: Partial<PlannedStart> }).plannedStart : null) ?? {}; } catch { /* Standard */ }
  return {
    eventType: raw.eventType === "tournament" ? "tournament" : "community",
    createFirstEvent: raw.createFirstEvent !== false,
  };
}

export function parseStatConfig(json: string | null | undefined): StatConfig {
  try {
    const cfg = json ? JSON.parse(json) as StatConfig | null : null;
    if (cfg && typeof cfg === "object") return { ...cfg, participationPoints: cfg.participationPoints ?? 0, stats: cfg.stats ?? [] };
  } catch { /* Fallback unten */ }
  return { participationPoints: 0, stats: [] };
}

export function parseLegacyStandings(json: string | null | undefined): LegacyStandingRow[] {
  try {
    const rows = json ? JSON.parse(json) : [];
    return Array.isArray(rows) ? rows as LegacyStandingRow[] : [];
  } catch { return []; }
}

/** Ein Termin gilt als offen, solange seine Spielphase nicht abgeschlossen ist. */
export function isOpenSeasonEvent(ev: { status: string; completionData: string | null }): boolean {
  if (ev.status === "finished" || ev.status === "cancelled") return false;
  if (!ev.completionData) return true;
  try { return (JSON.parse(ev.completionData) as { gamePhaseComplete?: boolean }).gamePhaseComplete !== true; }
  catch { return true; }
}

type SeasonInput = {
  status: string;
  seriesStatConfig: string | null;
  legacyStandings: string | null;
  seriesCompletionData: string | null;
  events: SeriesEventForStandings[];
};

/** Tabelle einer Saison: bei abgeschlossenen Saisons die beim Abschluss gespeicherte Endtabelle, sonst
 *  (aktive Saison oder Abschluss vor Einführung der Endtabelle) live berechnet — jeweils mit der
 *  Konfiguration und dem Altstand DIESER Saison. */
export function seasonStandings(season: SeasonInput): SeriesStandingRow[] {
  const live = () => computeStatStandings(season.events, parseStatConfig(season.seriesStatConfig), parseLegacyStandings(season.legacyStandings)).rows;
  if (season.status === "archived") {
    const snap = parseSeriesCompletion(season.seriesCompletionData).finalStandings;
    if (snap?.rows) {
      // Ältere Endtabellen kennen die Spalte "Event-Siege" noch nicht — nur diese Zahl nachtragen
      if (snap.rows.some(r => r.stats[EVENT_WINS_FIELD])) return snap.rows;
      const wins = new Map(live().map(r => [r.userId, r.stats[EVENT_WINS_FIELD] ?? 0]));
      return snap.rows.map(r => wins.get(r.userId) ? { ...r, stats: { ...r.stats, [EVENT_WINS_FIELD]: wins.get(r.userId)! } } : r);
    }
  }
  return live();
}

/** Endplatzierung je User aus dem Saison-Abschluss (Gleichstand = gleicher Platz). */
export function seasonPlacements(completion: SeriesCompletion): Map<string, number> {
  const groups = completion.finalRankingGroups?.length
    ? completion.finalRankingGroups
    : (completion.finalRanking ?? []).map(id => [id]);
  const map = new Map<string, number>();
  let place = 1;
  for (const group of groups) {
    for (const uid of group) if (!map.has(uid)) map.set(uid, place);
    place += group.length;
  }
  return map;
}

// ── Stat-Aliase ─────────────────────────────────────────────────────────────

export type StatAliases = Record<string, string>;

export function parseStatAliases(json: string | null | undefined): StatAliases {
  try {
    const raw = json ? JSON.parse(json) : {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out: StatAliases = {};
    for (const [from, to] of Object.entries(raw)) {
      if (typeof to === "string" && to && from && to !== from) out[from] = to;
    }
    return out;
  } catch { return {}; }
}

/** Zielfeld eines Stats (Alias-Ketten werden aufgelöst, Zyklen abgebrochen). */
export function resolveStatAlias(field: string, aliases: StatAliases): string {
  let cur = field;
  const seen = new Set<string>([cur]);
  while (aliases[cur] && !seen.has(aliases[cur])) { cur = aliases[cur]; seen.add(cur); }
  return cur;
}

export function applyStatAliases(rows: SeriesStandingRow[], aliases: StatAliases): SeriesStandingRow[] {
  if (Object.keys(aliases).length === 0) return rows;
  return rows.map(r => {
    const stats: Record<string, number> = {};
    for (const [f, v] of Object.entries(r.stats)) {
      const target = resolveStatAlias(f, aliases);
      stats[target] = (stats[target] ?? 0) + v;
    }
    return { ...r, stats };
  });
}

// ── Umfrage-Felder ──────────────────────────────────────────────────────────

const POLL_COUNTER_SUFFIX = /^(.+)_(Abstimmungen|Siegerpunkte|Teilnahmepunkte)$/;

/** Über alle Umfragen eines Termins gezählt */
const POLL_TOTAL_FIELDS = new Set(["Umfrage-Teilnahmen", "Umfrage-Teilnahmepunkte"]);

/** Interne Umfragezähler ("MVP_Abstimmungen", "Umfrage-Teilnahmen"): nichts für Tabellen und Auswahllisten. */
export function isPollCounterField(field: string): boolean {
  return POLL_TOTAL_FIELDS.has(field) || POLL_COUNTER_SUFFIX.test(field);
}

/** Anzeigenamen der Umfragesiege: Feld "MVP" zählt Siege der Umfrage "MVP", wenn es deren Zähler gibt. */
export function pollWinLabels(fields: Iterable<string>): Record<string, string> {
  const all = new Set(fields);
  const out: Record<string, string> = {};
  for (const f of all) {
    const label = POLL_COUNTER_SUFFIX.exec(f)?.[1];
    if (label && all.has(label)) out[label] = `${label} (Umfrage-Siege)`;
  }
  return out;
}

// ── All-Time-Tabelle ────────────────────────────────────────────────────────

export const ALL_TIME_SEASONS_COL = "Saisons";
export const ALL_TIME_TITLES_COL = "Titel";
export const ALL_TIME_AVG_PLACE_COL = "Ø Platz";
export const ALL_TIME_COLS = [ALL_TIME_SEASONS_COL, ALL_TIME_TITLES_COL, ALL_TIME_AVG_PLACE_COL];

/**
 * Fasst die Saisons zur All-Time-Tabelle zusammen und ergänzt je User:
 * - "Saisons": Anzahl Saisons mit Mitspieler-Teilnahme
 * - "Titel": Anzahl Gesamtsiege (Platz 1 im Saison-Abschluss)
 * - "Ø Platz": durchschnittliche Endplatzierung über die abgeschlossenen Saisons (eine Nachkommastelle)
 */
export function buildAllTimeStandings(
  seasons: { rows: SeriesStandingRow[]; placements: Map<string, number> | null }[],
  aliases: StatAliases = {},
  /** "Neuester Wert"-Stats (latestStatFields) — in der All-Time-Tabelle zählt die neueste Saison */
  latestFields: Set<string> = new Set(),
): SeriesStandingRow[] {
  const latest = new Set([...latestFields].map(f => resolveStatAlias(f, aliases)));
  const merged = mergeStandingRows(seasons.map(s => applyStatAliases(s.rows, aliases)), latest);
  return merged.map(row => {
    let played = 0;
    let titles = 0;
    let placeSum = 0;
    let placeCount = 0;
    for (const s of seasons) {
      const r = s.rows.find(x => x.userId === row.userId);
      if (r && r.participations > 0) played++;
      const place = s.placements?.get(row.userId);
      if (place != null) {
        placeSum += place;
        placeCount++;
        if (place === 1) titles++;
      }
    }
    const stats = { ...row.stats };
    // Eigene Spalten überschreiben gleichnamige Stats bewusst — sie sind fest für die All-Time-Tabelle reserviert
    stats[ALL_TIME_SEASONS_COL] = played;
    stats[ALL_TIME_TITLES_COL] = titles;
    stats[ALL_TIME_AVG_PLACE_COL] = placeCount > 0 ? Math.round((placeSum / placeCount) * 10) / 10 : 0;
    return { ...row, stats };
  });
}

/**
 * Alte Siegesspalten für die All-Time-Tabelle: Sie entfallen dort, weil "Event-Siege" alle Saisons zählt. Führt eine
 * Saison den gleichen Namen als normale Statistik (mit erfassten Werten, nicht nur als übrig gebliebene Spalte) oder wurde die Spalte mit einer solchen zusammengeführt, bleibt sie.
 */
export function foldWinColumns(
  seasons: SeasonInput[], aliases: StatAliases,
): { hidden: Set<string>; aliases: StatAliases } {
  const counters = new Set<string>();
  const otherUse = new Set<string>();
  const parsed = seasons.map(season => {
    const cfg = parseStatConfig(season.seriesStatConfig);
    const own = new Set(winnerCounterFields(cfg as TableScoringConfig, season.events));
    for (const f of own) counters.add(f);
    return { season, cfg, own };
  });
  for (const { season, cfg, own } of parsed) {
    const shared = cfg.stats.map(st => st.field).filter(f => counters.has(f) && !own.has(f));
    if (shared.length === 0) continue;
    const rows = seasonStandings(season);
    for (const f of shared) if (rows.some(r => r.stats[f])) otherUse.add(f);
  }
  const isCounter = (f: string) => f === EVENT_WINS_FIELD || (counters.has(f) && !otherUse.has(f));
  // Untereinander oder mit "Event-Siege" zusammengeführte Zähler würden Siege doppelt zählen
  const kept = Object.fromEntries(Object.entries(aliases).filter(([from]) => !(isCounter(from) && isCounter(resolveStatAlias(from, aliases)))));
  return { hidden: new Set([...counters].filter(f => isCounter(f) && !(f in kept))), aliases: kept };
}

/** Badges für die Tabelle der neuen Saison: Platz 1–3 der direkten Vorsaison. */
export function previousSeasonBadges(placements: Map<string, number>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [uid, place] of placements) {
    if (place === 1) out[uid] = "Titelverteidiger";
    else if (place <= 3) out[uid] = `Vorsaison ${place}.`;
  }
  return out;
}

// ── Turniervorlage ──────────────────────────────────────────────────────────

export type TournamentTemplate = {
  groupStage?: GroupStageConfig | null;
  checkInEnabled?: boolean;
  checkInMinutes?: number;
  matchResultPoints?: { win: number; draw: number } | null;
  /** Community-Ziel (nur Format "coop_stats"/Punktewertung) — jeder neue Termin übernimmt es als
   *  Vorbelegung in seine statConfigJson und kann es dort anpassen, siehe lib/community-goal.ts */
  communityGoal?: CommunityGoal | null;
};

export function parseTournamentTemplate(json: string | null | undefined): TournamentTemplate {
  if (!json) return {};
  try {
    const raw = JSON.parse(json) as Record<string, unknown>;
    if (!raw || typeof raw !== "object") return {};
    const out: TournamentTemplate = {};
    const gs = raw.groupStage ? parseGroupStageConfig(JSON.stringify(raw.groupStage)) : null;
    if (gs) out.groupStage = gs;
    if (raw.checkInEnabled === true) {
      out.checkInEnabled = true;
      out.checkInMinutes = sanitizeCheckInMinutes(raw.checkInMinutes);
    }
    const mrp = raw.matchResultPoints as { win?: unknown; draw?: unknown } | null | undefined;
    if (mrp && typeof mrp === "object") {
      out.matchResultPoints = {
        win: Math.max(0, Math.floor(Number(mrp.win) || 0)),
        draw: Math.max(0, Math.floor(Number(mrp.draw) || 0)),
      };
    }
    const goal = sanitizeCommunityGoal(raw.communityGoal);
    if (goal) out.communityGoal = goal;
    return out;
  } catch { return {}; }
}

export function serializeTournamentTemplate(t: TournamentTemplate): string | null {
  const clean = parseTournamentTemplate(JSON.stringify(t));
  return Object.keys(clean).length > 0 ? JSON.stringify(clean) : null;
}

/** Event-Felder, die ein neuer Termin aus der Vorlage übernimmt (nur passend zum Format).
 *  statFields: Stat-Felder des Termins — das Community-Ziel übernimmt nur Felder, die es dort gibt. */
export function templateEventFields(t: TournamentTemplate, format: string | null | undefined, statFields?: string[]): {
  groupStageJson?: string;
  checkInEnabled?: boolean;
  checkInMinutes?: number;
  pointsConfig?: string;
} {
  const out: ReturnType<typeof templateEventFields> = {};
  if (format === "group_knockout" && t.groupStage) out.groupStageJson = JSON.stringify(t.groupStage);
  if (t.checkInEnabled) {
    out.checkInEnabled = true;
    out.checkInMinutes = sanitizeCheckInMinutes(t.checkInMinutes);
  }
  if ((format === "round_robin" || format === "liga") && t.matchResultPoints) {
    out.pointsConfig = JSON.stringify(t.matchResultPoints);
  }
  // Community-Ziel wird NICHT kopiert: Termine erben es live aus der Vorlage (lib/event-goal.ts) und
  // speichern nur Abweichungen. statFields bleibt als Parameter für Aufrufer erhalten.
  void statFields;
  return out;
}
