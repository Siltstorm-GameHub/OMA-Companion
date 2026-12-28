// ============================================
// OMAgeddon — Neustart im Browser: vergisst, was nur dort gespeichert ist
// ============================================
// Auswahl, angefangener Lauf, gelesene Kodex-Einträge, gesehene Szenen und das Ziel aus der Sammlung. Lautstärke und Ton bleiben.

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const FORGET = ["auswahl", "lauf", "kodex", "geschichte", "ziel"];

/** mark: Zeitpunkt des letzten Neustarts (reset.ts). Jeder Browser räumt je Neustart einmal auf. */
export function applyReset(store: Store, userId: string, mark: string | null): void {
  if (!mark) return;
  try {
    const key = `omageddon-neustart-${userId}`;
    if (store.getItem(key) === mark) return;
    for (const name of FORGET) store.removeItem(`omageddon-${name}-${userId}`);
    store.setItem(key, mark);
  } catch { /* privater Modus */ }
}
