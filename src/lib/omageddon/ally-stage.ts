// ============================================
// OMAgeddon — was Mitglieder schon über ALLY wissen
// ============================================
// ALLY erklärt den Kodex, aber sein Name fällt erst mit Kapitel 2:
// - geheim: Kapitel 2 ist noch nicht für alle offen. Überall steht „???“, zu sehen ist nur ein Umriss.
// - alt: Kapitel 2 ist offen. Er heißt ALLY und ist noch der Aufpasser aus dem Haus.
// - echt: Die Community hat ihn über das Special-Ziel für die ganze App freigespielt (app:ally).
// In der Geschichte von Kapitel 2 selbst wird nichts verborgen.

import { EMPTY_PROGRESS, visibleScenarios } from "./unlocks";

export type AllyStage = "geheim" | "alt" | "echt";
export const NO_NAME = "???";

/** Admins sehen dasselbe wie alle: Die Vorschau auf Kapitel 2 zählt hier nicht */
export const allyStage = (community: string[]): AllyStage =>
  community.includes("app:ally") ? "echt" : visibleScenarios(false, { ...EMPTY_PROGRESS, community }).includes("haus") ? "alt" : "geheim";

/** Ersetzt seinen Namen, solange er geheim ist */
export const veil = (text: string, stage: AllyStage): string => (stage === "geheim" ? text.replace(/\bALLY\b/g, NO_NAME) : text);
