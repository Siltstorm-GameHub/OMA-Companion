/**
 * Statistiken für die Zusatzfolien beim Teilen von Events und Reihen (share-card/stats-cards.tsx).
 * Reine Funktionen ohne Datenbank — getestet in share-stats.test.ts. Personen stehen hier nur als IDs
 * (User oder Team-Meldung); Namen und Sichtbarkeit setzt die Karte.
 */
import { avgHeadline, computeAvgTotals, parseEntryStats, PLACEMENT_STAT_KEY, readStatValue, resolveAvgRanking } from "@/lib/avg-stats";
import { isNotHeld } from "@/lib/event-completion";
import { parseRanking } from "@/lib/event-display";
import { eventMedalPlaces } from "@/lib/event-medals";
import { eventHasPlacement } from "@/lib/event-placement";
import { formatDecimal } from "@/lib/format-number";
import {
  applyEventStatOverride, computeEventPoints, computeStatStandings, computeTurnierpunkte, eventPointsActive, EVENT_WINS_FIELD,
  latestStatFields, resolveRankStatField, sumLabel,
  type EventCompletionData, type LegacyStandingRow, type SeriesEventForStandings, type SeriesStandingRow, type StatConfig,
} from "@/lib/series-event-points";
import { isPollCounterField, parseStatConfig } from "@/lib/series-seasons";
import { computeLeagueStandings, leagueMemberIds } from "@/lib/tournaments/groupStage";
import { isBye, isPlayedDuel } from "@/lib/tournaments/progress";
import { isStatFormat } from "@/lib/tournaments/stat-rounds";

export interface Tile { value: string; label: string }
export interface Highlight { label: string; ids: string[]; value: string }
export interface RankLine { id: string; place: number; value?: string }

type Completion = EventCompletionData & { finalRanking?: string[] | null; finalRankingGroups?: string[][] | null; absentPlayerIds?: string[] | null };

export interface StatsMatch {
  id: string; round: number; position: number;
  player1Id: string | null; player2Id: string | null; winnerId: string | null;
  score1: number | null; score2: number | null;
  playedAt: Date | null; walkover: boolean;
  entries: { userId: string | null; statsJson: string | null }[];
}

export interface StatsEvent {
  type: string; format: string | null; seriesId: string | null;
  statFields: string | null; statConfigJson: string | null; seriesEventConfigJson: string | null;
  completionData: string | null; finalRankingJson: string | null;
  seriesStatConfig: string | null;
  registrations: { userId: string; role: string; teamEntryId: string | null }[];
  matches: StatsMatch[];
}

function parseCompletion(json: string | null): Completion {
  try { const v = json ? JSON.parse(json) : null; return v && typeof v === "object" ? v as Completion : {}; } catch { return {}; }
}

/** Quoten und Durchschnitte ergeben als Summe keinen Sinn */
const isRatio = (field: string) => /%|quote|rate\b|ø|durchschnitt|schnitt|k\/d|kda|accuracy|genauigkeit/i.test(field);

const count = (n: number, one: string, many: string) => `${formatDecimal(n)} ${n === 1 ? one : many}`;

function best(values: Map<string, number>, low = false): { ids: string[]; value: number } | null {
  const list = [...values];
  if (list.length === 0) return null;
  const value = low ? Math.min(...list.map(([, v]) => v)) : Math.max(...list.map(([, v]) => v));
  return { ids: list.filter(([, v]) => v === value).map(([id]) => id), value };
}

const add = (m: Map<string, number>, id: string, n: number) => m.set(id, (m.get(id) ?? 0) + n);

// ── Einzelnes Event ──────────────────────────────────────────────────────────

