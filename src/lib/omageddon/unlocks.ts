// ============================================
// OMAgeddon — Freischaltungen
// ============================================
// Läufe bringen neue Waffen, Gegenstände und Figuren, aber nie stärkere Werte: so bleiben Punkte vergleichbar.
// Gespeichert wird nur der Fortschritt (Zähler). Was offen ist, wird daraus berechnet — neue Einträge gelten
// dadurch auch rückwirkend.

import { DANGERS, ENEMIES, MAX_DANGER, HEROES, ITEM_BY_ID, SCENARIO_IDS, SCENARIOS, WEAPONS, type EnemyKind, type HeroId, type ScenarioId, type WeaponId } from "./data";
import type { OmageddonEngine } from "./engine";

export interface Progress {
  runs: number;
  kills: number;
  coins: number;
  bestWave: number;
  /** Höchste erreichte Welle im Endlos-Modus */
  endlessWave: number;
  bestLevel: number;
  topTier: number;
  flawlessWaves: number;
  wins: number;
  /** Startwaffen, mit denen schon gewonnen wurde */
  winWeapons: string[];
  /** Höchste gewonnene Schwierigkeit im Haus */
  wonDanger: number;
  /** Dasselbe für die anderen Szenarien */
  wonIn: Partial<Record<ScenarioId, number>>;
  /** Gegner, denen man begegnet ist, und wie oft man sie besiegt hat (0: nur gesehen). Für den Kodex */
  met: Partial<Record<EnemyKind, number>>;
  /** Höchste gewonnene Schwierigkeit je Workshop-Kampagne. Mehr zählt von dort nicht (campaign.ts) */
  stories: Record<string, number>;
  /** Von der Community gemeinsam freigeschaltet (lib/game-goals). Kommt bei jedem Laden frisch dazu, wird nicht gespeichert */
  community: string[];
}
export const EMPTY_PROGRESS: Progress = { runs: 0, kills: 0, coins: 0, bestWave: 0, endlessWave: 0, bestLevel: 0, topTier: 1, flawlessWaves: 0, wins: 0, winWeapons: [], wonDanger: 0, wonIn: {}, met: {}, stories: {}, community: [] };

/** Höchste gewonnene Schwierigkeit, egal in welchem Szenario */
const topDanger = (p: Progress): number => Math.max(p.wonDanger, ...Object.values(p.wonIn));

export interface Unlock {
  /** Kennung der Waffe, des Gegenstands oder der Figur */
  id: string;
  kind: "weapon" | "item" | "hero";
  task: string;
  goal: number;
  value: (p: Progress) => number;
  /** Belohnung aus diesem Szenario: erst zu sehen, wenn es das Szenario ist */
  from?: ScenarioId;
}

/**
 * In der Reihenfolge, in der man sie ungefähr schafft: anfangs fast nach jedem Lauf eine, die letzten nach 25 bis 30.
 * Ein Lauf bringt rund 1000 besiegte Gegner und 1100 Münzen.
 */
export const UNLOCKS: Unlock[] = [
  { id: "pan", kind: "weapon", task: "Besiege insgesamt 5.000 Gegner", goal: 5000, value: (p) => p.kills },
  { id: "erle", kind: "hero", task: `Gewinne „${SCENARIOS.kaffeefahrt.name}“`, goal: 1, value: (p) => p.wonIn.kaffeefahrt ?? 0, from: "kaffeefahrt" },
  { id: "hilde", kind: "hero", task: "Gewinne auf Stufe 2", goal: 2, value: topDanger },
  { id: "kittel", kind: "item", task: "Besiege insgesamt 3.000 Gegner", goal: 3000, value: (p) => p.kills },
  { id: "kissen", kind: "item", task: "Überstehe insgesamt 15 Wellen ohne Treffer", goal: 15, value: (p) => p.flawlessWaves },
  { id: "spray", kind: "weapon", task: "Gewinne auf Stufe 3", goal: 3, value: topDanger },
  { id: "heizdecke", kind: "item", task: "Gewinne auf Stufe 4", goal: 4, value: topDanger },
  { id: "gartenzwerg", kind: "item", task: "Gewinne auf Stufe 5", goal: 5, value: topDanger },
  { id: "sparschwein", kind: "item", task: "Sammle insgesamt 7.500 Münzen", goal: 7500, value: (p) => p.coins },
  { id: "dauerwelle", kind: "item", task: "Spiele 10 Läufe", goal: 10, value: (p) => p.runs },
  { id: "lupe", kind: "item", task: "Gewinne Kampagnen mit vier verschiedenen Startwaffen (Endlos zählt nicht)", goal: 4, value: (p) => p.winWeapons.length },
  { id: "siltstorm", kind: "hero", task: "Erreiche Welle 12 im Endlos-Modus", goal: 12, value: (p) => p.endlessWave },
  { id: "teeth", kind: "weapon", task: "Besiege insgesamt 12.000 Gegner", goal: 12_000, value: (p) => p.kills },
  { id: "rosi", kind: "hero", task: "Überstehe insgesamt 40 Wellen ohne Treffer", goal: 40, value: (p) => p.flawlessWaves },
  { id: "gerda", kind: "hero", task: "Sammle insgesamt 20.000 Münzen", goal: 20_000, value: (p) => p.coins },
  { id: "kleinholz", kind: "hero", task: "Gewinne Kampagnen mit allen sechs Startwaffen (Endlos zählt nicht)", goal: 6, value: (p) => p.winWeapons.length },
];

