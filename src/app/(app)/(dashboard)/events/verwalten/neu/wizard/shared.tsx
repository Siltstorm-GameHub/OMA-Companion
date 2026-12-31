// Typen und Konstanten des Event-Wizards (aufgeteilt aus EventSetupWizard.tsx)
import { EventCategory, EventGenre } from "@prisma/client";
import type { ScoreFactor } from "@/lib/score-factor";
import type { RegistrationGate } from "@/lib/registration-gate";
import { TOURNAMENT_FORMATS } from "@/lib/tournament-formats";
import type { CommunityGoalForm } from "@/components/CommunityGoalEditor";
import type { SeriesSchedule } from "@/lib/series-schedule";
import type { TournamentTemplate } from "@/lib/series-seasons";

// ─── Types ────────────────────────────────────────────────────────────────────

export type SeriesOption = {
  id: string;
  name: string;
  category: EventCategory | null;
  genre: EventGenre | null;
  placementRewardsJson: string | null;
  fixedFormat?: string | null;
  /** Team, auf das die Reihe beschränkt ist (Team-Reihe: Team-Belohnungsgrenzen) */
  squadId?: string | null;
  /** Turniervorlage der Reihe (siehe lib/series-seasons.ts) — füllt Check-in und Punktemodus vor */
  tournamentTemplateJson?: string | null;
  /** OMA Original — Termine der Reihe gelten dann ebenfalls als Original (lib/oma-original.ts) */
  omaOriginal?: boolean;
  /** Werte, die ein neuer Termin aus der Reihe übernimmt, solange er nicht abweicht */
  fixedGame?: string | null;
  rules?: string | null;
  discordChannelId?: string | null;
  termTemplateJson?: string | null;
  /** Bestätigung/Nachweis der Reihe — gilt für Termine ohne eigene Einstellung (lib/registration-gate.ts) */
  registrationGateJson?: string | null;
  _count: { events: number };
};

export type SquadOption = { id: string; name: string };

export type PollConfig = {
  label: string;
  question: string;
  voterEligibility: "all" | "participants" | "players" | "spectators";
  answerType: "players" | "spectators" | "custom";
  customAnswers: string[];
  startOffsetHours: number;
  endOffsetHours: number;
  participationCoins: number;
  participationSeriesPoints: number;
  winnerCoins: number;
  winnerRankPoints: number;
};

export type PlacementReward = { place: number; coins: number; rankPoints: number };
/** pointsPer = Punkte in der Reihentabelle; eventPointsPer = abweichende Punkte im Event (Skill-Index), leer = gleich */
export type StatRow = { field: string; pointsPer: number; eventPointsPer?: number; isWinnerStat?: boolean; isMatchWinStat?: boolean };

// Vorausgefüllte Werte, wenn eine neue Saison im Anschluss an den Abschluss einer alten Reihe angelegt wird
export type SeasonPrefill = {
  oldSeriesId: string;
  oldSeriesName: string;
  /** Die alte Saison läuft noch: die neue wird nur vorbereitet und startet mit dem Abschluss der alten */
  prepare?: boolean;
  /** Nur mit prepare: letzter (geplanter) Termin der laufenden Saison, ISO */
  currentSeasonEndsAt?: string | null;
  groupId: string;
  seasonNumber: number;
  name: string;
  description: string;
  category: EventCategory;
  eventType: "community" | "tournament";
  fixedGenre: EventGenre | null;
  platforms: string[];
  variousGames: boolean;
  fixedGame: string;
  /** Spielwahl der Vorsaison (lib/game-vote) — wird mit allen Einstellungen übernommen */
  gameVote?: import("@/lib/game-vote/rules").GameVoteConfig;
  seriesFormat: string;
  seriesDiscordId: string;
  /** Terminplanung der Vorsaison, erster Termin auf den nächsten regulären Platz gelegt (null = keine Planung) */
  schedule: SeriesSchedule | null;
  seriesHidden: boolean;
  seriesRegistrationLocked: boolean;
  registrationGate?: RegistrationGate | null;
  seriesSquadId: string;
  /** OMA Original der Vorsaison */
  seriesOmaOriginal?: boolean;
  /** Icon, Regelwerk und Spieler-Limit je Termin der Vorsaison */
  icon?: string;
  rules?: string;
  maxPlayers?: string;
  spectatorMode: boolean;
  statParticipationPts: number;
  statSpectatorParticipationPts: number;
  /** Tabellenpunkte je Platz im Termin (seriesStatConfig.eventPlacementPoints) */
  eventPlacementPoints?: { place: number; points: number }[];
  /** Eventpunkte je gespieltem Match (seriesStatConfig.matchParticipationPoints) */
  statMatchParticipationPts?: number;
  /** Multiplikator-Regeln der Reihe (seriesStatConfig.scoreFactors) */
  scoreFactors?: ScoreFactor[];
  statRows: StatRow[];
  eventStatFields: string[];
  winnerStatField: string;
  polls: PollConfig[];
  /** Turnier-Reihen: Belohnung je Umfragesieger */
  pollWinner?: { coins: number; rankPoints: number };
  /** Turniervorlage der Vorsaison (Gruppenphase, Check-in, Punktemodus) */
  tournamentTemplate: TournamentTemplate;
  dominion: {
    enabled: boolean;
    triggerStats: string[];
    threshold: number;
    seriesPoints: number;
  };
};

// ─── Constants ────────────────────────────────────────────────────────────────

