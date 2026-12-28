/**
 * Von der Spieleseite zurück an dieselbe Stelle in „Alle Spiele“ (Filter, Sortierung, Scrollhöhe).
 * Nötig, weil die Zurück-Taste des Geräts immer zur Übersicht führt (ExitAppGuard) — zurück geht es über den Pfeil der Seite.
 */
const KEY = "oma-spiele-liste";
interface Spot { slug: string; query: string; y: number; back?: boolean }

const read = (): Spot | null => {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Spot | null; } catch { return null; }
};
const write = (spot: Spot) => { try { sessionStorage.setItem(KEY, JSON.stringify(spot)); } catch { /* kein Speicher: dann startet die Liste oben */ } };

/** Beim Öffnen eines Spiels aus der Liste */
export const rememberSpot = (slug: string, query: string) => write({ slug, query, y: window.scrollY });

/** Adresse der Liste, wenn dieses Spiel von dort geöffnet wurde (sonst null) */
export function returnToList(slug: string): string | null {
  const spot = read();
  if (spot?.slug !== slug) return null;
  write({ ...spot, back: true });
  return `/spiele?${spot.query}`;
}

/** Scrollhöhe, falls man gerade über den Pfeil zurückkommt (gilt einmal) */
export function takeScroll(): number | null {
  const spot = read();
  if (!spot?.back) return null;
  write({ ...spot, back: false });
  return spot.y;
}
