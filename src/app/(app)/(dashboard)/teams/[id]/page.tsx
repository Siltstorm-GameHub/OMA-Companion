import { notFound } from "next/navigation";
import Link from "next/link";
import { CalendarDays, ChevronLeft, EyeOff, Plus, Settings, UserPlus, Users } from "@/components/icons";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { getGameListInfo } from "@/lib/games/service";
import GameListInfo from "@/components/games/GameListInfo";
import { MAX_TEAMS_PER_USER, isTeamLead, normalizeJoinMode, teamRoleRank } from "@/lib/teams-shared";
import TeamHeader from "@/components/teams/TeamHeader";
import TeamMembershipActions, { type MyTeamState } from "@/components/teams/TeamMembershipActions";
import TeamRoster from "@/components/teams/TeamRoster";
import TeamManagePanel from "@/components/teams/TeamManagePanel";
import TeamVisibility from "@/components/teams/TeamVisibility";
import TeamForm from "@/components/teams/TeamForm";
import TeamHistory from "@/components/teams/TeamHistory";
import TeamEventList from "@/components/teams/TeamEventList";
import { loadTeamHistory } from "@/lib/team-entries";
import { loadLeadTodos, loadMemberStats, loadNextTraining } from "@/lib/team-page";
import TeamTabs, { type TeamTab } from "@/components/teams/TeamTabs";
import TeamOverview from "@/components/teams/TeamOverview";

const userSelect = { id: true, name: true, username: true, image: true } as const;

