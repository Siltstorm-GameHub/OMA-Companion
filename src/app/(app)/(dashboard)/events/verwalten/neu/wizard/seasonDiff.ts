// "Was ändert sich gegenüber der Vorsaison?" — vergleicht die aus der alten Saison übernommenen Werte
// (SeasonPrefill) mit dem aktuellen Stand im Saison-Assistenten. Reine Funktion, siehe seasonDiff.test.ts.
import { gateSummary, type RegistrationGate } from "@/lib/registration-gate";
import type { TournamentTemplate } from "@/lib/series-seasons";
import { formatFactor, ruleSummary, totalCap, type ScoreFactor } from "@/lib/score-factor";
import { CHECK_IN_MINUTES } from "@/lib/checkin";
import { reportGraceLabel } from "@/lib/report-grace";
import { MODE_LABEL, describeSchedule, type SeriesSchedule } from "@/lib/series-schedule";
import type { PollConfig, SeasonPrefill, StatRow } from "./shared";

export type SeasonState = {
  name: string;
  category: string;
  eventType: "community" | "tournament";
  variousGames: boolean;
  fixedGame: string;
  /** Spiel per Abstimmung (lib/game-vote) */
  gameVote?: boolean;
  seriesFormat: string;
  schedule: SeriesSchedule | null;
  spectatorMode: boolean;
  statParticipationPts: number;
  statSpectatorParticipationPts: number;
  /** Eventpunkte je gespieltem Match (seriesStatConfig.matchParticipationPoints) */
  statMatchParticipationPts?: number;
  scoreFactors?: ScoreFactor[];
  statRows: StatRow[];
  eventStatFields: string[];
  winnerStatField: string;
  /** Tabellenpunkte je Platz im Termin (seriesStatConfig.eventPlacementPoints) */
  eventPlacementPoints?: { place: number; points: number }[];
  polls: PollConfig[];
  dominion: { enabled: boolean; triggerStats: string[]; threshold: number; seriesPoints: number };
  seriesHidden: boolean;
  seriesRegistrationLocked: boolean;
  registrationGate?: RegistrationGate | null;
  seriesSquadId: string;
  tournamentTemplate: TournamentTemplate;
};

const factorLabel = (fs: ScoreFactor[] | undefined) =>
  [...(fs ?? []).map(ruleSummary), ...(totalCap(fs ?? []) !== null ? [`höchstens ${formatFactor(totalCap(fs ?? [])!)}`] : [])].join(" | ");
const yesNo = (b: boolean) => (b ? "an" : "aus");
/** Regel ohne Datum ("Eventreihe · Jeden Donnerstag, 20:00–23:00") — der erste Termin einer neuen Saison ist immer ein anderer */
const scheduleLabel = (s: SeriesSchedule | null) => (s ? `${MODE_LABEL[s.mode]} · ${describeSchedule(s)}` : "keine");

function templateLabel(t: TournamentTemplate): string[] {
  const out: string[] = [];
  if (t.groupStage) {
    const gs = t.groupStage;
    out.push(`Gruppenphase ${gs.groupCount} Gruppen, ${gs.advancePerGroup} weiter`
      + (gs.groupLegs === 2 ? ", Hin & Rück" : "")
      + (gs.knockoutLegs === 2 ? `, K.O. Hin & Rück${gs.singleLegFinal !== false ? " (Finale einfach)" : ""}` : "")
      + (gs.thirdPlaceMatch ? ", Spiel um Platz 3" : ""));
  }
  if (t.checkInEnabled) out.push(`Check-in ${CHECK_IN_MINUTES} Min.`);
  return out;
}