export const STEP_LABELS_EVENT  = ["Art des Events", "Grunddaten", "Format", "Belohnungen", "Zusammenfassung"];
export const STEP_LABELS_SERIES = ["Art der Reihe", "Reihen-Info", "Termine", "Statistiken & Events", "Reihen-Belohnungen", "Zusammenfassung"];

// Die 4 Kategorien (Casual/Community sind seit 2026-11 in "Fun" aufgegangen, siehe EventCategoryBadge)
export const CATEGORIES: { value: EventCategory; label: string; desc: string; emoji: string; color: string; border: string; bg: string }[] = [
  { value: "competitive",     label: "Kompetitiv", desc: "Ernsthaft spielen, Leistung zählt",                   emoji: "🏆", color: "text-danger",    border: "border-danger/30",    bg: "bg-danger-soft" },
  { value: "training",        label: "Training",   desc: "Üben und voneinander lernen",                         emoji: "🎓", color: "text-indigo-400", border: "border-indigo-500/40", bg: "bg-indigo-500/10" },
  { value: "special",         label: "Special",    desc: "Besonderer Anlass, z.B. Jubiläum oder Feiertag",      emoji: "⭐", color: "text-coin", border: "border-coin/40", bg: "bg-coin-soft" },
  { value: "fun",             label: "Fun",        desc: "Zusammen zocken, Spaß geht vor — z.B. Spieleabend",   emoji: "🎉", color: "text-amber-400",  border: "border-amber-400/40",  bg: "bg-amber-500/10" },
];

export const PLATFORMS: { value: string; label: string; icon: string }[] = [
  { value: "PC",     label: "PC",     icon: "🖥️" },
  { value: "Xbox",   label: "Xbox",   icon: "🟢" },
  { value: "PS",     label: "PS",     icon: "🔵" },
  { value: "Mobile", label: "Mobile", icon: "📱" },
];

// Punkt 3: Wertebereich/Label/Beschreibung kommen zentral aus @/lib/tournament-formats (siehe dort) —
// nur das wizard-eigene "hasStat"-Flag (zeigt den Stat-Felder-Editor im Turnier-Schritt) bleibt lokal.
export const FORMATS: { value: string; label: string; desc: string; hasStat: boolean }[] = TOURNAMENT_FORMATS.map(f => ({
  ...f,
  hasStat: f.value === "coop_stats" || f.value === "avg_stats",
}));

export const inputCls   = "w-full rounded-control px-3 py-2.5 text-sm text-fg outline-none";
export const inputStyle = { background: "var(--color-surface-2)", border: "1px solid color-mix(in srgb, var(--color-primary) 18%, transparent)" };
export const labelCls   = "text-xs text-subtle mb-1 block";

// Vorlage aus einem bestehenden Event ("Event duplizieren", siehe new/page.tsx) — Datum/Uhrzeit
// werden bewusst NICHT übernommen, sondern als Vorschlag eine Woche später vorbelegt.
export type EventTemplate = {
  sourceTitle: string;
  title: string;
  category: EventCategory;
  eventType: "community" | "tournament";
  startAt: string;            // datetime-local (Berlin)
  endAt: string;              // datetime-local (Berlin) oder ""
  game: string;
  genre: EventGenre | null;
  maxPlayers: string;
  description: string;
  discordChannelId: string;
  seriesId: string | null;
  registrationLocked: boolean;
  registrationGate?: RegistrationGate | null;
  squadId: string;
  /** OMA Original (nur das Event selbst, nicht über die Reihe geerbt) */
  omaOriginal?: boolean;
  spectatorMode: boolean;
  polls: PollConfig[];
  format: string;
  playHomeAway: boolean;
  matchResultPoints: { win: number; draw: number } | null;
  statFields: string[];
  statPointsByField: Record<string, number>;
  /** Nur avg_stats: höchster oder niedrigster Ø gewinnt */
  avgDirection?: "high" | "low";
  /** Nur coop_stats/avg_stats: Community-Ziel, siehe lib/community-goal.ts */
  communityGoal?: CommunityGoalForm;
  checkInEnabled: boolean;
  /** Punktewertung/Durchschnittswerte: Eventpunkte je gespieltem Match und je Match Win */
  matchParticipationPoints?: number;
  matchWinPoints?: number;
  /** Skill-Index: Multiplikator-Regeln, siehe lib/score-factor.ts */
  scoreFactors?: ScoreFactor[];
  /** Challenge: Meldefrist in Stunden nach dem Ende (lib/report-grace.ts) */
  reportGraceHours?: number | null;
  /** Challenge: automatisch abschließen (nur Mods) */
  autoComplete?: boolean | null;
  /** Regelwerk und eigenes Bild des Originals */
  rules?: string;
  coverImageUrl?: string;
};

/** Obergrenze einer Belohnung für Mitglieder direkt am Feld: "max. 10" bzw. Warnung, wenn der Wert
 *  darüber liegt (der Server kürzt ihn beim Speichern auf die Grenze). max null/undefined = keine Grenze. */
export function LimitHint({ value, max }: { value: number; max: number | null | undefined }) {
  if (max == null) return null;
  const over = value > max;
  return (
    <p className={`mt-1 text-xs ${over ? "text-amber-300" : "text-subtle"}`}>
      {over ? `Höchstens ${max}, wird beim Speichern auf ${max} gekürzt` : `max. ${max}`}
    </p>
  );
}
