// ============================================
// Community-Ziele der Spiele (OMA Blocks, OMAgeddon) — reine Regeln
// ============================================
// Monatsziel: entsteht in jedem Spiel jeden Monat von selbst. Was gezählt wird, wechselt reihum, die Höhe richtet sich
//   nach den Monaten davor. Münzen für alle, die mitgemacht haben (reward-rules.ts).
// Special-Ziel: legen Admins für OMAgeddon an (/admin/omageddon/ziele). Belohnung ist eine Freischaltung für alle.
// Nicht zu verwechseln mit dem Monatsziel der ganzen Community (lib/month-goal.ts) und den Zielen einzelner Events.

import { goalPercent, targetFrom } from "@/lib/month-goal";
import { ENEMIES, HEROES, ITEM_BY_ID, SCENARIO_IDS, SCENARIOS, STORY_KINDS, WEAPONS, type EnemyKind, type HeroId, type WeaponId } from "@/lib/omageddon/data";
import type { OmageddonEngine } from "@/lib/omageddon/engine";
import { UNLOCKS } from "@/lib/omageddon/unlocks";

export type GoalGame = "blocks" | "omageddon";
export const GOAL_GAMES: GoalGame[] = ["blocks", "omageddon"];
/** Erster Monat mit Monatszielen in den Spielen */
export const GAME_GOALS_START = "2027-01";

export interface GoalMetric {
  key: string;
  title: string;
  /** {n} = Zielhöhe */
  pitch: string;
  unit: string;
  /** Kleinste Zielhöhe, solange es keine Vergleichsmonate gibt (rund 30 Läufe) */
  min: number;
}

/** Reihum, jeden Monat das nächste */
export const MONTH_METRICS: Record<GoalGame, GoalMetric[]> = {
  blocks: [
    { key: "lines", title: "Reihen-Räumkommando", pitch: "Räumt zusammen {n} Reihen ab.", unit: "Reihen", min: 1500 },
    { key: "pieces", title: "Stein auf Stein", pitch: "Setzt zusammen {n} Steine.", unit: "Steine", min: 4000 },
    { key: "score", title: "Punktejagd", pitch: "Sammelt zusammen {n} Punkte.", unit: "Punkte", min: 500_000 },
  ],
  omageddon: [
    { key: "kills", title: "Großputz", pitch: "Besiegt zusammen {n} Gegner.", unit: "Gegner", min: 30_000 },
    { key: "bosses", title: "Endgegner-Wochen", pitch: "Besiegt zusammen {n} Endgegner.", unit: "Endgegner", min: 40 },
    { key: "waves", title: "Welle um Welle", pitch: "Übersteht zusammen {n} Wellen.", unit: "Wellen", min: 250 },
    { key: "coins", title: "Kaffeekasse", pitch: "Sammelt zusammen {n} Münzen im Spiel.", unit: "Spielmünzen", min: 30_000 },
    { key: "flawless", title: "Nicht mit uns", pitch: "Übersteht zusammen {n} Wellen ohne Treffer.", unit: "Wellen ohne Treffer", min: 60 },
  ],
};

export function monthMetric(game: GoalGame, month: string): GoalMetric {
  const [y, m] = month.split("-").map(Number), list = MONTH_METRICS[game], n = (y - 2027) * 12 + m - 1;
  return list[((n % list.length) + list.length) % list.length];
}
export const monthTarget = (metric: GoalMetric, lastMonths: number[]): number => targetFrom(metric.min, lastMonths);

// ── Was in OMAgeddon gezählt wird ──

/** Endgegner mit zwei Gestalten zählen als einer */
const FORMS: Partial<Record<EnemyKind, EnemyKind[]>> = { helfi: ["helfi", "boss"], rabatto: ["rabatto", "sellout"] };
// Gegner, die es nur in Geschichten gibt, zählen nirgends
const HIDDEN: EnemyKind[] = ["boss", "sellout", ...(Object.keys(STORY_KINDS) as EnemyKind[])];
const KINDS = (Object.keys(ENEMIES) as EnemyKind[]).filter((k) => !HIDDEN.includes(k)).sort((a, b) => Number(!!ENEMIES[b].boss) - Number(!!ENEMIES[a].boss));
const kindName = (k: EnemyKind) => ENEMIES[k].name.replace(/^Der /, "");

/** Zur Auswahl für Special-Ziele: Endgegner zuerst, dann die allgemeinen, dann einzelne Gegner */
export const SPECIAL_METRICS: { key: string; label: string; unit: string }[] = [
  ...KINDS.map((k) => ({ key: `kind:${k}`, label: `${kindName(k)} besiegen`, unit: `Siege gegen ${kindName(k)}` })),
  { key: "kills", label: "Beliebige Gegner besiegen", unit: "Gegner" },
  { key: "bosses", label: "Beliebige Endgegner besiegen", unit: "Endgegner" },
  { key: "waves", label: "Wellen überstehen", unit: "Wellen" },
  { key: "flawless", label: "Wellen ohne Treffer überstehen", unit: "Wellen ohne Treffer" },
  { key: "coins", label: "Münzen im Spiel sammeln", unit: "Spielmünzen" },
];
export const specialMetric = (key: string) => SPECIAL_METRICS.find((m) => m.key === key);
/** Gegner, der zum Ziel gehört, für das Bild auf der Karte */
export const metricEnemy = (key: string): EnemyKind | null => (key.startsWith("kind:") && specialMetric(key) ? (key.slice(5) as EnemyKind) : null);

