// Monatsziel: ein gemeinsames Ziel der ganzen Community pro Monat — reine Funktionen (getestet in
// month-goal.test.ts). Nicht zu verwechseln mit den Community-Zielen einzelner Events (community-goal.ts).
// Der Stand wird aus vorhandenen Daten berechnet (month-goal-service.ts), niemand muss etwas eintragen.

import type { GlyphName } from "@/components/ui/Glyph";
import { fromDatetimeLocalBerlin, getBerlinDateParts } from "./time";

export const MONTH_GOAL_TYPES = ["FULL_HOUSE", "BLOCKS_LINES", "CAMPFIRE", "GAME_CHECK", "VOICE_OF_OMA", "IDEAS", "LUCKY_STREAK"] as const;
export type MonthGoalType = (typeof MONTH_GOAL_TYPES)[number];

/** Erster Monat mit Monatsziel */
export const MONTH_GOALS_START = "2027-01";
/** Zeit im Sprachkanal wird erst seit Ende 2026 je Tag gespeichert — vorher fehlt der Vergleich für die Zielhöhe */
export const CAMPFIRE_FROM = "2027-03";
/** Höchstens so viele Minuten im Sprachkanal zählen je Mitglied und Tag */
export const CAMPFIRE_DAY_MAX = 120;

export interface MonthGoalMeta {
  title: string;
  /** Was gemeinsam geschafft werden soll, {target} = Zielhöhe mit Einheit */
  pitch: string;
  unit: string;
  counts: string;
  href: string;
  action: string;
  glyph: GlyphName;
  /** Kleinste Zielhöhe, falls es noch keine Vergleichsmonate gibt */
  min: number;
}

export const MONTH_GOAL_META: Record<MonthGoalType, MonthGoalMeta> = {
  FULL_HOUSE: {
    title: "Volles Haus", pitch: "Zusammen schaffen wir {target}.", unit: "Event-Teilnahmen", glyph: "calendar", min: 30,
    counts: "Jedes Mal, wenn jemand bei einem Event dabei war, zählt es mit, sobald das Event abgeschlossen ist.", href: "/events", action: "Zu den Events",
  },
  BLOCKS_LINES: {
    title: "Reihen-Räumkommando", pitch: "Zusammen räumen wir {target} in OMA Blocks ab.", unit: "Reihen", glyph: "gamepad", min: 1500,
    counts: "Alle Reihen aus gewerteten Solo-Runden zählen.", href: "/games/blocks", action: "Blocks spielen",
  },
  CAMPFIRE: {
    title: "Lagerfeuer", pitch: "Zusammen verbringen wir {target} im Sprachkanal.", unit: "Stunden", glyph: "voice", min: 100,
    counts: "Pro Person zählen höchstens 2 Stunden am Tag.", href: "discord", action: "Zu Discord",
  },
  GAME_CHECK: {
    title: "Großer Spiele-Check", pitch: "Zusammen entscheiden wir uns bei {target} in GameSwipe.", unit: "Spielen", glyph: "gamepad", min: 500,
    counts: "Jede erste Entscheidung zu einem Spiel zählt.", href: "/spiele", action: "Swipen",
  },
  VOICE_OF_OMA: {
    title: "OMA hat das Wort", pitch: "Zusammen geben wir {target} ab.", unit: "Stimmen", glyph: "vote", min: 100,
    counts: "Stimmen bei Tagesumfragen und Event-Umfragen zählen.", href: "/dashboard", action: "Zur Tagesumfrage",
  },
  IDEAS: {
    title: "Ideenschmiede", pitch: "Zusammen sammeln wir {target}.", unit: "Ideen und Unterstützungen", glyph: "sparkles", min: 30,
    counts: "Neue Ideen, neue Eventvorschläge und jede Unterstützung für andere zählen.", href: "/community-board", action: "Zum Community-Board",
  },
  LUCKY_STREAK: {
    title: "Glückssträhne", pitch: "Zusammen erdrehen wir {target} am Glücksrad.", unit: "Münzen", glyph: "dice", min: 5000,
    counts: "Alle Münzen, die am Glücksrad gewonnen werden, zählen.", href: "/shop#gluecksrad", action: "Zum Glücksrad",
  },
};

