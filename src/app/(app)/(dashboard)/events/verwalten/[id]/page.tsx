import { requireEventManager, hasMinRole, getCaptainedSquadIds } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import EventEditClient from "./EventEditClient";
import ApprovalBanner from "../ApprovalBanner";
import RewardSystemBanner from "@/components/RewardSystemBanner";
import { getCommunityLimits } from "@/lib/community-event-limits";
import { withTeamLimits } from "@/lib/captain-reward-limits";
import { loadGoalStatus } from "@/lib/goal-status";
import { effectiveGate, missingLabel, missingParts } from "@/lib/registration-gate";
import { parseScreenshotUrls } from "@/lib/tournaments/matchSubmissions";
import { APPROVAL_PENDING, APPROVAL_REJECTED, isAwaitingApproval, isRejected } from "@/lib/community-events";

export default async function AdminEventEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab } = await searchParams;
  const user = await requireEventManager(id);
  const isModerator = hasMinRole(user.role, "moderator");
  const captainedSquadIds = isModerator ? null : await getCaptainedSquadIds(user.id);

  const [event, registeredUsers, squads] = await Promise.all([
    prisma.event.findUnique({
      where: { id },
      include: {
        series: { select: { id: true, name: true, icon: true, fixedGame: true, discordChannelId: true, placementRewardsJson: true, pollConfigJson: true, fixedFormat: true, seriesStatConfig: true, squadId: true, tournamentTemplateJson: true, omaOriginal: true, approvalStatus: true, hiddenByModAt: true, scheduleMode: true, scheduleJson: true, category: true, rules: true, termTemplateJson: true, registrationGateJson: true } },
        registrations: { select: { userId: true, role: true, checkedInAt: true } },
        streamingPartners: { select: { partnerId: true } },
        clipSubmissions: { include: { user: { select: { id: true, name: true, username: true } } }, orderBy: { createdAt: "desc" } },
        _count: { select: { registrations: true } },
        participants: {
          include: { user: { select: { id: true, name: true, username: true, image: true } } },
        },
        matches: {
          orderBy: [{ round: "asc" }, { position: "asc" }],
          include: { entries: true },
        },
        // Team-Modus (lib/team-entries.ts): Team-Meldungen stehen im Spielplan statt Spielern
        teamEntries: { orderBy: [{ seed: "asc" }, { createdAt: "asc" }], select: { id: true, name: true, groupIndex: true, _count: { select: { registrations: true } }, registrations: { select: { userId: true } } } },
        teams: { include: { members: { include: { user: { select: { id: true, name: true, username: true } } } } } },
        blocksTournament: { select: { groupRounds: true, finalRounds: true, advancePerGroup: true, stage: true } },
        blocksChallenge: { select: { metric: true, goal: true, minContribution: true, rewardCoins: true, rewardRankPoints: true, finalizedAt: true } },
        // Spielwahl: Stand für Statuszeile und nächsten Schritt (useEventEdit)
        gameVote: { select: { status: true, opensAt: true, closesAt: true, winnerGameId: true, ballots: { select: { userId: true }, distinct: ["userId"] } } },
      },
    }),
    // Nur die Angemeldeten (Spieler und Zuschauer) — weitere Mitglieder findet die Suche im Reiter
    // "Teilnehmer" (/api/events/[id]/member-search), statt die ganze Mitgliederliste mitzuschicken
    prisma.user.findMany({
      where: { eventRegistrations: { some: { eventId: id } } },
      select: { id: true, name: true, username: true, image: true },
      orderBy: { name: "asc" },
    }),
    prisma.squad.findMany({
      where: { hidden: false, ...(captainedSquadIds && { id: { in: captainedSquadIds } }) },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  if (!event) notFound();
  // Mitglieder: Obergrenzen an den Belohnungsfeldern anzeigen (Einzel-Event bzw. Reihen-Termin);
  // Team-Events zusätzlich die Team-Grenzen — auch für Mods
  const limits = isModerator ? null : await getCommunityLimits();
  const rewardLimits = withTeamLimits(limits ? (event.seriesId ? limits.seriesEvent : limits.standalone) : null, !!(event.squadId ?? event.series?.squadId));

  const seriesApproval = event.seriesId
    ? await prisma.eventSeries.findUnique({ where: { id: event.seriesId }, select: { approvalStatus: true, approvalNote: true } })
    : null;
  const approvalInput = { approvalStatus: event.approvalStatus, series: { approvalStatus: seriesApproval?.approvalStatus } };
  const rejected = isRejected(approvalInput);
  const awaiting = !rejected && isAwaitingApproval(approvalInput);
  const ownStatus = rejected ? APPROVAL_REJECTED : APPROVAL_PENDING;
  const inheritedFromSeries = (awaiting || rejected) && event.approvalStatus !== ownStatus;
  const rejectedNote = !rejected ? null : (inheritedFromSeries ? seriesApproval?.approvalNote : event.approvalNote) ?? "";
  // Stand des Community-Ziels für den Reiter "Ziel" (null = kein Ziel)
  const goalStatus = await loadGoalStatus(event);
  // Übersicht oben: offene Ergebnis-Meldungen, Warteliste und Anmeldungen, die auf Bestätigung warten
  const [pendingReports, waitlistRows, requestRows] = await Promise.all([
    prisma.matchResultSubmission.count({ where: { eventId: event.id, status: "pending" } }),
    prisma.eventWaitlistEntry.findMany({
      where: { eventId: event.id }, orderBy: { createdAt: "asc" },
      select: { user: { select: { id: true, name: true, username: true } } },
    }),
    prisma.eventRegistrationRequest.findMany({
      where: { eventId: event.id, status: { in: ["pending", "needs_proof", "rejected"] } }, orderBy: { createdAt: "asc" },
      include: { user: { select: { name: true, username: true } } },
    }),
  ]);
  const gate = effectiveGate(event);
  const requests = requestRows.map(r => {
    const screenshotUrls = parseScreenshotUrls(r.screenshotUrls);
    return {
      userId: r.userId, name: r.user.username ?? r.user.name ?? "?", status: r.status, screenshotUrls, ingameName: r.ingameName, rank: r.rank,
      missing: gate && r.status !== "rejected" ? missingLabel(missingParts(gate, { screenshotUrls, ingameName: r.ingameName, rank: r.rank })).replaceAll("dein ", "") : "",
      reviewNote: r.reviewNote, at: r.createdAt.toISOString(),
    };
  });
  const waitlist = waitlistRows.map(w => ({ id: w.user.id, name: w.user.username ?? w.user.name ?? "?" }));

  return (
    <>
      {event.status !== "finished" && <RewardSystemBanner series={!!event.seriesId} />}
      {(awaiting || rejected) && (
        <ApprovalBanner kind={inheritedFromSeries ? "series" : "events"} id={inheritedFromSeries ? event.seriesId! : event.id}
          canApprove={isModerator} inheritedFromSeries={inheritedFromSeries} rejectedNote={rejectedNote} />
      )}
      <EventEditClient event={event} registeredUsers={registeredUsers} squads={squads} rewardLimits={rewardLimits} goalStatus={goalStatus} overview={{ pendingReports, waitlistCount: waitlist.length, waitlist, requests, gateOn: !!gate, asks: gate?.proof ? "proof" : gate?.askName || gate?.askRank ? "fields" : null }}
        initialTab={tab === "participants" ? "participants" : undefined} />
    </>
  );
}
