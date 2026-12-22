import { prisma } from "@/lib/prisma";
import { WANDERPOKAL_SCOPE } from "@/lib/wanderpocal";
import { countedTrophy, replayWanderpokale, type Reign, type ReplayEvent } from "@/lib/wanderpokal-replay";
import { announceWanderpokalHandovers } from "@/lib/wanderpokal-announce";

export interface RecomputeOptions {
  /**
   * Gerade abgeschlossenes Event: Hat es einen Wanderpokal den Besitzer wechseln lassen, geht eine
   * Meldung raus (Regel "wanderpokal_changed"). Ohne Angabe (Neuberechnung von Hand, nach Rücksetzen
   * oder Löschen) wird nichts gemeldet.
   */
  announceForEventId?: string;
}

const RELEVANT_SELECT = {
  status: true, completionData: true, genre: true, category: true, hidden: true,
  series: { select: { genre: true, hidden: true } },
} as const;

/**
 * Nach dem Bearbeiten von Events bzw. einer Reihe: VOR dem Speichern aufrufen und die zurückgegebene
 * Funktion danach ausführen. Zählt ein abgeschlossenes Event dadurch für einen anderen Pokal oder nicht
 * mehr (Genre, Kategorie, Sichtbarkeit, Reihe geändert), werden die Wanderpokale ohne Meldung neu berechnet.
 */
export async function trackWanderpokalChange(where: { id: string } | { seriesId: string }): Promise<() => Promise<void>> {
  const load = async () => new Map(
    (await prisma.event.findMany({ where, select: { id: true, ...RELEVANT_SELECT } })).map(e => [e.id, countedTrophy(e)]),
  );
  const before = await load();
  return async () => {
    try {
      const now = await load();
      if ([...now].some(([id, trophy]) => (before.get(id) ?? null) !== trophy)) await recomputeWanderpocalHolders();
    } catch (err) {
      console.error("[Wanderpokal] Neuberechnung fehlgeschlagen:", err);
    }
  };
}

/**
 * Baut Wanderpokal-Halter, -Siege und -Historie komplett aus allen abgeschlossenen Events neu auf
 * (Regeln: lib/wanderpokal-replay.ts). Idempotent — nach jedem Abschluss, Rücksetzen oder Löschen
 * eines Events aufrufen.
 */
export async function recomputeWanderpocalHolders(opts: RecomputeOptions = {}): Promise<void> {
  const [events, previousHolders] = await Promise.all([
    prisma.event.findMany({
      where: { status: "finished", completionData: { not: null }, hidden: false },
      select: {
        id: true, genre: true, category: true, completedAt: true, endAt: true, startAt: true, completionData: true,
        series: { select: { genre: true, hidden: true } },
      },
    }),
    prisma.wanderpocalHolder.findMany({
      where: { scopeType: WANDERPOKAL_SCOPE },
      select: { userId: true, scopeValue: true },
    }),
  ]);

  const replayEvents: ReplayEvent[] = [];
  for (const ev of events) {
    if (ev.series?.hidden) continue;
    let winnerIds: string[] = [];
    try {
      winnerIds = (JSON.parse(ev.completionData as string) as { eventWinnerIds?: string[] | null }).eventWinnerIds ?? [];
    } catch {
      continue;
    }
    replayEvents.push({
      id:       ev.id,
      genre:    ev.genre ?? ev.series?.genre ?? null,
      category: ev.category,
      winnerIds,
      at:       ev.completedAt ?? ev.endAt ?? ev.startAt,
    });
  }

  const { reigns, current, wins } = replayWanderpokale(replayEvents);

  const holderRows = [...current.values()].flatMap(r => r.holderIds.map(userId => ({
    userId,
    scopeType:  WANDERPOKAL_SCOPE,
    scopeValue: r.trophy,
    winCount:   wins.get(r.trophy)?.get(userId) ?? 0,
    heldSince:  r.startedAt,
    defenses:   r.defenses,
  })));
  const statRows = [...wins].flatMap(([trophy, tally]) => [...tally].map(([userId, winCount]) => ({
    userId, scopeType: WANDERPOKAL_SCOPE, scopeValue: trophy, winCount,
  })));

  // Gelöschte User würden createMany am Fremdschlüssel scheitern lassen — nur existierende übernehmen.
  const userIds = [...new Set([...holderRows, ...statRows].map(r => r.userId))];
  const existing = new Set((await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true } })).map(u => u.id));

  await prisma.$transaction([
    prisma.wanderpocalHolder.deleteMany(),
    prisma.wanderpocalHolder.createMany({ data: holderRows.filter(r => existing.has(r.userId)) }),
    prisma.wanderpocalStat.deleteMany(),
    prisma.wanderpocalStat.createMany({ data: statRows.filter(r => existing.has(r.userId)) }),
    prisma.wanderpokalReign.deleteMany(),
    prisma.wanderpokalReign.createMany({ data: reigns }),
  ]);

  if (!opts.announceForEventId) return;
  const eventId = opts.announceForEventId;
  const before = new Map<string, Set<string>>();
  for (const h of previousHolders) {
    if (!before.has(h.scopeValue)) before.set(h.scopeValue, new Set());
    before.get(h.scopeValue)!.add(h.userId);
  }
  // Nur echte Wechsel durch DIESES Event — ein erneutes Speichern desselben Abschlusses meldet nichts.
  const changed: { reign: Reign; ended: Reign | null }[] = [];
  for (const reign of current.values()) {
    if (reign.startEventId !== eventId) continue;
    const prev = before.get(reign.trophy);
    if (prev && prev.size === reign.holderIds.length && reign.holderIds.every(id => prev.has(id))) continue;
    const ended = reigns.find(r => r.trophy === reign.trophy && r.endEventId === eventId) ?? null;
    changed.push({ reign, ended });
  }
  if (changed.length) await announceWanderpokalHandovers(eventId, changed);
}
