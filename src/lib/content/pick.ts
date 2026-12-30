/** Auswahl der Themen für die Vorschlagsliste. Reine Funktion, client-sicher. */
import { SERIES, type SeriesId } from "./series";
import { THEMES, type Theme } from "./themes";

/**
 * Je Serie das nächste noch offene Thema; Serien, die am längsten nicht dran waren, zuerst.
 * `lastUsed`: Serie → Zeitpunkt des letzten bzw. nächsten Beitrags (ms), fehlt = noch nie.
 */
export function pickThemes(done: Set<string>, lastUsed: Map<string, number>, perSeries = 1): Theme[] {
  const order = [...SERIES].map((s, i) => ({ id: s.id as SeriesId, i, at: lastUsed.get(s.id) ?? 0 })).sort((a, b) => a.at - b.at || a.i - b.i);
  return order.flatMap(o => THEMES.filter(t => t.series === o.id && !done.has(`thema:${t.id}`)).slice(0, perSeries));
}