/** Alles, was mehrere Folien brauchen, einmal aus dem Event gelesen */
function readEvent(ev: StatsEvent) {
  const cd = parseCompletion(ev.completionData);
  const excluded = new Set(cd.excludedUserIds ?? []);
  const seriesCfg = parseStatConfig(ev.seriesStatConfig);
  const cfg = applyEventStatOverride(seriesCfg, ev.statConfigJson);
  const fields = parseRanking(ev.statFields).filter(f => f !== PLACEMENT_STAT_KEY && !f.startsWith("_"));
  const isAvg = ev.format === "avg_stats";
  const stats = isStatFormat(ev.format);
  const played = stats ? ev.matches.filter(m => m.playedAt) : ev.matches.filter(m => isPlayedDuel(m) && !isBye(m));
  // Summe je Statistik und Spieler
  const totals = new Map<string, Map<string, number>>();
  const single = new Map<string, Map<string, number>>();
  const latest = latestStatFields(seriesCfg);
  if (stats) for (const m of played) for (const e of m.entries) {
    if (!e.userId || excluded.has(e.userId)) continue;
    const s = parseEntryStats(e.statsJson);
    for (const f of fields) {
      const v = readStatValue(s, f);
      if (v === null) continue;
      const t = totals.get(f) ?? totals.set(f, new Map()).get(f)!;
      const one = single.get(f) ?? single.set(f, new Map()).get(f)!;
      one.set(e.userId, Math.max(one.get(e.userId) ?? -Infinity, v));
      if (latest.has(f)) t.set(e.userId, Math.max(t.get(e.userId) ?? -Infinity, v));
      else add(t, e.userId, v);
    }
  }
  const wins = new Map<string, number>();
  if (!stats) for (const m of played) if (m.winnerId) add(wins, m.winnerId, 1);
  const avgRanking = resolveAvgRanking(ev.completionData, ev.statConfigJson);
  const avg = isAvg ? computeAvgTotals(ev.matches, fields, avgRanking.placement) : null;
  /** Mehr davon ist schlechter (z.B. Tode): nicht als Bestwert zeigen */
  const negative = new Set(cfg.stats.filter(s => s.pointsPer < 0).map(s => s.field));
  return { cd, excluded, seriesCfg, cfg, fields, isAvg, stats, played, totals, single, wins, avg, avgRanking, negative, latest };
}

/** Wonach ein Event mit Werten gewertet wird, für beliebig viele seiner Matches ausrechenbar */
function eventScore(ev: StatsEvent, r: ReturnType<typeof readEvent>): { unit: string; short: string; low: boolean; of: (ms: StatsMatch[]) => Map<string, number> } {
  if (r.isAvg) {
    const { placement, direction } = r.avgRanking;
    return {
      unit: placement ? "Ø Platz" : "Ø Wert", short: "", low: placement || direction === "low",
      of: ms => new Map([...computeAvgTotals(ms, r.fields, placement)].flatMap(([id, t]) => { const v = avgHeadline(t, r.avgRanking); return v === null ? [] : [[id, v] as const]; })),
    };
  }
  if (eventPointsActive(r.cfg, { statFields: r.fields, seriesEventConfigJson: ev.seriesEventConfigJson, seriesCfg: r.seriesCfg, completionData: ev.completionData }))
    return { unit: "Punkte", short: "Pkt.", low: false, of: ms => new Map(Object.entries(computeTurnierpunkte(ms, r.cfg, ev.format ?? undefined))) };
  const chosen = (r.cd as { winnerStatField?: string }).winnerStatField;
  const field = chosen && r.fields.includes(chosen) ? chosen : resolveRankStatField(r.fields, ev.seriesEventConfigJson, r.seriesCfg);
  return {
    unit: field ?? "", short: field ?? "", low: false,
    of: ms => {
      const out = new Map<string, number>();
      if (field) for (const m of ms) if (m.playedAt) for (const e of m.entries) {
        const v = e.userId ? readStatValue(parseEntryStats(e.statsJson), field) : null;
        if (v === null) continue;
        if (r.latest.has(field)) out.set(e.userId!, Math.max(out.get(e.userId!) ?? -Infinity, v));
        else add(out, e.userId!, v);
      }
      return out;
    },
  };
}