/** Bis zu dieser Schwierigkeit darf gespielt werden: Ein Sieg schaltet die nächste frei. */
export const openDanger = (p: Progress, scenario: ScenarioId): number => Math.min(MAX_DANGER, wonDangerIn(p, scenario) + 1);
export const wonDangerIn = (p: Progress, scenario: ScenarioId): number => (scenario === "haus" ? p.wonDanger : p.wonIn[scenario] ?? 0);
export const openStoryDanger = (p: Progress, story: string): number => Math.min(MAX_DANGER, (p.stories[story] ?? 0) + 1);
export const dangerTask = (danger: number): string => `Gewinne auf Stufe ${danger - 1} („${DANGERS[danger - 2].name}“)`;

/** Endlos-Modus und Wochenlauf gibt es erst nach dem ersten Sieg in der ersten Kampagne: Alle lernen das Spiel mit ihr kennen */
export const modesOpen = (p: Progress): boolean => wonDangerIn(p, SCENARIO_IDS[0]) > 0;
export const MODES_TASK = `Gewinne „${SCENARIOS[SCENARIO_IDS[0]].name}“`;

// ── Szenarien ──

/** Diese Szenarien bekommt ein Mitglied zu sehen, auch wenn sie noch gesperrt sind. tester: Admins sehen auch die Vorschau. */
export const visibleScenarios = (tester: boolean, p: Progress = EMPTY_PROGRESS): ScenarioId[] =>
  SCENARIO_IDS.filter((id) => SCENARIOS[id].status === "offen" || (SCENARIOS[id].status === "vorschau" && (tester || p.community.includes(`scenario:${id}`))));
/** Wer ein Szenario schon einmal gewonnen hat, behält es */
export const isScenarioOpen = (id: ScenarioId, p: Progress, tester: boolean): boolean =>
  visibleScenarios(tester, p).includes(id) && ((tester && SCENARIOS[id].status === "vorschau") || !SCENARIOS[id].after || wonDangerIn(p, SCENARIOS[id].after) > 0 || wonDangerIn(p, id) > 0);
export function scenarioTask(id: ScenarioId): string {
  const { after } = SCENARIOS[id];
  return after ? `Gewinne „${SCENARIOS[after].name}“` : "";
}

export const isDone = (u: Unlock, p: Progress): boolean => p.community.includes(u.id) || u.value(p) >= u.goal;
export const unlockedIds = (p: Progress): string[] => UNLOCKS.filter((u) => isDone(u, p)).map((u) => u.id);

/** Alles, was ein Mitglied in der Sammlung sieht */
export const shownUnlocks = (tester: boolean): Unlock[] => UNLOCKS.filter((u) => !u.from || visibleScenarios(tester).includes(u.from));

/** Die offenen Ziele, die am nächsten sind. `goal`: das selbst angeheftete kommt zuerst */
export const nextUnlocks = (p: Progress, count: number, tester: boolean, goal: string | null = null): Unlock[] =>
  shownUnlocks(tester).filter((u) => !isDone(u, p)).sort((x, y) => Number(y.id === goal) - Number(x.id === goal) || y.value(p) / y.goal - x.value(p) / x.goal).slice(0, count);

// ── Angeheftetes Ziel, nur in diesem Browser ──

type Store = Pick<Storage, "getItem" | "setItem">;
const goalKey = (userId: string) => `omageddon-ziel-${userId}`;
export function loadGoal(store: Store, userId: string): string | null {
  try { return UNLOCKS.find((u) => u.id === store.getItem(goalKey(userId)))?.id ?? null; } catch { return null; }
}
export function saveGoal(store: Store, userId: string, id: string | null): void {
  try { store.setItem(goalKey(userId), id ?? ""); } catch { /* privater Modus */ }
}

// ── Beim letzten Besuch der Sammlung schon da, nur in diesem Browser ──

const shelfKey = (userId: string) => `omageddon-sammlung-${userId}`;
/** null: Die Sammlung war hier noch nie offen */
export function loadShelf(store: Store, userId: string): string[] | null {
  try { return store.getItem(shelfKey(userId))?.split(",") ?? null; } catch { return null; }
}
export function saveShelf(store: Store, userId: string, ids: string[]): void {
  try { store.setItem(shelfKey(userId), ids.join()); } catch { /* privater Modus */ }
}

/** „1.234 von 3.000“ */
export const unlockCount = (u: Unlock, p: Progress): string => `${Math.min(u.goal, u.value(p)).toLocaleString("de-DE")} von ${u.goal.toLocaleString("de-DE")}`;

