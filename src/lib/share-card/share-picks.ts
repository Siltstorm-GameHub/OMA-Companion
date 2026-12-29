/** Vorauswahl im Teilen-Dialog: welche Folien zu "Kurz" und "Alles" gehören. Reine Logik, client-sicher. */
import type { SharePage, ShareVariant } from "./kinds";

export type SharePreset = "kurz" | "alles" | "eigen";
export const SHARE_PRESETS: { key: SharePreset; label: string }[] = [
  { key: "kurz", label: "Kurz & knapp" }, { key: "alles", label: "Alles" }, { key: "eigen", label: "Eigene Auswahl" },
];

/** Schlüssel einer Folie; die Hauptkarte hat keinen eigenen */
export const pageKey = (p: Pick<SharePage, "params">) => p.params.p ?? "haupt";

/**
 * Gehört die Folie zur Vorlage? race = im Reel gibt es den animierten Verlauf: Er endet mit der Tabelle,
 * die Hauptkarte wäre daneben doppelt.
 */
export function inPreset(preset: "kurz" | "alles", page: SharePage, all: SharePage[], variant: ShareVariant, race: boolean): boolean {
  const key = pageKey(page);
  if (variant !== "bilder" && race && key === "haupt") return false;
  // Zwei Folien sind schon kurz
  if (preset === "alles" || (variant === "mein" && all.length < 3)) return true;
  if (variant === "mein") return key === "momente" || key === (race ? "verlauf" : "ich");
  if (key === "haupt" || key === "umfrage") return true;
  if (key === "verlauf") return variant === "reel" && race;
  return key === "bestwerte" && page.on;
}
