// ============================================
// OMAgeddon — Wochenlauf
// ============================================
// Eine Woche lang (Montag bis Sonntag, deutsche Zeit) spielen alle dasselbe: gleiches Szenario, gleiche Figur, Waffe, Stufe und gleicher
// Startwert. Alles ergibt sich aus der Kalenderwoche, es muss also nichts gespeichert oder angelegt werden.

import { getBerlinDateParts } from "@/lib/time";
import { HERO_IDS, ITEMS, SCENARIO_IDS, SCENARIOS, WEAPON_IDS, type GuestId, type HeroId, type ScenarioId, type WeaponId } from "./data";
import { GUEST_IDS } from "./guests";
import { Rng } from "./math";

export interface WeeklyRun { key: string; seed: number; hero: HeroId; weapon: WeaponId; danger: number; scenario: ScenarioId; /** Sitzt die ganze Woche am Küchentisch */ guest: GuestId }

const DAY = 86_400_000;
/** Ein Montag, ab dem gezählt wird */
const FIRST_MONDAY = Date.UTC(2026, 0, 5);
/** Für alle machbar, aber kein Spaziergang */
const WEEKLY_DANGER = 2;

/** Im Wochenlauf ist für alle alles frei, sonst hätten nicht alle denselben Laden. Belohnungen eines neuen Szenarios erst, wenn es selbst dabei ist: So ändert sich nie die laufende Woche. */
export const weeklyUnlocked = (key: string): string[] => [...WEAPON_IDS, ...ITEMS.filter((i) => !i.from || inWeekly(i.from, key)).map((i) => i.id)];
const inWeekly = (id: ScenarioId, key: string): boolean => { const from = SCENARIOS[id].weeklyFrom; return from !== undefined && from <= key; };

/** Reihum, wer in dieser Woche schon dabei ist. Der Vergleich mit dem Montag hält die laufende Woche fest. */
function weeklyScenario(week: number, key: string): ScenarioId {
  const ids = SCENARIO_IDS.filter((id) => inWeekly(id, key));
  return ids[((week % ids.length) + ids.length) % ids.length] ?? SCENARIO_IDS[0];
}

/** Gast des Tages (deutsche Zeit). Im Wochenlauf gilt der Gast der Woche. */
export function guestOn(at: Date, week: string | null = null): GuestId {
  if (week) return weeklyRun(new Date(`${week}T12:00:00Z`)).guest;
  const { year, month, day } = getBerlinDateParts(at);
  return GUEST_IDS[(new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7];
}

/** So viele Tage läuft der Wochenlauf noch, heute mitgezählt. 0 = vorbei */
export function weekDaysLeft(key: string, at: Date = new Date()): number {
  const { year, month, day } = getBerlinDateParts(at);
  return Math.max(0, 7 - (Date.UTC(year, month - 1, day) - Date.parse(key)) / DAY);
}

/** Der Wochenlauf zu einem Zeitpunkt. `key` ist das Datum des Montags. */
export function weeklyRun(at: Date = new Date()): WeeklyRun {
  const { year, month, day } = getBerlinDateParts(at);
  const week = Math.floor((Date.UTC(year, month - 1, day) - FIRST_MONDAY) / (7 * DAY));
  const rng = new Rng(week * 104_729 + 11);
  rng.next();
  const key = new Date(FIRST_MONDAY + week * 7 * DAY).toISOString().slice(0, 10);
  return {
    key, scenario: weeklyScenario(week, key),
    seed: 1 + rng.int(2 ** 31 - 2),
    // Figuren reihum, damit sich keine zwei Wochen hintereinander wiederholt
    hero: HERO_IDS[((week % HERO_IDS.length) + HERO_IDS.length) % HERO_IDS.length],
    weapon: WEAPON_IDS[rng.int(WEAPON_IDS.length)],
    danger: WEEKLY_DANGER,
    guest: GUEST_IDS[((week % GUEST_IDS.length) + GUEST_IDS.length) % GUEST_IDS.length],
  };
}
