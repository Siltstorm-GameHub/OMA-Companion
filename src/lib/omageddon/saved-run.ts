// ============================================
// OMAgeddon — Zwischenstand eines Laufs im Browser
// ============================================
// Gespeichert werden nur Startangaben und Eingaben; der Lauf wird daraus wiederhergestellt. Ob er noch zählt,
// entscheidet weiterhin der Server (runId). Je Mitglied ein Stand, falls sich mehrere einen Browser teilen.

import { GAME_VERSION } from "./data";
import type { StartedRun } from "./service";

export interface SavedRun {
  version: number;
  run: StartedRun;
  inputs: number[];
  frames: number;
  /** Für die Anzeige vor dem Weiterspielen */
  wave: number;
  phase: string;
  /** Sieg ist gewertet, es kann endlos weitergehen. Fehlt bei älteren Ständen */
  scored?: boolean;
}

/** Gewonnener und gewerteter Lauf, der nur noch auf den Endlos-Modus wartet (den hat der Wochenlauf nicht) */
export const awaitsEndless = (s: SavedRun): boolean => s.phase === "won" && !s.run.weekly && s.scored !== false;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const keyOf = (userId: string) => `omageddon-lauf-${userId}`;

export function saveRun(store: Store, userId: string, s: Omit<SavedRun, "version">): void {
  try { store.setItem(keyOf(userId), JSON.stringify({ version: GAME_VERSION, ...s })); } catch { /* privater Modus oder voll */ }
}

/** `runId`: nur löschen, wenn es noch dieser Lauf ist */
export function clearSavedRun(store: Store, userId: string, runId?: string): void {
  try {
    if (runId && loadSavedRun(store, userId)?.run.runId !== runId) return;
    store.removeItem(keyOf(userId));
  } catch { /* privater Modus */ }
}

/** Nach einem Update des Spiels ließe sich der Lauf nicht mehr nachspielen: dann null, ebenso bei Unlesbarem */
export function loadSavedRun(store: Store, userId: string): SavedRun | null {
  try {
    const s = JSON.parse(store.getItem(keyOf(userId)) ?? "null") as SavedRun | null;
    if (!s || s.version !== GAME_VERSION || typeof s.run?.runId !== "string" || !Array.isArray(s.inputs) || !Number.isInteger(s.frames)) return null;
    // Läufe aus der Zeit vor den Szenarien
    return { ...s, run: { ...s.run, scenario: s.run.scenario ?? "haus" } };
  } catch { return null; }
}