/** Endplatzierung mit Gleichstand (1, 1, 3) und dem Wert, der sie erklärt */
export function eventRanking(ev: StatsEvent): RankLine[] {
  if (!eventHasPlacement(ev) || isNotHeld(ev.completionData)) return [];
  const r = readEvent(ev);
  const groups = r.cd.finalRankingGroups?.length ? r.cd.finalRankingGroups : parseRanking(ev.finalRankingJson).map(id => [id]);

  let valueOf: (id: string) => string | undefined = () => undefined;
  if (r.stats) {
    const score = eventScore(ev, r);
    const values = score.of(ev.matches);
    valueOf = id => { const v = values.get(id); return v === undefined ? undefined : r.avg ? `Ø ${formatDecimal(v)}` : `${formatDecimal(v)} ${score.short}`; };
  } else if (r.wins.size > 0) valueOf = id => count(r.wins.get(id) ?? 0, "Sieg", "Siege");

  const out: RankLine[] = [];
  let place = 1;
  for (const g of groups) {
    const ids = g.filter(id => !r.excluded.has(id));
    for (const id of ids) out.push({ id, place, value: valueOf(id) });
    place += ids.length;
  }
  return out;
}

export interface StandStep { label: string; axis: string; rows: { id: string; points: number; rank: number }[] }

/**
 * Stand nach jedem Match (Formate mit Werten) bzw. jedem Spieltag (Liga). Der letzte Stand folgt der Endplatzierung.
 * null, wo es keine laufende Rangliste gibt: K.O. und Gruppenphase, freies Spiel, nur ein Match.
 */
export function eventSteps(ev: StatsEvent): { steps: StandStep[]; unit: string; low: boolean } | null {
  const ranking = eventRanking(ev);
  if (ranking.length < 2) return null;
  const r = readEvent(ev);
  const order = new Map(ranking.map((x, i) => [x.id, i]));
  let steps: StandStep[], unit: string, low = false;
  if (r.stats) {
    const score = eventScore(ev, r);
    const rounds = [...r.played].sort((a, b) => a.position - b.position);
    ({ unit, low } = score);
    steps = rounds.map((_, i) => {
      const rows = [...score.of(rounds.slice(0, i + 1))].filter(([id]) => order.has(id)).map(([id, points]) => ({ id, points }))
        .sort((a, b) => (low ? a.points - b.points : b.points - a.points) || order.get(a.id)! - order.get(b.id)!);
      return { label: `Match ${i + 1}`, axis: `Match ${i + 1}`, rows: rows.map(x => ({ ...x, rank: rows.findIndex(y => y.points === x.points) + 1 })) };
    });
  } else if (ev.format === "round_robin" || ev.format === "liga") {
    const members = leagueMemberIds(ev.matches, ev.registrations.filter(x => x.role !== "spectator").map(x => x.teamEntryId ?? x.userId)).filter(id => order.has(id));
    const days = [...new Set(r.played.map(m => m.round))].sort((a, b) => a - b);
    unit = "Punkte";
    steps = days.map(d => ({
      label: `Spieltag ${d}`, axis: `Spieltag ${d}`,
      rows: computeLeagueStandings(members, r.played.filter(m => m.round <= d)).map((x, i) => ({ id: x.userId, points: x.pts, rank: i + 1 })),
    }));
  } else return null;
  if (steps.length < 2) return null;
  const last = steps[steps.length - 1];
  last.rows = last.rows.map(x => ({ ...x, rank: ranking[order.get(x.id)!].place })).sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  return last.rows.length < 2 ? null : { steps, unit, low };
}

