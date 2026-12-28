// Lädt "Erste Schritte" (lib/first-steps.ts). Für alle, die schon länger dabei sind, bleibt es bei einer
// kleinen Abfrage. Server-only.

import { prisma } from "./prisma";
import { parseFavoriteGames } from "./favorite-games";
import { buildFirstSteps, isNewMember, type FirstStepsView } from "./first-steps";
import { cachedCommunityUnlocks } from "./game-goals/service";
import { allyStage } from "./omageddon/ally-stage";
import { POINT_RULES } from "./points";

export async function loadFirstSteps(userId: string, now: Date): Promise<FirstStepsView | null> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true, bio: true, favoriteGamesJson: true } });
  if (!user || !isNewMember(user.createdAt, now)) return null;

  const upcoming = { status: { in: ["open", "active", "closed"] } };
  const [registrations, waiting, request, community] = await Promise.all([
    prisma.eventRegistration.findMany({
      where: { userId, role: "player" },
      select: { event: { select: { id: true, status: true, startAt: true, completionData: true } } },
    }),
    prisma.eventWaitlistEntry.findFirst({ where: { userId, event: upcoming }, select: { eventId: true } }),
    prisma.eventRegistrationRequest.findFirst({ where: { userId, status: { in: ["pending", "needs_proof"] }, event: upcoming }, select: { eventId: true } }),
    cachedCommunityUnlocks(),
  ]);
  return buildFirstSteps({
    userId, now, stage: allyStage(community),
    hasGames: parseFavoriteGames(user.favoriteGamesJson).length > 0,
    hasBio: !!user.bio?.trim(),
    events: registrations.map((r) => r.event),
    waitingFor: waiting?.eventId ?? request?.eventId ?? null,
    coins: { games: POINT_RULES.PROFILE_FAVORITE_GAMES.amount, bio: POINT_RULES.PROFILE_BIO.amount },
  });
}
