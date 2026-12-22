import { wanderpokalForGenre } from "./wanderpocal";

/**
 * Spielt alle abgeschlossenen Events chronologisch nach und ermittelt daraus für jeden Wanderpokal
 * die komplette Halter-Historie (Amtszeiten), die aktuellen Halter und die Siege je Spieler.
 * Rein (ohne DB) — die DB-Seite steht in lib/recompute-wanderpocal.ts.
 *
 * Regeln:
 *  - Zählt nur, wenn das Genre einem Pokal zugeordnet ist (lib/wanderpocal.ts) und es kein Training ist.
 *  - Wer das Event gewinnt, hält danach den Pokal. Bei Teamsieg/Gleichstand halten ihn alle Sieger.
 *  - Gewinnen exakt dieselben Halter erneut, ist das eine Verteidigung (gleiche Amtszeit, defenses + 1),
 *    sonst beginnt eine neue Amtszeit.
 */

export interface ReplayEvent {
  id:        string;
  genre:     string | null;
  category:  string;
  winnerIds: string[];
  /** Zeitpunkt, an dem das Ergebnis feststand (completedAt, sonst Ende/Start). */
  at:        Date;
}

export interface Reign {
  trophy:            string;
  holderIds:         string[];
  previousHolderIds: string[];
  startedAt:         Date;
  endedAt:           Date | null;
  startEventId:      string;
  endEventId:        string | null;
  defenses:          number;
  defenseEventIds:   string[];
}

export interface ReplayResult {
  /** Alle Amtszeiten, je Pokal chronologisch. Die laufende hat endedAt = null. */
  reigns:  Reign[];
  /** Laufende Amtszeit je Pokal-Schlüssel. */
  current: Map<string, Reign>;
  /** Siege je Pokal und Spieler: trophy → userId → Anzahl. */
  wins:    Map<string, Map<string, number>>;
}

/** Felder eines abgeschlossenen Events, von denen seine Wanderpokal-Wertung abhängt. */
export interface WanderpokalRelevant {
  status:         string;
  completionData: string | null;
  genre:          string | null;
  category:       string;
  hidden:         boolean;
  series:         { genre: string | null; hidden: boolean } | null;
}

/** Pokal, für den das abgeschlossene Event zählt — null, wenn es (noch) nicht in die Wertung eingeht. */
export function countedTrophy(ev: WanderpokalRelevant): string | null {
  if (ev.status !== "finished" || !ev.completionData || ev.hidden || ev.series?.hidden) return null;
  if (ev.category === "training") return null;
  return wanderpokalForGenre(ev.genre ?? ev.series?.genre ?? null)?.key ?? null;
}

function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const s = new Set(a);
  return b.every(x => s.has(x));
}

export function replayWanderpokale(events: ReplayEvent[]): ReplayResult {
  const sorted = [...events].sort((a, b) => a.at.getTime() - b.at.getTime() || a.id.localeCompare(b.id));
  const reigns: Reign[] = [];
  const current = new Map<string, Reign>();
  const wins = new Map<string, Map<string, number>>();

  for (const ev of sorted) {
    if (ev.category === "training") continue;
    const trophy = wanderpokalForGenre(ev.genre)?.key;
    if (!trophy) continue;
    const winners = [...new Set(ev.winnerIds.filter(Boolean))].sort();
    if (!winners.length) continue;

    const tally = wins.get(trophy) ?? new Map<string, number>();
    for (const uid of winners) tally.set(uid, (tally.get(uid) ?? 0) + 1);
    wins.set(trophy, tally);

    const reign = current.get(trophy);
    if (reign && sameSet(reign.holderIds, winners)) {
      reign.defenses += 1;
      reign.defenseEventIds.push(ev.id);
      continue;
    }
    if (reign) {
      reign.endedAt = ev.at;
      reign.endEventId = ev.id;
    }
    const next: Reign = {
      trophy,
      holderIds:         winners,
      previousHolderIds: reign?.holderIds ?? [],
      startedAt:         ev.at,
      endedAt:           null,
      startEventId:      ev.id,
      endEventId:        null,
      defenses:          0,
      defenseEventIds:   [],
    };
    reigns.push(next);
    current.set(trophy, next);
  }

  return { reigns, current, wins };
}
