/** Reiter der Seite /funktionen (?tab=…); eigene Datei, weil Server- und Client-Komponente sie brauchen. */
export type FunktionenTab = "neu" | "entdecken" | "arbeit";

export function parseTab(v: string | string[] | undefined): FunktionenTab {
  return v === "entdecken" || v === "arbeit" ? v : "neu";
}
