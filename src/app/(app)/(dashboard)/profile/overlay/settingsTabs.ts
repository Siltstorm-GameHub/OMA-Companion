/** Bereiche der Overlay-Seite — eigenes Modul, weil auch die Server-Seite sie braucht (?tab=…). */
export type OverlayTab = "steuern" | "anpassen" | "obs";

/** Frühere Reiter → neuer Bereich, damit alte Links (Live-Steuerung, Desktop-App, Lesezeichen) weiter passen. */
const TABS: Record<string, OverlayTab> = {
  steuern: "steuern", live: "steuern", anpassen: "anpassen", obs: "obs",
  aussehen: "anpassen", szenen: "anpassen", design: "anpassen", look: "anpassen", alerts: "anpassen", layout: "anpassen", clips: "anpassen", mehr: "anpassen", advanced: "obs",
};

/** `?tab=` lesen: neue und alte Namen, sonst nichts (Standard der Seite). */
export const parseOverlayTab = (tab: string | undefined | null): OverlayTab | undefined =>
  (tab && Object.hasOwn(TABS, tab) ? TABS[tab] : undefined);