export function eventTiles(ev: StatsEvent): Tile[] {
  if (isNotHeld(ev.completionData)) return [];
  const r = readEvent(ev);
  const players = ev.registrations.filter(x => x.role !== "spectator");
  const teams = new Set(players.map(p => p.teamEntryId).filter(Boolean)).size;
  const tiles: Tile[] = [{ value: formatDecimal(players.length), label: players.length === 1 ? "Teilnehmer" : "Teilnehmende" }];
  if (teams > 0) tiles.push({ value: formatDecimal(teams), label: "Teams" });
  const spectators = r.cd.spectatorAttendedIds?.length ?? 0;
  if (r.played.length > 0) tiles.push({ value: formatDecimal(r.played.length), label: r.played.length === 1 ? "Match gespielt" : "Matches gespielt" });
  if (!r.stats) {
    const scored = r.played.filter(m => !m.walkover && m.score1 !== null && m.score2 !== null);
    const sum = scored.reduce((n, m) => n + m.score1! + m.score2!, 0);
    if (sum > 0) {
      tiles.push({ value: formatDecimal(sum), label: "Punkte in allen Matches" });
      tiles.push({ value: formatDecimal(sum / scored.length, 1), label: "Punkte pro Match" });
    }
  } else if (!r.isAvg) {
    for (const f of r.fields) {
      if (isRatio(f) || r.latest.has(f)) continue;
      const sum = [...(r.totals.get(f)?.values() ?? [])].reduce((a, b) => a + b, 0);
      if (sum > 0) tiles.push({ value: formatDecimal(sum, 1), label: `${f} insgesamt` });
    }
  }
  if (spectators > 0) tiles.push({ value: formatDecimal(spectators), label: "Zuschauer" });
  return tiles;
}

export function eventHighlights(ev: StatsEvent): Highlight[] {
  if (isNotHeld(ev.completionData)) return [];
  const r = readEvent(ev);
  const out: Highlight[] = [];
  if (r.cd.mvpUserId && !r.excluded.has(r.cd.mvpUserId)) out.push({ label: "MVP", ids: [r.cd.mvpUserId], value: "" });

  if (r.avg) {
    for (const f of r.fields) {
      if (r.negative.has(f)) continue;
      const vals = new Map([...r.avg].flatMap(([id, t]) => t.fieldAvgs[f] == null || r.excluded.has(id) ? [] : [[id, t.fieldAvgs[f]!] as const]));
      const top = best(vals, r.avgRanking.direction === "low");
      if (top) out.push({ label: `Bester Schnitt: ${f}`, ids: top.ids, value: `Ø ${formatDecimal(top.value)}` });
    }
  } else if (r.stats) {
    for (const f of r.fields) {
      if (r.negative.has(f)) continue;
      // Quoten nicht aufsummieren, dort zählt der beste Einzelwert
      const top = best((isRatio(f) ? r.single : r.totals).get(f) ?? new Map());
      if (top && top.value > 0) out.push({ label: `Bestwert: ${f}`, ids: top.ids, value: formatDecimal(top.value) });
    }
    const lead = r.fields.find(f => !r.negative.has(f) && !isRatio(f) && !r.latest.has(f));
    const one = lead && r.played.length > 1 ? best(r.single.get(lead) ?? new Map()) : null;
    if (one && one.value > 0) out.push({ label: `${lead} in einem Match`, ids: one.ids, value: formatDecimal(one.value) });
  } else {
    const top = best(r.wins);
    if (top) out.push({ label: "Meiste Siege", ids: top.ids, value: count(top.value, "Sieg", "Siege") });
    const scored = r.played.filter(m => !m.walkover && m.winnerId && m.score1 !== null && m.score2 !== null);
    const margin = (m: StatsMatch) => Math.abs(m.score1! - m.score2!);
    const score = (m: StatsMatch) => m.winnerId === m.player2Id ? `${m.score2}:${m.score1}` : `${m.score1}:${m.score2}`;
    const clear = [...scored].sort((a, b) => margin(b) - margin(a))[0];
    if (clear && margin(clear) > 1) out.push({ label: "Deutlichster Sieg", ids: [clear.winnerId!], value: score(clear) });
    const points = new Map<string, number>();
    for (const m of scored) { if (m.player1Id) add(points, m.player1Id, m.score1!); if (m.player2Id) add(points, m.player2Id, m.score2!); }
    const most = best(points);
    if (most && most.value > 0) out.push({ label: "Meiste Punkte", ids: most.ids, value: formatDecimal(most.value) });
  }
  return out;
}

