/** Reiter der Overlay-Einstellungen — eigenes Modul, weil auch die Server-Seite sie braucht (?tab=…). */
export type SettingsTab = "design" | "look" | "clips" | "layout" | "alerts" | "advanced";
export const SETTINGS_TABS: SettingsTab[] = ["design", "look", "clips", "layout", "alerts", "advanced"];
