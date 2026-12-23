// Wochenquests: Woche, Aufgaben und Auswahl — reine Funktionen (getestet in quest-week.test.ts).
// Jede Woche (Montag bis Sonntag, Berlin) gibt es fünf Quests: je eine aus Events, Community, Spielen und
// Discord, dazu eine Überraschung. Drei erledigte Quests bringen den Wochenbonus.

import type { QuestType } from "./quests-meta";
import { berlinWeek } from "./games/discover-parse";
import { getBerlinDateParts } from "./time";

/** Ab dieser Woche gibt es Wochenquests. Die Monatsquests davor laufen bis zum Monatsende weiter. */
export const WEEKLY_QUESTS_START = "2026-12-28";
export const WEEK_QUEST_REWARD = 40;
export const WEEK_BONUS_COINS = 60;
export const WEEK_BONUS_NEEDED = 3;

const pad = (n: number) => String(n).padStart(2, "0");

/** Berliner Kalendertag als "YYYY-MM-DD" */
export function berlinDay(date: Date): string {
  const p = getBerlinDateParts(date);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export interface QuestWeek { key: string; startsAt: Date; endsAt: Date }

/** Woche eines Zeitpunkts; key = Datum des Montags */
export function questWeek(date: Date): QuestWeek {
  const { startsAt, endsAt } = berlinWeek(date);
  return { key: berlinDay(startsAt), startsAt, endsAt };
}

/** Verbleibende Tage der Woche inklusive heute (Montag 7 … Sonntag 1) */
export function daysLeftInWeek(now: Date): number {
  const p = getBerlinDateParts(now);
  return 7 - ((new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay() + 6) % 7);
}

/** "4.–10. Jan." bzw. "28. Dez. – 3. Jan." */
export function weekLabel(key: string): string {
  const monday = new Date(`${key}T00:00:00Z`);
  const sunday = new Date(monday.getTime() + 6 * 86_400_000);
  const month = (d: Date) => d.toLocaleDateString("de-DE", { month: "short", timeZone: "UTC" });
  return monday.getUTCMonth() === sunday.getUTCMonth()
    ? `${monday.getUTCDate()}.–${sunday.getUTCDate()}. ${month(sunday)}`
    : `${monday.getUTCDate()}. ${month(monday)} – ${sunday.getUTCDate()}. ${month(sunday)}`;
}

/** Überraschungsquest: bis Mittwoch verdeckt — außer man hat sie nebenbei schon geschafft. */
export function isQuestHidden(q: { surprise: boolean; weekStart: string | null; completed?: boolean }, now: Date): boolean {
  if (!q.surprise || !q.weekStart || q.completed) return false;
  return questWeek(now).key === q.weekStart && daysLeftInWeek(now) > 5;
}

export type QuestArea = "events" | "community" | "games" | "discord";

export interface WeekTemplate {
  type: QuestType;
  area: QuestArea;
  title: string;
  target: number;
  /** Aufgaben derselben Gruppe kommen nie in dieselbe Woche (z. B. zweimal Sprachkanal) */
  group?: string;
}

export const WEEK_TEMPLATES: WeekTemplate[] = [
  { type: "EVENT_ATTEND",       area: "events",    title: "Sei bei einem Event dabei",                       target: 1, group: "event" },
  { type: "EVENT_SERIES",       area: "events",    title: "Mach bei einer Eventreihe mit",                   target: 1, group: "event" },
  { type: "EVENT_NEW_GAME",     area: "events",    title: "Spiel ein Event in einem für dich neuen Spiel",   target: 1, group: "event" },
  { type: "EVENT_TEAM",         area: "events",    title: "Tritt mit deinem Team bei einem Event an",        target: 1, group: "event" },
  { type: "PREDICTION_MADE",    area: "events",    title: "Tippe auf den Sieger eines Events",               target: 1 },
  { type: "POLL_VOTE",          area: "events",    title: "Stimm bei einer Event-Umfrage ab",                target: 1 },
  { type: "DAILY_POLL_VOTE",    area: "community", title: "Stimm bei 3 Tagesumfragen ab",                    target: 3 },
  { type: "BOARD_COMMENT",      area: "community", title: "Kommentiere 2 Beiträge im Community-Board",       target: 2 },
  { type: "PROPOSAL_SUPPORT",   area: "community", title: "Unterstütze eine Idee oder einen Eventvorschlag", target: 1 },
  { type: "COMMUNITY_JOB_VOTE", area: "community", title: "Bewerte 3 Beiträge aus den Community-Jobs",       target: 3 },
  { type: "CLIP_VOTE",          area: "community", title: "Wähl den Clip des Monats mit",                    target: 1 },
  { type: "NEWS_WATCHED",       area: "community", title: "Sieh dir OMA Rewind bis zum Ende an",             target: 1 },
  { type: "GAME_SWIPE",         area: "games",     title: "Entscheide dich bei 15 Spielen in GameSwipe",     target: 15, group: "swipe" },
  { type: "SWIPE_DAYS",         area: "games",     title: "Swipe an 3 Tagen in GameSwipe",                   target: 3, group: "swipe" },
  { type: "BLOCKS_LINES",       area: "games",     title: "Räum in OMA Blocks 60 Reihen ab",                 target: 60, group: "blocks" },
  { type: "BLOCKS_DUEL",        area: "games",     title: "Spiel eine Runde OMA Blocks gegen andere",        target: 1, group: "blocks" },
  { type: "DAILY_SPIN",         area: "games",     title: "Dreh an 4 Tagen am Glücksrad",                    target: 4 },
  { type: "VOICE_MINUTES",      area: "discord",   title: "Verbring 60 Minuten im Sprachkanal",              target: 60, group: "voice" },
  { type: "VOICE_DAYS",         area: "discord",   title: "Sei an 3 Tagen im Sprachkanal",                   target: 3, group: "voice" },
  { type: "MESSAGE_DAYS",       area: "discord",   title: "Schreib an 4 Tagen etwas auf Discord",            target: 4 },
];

/** Aufgaben, die nur gehen, wenn es gerade etwas dazu gibt (geprüft in lib/quests.ts) */
export const CONDITIONAL_TYPES = [
  "EVENT_ATTEND", "EVENT_SERIES", "EVENT_NEW_GAME", "EVENT_TEAM", "PREDICTION_MADE", "POLL_VOTE",
  "DAILY_POLL_VOTE", "PROPOSAL_SUPPORT", "COMMUNITY_JOB_VOTE", "CLIP_VOTE", "NEWS_WATCHED", "BLOCKS_DUEL",
] as const satisfies readonly QuestType[];

/** Quests, die höchstens einmal am Tag zählen (das Glücksrad begrenzt sich selbst auf einen Dreh am Tag) */
export const ONCE_A_DAY = new Set<QuestType>(["VOICE_DAYS", "MESSAGE_DAYS", "SWIPE_DAYS", "DAILY_POLL_VOTE"]);

const SLOTS: (QuestArea | null)[] = ["events", "community", "games", "discord", null];
export const SURPRISE_SLOT = SLOTS.length - 1;

/**
 * Aufgabe für einen Platz der Woche. `used` = Aufgaben der anderen Plätze (nie doppelt, auch keine
 * verwandten), `recent` = Aufgaben der Vorwoche (nur, wenn sonst nichts bleibt). Gibt es im Bereich
 * nichts Schaffbares, springt ein anderer Bereich ein.
 */
export function pickForSlot(
  slot: number, available: ReadonlySet<string>, used: readonly string[], recent: readonly string[], rng: () => number = Math.random,
): WeekTemplate | null {
  const usedGroups = new Set(WEEK_TEMPLATES.filter(t => used.includes(t.type) && t.group).map(t => t.group));
  const free = WEEK_TEMPLATES.filter(t => available.has(t.type) && !used.includes(t.type) && !(t.group && usedGroups.has(t.group)));
  const area = SLOTS[slot];
  const inArea = area ? free.filter(t => t.area === area) : free;
  const pool = inArea.length > 0 ? inArea : free;
  const fresh = pool.filter(t => !recent.includes(t.type));
  const from = fresh.length > 0 ? fresh : pool;
  return from.length > 0 ? from[Math.floor(rng() * from.length)] : null;
}

export function pickWeek(available: ReadonlySet<string>, recent: readonly string[], rng: () => number = Math.random): WeekTemplate[] {
  const picked: WeekTemplate[] = [];
  for (let slot = 0; slot < SLOTS.length; slot++) {
    const t = pickForSlot(slot, available, picked.map(p => p.type), recent, rng);
    if (t) picked.push(t);
  }
  return picked;
}

export const weekQuestId = (weekStart: string, slot: number) => `w-${weekStart}-${slot + 1}`;