export const isMonthGoalType = (v: unknown): v is MonthGoalType => MONTH_GOAL_TYPES.includes(v as MonthGoalType);

/** Stufen: ab wie viel Prozent es wie viele Münzen für alle gibt, die mitgemacht haben */
export const MONTH_GOAL_STEPS = [{ pct: 50, coins: 50 }, { pct: 75, coins: 50 }, { pct: 100, coins: 100 }] as const;

/** Reihenfolge über das Jahr (Januar zuerst), falls niemand abgestimmt hat. Blocks fehlt: Das Spiel hat ein eigenes Monatsziel (lib/game-goals) */
const YEAR_PLAN: MonthGoalType[] = [
  "LUCKY_STREAK", "VOICE_OF_OMA", "IDEAS", "GAME_CHECK", "FULL_HOUSE", "LUCKY_STREAK",
  "GAME_CHECK", "LUCKY_STREAK", "IDEAS", "CAMPFIRE", "VOICE_OF_OMA", "FULL_HOUSE",
];

export function monthKey(date: Date): string {
  const { year, month } = getBerlinDateParts(date);
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function shiftMonth(key: string, by: number): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthRange(key: string): { start: Date; end: Date } {
  return { start: fromDatetimeLocalBerlin(`${key}-01T00:00`), end: fromDatetimeLocalBerlin(`${shiftMonth(key, 1)}-01T00:00`) };
}

export const monthName = (key: string) => new Date(`${key}-01T00:00:00Z`).toLocaleDateString("de-DE", { month: "long", timeZone: "UTC" });

export const plannedGoal = (key: string): MonthGoalType => YEAR_PLAN[Number(key.split("-")[1]) - 1];

/** Drei Vorschläge für einen Monat: der geplante und die beiden nächsten — nie das Ziel des Vormonats. */
export function goalOptions(key: string, previous: MonthGoalType | null): MonthGoalType[] {
  const out: MonthGoalType[] = [];
  for (let i = 0; i < YEAR_PLAN.length && out.length < 3; i++) {
    const t = plannedGoal(shiftMonth(key, i));
    if (t === previous || out.includes(t) || (t === "CAMPFIRE" && key < CAMPFIRE_FROM)) continue;
    out.push(t);
  }
  return out;
}

/** Gewinner der Abstimmung; bei Gleichstand oder ohne Stimmen der weiter vorn stehende Vorschlag. */
export function winningGoal(options: MonthGoalType[], votes: string[]): MonthGoalType {
  const count = (t: MonthGoalType) => votes.filter(v => v === t).length;
  return options.reduce((best, t) => (count(t) > count(best) ? t : best), options[0]);
}

/** Zielhöhe: 10 % über dem Schnitt der letzten Monate (nur Monate, in denen etwas los war), schön gerundet. */
export const goalTarget = (type: MonthGoalType, lastMonths: number[]): number => targetFrom(MONTH_GOAL_META[type].min, lastMonths);

export function targetFrom(min: number, lastMonths: number[]): number {
  const active = lastMonths.filter(n => n > 0);
  const avg = active.length ? active.reduce((a, b) => a + b, 0) / active.length : 0;
  const raw = Math.max(min, avg * 1.1);
  const step = raw >= 10_000 ? 500 : raw >= 1000 ? 100 : raw >= 100 ? 10 : 5;
  return Math.ceil(raw / step - 1e-9) * step;
}

export const goalPercent = (total: number, target: number) => (target > 0 ? Math.floor(Math.min(1, total / target) * 100) : 0);

export const reachedSteps = (pct: number, steps: readonly { pct: number; coins: number }[] = MONTH_GOAL_STEPS) => steps.filter(s => pct >= s.pct);

export const goalPitch = (type: MonthGoalType, target: number) =>
  MONTH_GOAL_META[type].pitch.replace("{target}", `${target.toLocaleString("de-DE")} ${MONTH_GOAL_META[type].unit}`);
