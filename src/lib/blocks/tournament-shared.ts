// ============================================
// OMA Blocks — Live-Turnier: Typen und Regeln ohne Datenbank-Abhängigkeit
// ============================================
// Getrennt von tournament.ts, damit Client-Komponenten (TournamentStandings, Versus-Client) die Regeln
// importieren können, ohne Prisma in den Browser-Bundle zu ziehen.

import { MAX_ROOM_PLAYERS } from "./protocol";

/** Punkte je Platz in einer Runde (Platz 6+ = 1 Punkt). */
export const PLACE_POINTS = [10, 7, 5, 3, 2, 1, 1, 1];
export const pointsForPlace = (place: number) => PLACE_POINTS[place - 1] ?? 1;

export const ROUND_LIMITS = { min: 1, max: 10 };
export const ADVANCE_LIMITS = { min: 1, max: 4 };

export type TournamentPhase = "pending" | "groups" | "final" | "done";

export function groupLabel(no: number): string {
  return `Gruppe ${String.fromCharCode(65 + no)}`;
}

export interface StandingRow {
  userId: string;
  name: string;
  image: string | null;
  points: number;
  wins: number;
  rounds: number;
  avgPlace: number | null;
  /** Punkte aus der letzten Runde */
  gained?: number;
  /** Um so viele Plätze in der letzten Runde gestiegen (+) oder gefallen (-) */
  moved?: number;
}

export interface StageView {
  label: string;
  rounds: number;
  roundsPlayed: number;
  rows: StandingRow[];
}

export interface TournamentState {
  eventId: string;
  title: string;
  startAt: string;
  phase: TournamentPhase;
  groupRounds: number;
  finalRounds: number;
  advancePerGroup: number;
  checkInEnabled: boolean;
  /** Spieler, die beim Start ausgelost würden (angemeldet bzw. eingecheckt) */
  eligibleCount: number;
  groups: StageView[];
  final: StageView | null;
  /** Endrangliste (nur phase "done") */
  ranking: StandingRow[];
  me: {
    eligible: boolean;
    group: number | null;
    finalist: boolean;
    /** Darf gerade einen Turnier-Raum betreten */
    canPlay: boolean;
  };
}

/** Wie viele pro Gruppe ins Finale kommen — so, dass das Finale in einen Raum (max. 8) passt. */
export function advanceCount(groups: number, advancePerGroup: number): number {
  return Math.max(1, Math.min(advancePerGroup, Math.floor(MAX_ROOM_PLAYERS / Math.max(1, groups))));
}

const lack = (n: number) => (n === 1 ? "fehlt dir 1 Punkt" : `fehlen dir ${n} Punkte`);
const pts = (n: number) => (n === 1 ? "1 Punkt" : `${n} Punkte`);

/** Der eigene Stand in ein, zwei Sätzen. `line` ist die Hauptsache, `more` was es bedeutet. */
export function myStanding(s: TournamentState, viewerId: string | null): { line: string; more: string } {
  const { me, phase } = s, take = advanceCount(s.groups.length, s.advancePerGroup);
  const best = take === 1 ? "Der erste Platz kommt" : `Die ersten ${take} kommen`;
  if (phase === "pending") {
    if (me.eligible) return { line: "Du bist dabei", more: "Es geht los, sobald die Turnierleitung startet." };
    return { line: "Das Turnier hat noch nicht begonnen", more: s.checkInEnabled ? "Zum Mitspielen meldest du dich auf der Event-Seite an und checkst vor dem Start ein." : "Zum Mitspielen meldest du dich auf der Event-Seite an." };
  }
  if (phase === "done") {
    const at = s.ranking.findIndex((r) => r.userId === viewerId) + 1;
    return { line: at === 1 ? "Du hast gewonnen!" : at ? `Du bist auf Platz ${at} von ${s.ranking.length}` : "Das Turnier ist zu Ende", more: "" };
  }
  const stage = phase === "final" ? (me.finalist ? s.final : null) : me.group !== null ? s.groups[me.group] : null;
  const at = stage?.rows.findIndex((r) => r.userId === viewerId) ?? -1;
  if (!stage || at < 0) {
    if (phase === "final" && me.group !== null) return { line: "Für dich ist das Turnier vorbei", more: "Im Finale kannst du zuschauen." };
    return { line: phase === "final" ? "Das Finale läuft" : "Die Vorrunde läuft", more: "Du spielst nicht mit, kannst aber zuschauen." };
  }
  const row = stage.rows[at], over = stage.roundsPlayed >= stage.rounds, left = stage.rounds - stage.roundsPlayed;
  const rounds = left === 1 ? "Eine Runde kommt noch." : `${left} Runden kommen noch.`;
  if (phase === "final") {
    if (!stage.roundsPlayed) return { line: "Du bist im Finale!", more: left === 1 ? "Eine Runde entscheidet." : `Nach ${left} Runden gewinnt, wer die meisten Punkte hat.` };
    const behind = stage.rows[0].points - row.points;
    return { line: `Du bist auf Platz ${at + 1} im Finale`, more: `${at === 0 ? "" : behind ? `Bis Platz 1 ${lack(behind)}. ` : "Du hast so viele Punkte wie Platz 1. "}${over ? "Gleich steht der Endstand fest." : rounds}` };
  }
  if (!stage.roundsPlayed) return { line: `Du spielst in ${stage.label}`, more: `${best} ins Finale.` };
  const line = `Du bist auf Platz ${at + 1} in ${stage.label}`, safe = at < take;
  if (over) return { line, more: safe ? "Du bist weiter! Das Finale beginnt, sobald alle Gruppen fertig sind." : "Fürs Finale reicht es diesmal nicht. Du kannst dort zuschauen." };
  const behind = stage.rows[take - 1].points - row.points;
  return { line, more: `${safe ? `${best} ins Finale, im Moment bist du dabei.` : behind ? `Bis Platz ${take} und damit ins Finale ${lack(behind)}.` : `Du hast so viele Punkte wie Platz ${take}, der ins Finale kommt.`} ${rounds}` };
}

/** Was die letzte Runde in der Tabelle verändert hat */
export function lastRound(row: StandingRow | undefined, place: number): string | null {
  if (row?.gained === undefined) return null;
  const from = place + (row.moved ?? 0);
  return `Letzte Runde: ${pts(row.gained)} dazu${row.moved ? `, von Platz ${from} auf Platz ${place} ${row.moved > 0 ? "gestiegen" : "gefallen"}` : ""}.`;
}
