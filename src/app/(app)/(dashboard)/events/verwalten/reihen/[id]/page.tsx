import { requireSeriesManager, hasMinRole, getCaptainedSquadIds } from "@/lib/roles";
import { getCommunityLimits, seriesConfigLimits } from "@/lib/community-event-limits";
import { withTeamLimits } from "@/lib/captain-reward-limits";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import SeriesDetailClient from "./SeriesDetailClient";
import RewardSystemBanner from "@/components/RewardSystemBanner";
import { ledgerTotals } from "@/lib/reward-recalc";
import type { SettingsTabKey } from "./series-shared";
import ApprovalBanner from "../../ApprovalBanner";
import { APPROVAL_PENDING, APPROVAL_REJECTED } from "@/lib/community-events";
import { foldWinColumns, parseSeriesCompletion, parseStatAliases, parseStatConfig, seasonStandings } from "@/lib/series-seasons";
import { parseGameVoteConfig } from "@/lib/game-vote/rules";
import { parseGenrePlan } from "@/lib/game-vote/genre-plan";
import { MAX_END_COUNT, parseSchedule, planUpcoming } from "@/lib/series-schedule";

export default async function AdminSeriesDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab } = await searchParams;
  // (Werte aus series-shared.tsx — das ist ein Client-Modul, daher hier als Liste)
  // Alte Namen (rewards, stats, goal, polls) aus bestehenden Links führen zum neuen Reiter
  const TAB_KEYS: Record<string, SettingsTabKey> = {
    general: "general", schedule: "schedule", scoring: "scoring", extras: "extras", overlay: "overlay",
    rewards: "scoring", stats: "scoring", goal: "extras", polls: "extras",
  };
  const initialTab = tab ? TAB_KEYS[tab] : undefined;
  const user = await requireSeriesManager(id);
  const isModerator = hasMinRole(user.role, "moderator");
  const captainedSquadIds = isModerator ? null : await getCaptainedSquadIds(user.id);

  const [series, allUsers, squads] = await Promise.all([
    prisma.eventSeries.findUnique({
      where: { id },
      include: {
        events: {
          orderBy: { startAt: "desc" },
          select: {
            id: true, title: true, startAt: true, endAt: true, status: true, maxPlayers: true, hidden: true, tournamentStatus: true, type: true, slotIndex: true, spectatorMode: true, spectatorRewardJson: true,
            format: true, statConfigJson: true, goalStateJson: true, completionData: true,
            _count: { select: { registrations: true } },
          },
        },
      },
    }),
    // Die Mitgliederliste braucht nur der Reiter "Legacy" (Altstand), den nur Mods sehen
    isModerator
      ? prisma.user.findMany({
          where: { deletedAt: null },
          select: { id: true, name: true, username: true, image: true },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
    prisma.squad.findMany({
      where: { hidden: false, ...(captainedSquadIds && { id: { in: captainedSquadIds } }) },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  if (!series) notFound();

  const groupSeasons = series.groupId
    ? await prisma.eventSeries.findMany({
        where: { groupId: series.groupId },
        select: { id: true, name: true, status: true, seasonNumber: true, seriesStatConfig: true, seriesCompletionData: true, archivedAt: true, createdById: true, _count: { select: { events: true } } },
      })
    : [];
  // Vergangene Saisons, neueste zuerst. Verwalten kann sie nur, wer auch dort Rechte hat; sonst öffnet sich die öffentliche Seite
  const pastSeasonRows = groupSeasons.filter(g => g.id !== series.id && g.status === "archived")
    .sort((a, b) => (b.seasonNumber ?? 1) - (a.seasonNumber ?? 1))
    .map(g => ({ g, winnerIds: parseSeriesCompletion(g.seriesCompletionData).overallWinnerIds ?? [] }));
  const pastWinnerIds = [...new Set(pastSeasonRows.flatMap(p => p.winnerIds))];
  const pastWinners = pastWinnerIds.length
    ? await prisma.user.findMany({ where: { id: { in: pastWinnerIds } }, select: { id: true, name: true, username: true } })
    : [];
  const pastSeasons = pastSeasonRows.map(({ g, winnerIds }) => ({
    id: g.id, name: g.name, seasonNumber: g.seasonNumber, eventCount: g._count.events, archivedAt: g.archivedAt?.toISOString() ?? null,
    winners: winnerIds.flatMap(w => { const u = pastWinners.find(x => x.id === w); return u ? [u.username ?? u.name ?? "?"] : []; }),
    canManage: isModerator || g.createdById === user.id,
  }));
  // Saisonwechsel: vorbereitete Folgesaison bzw. die laufende Saison, mit deren Abschluss sie startet
  const pick = (status: string) => {
    const g = groupSeasons.find(x => x.id !== series.id && x.status === status);
    return g ? { id: g.id, name: g.name } : null;
  };
  const seasonLink = {
    planned: series.status === "active" ? pick("planned") : null,
    running: series.status === "planned" ? pick("active") : null,
  };
  // Laufende Saison mit festem Ende: letzter (geplanter) Termin — für den Hinweis "nächste Saison vorbereiten"
  const ownSchedule = series.status === "active" ? parseSchedule(series.scheduleJson) : null;
  const remainingTerms = ownSchedule && ownSchedule.end.type !== "none"
    ? planUpcoming({ ...ownSchedule, aheadCount: MAX_END_COUNT }, series.events)
    : [];
  const seasonEndsAt = ownSchedule && ownSchedule.end.type !== "none"
    ? [...series.events, ...remainingTerms].reduce<Date | null>((max, e) => {
        const t = e.endAt ?? e.startAt;
        return !max || t > max ? t : max;
      }, null)?.toISOString() ?? null
    : null;
  const hasActiveSibling = series.status === "archived" && series.groupId
    ? groupSeasons.some(g => g.status === "active")
    : true;
  // Abschluss rückgängig machen: nur ohne spätere Saison (siehe DELETE /api/admin/series/[id]/complete)
  const canUndoCompletion = series.status === "archived" && !groupSeasons.some(g =>
    g.id !== series.id && (g.status === "active" || g.status === "planned" || (g.seasonNumber ?? 1) > (series.seasonNumber ?? 1)));

  // Spielwahl: kommende Termine ohne Abstimmung (noch nicht ausgelost) — nur für Mods
  const upcomingWithoutVote = isModerator
    ? await prisma.event.findMany({
        where: { seriesId: id, startAt: { gt: new Date() }, gameVote: null, matches: { none: {} } },
        orderBy: { startAt: "asc" },
        take: 5,
        select: { id: true, title: true, startAt: true, game: true },
      })
    : [];
  // Genre-Plan der Spielwahl: kommende Termine (angelegt + die nächsten nach dem Ablauf) — nur für Mods
  const PLAN_TERMS = 12;
  const now = new Date();
  const planSchedule = isModerator ? parseSchedule(series.scheduleJson) : null;
  const futureEvents = series.events.filter(e => e.startAt > now && e.status !== "cancelled")
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const genrePlanTerms = isModerator
    ? [
        ...futureEvents.map(e => ({ startAt: e.startAt.toISOString(), label: e.title })),
        ...(planSchedule ? planUpcoming({ ...planSchedule, aheadCount: PLAN_TERMS }, series.events, now) : [])
          .filter(t => t.startAt > now).map(t => ({ startAt: t.startAt.toISOString(), label: null })),
      ].slice(0, PLAN_TERMS)
    : [];
  const squadName = series.squadId
    ? (await prisma.squad.findUnique({ where: { id: series.squadId }, select: { name: true } }))?.name ?? null
    : null;

  // Alte Siegesspalten zählen in der All-Time-Tabelle automatisch zu "Event-Siege", dort gibt es nichts zuzuordnen
  const foldedWinFields = series.groupId && groupSeasons.length > 1
    ? [...foldWinColumns(await prisma.eventSeries.findMany({
        where: { groupId: series.groupId, status: { not: "planned" } },
        select: {
          status: true, seriesStatConfig: true, legacyStandings: true, seriesCompletionData: true,
          events: {
            orderBy: { startAt: "asc" },
            select: {
              id: true, status: true, startAt: true, completionData: true, finalRankingJson: true, spectatorMode: true, goalStateJson: true,
              registrations: { select: { userId: true, role: true } },
              matches: { select: { entries: { select: { userId: true, statsJson: true } } } },
            },
          },
        },
      }), parseStatAliases(series.statAliasesJson)).hidden]
    : [];

  // Alle Stat-Felder der Saison-Gruppe — Auswahl für "Stat-Felder zusammenführen" (All-Time-Tabelle)
  const groupStatFields = [...new Set(groupSeasons.flatMap(g => {
    const cfg = parseStatConfig(g.seriesStatConfig);
    const snapshotFields = (parseSeriesCompletion(g.seriesCompletionData).finalStandings?.rows ?? []).flatMap(r => Object.keys(r.stats));
    return [...cfg.stats.map(st => st.field), ...(cfg.eventStatFields ?? []), ...snapshotFields];
  }))].filter(fld => fld && !fld.startsWith("_streak_") && !foldedWinFields.includes(fld)).sort((a, b) => a.localeCompare(b, "de"));

  // Mitglieder: Obergrenzen der Ziel-Belohnungen (je Termin einer Reihe) — Anzeige an den Feldern
  // (12) Top 3 der Reihentabelle für die Übersicht (gleiche Rechnung wie die öffentliche Reihen-Seite)
  const standingsSource = await prisma.eventSeries.findUnique({
    where: { id: series.id },
    select: {
      status: true, seriesStatConfig: true, legacyStandings: true, seriesCompletionData: true,
      events: {
        orderBy: { startAt: "asc" },
        select: {
          id: true, status: true, startAt: true, completionData: true, finalRankingJson: true, spectatorMode: true, goalStateJson: true,
          registrations: { select: { userId: true, role: true } },
          matches: { select: { entries: { select: { userId: true, statsJson: true } } } },
        },
      },
    },
  });
  const topRows = standingsSource ? seasonStandings(standingsSource).slice(0, 3) : [];
  const topUsers = topRows.length
    ? await prisma.user.findMany({ where: { id: { in: topRows.map(r => r.userId) } }, select: { id: true, name: true, username: true, image: true } })
    : [];
  const top3 = topRows.flatMap(r => {
    const u = topUsers.find(x => x.id === r.userId);
    return u ? [{ id: u.id, name: u.username ?? u.name ?? "?", image: u.image, points: r.totalPoints }] : [];
  });

  // Team-Reihe: zusätzlich die Team-Grenzen — auch für Mods
  const allLimits = isModerator ? null : await getCommunityLimits();
  const teamBound = !!series.squadId;
  const memberLimits = withTeamLimits(allLimits?.seriesEvent ?? null, teamBound);
  const rewardLimits = withTeamLimits(allLimits ? seriesConfigLimits(allLimits) : null, teamBound);
  const goalLimits = memberLimits ? { coins: memberLimits.goalRewardCoins, seriesPoints: memberLimits.goalSeriesPoints } : null;

  // Auszahlungsübersicht je abgeschlossenem Termin (aus dem Abschluss-Ledger, lib/reward-recalc.ts)
  const payouts = series.events
    .filter(e => e.completionData)
    .map(e => {
      let cd = {};
      try { cd = JSON.parse(e.completionData as string); } catch { /* leer */ }
      return { id: e.id, title: e.title, startAt: e.startAt.toISOString(), ...ledgerTotals(cd) };
    });
  // completionData nicht an den Client schicken (groß, nur für die Übersicht gebraucht)
  const seriesForClient = { ...series, events: series.events.map(({ completionData: _cd, ...e }) => e) };

  return (
    <>
      <RewardSystemBanner series />
      {(series.approvalStatus === APPROVAL_PENDING || series.approvalStatus === APPROVAL_REJECTED) && (
        <ApprovalBanner kind="series" id={series.id} canApprove={isModerator}
          rejectedNote={series.approvalStatus === APPROVAL_REJECTED ? series.approvalNote ?? "" : null} />
      )}
      <SeriesDetailClient
        series={seriesForClient} payouts={payouts} allUsers={allUsers} squads={squads} hasActiveSibling={hasActiveSibling} isModerator={isModerator}
        isAdmin={user.role === "admin"} canUndoCompletion={canUndoCompletion}
        seasonCount={groupSeasons.length} groupStatFields={groupStatFields} foldedWinFields={foldedWinFields}
        goalLimits={goalLimits} rewardLimits={rewardLimits} top3={top3}
        initialTab={initialTab} pastSeasons={pastSeasons}
        seasonLink={seasonLink} seasonEndsAt={seasonEndsAt}
        gameVote={isModerator && series.status !== "archived" ? {
          initial: parseGameVoteConfig(series.gameVoteJson),
          upcoming: upcomingWithoutVote.map(e => ({ ...e, startAt: e.startAt.toISOString() })),
          squadName,
          genrePlan: parseGenrePlan(series.voteGenrePlanJson),
          planTerms: genrePlanTerms,
          seriesGenre: series.genre ?? null,
        } : null}
      />
    </>
  );
}