/** Beitrag eines nachgespielten Laufs */
export function runAmount(metric: string, g: OmageddonEngine): number {
  const of = (k: EnemyKind) => (FORMS[k] ?? [k]).reduce((n, f) => n + (g.defeated[f] ?? 0), 0);
  switch (metric) {
    case "kills": return g.kills;
    case "coins": return g.coinsTotal;
    case "flawless": return g.flawlessWaves;
    case "waves": return g.wave - 1 + (g.win ? 1 : 0);
    case "bosses": return KINDS.filter((k) => ENEMIES[k].boss).reduce((n, k) => n + of(k), 0);
    default: { const k = metricEnemy(metric); return k ? of(k) : 0; }
  }
}

// ── Was sich freischalten lässt ──

export interface Unlockable { key: string; label: string; group: "app" | "scenario" | "hero" | "weapon" | "item"; /** false: In der App gibt es das noch nicht, beim Erreichen kommt nur die Meldung */ ready: boolean }
const GROUP_ORDER = { hero: 0, weapon: 1, item: 2 };

/**
 * App-Funktionen fragen mit hasCommunityUnlock("app:…") nach. Figuren, Waffen und Gegenstände sind nach dem Ziel für alle frei,
 * wer sie sich vorher selbst erspielt hat, verliert nichts. Etwas Neues, das NUR über ein Ziel kommen soll, bekommt in UNLOCKS
 * (omageddon/unlocks.ts) `value: () => 0`.
 */
export const UNLOCKABLES: Unlockable[] = [
  { key: "app:ally", label: "ALLY als Assistent in der App", group: "app", ready: false },
  { key: "app:blocky", label: "Blocky als Figur der Community", group: "app", ready: false },
  { key: "app:waechter", label: "Der Wächter als Figur der Community", group: "app", ready: false },
  ...SCENARIO_IDS.filter((id) => SCENARIOS[id].status === "vorschau").map((id) => ({ key: `scenario:${id}`, label: `Kampagne „${SCENARIOS[id].name}“`, group: "scenario" as const, ready: true })),
  ...[...UNLOCKS].sort((a, b) => GROUP_ORDER[a.kind] - GROUP_ORDER[b.kind]).map((u) => ({
    key: u.id, group: u.kind, ready: true,
    label: u.kind === "hero" ? `Figur ${HEROES[u.id as HeroId].name}` : u.kind === "weapon" ? `Waffe ${WEAPONS[u.id as WeaponId].name}` : `Gegenstand ${ITEM_BY_ID.get(u.id)!.name}`,
  })),
];
export const unlockLabel = (key: string): string => UNLOCKABLES.find((u) => u.key === key)?.label ?? "Überraschung";

// ── Special-Ziele prüfen ──

export interface GoalDraft { title: string; text: string; metric: string; target: number; unlocks: string[]; startAt: Date; endAt: Date | null }
export const MAX_TARGET = 100_000_000;

export function checkDraft(d: GoalDraft): string | null {
  if (d.title.trim().length < 3) return "Gib dem Ziel einen Titel.";
  if (d.title.length > 80 || d.text.length > 600) return "Titel oder Beschreibung ist zu lang.";
  if (!specialMetric(d.metric)) return "Wähle aus, was gezählt wird.";
  if (!Number.isInteger(d.target) || d.target < 1 || d.target > MAX_TARGET) return "Die Zielhöhe muss eine ganze Zahl ab 1 sein.";
  if (d.unlocks.length === 0) return "Wähle mindestens eine Freischaltung.";
  if (d.unlocks.some((k) => !UNLOCKABLES.some((u) => u.key === k))) return "Diese Freischaltung gibt es nicht.";
  if (Number.isNaN(d.startAt.getTime()) || (d.endAt && Number.isNaN(d.endAt.getTime()))) return "Datum oder Uhrzeit fehlt.";
  if (d.endAt && d.endAt <= d.startAt) return "Das Ende muss nach dem Start liegen.";
  return null;
}

export type GoalStatus = "entwurf" | "bald" | "läuft" | "geschafft" | "beendet";
export function goalStatus(g: { published: boolean; startAt: Date; endAt: Date | null; reachedAt: Date | null }, now: Date): GoalStatus {
  if (g.reachedAt) return "geschafft";
  if (!g.published) return "entwurf";
  if (g.startAt > now) return "bald";
  return g.endAt && g.endAt <= now ? "beendet" : "läuft";
}
/** So lange bleibt ein geschafftes oder abgelaufenes Ziel noch auf der Übersicht */
export const SHOW_AFTER_DAYS = 7;

export { goalPercent };