/** Liste lesbarer Änderungen, leer = alles wie in der Vorsaison. */
export function seasonChanges(prev: SeasonPrefill, cur: SeasonState): string[] {
  const out: string[] = [];
  const changed = (label: string, a: string | number, b: string | number) => {
    if (a !== b) out.push(`${label}: ${a === "" ? "–" : a} → ${b === "" ? "–" : b}`);
  };

  changed("Kategorie", prev.category, cur.category);
  if (prev.eventType !== cur.eventType) out.push(`Reihentyp: ${prev.eventType === "tournament" ? "Turnier" : "Freies Spiel"} → ${cur.eventType === "tournament" ? "Turnier" : "Freies Spiel"}`);
  const gameLabel = (various: boolean, game: string, vote: boolean) => (various ? (vote ? "per Abstimmung" : "verschiedene") : game);
  changed("Spiel", gameLabel(prev.variousGames, prev.fixedGame, !!prev.gameVote?.enabled), gameLabel(cur.variousGames, cur.fixedGame, !!cur.gameVote));
  if (cur.eventType === "tournament") changed("Format", prev.seriesFormat, cur.seriesFormat);
  changed("Termine", scheduleLabel(prev.schedule), scheduleLabel(cur.schedule));
  if (prev.schedule?.mode === "runden" && cur.schedule?.mode === "runden") {
    changed("Ergebnisse melden", reportGraceLabel(prev.schedule.reportGraceHours), reportGraceLabel(cur.schedule.reportGraceHours));
    if (prev.schedule.autoComplete !== cur.schedule.autoComplete) out.push(`Automatisch abschließen: ${yesNo(prev.schedule.autoComplete)} → ${yesNo(cur.schedule.autoComplete)}`);
  }
  if (prev.spectatorMode !== cur.spectatorMode) out.push(`Zuschauer-Modus: ${yesNo(prev.spectatorMode)} → ${yesNo(cur.spectatorMode)}`);

  // Punkte der Reihentabelle
  changed("Tabellenpunkte je Teilnahme", prev.statParticipationPts, cur.statParticipationPts);
  if (cur.spectatorMode) changed("Tabellenpunkte je Zuschauer-Teilnahme", prev.statSpectatorParticipationPts, cur.statSpectatorParticipationPts);
  if (cur.eventType === "tournament") changed(`${cur.variousGames ? "Eventpunkte" : "Tabellenpunkte"} je gespieltem Match`, prev.statMatchParticipationPts ?? 0, cur.statMatchParticipationPts ?? 0);
  if (cur.eventType === "tournament") changed("Multiplikatoren", factorLabel(prev.scoreFactors), factorLabel(cur.scoreFactors));
  const prevStats = new Map(prev.statRows.filter(r => r.field).map(r => [r.field, r]));
  const curStats = new Map(cur.statRows.filter(r => r.field).map(r => [r.field, r]));
  for (const [field, r] of curStats) {
    const p = prevStats.get(field);
    if (!p) out.push(`+ Stat „${field}“ (${r.pointsPer} Pkt.)`);
    else if (p.pointsPer !== r.pointsPer) out.push(`Stat „${field}“: ${p.pointsPer} → ${r.pointsPer} Pkt.`);
    else if (!!p.isWinnerStat !== !!r.isWinnerStat || !!p.isMatchWinStat !== !!r.isMatchWinStat) out.push(`Stat „${field}“: Sieger-/Match-Win-Zuordnung geändert`);
  }
  for (const field of prevStats.keys()) if (!curStats.has(field)) out.push(`− Stat „${field}“`);
  const prevEv = new Set(prev.eventStatFields);
  const curEv = new Set(cur.eventStatFields);
  for (const fld of curEv) if (!prevEv.has(fld)) out.push(`+ erfasster Wert „${fld}“`);
  for (const fld of prevEv) if (!curEv.has(fld)) out.push(`− erfasster Wert „${fld}“`);
  changed("Sieger über", prev.winnerStatField, cur.winnerStatField);

  // Belohnungen
  const placePts = (list: { place: number; points: number }[] | undefined, place: number) => list?.find(x => x.place === place)?.points ?? 0;
  for (const place of [1, 2, 3]) changed(`Tabellenpunkte für Platz ${place} im Termin`, placePts(prev.eventPlacementPoints, place), placePts(cur.eventPlacementPoints, place));
  const prevPolls = new Set(prev.polls.map(p => p.label));
  const curPolls = new Set(cur.polls.map(p => p.label));
  for (const l of curPolls) if (!prevPolls.has(l)) out.push(`+ Umfrage „${l}“`);
  for (const l of prevPolls) if (!curPolls.has(l)) out.push(`− Umfrage „${l}“`);

  // Dominion
  if (prev.dominion.enabled !== cur.dominion.enabled) out.push(`Dominion Bonus: ${yesNo(prev.dominion.enabled)} → ${yesNo(cur.dominion.enabled)}`);
  else if (cur.dominion.enabled) {
    changed("Dominion-Schwelle", prev.dominion.threshold, cur.dominion.threshold);
    changed("Dominion-Tabellenpunkte", prev.dominion.seriesPoints, cur.dominion.seriesPoints);
  }

  // Turniervorlage
  if (cur.eventType === "tournament") {
    const a = templateLabel(prev.tournamentTemplate).join(" · ");
    const b = templateLabel(cur.tournamentTemplate).join(" · ");
    if (a !== b) out.push(`Turniervorlage: ${a || "keine"} → ${b || "keine"}`);
  }

  // Sichtbarkeit & Anmeldung
  if (prev.seriesHidden !== cur.seriesHidden) out.push(`Sichtbarkeit: ${prev.seriesHidden ? "unsichtbar" : "sichtbar"} → ${cur.seriesHidden ? "unsichtbar" : "sichtbar"}`);
  if (prev.seriesRegistrationLocked !== cur.seriesRegistrationLocked) out.push(`Selbst-Anmeldung: ${prev.seriesRegistrationLocked ? "gesperrt" : "offen"} → ${cur.seriesRegistrationLocked ? "gesperrt" : "offen"}`);
  const gateFrom = gateSummary(prev.registrationGate ?? null, true), gateTo = gateSummary(cur.registrationGate ?? null, true);
  if (gateFrom !== gateTo) out.push(`Anmeldung: ${gateFrom} → ${gateTo}`);
  else if ((prev.registrationGate?.proofText ?? "") !== (cur.registrationGate?.proofText ?? "")) out.push("Anmeldung: Text zum Screenshot geändert");
  if (prev.seriesSquadId !== cur.seriesSquadId) out.push("Team-Beschränkung geändert");

  return out;
}