/** Eigene Bilanz; null, wenn die Person nicht mitgespielt hat */
export function eventPersonal(ev: StatsEvent, userId: string): { place: number | null; total: number; tiles: Tile[] } | null {
  const reg = ev.registrations.find(x => x.userId === userId && x.role !== "spectator");
  if (!reg || isNotHeld(ev.completionData)) return null;
  const r = readEvent(ev);
  if (r.excluded.has(userId) || r.cd.absentPlayerIds?.includes(userId)) return null;
  const ids = [userId, ...(reg.teamEntryId ? [reg.teamEntryId] : [])];
  const ranking = eventRanking(ev);
  const mine = ranking.find(x => ids.includes(x.id));
  const tiles: Tile[] = [];
  if (r.stats) {
    const rounds = r.played.filter(m => m.entries.some(e => e.userId === userId && parseEntryStats(e.statsJson))).length;
    if (rounds > 0) tiles.push({ value: String(rounds), label: rounds === 1 ? "Match" : "Matches" });
    if (r.avg) for (const f of r.fields) {
      const v = r.avg.get(userId)?.fieldAvgs[f];
      if (v != null) tiles.push({ value: `Ø ${formatDecimal(v)}`, label: f });
    } else {
      if (eventPointsActive(r.cfg, { statFields: r.fields, seriesEventConfigJson: ev.seriesEventConfigJson, seriesCfg: r.seriesCfg, completionData: ev.completionData })) {
        const p = computeTurnierpunkte(ev.matches, r.cfg, ev.format ?? undefined)[userId];
        if (p !== undefined) tiles.push({ value: formatDecimal(p), label: sumLabel(r.cfg.tableScoring) });
      }
      for (const f of r.fields) {
        const v = (isRatio(f) ? r.single : r.totals).get(f)?.get(userId);
        if (v !== undefined) tiles.push({ value: formatDecimal(v), label: isRatio(f) ? `${f} (bester Wert)` : f });
      }
    }
  } else {
    const own = r.played.filter(m => ids.includes(m.player1Id ?? "") || ids.includes(m.player2Id ?? ""));
    if (own.length > 0) {
      const w = own.filter(m => m.winnerId && ids.includes(m.winnerId)).length;
      const lost = own.filter(m => m.winnerId && !ids.includes(m.winnerId)).length;
      const draws = own.length - w - lost;
      tiles.push({ value: String(own.length), label: own.length === 1 ? "Match" : "Matches" });
      tiles.push({ value: String(w), label: w === 1 ? "Sieg" : "Siege" });
      if (draws > 0) tiles.push({ value: String(draws), label: "Unentschieden" });
      tiles.push({ value: String(lost), label: lost === 1 ? "Niederlage" : "Niederlagen" });
      const pts = own.reduce((n, m) => n + ((ids.includes(m.player1Id ?? "") ? m.score1 : m.score2) ?? 0), 0);
      if (pts > 0) tiles.push({ value: formatDecimal(pts), label: "Punkte geholt" });
    }
  }
  if (!mine && tiles.length === 0) return null;
  return { place: mine?.place ?? null, total: ranking.length, tiles };
}

/** Ein eigener Höhepunkt: "Größter Sprung", "+3 Plätze", "nach Match 4" */
export interface Moment { label: string; value: string; detail: string }

