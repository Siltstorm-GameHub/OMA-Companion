/** Bereiche der Overlay-Einstellungen — eigenes Modul, weil auch die Server-Seite sie braucht (?tab=…). */
export type SettingsTab = "aussehen" | "szenen" | "alerts" | "mehr";
export const SETTINGS_TABS: SettingsTab[] = ["aussehen", "szenen", "alerts", "mehr"];

/** Frühere Reiter → neuer Bereich, damit alte Links (Live-Steuerung, Desktop-App, Lesezeichen) weiter passen. */
const LEGACY_TABS: Record<string, SettingsTab> = {
  design: "aussehen", look: "aussehen", layout: "szenen", clips: "szenen", advanced: "mehr",
};

/** `?tab=` lesen: neue und alte Namen, sonst nichts (Standard des Clients). */
export function parseSettingsTab(tab: string | undefined | null): SettingsTab | undefined {
  if (!tab) return undefined;
  if ((SETTINGS_TABS as string[]).includes(tab)) return tab as SettingsTab;
  return LEGACY_TABS[tab];
}
