import { prisma } from "@/lib/prisma";
import { fingerprintsFor } from "@/lib/deleted-members";
import { recomputeGameAggregates } from "@/lib/games/service";

export const DELETED_USER_NAME = "Gelöschtes Mitglied";
/** Muss im Lösch-Dialog eingetippt werden. */
export const DELETE_CONFIRM_PHRASE = "LÖSCHEN";

/**
 * Löscht ein Konto auf Wunsch des Mitglieds (DSGVO Art. 17).
 *
 * Bewusst Anonymisierung statt `user.delete()`: An der User-Zeile hängen
 * Turnierergebnisse, Brackets und Abstimmungen anderer Spieler. Ein
 * hartes Löschen würde deren Historie zerreißen (bzw. an Foreign Keys
 * scheitern). Stattdessen wird alles entfernt, was die Person identifiziert —
 * zurück bleibt ein namenloser Platzhalter "Gelöschtes Mitglied".
 *
 * Danach ist die Discord-Verknüpfung weg: Ein erneuter Login legt ein neues,
 * leeres Konto an. Abgleich und Bot tun das nicht, dafür sorgt die Sperrliste
 * (lib/deleted-members.ts). Bestehende JWT-Sessions werden in src/auth.ts über
 * `deletedAt` ungültig.
 */
export async function anonymizeUser(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { discordId: true, deletedAt: true, accounts: { where: { provider: "discord" }, select: { providerAccountId: true } } },
  });
  if (!user || user.deletedAt) return;

  const ratedGames = await prisma.gameReaction.findMany({ where: { userId }, select: { gameId: true } });

  const discordIds = [user.discordId, ...user.accounts.map(a => a.providerAccountId)].filter((id): id is string => !!id);
  const fingerprints = await fingerprintsFor(discordIds);

  await prisma.$transaction([
    prisma.deletedDiscordMember.createMany({ data: fingerprints, skipDuplicates: true }),
    // Login-Verknüpfungen und Geräte
    prisma.account.deleteMany({ where: { userId } }),
    prisma.session.deleteMany({ where: { userId } }),
    prisma.pushSubscription.deleteMany({ where: { userId } }),
    prisma.inAppNotification.deleteMany({ where: { userId } }),
    prisma.twitchClipperLink.deleteMany({ where: { userId } }),
    prisma.shareCardEvent.deleteMany({ where: { userId } }),
    // Anmelde-Anfragen mit Screenshots, Namen im Spiel und Rang (die Bilder räumt der tägliche Lauf weg)
    prisma.eventRegistrationRequest.deleteMany({ where: { userId } }),
    // Event-Absprachen: Lesestand ist rein persönlich (Nachrichten bleiben wie Beiträge erhalten)
    prisma.eventCommentRead.deleteMany({ where: { userId } }),
    // OMAgeddon: Rückmeldungen
    prisma.omageddonFeedback.deleteMany({ where: { userId } }),
    // Spieleliste: Bewertungen/"Würde ich zocken" (Schnitte werden unten neu berechnet)
    prisma.gameReaction.deleteMany({ where: { userId } }),
    prisma.steamSwipe.deleteMany({ where: { userId } }),
    prisma.igdbSwipe.deleteMany({ where: { userId } }),
    prisma.gameSwipeState.deleteMany({ where: { userId } }),
    // Spielwahl: Stimmen offener Wahlen (beendete sind schon ausgezählt)
    prisma.gameVoteBallot.deleteMany({ where: { userId, vote: { status: { not: "closed" } } } }),
    prisma.gameTip.deleteMany({ where: { byId: userId, status: { in: ["pending", "approved"] } } }),

    prisma.user.update({
      where: { id: userId },
      data: {
        deletedAt: new Date(),
        leftServerAt: new Date(),
        name: DELETED_USER_NAME,
        username: null,
        email: null,
        emailVerified: null,
        image: null,
        discordId: null,
        role: "user",
        extraRights: [],
        points: 0,
        rankPoints: 0,
        twitchLogin: null,
        twitchUserId: null,
        overlayToken: null,
        overlayLayoutJson: null,
        overlayControlJson: null,
        overlayClipsOptIn: false,
        overlayClipsOptOut: true,
        shareCardHidden: true,
        officialMediaConsentAt: null,
        birthday: null,
        birthdayBoostUntil: null,
        bio: null,
        vitrineSlotsJson: null,
        favoriteGamesJson: null,
        notificationPrefs: "{}",
        lastActiveAt: null,
        lastLoginAt: null,
      },
    }),
  ]);

  await recomputeGameAggregates(ratedGames.map(r => r.gameId));
}

/** Datenauskunft (DSGVO Art. 15/20): die zum Konto gespeicherten Daten als JSON. */
export async function buildUserExport(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    omit: { overlayToken: true },
    include: {
      pointTransactions: { orderBy: { createdAt: "asc" } },
      eventRegistrations: { include: { event: { select: { title: true, startAt: true } } } },
      registrationRequests: { include: { event: { select: { title: true, startAt: true } } } },
      tournamentParticipants: true,
      squadMemberships: true,
      matchResultSubmissions: true,
      questProgress: true,
      questWeekBonuses: true,
      monthGoalRewards: true,
      monthGoalVotes: true,
      voiceDays: true,
      dailySpins: true,
      donations: { omit: { note: true } },
      eventComments: { include: { event: { select: { title: true, startAt: true } } } },
      eventCommentReactions: true,
      eventCommentPollVotes: { include: { option: { select: { label: true } }, poll: { select: { question: true } } } },
      omageddonPlayer: true,
      omageddonScenarios: true,
      omageddonBests: true,
      omageddonTallies: true,
      gameGoalRewards: true,
      omageddonFeedback: true,
      omageddonCampaigns: true,
      gameReactions: { include: { game: { select: { name: true } } } },
      serverInterests: { include: { game: { select: { name: true } } } },
      gameEdits: { include: { game: { select: { name: true } } } },
      gameTips: { include: { game: { select: { name: true } } } },
      clipSubmissions: true,
      twitchClipperLinks: { select: { twitchLogin: true, createdAt: true } },
      eventPredictionsMade: true,
      eventPollVotes: true,
      dailyPollVotes: true,
      communityStreams: true,
      notifications: true,
      serverApplications: true,
      communityJobWeeklyPayouts: true,
      jobReports: true,
      jobMediaAssets: true,
      coachGuides: true,
      communityIdeas: true,
      communityIdeaVotes: true,
      communityBoardComments: true,
      pokale: true,
      pushSubscriptions: { select: { createdAt: true } },
      accounts: { select: { provider: true, providerAccountId: true } },
    },
  });
  if (!user) return null;
  return {
    exportedAt: new Date().toISOString(),
    hinweis: "Datenauskunft der OMA Companion App. Inhalte, die du anderen Mitgliedern zugeordnet hast (z. B. Votes für andere), sind teilweise nur als ID enthalten.",
    user,
  };
}