/** Bester Platz und größter Sprung aus dem Verlauf; ids = eigene Person und ggf. ihr Team */
function pathMoments(steps: { label: string; rows: { id: string; rank: number }[] }[], ids: string[]): Moment[] {
  const mine = steps.flatMap(s => { const x = s.rows.find(q => ids.includes(q.id)); return x ? [{ label: s.label, rank: x.rank }] : []; });
  if (mine.length < 2) return [];
  const out: Moment[] = [];
  let jump = { by: 0, label: "" };
  mine.forEach((x, i) => { const by = i > 0 ? mine[i - 1].rank - x.rank : 0; if (by > jump.by) jump = { by, label: x.label }; });
  if (jump.by > 0) out.push({ label: "Größter Sprung", value: `+${count(jump.by, "Platz", "Plätze")}`, detail: `bei ${jump.label}` });
  const top = Math.min(...mine.map(x => x.rank));
  const lead = mine.filter(x => x.rank === 1).length;
  if (lead > 0) out.push({ label: "An der Spitze", value: lead === mine.length ? "von Anfang bis Ende" : `${lead} von ${mine.length} Mal`, detail: `zuerst nach ${mine.find(x => x.rank === 1)!.label}` });
  else out.push({ label: "Bester Platz", value: `Platz ${top}`, detail: `nach ${mine.find(x => x.rank === top)!.label}` });
  return out;
}

export function eventMoments(ev: StatsEvent, userId: string): Moment[] {
  if (!eventPersonal(ev, userId)) return [];
  const team = ev.registrations.find(x => x.userId === userId)?.teamEntryId;
  const ids = [userId, ...(team ? [team] : [])];
  const r = readEvent(ev);
  const out: Moment[] = eventHighlights(ev).filter(h => h.ids.some(id => ids.includes(id)))
    .map(h => ({ label: h.label, value: h.value || "Das war ich", detail: h.ids.length > 1 ? "geteilter Bestwert" : "bester Wert des Events" }));
  out.push(...pathMoments(eventSteps(ev)?.steps ?? [], ids));
  if (r.stats && r.played.length > 1) for (const f of r.fields) {
    if (r.negative.has(f) || r.latest.has(f) || out.some(m => m.label.startsWith(`${f} in einem`))) continue;
    const v = r.single.get(f)?.get(userId);
    if (v !== undefined && v > 0 && !(r.isAvg && r.avgRanking.direction === "low")) out.push({ label: `${f} in einem Match`, value: formatDecimal(v), detail: "mein bestes Match" });
  }
  return out;
}

// ── Reihe ────────────────────────────────────────────────────────────────────

export type SeriesStatsEvent = Omit<SeriesEventForStandings, "matches" | "startAt"> & {
  startAt: Date; type: string; game?: string | null; hidden?: boolean; matches: { playedAt: Date | null; player1Id: string | null; player2Id: string | null; winnerId: string | null; entries: { userId: string | null; statsJson: string | null }[] }[];
};

export interface SeriesStats {
  /** Gespielte Termine in zeitlicher Reihenfolge */
  events: SeriesStatsEvent[];
  /** Tabelle nach jedem gespielten Termin, nach Platz sortiert */
  steps: { eventId: string; startAt: Date; rows: { id: string; points: number; rank: number }[] }[];
  final: (SeriesStandingRow & { rank: number })[];
  cfg: StatConfig;
}

/**
 * finalRows: gespeicherte Endtabelle einer abgeschlossenen Saison; placements: Endplatzierung aus dem
 * Abschluss. Beide bestimmen den letzten Stand, damit der Verlauf nicht anders endet als die Reihenseite.
 */
export function buildSeriesStats(
  all: SeriesStatsEvent[], cfg: StatConfig, legacy: LegacyStandingRow[],
  end: { finalRows?: SeriesStandingRow[] | null; placements?: Map<string, number> | null } = {},
): SeriesStats {
  const sorted = [...all].sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const events = sorted.filter(e => e.status !== "cancelled" && !isNotHeld(e.completionData) && parseCompletion(e.completionData).gamePhaseComplete === true);

  const places = end.placements ?? new Map<string, number>();
  const finalRows = (end.finalRows ?? computeStatStandings(sorted, cfg, legacy).rows).map((r, i) => ({ r, i }))
    .sort((a, b) => (places.get(a.r.userId) ?? Infinity) === (places.get(b.r.userId) ?? Infinity) ? a.i - b.i
      : (places.get(a.r.userId) ?? Infinity) - (places.get(b.r.userId) ?? Infinity));
  const final = finalRows.map(({ r }, i) => ({ ...r, rank: places.get(r.userId) ?? i + 1 }));

  const steps = events.map((e, i) => {
    const rows = i === events.length - 1 ? final : computeStatStandings(events.slice(0, i + 1), cfg, legacy).rows;
    return { eventId: e.id, startAt: e.startAt, rows: rows.map((r, k) => ({ id: r.userId, points: r.totalPoints, rank: k + 1 })) };
  });
  return { events, steps, final, cfg };
}