export function unlockName(u: Unlock): string {
  return u.kind === "weapon" ? WEAPONS[u.id as WeaponId].name : u.kind === "hero" ? HEROES[u.id as HeroId].name : ITEM_BY_ID.get(u.id)!.name;
}

/** Fortschritt nach einem beendeten Lauf */
export function addRun(p: Progress, g: OmageddonEngine): Progress {
  const met = { ...p.met };
  for (const kind of g.met) met[kind] = (met[kind] ?? 0) + (g.defeated[kind] ?? 0);
  const won = g.win;
  const id = g.scenarioId, before = wonDangerIn(p, id);
  // Höchstens eine Stufe weiter: Der Wochenlauf überspringt nichts
  const after = won && g.danger === before + 1 ? g.danger : before;
  return {
    community: p.community, stories: p.stories,
    // Sofort abgebrochene Läufe zählen nicht
    runs: p.runs + (g.wave > 1 ? 1 : 0),
    kills: p.kills + g.kills,
    coins: p.coins + g.coinsTotal,
    bestWave: Math.max(p.bestWave, g.wave),
    endlessWave: g.endless ? Math.max(p.endlessWave, g.wave) : p.endlessWave,
    bestLevel: Math.max(p.bestLevel, g.level),
    topTier: Math.max(p.topTier, g.topTier),
    flawlessWaves: p.flawlessWaves + g.flawlessWaves,
    wins: p.wins + (won ? 1 : 0),
    winWeapons: won && !p.winWeapons.includes(g.startWeapon) ? [...p.winWeapons, g.startWeapon] : p.winWeapons,
    wonDanger: id === "haus" ? after : p.wonDanger,
    met,
    wonIn: id === "haus" || after === before ? p.wonIn : { ...p.wonIn, [id]: after },
  };
}

/** Workshop-Kampagnen öffnen nur ihre eigenen Stufen: keine Freischaltungen, Zähler oder Kodex-Einträge */
export function addStoryRun(p: Progress, story: string, g: OmageddonEngine): Progress {
  return g.win && g.danger === (p.stories[story] ?? 0) + 1 ? { ...p, stories: { ...p.stories, [story]: g.danger } } : p;
}

/** Alle Gegner einer Kampagne bis zu dieser Welle */
export function metUntil(id: ScenarioId, wave: number): EnemyKind[] {
  const kinds = SCENARIOS[id].waves.slice(0, wave).flatMap((w) => [...(Object.keys(w.mix) as EnemyKind[]), ...(w.boss ? [w.boss] : [])]);
  return [...new Set(kinds.includes("washer") ? [...kinds, "sock" as const] : kinds)];
}

/** Liest gespeicherten Fortschritt; Fehlendes oder Unsinn wird durch den Anfangswert ersetzt. */
export function parseProgress(raw: string | null, community: string[] = []): Progress {
  const p: Progress = { ...EMPTY_PROGRESS, community };
  if (!raw) return p;
  try {
    const o = JSON.parse(raw) as Record<string, unknown> | null;
    if (!o || typeof o !== "object") return p;
    for (const k of Object.keys(EMPTY_PROGRESS) as (keyof Progress)[]) {
      const v = o[k];
      if (k === "community") continue;
      if (k === "winWeapons") {
        if (Array.isArray(v)) p.winWeapons = [...new Set(v.filter((w): w is string => typeof w === "string" && w in WEAPONS))];
      } else if (k === "wonIn") {
        const won = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
        p.wonIn = Object.fromEntries(SCENARIO_IDS.filter((id) => id !== "haus" && Number.isInteger(won[id]) && (won[id] as number) > 0).map((id) => [id, Math.min(MAX_DANGER, won[id] as number)]));
      } else if (k === "stories") {
        const won = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
        p.stories = Object.fromEntries(Object.entries(won).filter(([, n]) => Number.isInteger(n) && (n as number) > 0).map(([id, n]) => [id, Math.min(MAX_DANGER, n as number)]));
      } else if (k === "met") {
        const met = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
        p.met = Object.fromEntries(Object.entries(met).filter(([kind, n]) => kind in ENEMIES && Number.isInteger(n) && (n as number) >= 0));
      } else if (typeof v === "number" && Number.isFinite(v) && v >= 0) p[k] = Math.floor(v);
    }
    // Früher nicht eigens gezählt: Über Welle 10 hinaus kam man nur endlos
    if (!("endlessWave" in o) && p.bestWave > 10) p.endlessWave = p.bestWave;
    // Ältere Spielstände kennen nur die beste Welle: Bis dahin ist man allen begegnet
    if (!("met" in o)) p.met = Object.fromEntries([...metUntil("kaffeefahrt", p.bestWave), ...(p.wonDanger > 0 ? metUntil("haus", p.bestWave) : [])].map((kind) => [kind, 0]));
    // Vor den Stufen war das Spiel ungefähr so schwer wie Stufe 2
    if (p.wins > 0 && !("wonDanger" in o)) p.wonDanger = 2;
    p.wonDanger = Math.min(MAX_DANGER, p.wonDanger);
  } catch { /* unlesbar: von vorn */ }
  return p;
}
