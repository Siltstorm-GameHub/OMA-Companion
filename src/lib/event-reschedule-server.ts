import { prisma } from "@/lib/prisma";
import { refreshEventAnnouncement } from "@/lib/discord-events";
import { parseGameVoteConfig, voteWindow } from "@/lib/game-vote/rules";

/**
 * Nach dem Verschieben eines Events (siehe lib/event-reschedule.ts) die externen bzw. abgeleiteten
 * Zeiten nachziehen: Spielwahl-Fenster neu aus dem neuen Start berechnen, Discord-Event und
 * Ankündigung auf die neue Zeit setzen. Fehlertolerant, läuft nach der Antwort (after()).
 */
export async function syncRescheduledEvent(eventId: string, now: Date = new Date()): Promise<void> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      startAt: true,
      series: { select: { gameVoteJson: true } },
      gameVote: { select: { id: true, status: true, opensAt: true } },
    },
  });
  if (!event) return;

  // Spielwahl: nur solange sie noch nicht entschieden ist und der Termin in der Zukunft liegt
  const vote = event.gameVote;
  if (vote && (vote.status === "prepared" || vote.status === "open") && event.startAt > now) {
    const cfg = parseGameVoteConfig(event.series?.gameVoteJson ?? null);
    const w = voteWindow(event.startAt, now, cfg);
    // Eine schon geöffnete Wahl bleibt offen (Öffnung nicht nach hinten schieben)
    const opensAt = vote.status === "open" ? vote.opensAt : w.opensAt;
    await prisma.gameVote.update({ where: { id: vote.id }, data: { opensAt, closesAt: w.closesAt, reminderSentAt: null } })
      .catch(err => console.error("[reschedule] Spielwahl-Fenster", err));
  }

  await refreshEventAnnouncement(eventId).catch(err => console.error("[reschedule] Discord", err));
}