export function termWinners(ev: { type: string; completionData: string | null }): string[] {
  if (!eventHasPlacement(ev)) return [];
  const cd = parseCompletion(ev.completionData);
  const places = eventMedalPlaces({ ...cd, finalRanking: cd.finalRanking ?? undefined });
  return [...places].filter(([, p]) => p === 1).map(([id]) => id);
}

/** Wechsel an der Tabellenspitze von Termin zu Termin */
export function leadChanges(steps: SeriesStats["steps"]): number {
  return steps.filter((s, i) => i > 0 && s.rows[0]?.id !== steps[i - 1].rows[0]?.id).length;
}

export function seriesTiles(s: SeriesStats): Tile[] {
  if (s.events.length === 0) return [];
  const players = s.final.filter(r => r.participations > 0);
  const parts = players.reduce((n, r) => n + r.participations, 0);
  const matches = s.events.reduce((n, e) => n + e.matches.filter(m => m.entries.length > 0 ? !!m.playedAt
    : !!m.player1Id && !!m.player2Id && (!!m.winnerId || !!m.playedAt)).length, 0);
  const winners = new Set(s.events.flatMap(termWinners)).size;
  const changes = leadChanges(s.steps);
  const tiles: Tile[] = [
    { value: String(s.events.length), label: s.events.length === 1 ? "Termin gespielt" : "Termine gespielt" },
    { value: formatDecimal(players.length), label: players.length === 1 ? "Teilnehmer" : "Teilnehmende" },
    { value: formatDecimal(parts), label: "Teilnahmen insgesamt" },
  ];
  if (matches > 0) tiles.push({ value: formatDecimal(matches), label: matches === 1 ? "Match" : "Matches" });
  if (winners > 0) tiles.push({ value: String(winners), label: winners === 1 ? "Termin-Sieger" : "verschiedene Termin-Sieger" });
  if (s.steps.length > 1) tiles.push({ value: String(changes), label: "Wechsel an der Spitze" });
  return tiles;
}

export function seriesHighlights(s: SeriesStats): Highlight[] {
  const out: Highlight[] = [];
  const push = (label: string, m: Map<string, number>, text: (v: number) => string, min = 1) => {
    const top = best(m);
    if (top && top.value >= min) out.push({ label, ids: top.ids, value: text(top.value) });
  };
  const ofFinal = (f: (r: SeriesStandingRow) => number) => new Map(s.final.map(r => [r.userId, f(r)]));

  push("Meiste Termin-Siege", ofFinal(r => r.stats[EVENT_WINS_FIELD] ?? 0), v => count(v, "Sieg", "Siege"));

  const lead = new Map<string, number>();
  for (const st of s.steps) if (st.rows[0] && st.rows[0].points > 0) add(lead, st.rows[0].id, 1);
  if (s.steps.length > 1) push("Am längsten vorn", lead, v => count(v, "Termin", "Termine"));

  const jump = new Map<string, number>();
  s.steps.forEach((st, i) => {
    if (i === 0) return;
    const prev = new Map(s.steps[i - 1].rows.map(r => [r.id, r.rank]));
    for (const r of st.rows) { const p = prev.get(r.id); if (p) jump.set(r.id, Math.max(jump.get(r.id) ?? 0, p - r.rank)); }
  });
  push("Größter Sprung", jump, v => `+${v} Plätze`, 2);

  const single = new Map<string, number>();
  for (const e of s.events) for (const [id, p] of Object.entries(computeEventPoints(e, s.cfg).pointsByUser)) single.set(id, Math.max(single.get(id) ?? 0, p));
  push("Bester einzelner Termin", single, v => `${formatDecimal(v)} Pkt.`, 0.01);

  push("Am häufigsten dabei", ofFinal(r => r.participations), v => count(v, "Termin", "Termine"), 2);

  const winnerKeys = new Set([...(s.cfg.winnerStatKeys ?? []), ...(s.cfg.retiredWinnerStats ?? []), s.cfg.winnerSeriesStatKey, s.cfg.defaultWinnerTargetField]);
  const fields = [...(s.cfg.mvpStatField ? [s.cfg.mvpStatField] : []), ...s.cfg.stats.filter(x => x.pointsPer >= 0).map(x => x.field)];
  for (const f of new Set(fields)) {
    if (!f || winnerKeys.has(f) || f.startsWith("_") || isPollCounterField(f) || isRatio(f)) continue;
    push(`Bestwert: ${f}`, ofFinal(r => r.stats[f] ?? 0), v => formatDecimal(v), 0.01);
  }
  return out;
}

