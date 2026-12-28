// OMAgeddon — welche Schadenszahlen über den Gegnern erscheinen (nur in diesem Browser). Treffer gegen einen selbst stehen immer da.

export type NumberMode = "alle" | "volltreffer" | "aus";
export const NUMBER_MODES: { id: NumberMode; label: string }[] = [{ id: "alle", label: "Alle" }, { id: "volltreffer", label: "Nur Volltreffer" }, { id: "aus", label: "Aus" }];

const KEY = "omageddon-schadenszahlen";
let mode: NumberMode | null = null;

export function numberMode(): NumberMode {
  if (mode) return mode;
  mode = "alle";
  try { mode = NUMBER_MODES.find((m) => m.id === localStorage.getItem(KEY))?.id ?? "alle"; } catch { /* privater Modus */ }
  return mode;
}
export function setNumberMode(m: NumberMode): void {
  mode = m;
  try { localStorage.setItem(KEY, m); } catch { /* privater Modus */ }
}
/** Zahl zu einem Treffer gegen einen Gegner zeigen? */
export const showsNumber = (crit: boolean): boolean => numberMode() === "alle" || (crit && numberMode() === "volltreffer");