export default async function TeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [team, me] = await Promise.all([
    prisma.squad.findUnique({
      where: { id },
      include: {
        memberships: { orderBy: { joinedAt: "asc" }, include: { user: { select: userSelect } } },
        joinRequests: { orderBy: { createdAt: "asc" }, include: { user: { select: userSelect } } },
      },
    }),
    getSessionUser(),
  ]);
  if (!team) notFound();

  const isModerator = !!me && hasMinRole(me.role, "moderator");
  if (team.hidden && !isModerator) notFound();
  const myRole = me ? team.memberships.find(m => m.userId === me.id)?.role ?? null : null;
  const isCaptain = isModerator || myRole === "captain";
  const isLead = isModerator || isTeamLead(myRole);
  const myPending = me ? team.joinRequests.find(r => r.userId === me.id) : undefined;
  const state: MyTeamState = myRole ? "member" : myPending?.kind === "invite" ? "invited" : myPending ? "requested" : "none";
  const myTeamCount = me ? await prisma.squadMembership.count({ where: { userId: me.id } }) : 0;

  const members = [...team.memberships].sort((a, b) => teamRoleRank(a.role) - teamRoleRank(b.role));
  // Öffentliche Ansicht: Wer nicht im Team ist, sieht Profil, Roster und Erfolge — keine Trainings und
  // keine teameigenen (internen) Events. Mods sehen alles.
  const isMember = !!myRole;
  const insider = isMember || isModerator;
  const openRequests = team.joinRequests.filter(r => r.kind === "request");

  const [gameInfo, allHistory, stats, nextTraining, todos, teamEvents, teamSeries] = await Promise.all([
    team.game ? getGameListInfo(team.game) : null,
    // Turniere, bei denen das Team mit Lineup angetreten ist (Team-Modus) — Ergebnisse und Bilanz
    loadTeamHistory(id, isLead),
    loadMemberStats(id, team.memberships.map(m => m.userId)),
    insider ? loadNextTraining(id, me?.id ?? null, isLead) : undefined,
    isLead ? loadLeadTodos(id, openRequests.length) : null,
    // Team-Events: Reihen werden in der Liste zu einer Zeile zusammengefasst (components/teams/TeamEventList)
    insider
      ? prisma.event.findMany({
          where: { ...(!isLead && { hidden: false }), OR: [{ squadId: id }, { series: { squadId: id } }] },
          orderBy: { startAt: "desc" },
          take: 300,
          select: { id: true, title: true, startAt: true, status: true, game: true, hidden: true, createdById: true, category: true, seriesId: true },
        })
      : [],
    insider
      ? prisma.eventSeries.findMany({
          where: { squadId: id, ...(!isLead && { hidden: false }) },
          select: { id: true, name: true, status: true, category: true, hidden: true, createdById: true, seasonNumber: true },
        })
      : [],
  ]);
  const history = insider ? allHistory : allHistory.filter(h => !h.internal);
  const results = history.filter(h => h.status === "finished").length;

  // Dashboard: Übersicht, Team-Events und Ergebnisse links, Beschreibung und Roster rechts.
  // Zweiter Reiter nur für Captain, Co-Captain und Mods: Verwaltung.
  const tabs: TeamTab[] = [
    {
      key: "uebersicht", label: "Übersicht",
      panel: (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="min-w-0 space-y-6 lg:col-span-2">
            <TeamOverview history={history} nextTraining={nextTraining} canRsvp={isMember} todos={todos} />
            {insider && (teamEvents.length > 0 || teamSeries.length > 0 || isLead) && (
              <section aria-labelledby="team-events" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 id="team-events" className="text-base font-extrabold text-fg flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-primary-fg" /> Team-Events
                  </h2>
                  {isLead && (
                    <Link href={`/events/verwalten/neu?squadId=${team.id}`}
                      className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-primary-fg hover:text-fg transition-colors">
                      <Plus className="w-4 h-4" /> Neues Team-Event
                    </Link>
                  )}
                </div>
                {isLead && (
                  <p className="text-xs text-subtle">Nur Mitglieder können sich als Spieler anmelden. Team-Events vergeben keine Rang-Punkte und keine Siegerbelohnungen, höchstens 10 Münzen fürs Mitmachen.</p>
                )}
                <TeamEventList events={teamEvents} series={teamSeries} meId={me?.id ?? null} isModerator={isModerator} />
              </section>
            )}
            {results > 0 && <TeamHistory items={history} showStats={false} showUpcoming={false} />}
            {gameInfo && <GameListInfo info={gameInfo} />}
          </div>
          <aside className="min-w-0 space-y-6">
            {team.description && (
              <section aria-label="Über das Team" className="rounded-card border border-line bg-surface p-4">
                <p className="text-sm text-muted leading-relaxed whitespace-pre-line">{team.description}</p>
              </section>
            )}
            <section aria-labelledby="roster" className="space-y-3">
              <h2 id="roster" className="text-base font-extrabold text-fg flex items-center gap-2">
                <Users className="w-4 h-4 text-primary-fg" /> Roster <span className="text-sm font-semibold text-subtle">{team.memberships.length}</span>
              </h2>
              <TeamRoster teamId={team.id} members={members} meId={me?.id ?? null} canEditRoles={isCaptain} canRemove={isLead}
                stats={stats} showTrainings={insider} compact />
            </section>
          </aside>
        </div>
      ),
    },
    ...(isLead ? [{
      key: "verwaltung", label: "Verwaltung", count: openRequests.length,
      panel: (
        <>
          <section aria-labelledby="manage" className="space-y-3">
            <h2 id="manage" className="text-base font-extrabold text-fg flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-primary-fg" /> Mitglieder gewinnen
            </h2>
            <div className="rounded-card border border-line bg-surface p-4 sm:p-5">
              <TeamManagePanel
                teamId={team.id}
                inviteCode={team.inviteCode}
                memberIds={team.memberships.map(m => m.userId)}
                canAddDirectly={isModerator}
                requests={openRequests}
                invites={team.joinRequests.filter(r => r.kind === "invite")}
              />
            </div>
          </section>
          {isCaptain && (
            <section aria-labelledby="team-settings" className="space-y-3">
              <h2 id="team-settings" className="text-base font-extrabold text-fg flex items-center gap-2">
                <Settings className="w-4 h-4 text-primary-fg" /> Team bearbeiten
              </h2>
              <div className="rounded-card border border-line bg-surface p-4 sm:p-5">
                <TeamForm teamId={team.id} initial={{
                  name: team.name, game: team.game ?? "", description: team.description ?? "", icon: team.icon ?? "",
                  joinMode: normalizeJoinMode(team.joinMode), coverImageUrl: team.coverImageUrl ?? "",
                }} />
              </div>
            </section>
          )}
          {isModerator && (
            <section aria-labelledby="team-visibility" className="space-y-3">
              <h2 id="team-visibility" className="text-base font-extrabold text-fg flex items-center gap-2">
                <EyeOff className="w-4 h-4 text-primary-fg" /> Sichtbarkeit
              </h2>
              <div className="rounded-card border border-line bg-surface p-4 sm:p-5">
                <TeamVisibility teamId={team.id} hidden={team.hidden} />
              </div>
            </section>
          )}
        </>
      ),
    }] : []),
  ];

  return (
    <div className="px-4 sm:px-6 py-5 max-w-5xl mx-auto space-y-5">
      <Link href="/teams" className="inline-flex min-h-9 items-center gap-1 text-sm text-muted hover:text-fg transition-colors">
        <ChevronLeft className="w-4 h-4" /> Teams
      </Link>

      <TeamHeader team={team} memberCount={team.memberships.length}>
        {me && (
          <TeamMembershipActions teamId={team.id} teamName={team.name} state={state} joinMode={normalizeJoinMode(team.joinMode)}
            atLimit={myTeamCount >= MAX_TEAMS_PER_USER} isCaptain={myRole === "captain"} memberCount={team.memberships.length} />
        )}
      </TeamHeader>

      {!isMember && isModerator && (
        <p className="flex items-center gap-2 text-xs text-subtle">
          <EyeOff className="size-3.5" /> Du siehst als Mod auch Trainings und Team-Events. Nicht-Mitglieder sehen nur Bilanz, Roster und Turnierergebnisse.
        </p>
      )}

      <TeamTabs tabs={tabs} />
    </div>
  );
}
