// ============================================
// Vorbereitete Folgesaison einer Eventreihe (Status "planned")
// ============================================
// Läuft eine Saison noch, kann ein Mod die nächste Saison schon vorbereiten (Saison-Assistent unter
// /events/verwalten/reihen/[id]/new-season). Sie entsteht als eigene EventSeries derselben Saison-Gruppe
// mit status "planned": alle Einstellungen sind gespeichert und bleiben in der Reihen-Verwaltung voll
// änderbar (auch die Ablaufart), aber es gibt noch keine Termine, keine Ankündigung und sie taucht in
// keiner öffentlichen Liste auf. Je Saison-Gruppe höchstens eine vorbereitete Saison.
//
// Beim Abschluss der laufenden Saison (api/admin/series/[id]/complete) startet sie automatisch:
// status → "active", zum Verschieben vorgemerkte offene Termine der Vorsaison wandern hinein, sonst
// entsteht der erste Termin; danach füllt die Terminplanung den Vorlauf auf (series-schedule-server.ts).

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isOpenSeasonEvent, parsePlannedStart, parseSeriesCompletion, type PlannedStart } from "@/lib/series-seasons";
import { assignSlots, parseSchedule, planUpcoming, previewTerms, type SeriesSchedule } from "@/lib/series-schedule";
import { ensureSeriesSchedule } from "@/lib/series-schedule-server";
import { createSeriesTerm } from "@/lib/series-generate";

export const SEASON_PLANNED = "planned";
export { serializePlannedStart } from "@/lib/series-seasons";

type Tx = Prisma.TransactionClient;

/**
 * Übernimmt die beim Abschluss einer Vorsaison zum Verschieben vorgemerkten offenen Termine
 * (seriesCompletionData.pendingMoveEventIds) in die neue Saison. Nur Termine, die noch offen sind;
 * ihre Soll-Plätze gelten nicht mehr (werden danach nach der neuen Regel zugeordnet).
 * Gibt die Anzahl verschobener Termine zurück.
 */
export async function takeOverPendingMoves(tx: Tx, groupId: string, newSeriesId: string): Promise<number> {
  const seasons = await tx.eventSeries.findMany({
    where: { groupId, id: { not: newSeriesId } },
    select: { id: true, seriesCompletionData: true },
  });
  // Turnier-Reihen: übernommene Termine zahlen Umfragesieger nach den Einstellungen der neuen Saison
  const target = await tx.eventSeries.findUnique({ where: { id: newSeriesId }, select: { category: true, placementRewardsJson: true } });
  const rewardData = target?.category === "competitive" ? { placementRewardsJson: target.placementRewardsJson } : {};
  let moved = 0;
  for (const g of seasons) {
    const completion = parseSeriesCompletion(g.seriesCompletionData);
    const ids = completion.pendingMoveEventIds ?? [];
    if (ids.length === 0) continue;
    const candidates = await tx.event.findMany({
      where: { id: { in: ids }, seriesId: g.id },
      select: { id: true, status: true, completionData: true },
    });
    const movable = candidates.filter(isOpenSeasonEvent).map(e => e.id);
    if (movable.length > 0) {
      await tx.event.updateMany({ where: { id: { in: movable } }, data: { seriesId: newSeriesId, slotIndex: null, ...rewardData } });
      moved += movable.length;
    }
    await tx.eventSeries.update({
      where: { id: g.id },
      data: { seriesCompletionData: JSON.stringify({ ...completion, pendingMoveEventIds: null }) },
    });
  }
  return moved;
}

/** Verschobene Termine den Plätzen der Regel zuordnen. */
export async function assignMovedEvents(seriesId: string, schedule: SeriesSchedule): Promise<void> {
  const moved = await prisma.event.findMany({ where: { seriesId }, select: { id: true, startAt: true, endAt: true, status: true } });
  for (const a of assignSlots(schedule, moved)) {
    if (a.slotIndex != null) await prisma.event.update({ where: { id: a.eventId }, data: { slotIndex: a.slotIndex } });
  }
}

/** Erster Termin einer vorbereiteten Saison beim Start: der erste reguläre Platz, der noch nicht vorbei ist. */
export function firstPlannedTerm(schedule: SeriesSchedule, start: PlannedStart, now: Date = new Date()) {
  if (!schedule.rhythm) {
    if (!start.createFirstEvent) return null;
    const t = previewTerms(schedule, 1)[0];
    // Ohne Regel: liegt der geplante Termin schon in der Vergangenheit, nicht nachträglich anlegen
    return t && t.startAt > now ? t : null;
  }
  return planUpcoming({ ...schedule, aheadCount: 1 }, [], now)[0] ?? null;
}

/**
 * Startet die vorbereitete Saison einer Saison-Gruppe — aufgerufen nach dem Abschluss der laufenden.
 * Tut nichts, wenn keine vorbereitet ist oder noch eine Saison aktiv ist. Wirft nie (der Abschluss ist
 * zu diesem Zeitpunkt schon gebucht); Fehler werden geloggt und die Saison kann von Hand gestartet werden.
 */
export async function activatePlannedSeason(groupId: string): Promise<{ id: string; name: string; eventsCreated: number; movedEvents: number } | null> {
  try {
    const started = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${groupId}))`;
      const seasons = await tx.eventSeries.findMany({
        where: { groupId },
        select: { id: true, name: true, status: true, seriesCompletionData: true },
      });
      if (seasons.some(s => s.status === "active")) return null;
      const planned = seasons.find(s => s.status === SEASON_PLANNED);
      if (!planned) return null;
      const start = parsePlannedStart(planned.seriesCompletionData);
      await tx.eventSeries.update({
        where: { id: planned.id },
        data: { status: "active", seriesCompletionData: null },
      });
      const movedEvents = await takeOverPendingMoves(tx, groupId, planned.id);
      return { id: planned.id, name: planned.name, start, movedEvents };
    });
    if (!started) return null;

    const series = await prisma.eventSeries.findUnique({ where: { id: started.id }, select: { scheduleJson: true } });
    const schedule = parseSchedule(series?.scheduleJson);
    let eventsCreated = 0;
    if (schedule) {
      if (started.movedEvents > 0) {
        await assignMovedEvents(started.id, schedule);
      } else {
        const first = firstPlannedTerm(schedule, started.start);
        if (first) {
          const r = await createSeriesTerm(started.id, { startAt: first.startAt, endAt: first.endAt, slotIndex: schedule.rhythm ? first.slotIndex : null }, true, { type: started.start.eventType });
          if (r.ok) eventsCreated++;
          else console.error("[Saisonstart] Erster Termin konnte nicht angelegt werden:", started.id, r.error);
        }
      }
      eventsCreated += await ensureSeriesSchedule(started.id);
    }
    return { id: started.id, name: started.name, eventsCreated, movedEvents: started.movedEvents };
  } catch (err) {
    console.error("[Saisonstart] Vorbereitete Saison konnte nicht gestartet werden:", groupId, err);
    return null;
  }
}