export function seriesPersonal(s: SeriesStats, userId: string): { rank: number; total: number; tiles: Tile[]; ranks: (number | null)[] } | null {
  const row = s.final.find(r => r.userId === userId);
  if (!row || s.events.length === 0) return null;
  const ranks = s.steps.map(st => st.rows.find(r => r.id === userId)?.rank ?? null);
  const known = ranks.filter((r): r is number => r !== null);
  const wins = row.stats[EVENT_WINS_FIELD] ?? 0;
  const single = Math.max(0, ...s.events.map(e => computeEventPoints(e, s.cfg).pointsByUser[userId] ?? 0));
  const tiles: Tile[] = [
    { value: formatDecimal(row.totalPoints), label: "Tabellenpunkte" },
    { value: String(row.participations), label: row.participations === 1 ? "Termin gespielt" : "Termine gespielt" },
  ];
  if (wins > 0) tiles.push({ value: String(wins), label: wins === 1 ? "Termin-Sieg" : "Termin-Siege" });
  if (known.length > 1) tiles.push({ value: `${Math.min(...known)}.`, label: "Bester Platz im Verlauf" });
  if (single > 0) tiles.push({ value: formatDecimal(single), label: "Punkte im besten Termin" });
  for (const st of s.cfg.stats) {
    const v = row.stats[st.field] ?? 0;
    if (v > 0 && st.pointsPer >= 0 && !st.field.startsWith("_") && !isPollCounterField(st.field)) tiles.push({ value: formatDecimal(v), label: st.field });
  }
  return { rank: row.rank, total: s.final.length, tiles, ranks };
}

export function seriesMoments(s: SeriesStats, userId: string): Moment[] {
  if (!seriesPersonal(s, userId)) return [];
  const name = (i: number) => `Termin ${i + 1}`;
  const out: Moment[] = [];
  const won = s.events.flatMap((e, i) => (termWinners(e).includes(userId) ? [name(i)] : []));
  if (won.length > 0) out.push({ label: won.length === 1 ? "Termin gewonnen" : "Termine gewonnen", value: count(won.length, "Sieg", "Siege"), detail: won.length > 3 ? `zuletzt ${won[won.length - 1]}` : won.join(", ") });
  const points = s.events.map(e => computeEventPoints(e, s.cfg).pointsByUser[userId] ?? 0);
  const top = Math.max(0, ...points);
  if (top > 0) out.push({ label: "Bester Termin", value: `${formatDecimal(top)} Pkt.`, detail: `bei ${name(points.indexOf(top))}` });
  out.push(...pathMoments(s.steps.map((x, i) => ({ label: name(i), rows: x.rows })), [userId]));
  let run = 0, longest = 0;
  for (const e of s.events) { run = e.registrations.some(x => x.userId === userId && x.role !== "spectator") ? run + 1 : 0; longest = Math.max(longest, run); }
  if (longest > 2) out.push({ label: "Längste Serie", value: `${longest} Termine`, detail: "ohne Pause dabei" });
  return out;
}
