// Was die Event-Kacheln über den Betrachter wissen müssen: seine Spiele ("Dein Spiel"),
// seine Squads ("Dein Squad") und Squad-Kameraden (zuerst in den Avataren, als "Freunde").
// Eine Quelle für Events-Seite und Startseite.

import { prisma } from "@/lib/prisma";
import { IN_WHERE } from "@/lib/games/service";
import { gameKeys } from "@/lib/games/match";
import type { RequestStatus } from "@/components/events/RegistrationRequestDialog";

export interface EventViewerContext {
  myGameKeys: Set<string>;
  mySquadIds: Set<string>;
  /** Mitglieder deiner Squads (ohne dich) */
  friendIds: Set<string>;
  /** Eigene offene oder abgelehnte Anmelde-Anfragen je Event (lib/registration-requests.ts) */
  requests: Map<string, RequestStatus>;
}

export const EMPTY_VIEWER: EventViewerContext = { myGameKeys: new Set(), mySquadIds: new Set(), friendIds: new Set(), requests: new Map() };

export async function loadEventViewerContext(userId: string | null | undefined): Promise<EventViewerContext> {
  if (!userId) return EMPTY_VIEWER;
  const [reactions, memberships, requests] = await Promise.all([
    prisma.gameReaction.findMany({
      where: { userId, ...IN_WHERE },
      select: { game: { select: { nameKey: true, aliases: true } } },
    }),
    prisma.squadMembership.findMany({ where: { userId }, select: { squadId: true } }),
    prisma.eventRegistrationRequest.findMany({
      where: { userId, status: { in: ["pending", "needs_proof", "rejected"] } }, select: { eventId: true, status: true },
    }),
  ]);
  const mySquadIds = new Set(memberships.map(m => m.squadId));
  const mates = mySquadIds.size
    ? await prisma.squadMembership.findMany({
        where: { squadId: { in: [...mySquadIds] }, userId: { not: userId } },
        select: { userId: true },
      })
    : [];
  return {
    myGameKeys: new Set(reactions.flatMap(r => gameKeys(r.game))),
    mySquadIds,
    friendIds: new Set(mates.map(m => m.userId)),
    requests: new Map(requests.map(r => [r.eventId, r.status as RequestStatus])),
  };
}
