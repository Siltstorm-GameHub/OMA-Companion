// Challenge-Reihe mit "Teilnehmer automatisch übernehmen": Die nächsten Runden stehen oft schon, wenn jemand erst in
// die laufende Runde einsteigt. Übernommen wird sonst nur beim Anlegen einer Runde (lib/series-schedule-server.ts) —
// ohne diesen Schritt fehlten Nachzügler in der nächsten Runde. Läuft bei der Anmeldung statt im Cron, damit
// niemand wieder auftaucht, der sich von einer Runde bewusst abgemeldet hat.

import { prisma } from "@/lib/prisma";
import { registerForEvent } from "@/lib/event-registration";
import { parseSchedule } from "@/lib/series-schedule";

/** Neu angemeldete Spieler auch für die schon angelegten späteren Runden anmelden. Wirft nie. */
export async function carryToLaterRounds(eventId: string, userIds: string[], now: Date = new Date()): Promise<void> {
  if (userIds.length === 0) return;
  try {
    const ev = await prisma.event.findUnique({
      where: { id: eventId }, select: { startAt: true, seriesId: true, series: { select: { status: true, scheduleMode: true, scheduleJson: true } } },
    });
    if (!ev?.seriesId || ev.series?.status !== "active" || ev.series.scheduleMode !== "runden") return;
    if (!parseSchedule(ev.series.scheduleJson)?.carryParticipants) return;
    const later = await prisma.event.findMany({
      where: { seriesId: ev.seriesId, status: "open", startAt: { gt: ev.startAt > now ? ev.startAt : now } },
      orderBy: { startAt: "asc" }, select: { id: true },
    });
    // Volle Runden und solche mit eigener Bestätigung je Termin lehnt registerForEvent ab. managerApproved: wie bei
    // der Übernahme sonst auch gelten Anmeldeschluss und gesperrte Selbst-Anmeldung hier nicht.
    for (const round of later) {
      for (const userId of userIds) await registerForEvent(userId, round.id, "player", now, { managerApproved: true });
    }
  } catch (err) {
    console.error("[series-carry] Übernahme in spätere Runden fehlgeschlagen", eventId, err);
  }
}
