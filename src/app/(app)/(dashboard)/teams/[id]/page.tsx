import { notFound } from "next/navigation";
import Link from "next/link";
import { CalendarDays, ChevronLeft, Pencil, Plus, Settings, Users, UserPlus } from "@/components/icons";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { formatBerlinDate } from "@/lib/time";
import { getGameListInfo } from "@/lib/games/service";
import GameListInfo from "@/components/games/GameListInfo";
import { MAX_TEAMS_PER_USER, isTeamLead, normalizeJoinMode, teamRoleRank } from "@/lib/teams-shared";
import TeamHeader from "@/components/teams/TeamHeader";
import TeamMembershipActions, { type MyTeamState } from "@/components/teams/TeamMembershipActions";
import TeamRoster from "@/components/teams/TeamRoster";
import TeamManagePanel from "@/components/teams/TeamManagePanel";
import TeamForm from "@/components/teams/TeamForm";
import TeamHistory from "@/components/teams/TeamHistory";
import { loadTeamHistory } from "@/lib/team-entries";

const EVENT_STATUS_LABEL: Record<string, string> = {
  open: "Offen", active: "Läuft", closed: "Voll", umfrage: "Umfragephase", finished: "Beendet", cancelled: "Fällt aus",
};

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
  const gameInfo = team.game ? await getGameListInfo(team.game) : null;
  const teamEvents = await prisma.event.findMany({
    where: { ...(!isLead && { hidden: false }), OR: [{ squadId: id }, { series: { squadId: id } }] },
    orderBy: { startAt: "desc" },
    take: 20,
    select: { id: true, title: true, startAt: true, status: true, game: true, hidden: true, createdById: true },
  });
  // Turniere, bei denen das Team mit Lineup angetreten ist (Team-Modus) — Ergebnisse und Bilanz
  const history = await loadTeamHistory(id, isLead);
  const upcoming = teamEvents.filter(e => e.status !== "finished").sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const finished = teamEvents.filter(e => e.status === "finished");

  return (
    <div className="px-4 sm:px-6 py-5 max-w-5xl mx-auto space-y-6">
      <Link href="/teams" className="inline-flex min-h-9 items-center gap-1 text-sm text-muted hover:text-fg transition-colors">
        <ChevronLeft className="w-4 h-4" /> Teams
      </Link>

      <TeamHeader team={team} memberCount={team.memberships.length}>
        {me && (
          <TeamMembershipActions teamId={team.id} teamName={team.name} state={state} joinMode={normalizeJoinMode(team.joinMode)}
            atLimit={myTeamCount >= MAX_TEAMS_PER_USER} isCaptain={myRole === "captain"} memberCount={team.memberships.length} />
        )}
      </TeamHeader>

      {gameInfo && <GameListInfo info={gameInfo} />}
      {team.description && <p className="text-base text-muted leading-relaxed max-w-3xl whitespace-pre-line">{team.description}</p>}

      <section aria-labelledby="roster" className="space-y-3">
        <h2 id="roster" className="text-base font-extrabold text-fg flex items-center gap-2">
          <Users className="w-4 h-4 text-primary-fg" /> Roster <span className="text-sm font-semibold text-subtle">{team.memberships.length}</span>
        </h2>
        <TeamRoster teamId={team.id} members={members} meId={me?.id ?? null} canEditRoles={isCaptain} canRemove={isLead} />
      </section>

      {isLead && (
        <section aria-labelledby="manage" className="space-y-3">
          <h2 id="manage" className="text-base font-extrabold text-fg flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-primary-fg" /> Mitglieder gewinnen
          </h2>
          <div className="rounded-card border border-line bg-surface p-4 sm:p-5">
            <TeamManagePanel
              teamId={team.id}
              inviteCode={team.inviteCode}
              memberIds={team.memberships.map(m => m.userId)}
              requests={team.joinRequests.filter(r => r.kind === "request")}
              invites={team.joinRequests.filter(r => r.kind === "invite")}
            />
          </div>
        </section>
      )}

      {history.length > 0 && <TeamHistory items={history} />}

      {(teamEvents.length > 0 || isLead) && (
        <section aria-labelledby="team-events" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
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
          <div className="rounded-card border border-line bg-surface divide-y divide-line overflow-hidden">
            {[...upcoming, ...finished].map(e => (
              <div key={e.id} className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-surface-2 transition-colors">
                <Link href={`/tournament/${e.id}`} className="flex items-center gap-3 flex-1 min-w-0">
                  <span className="text-sm font-semibold text-fg flex-1 truncate">{e.title}</span>
                  {e.game && <span className="hidden text-xs text-subtle shrink-0 sm:inline">{e.game}</span>}
                  <span className="text-xs text-subtle shrink-0 tabular-nums">
                    {formatBerlinDate(e.startAt, { day: "2-digit", month: "2-digit", year: "numeric" })}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-line text-muted shrink-0">
                    {e.hidden ? "Ausgeblendet" : EVENT_STATUS_LABEL[e.status] ?? e.status}
                  </span>
                </Link>
                {(isModerator || (me && e.createdById === me.id)) && (
                  <Link href={`/events/verwalten/${e.id}`} aria-label={`${e.title} bearbeiten`}
                    className="grid size-9 place-items-center rounded-control text-subtle hover:text-primary transition-colors shrink-0">
                    <Pencil className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            ))}
            {teamEvents.length === 0 && <p className="text-sm text-muted text-center py-4">Noch keine Events.</p>}
          </div>
        </section>
      )}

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
            {isModerator && (
              <p className="mt-3 text-xs text-subtle">
                Sichtbarkeit: <Link href={`/admin/squads/${team.id}`} className="text-primary-fg hover:underline">Admin-Bereich</Link>
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
