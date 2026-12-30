import Link from "next/link";
import { EyeOff, Plus } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonClasses } from "@/components/ui/button-styles";
import { EmptyState } from "@/components/EmptyState";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasMinRole } from "@/lib/roles";
import { MAX_TEAMS_PER_USER } from "@/lib/teams-shared";
import TeamCard, { type TeamCardData } from "@/components/teams/TeamCard";
import TeamInvitesList from "@/components/teams/TeamInvitesList";

const teamInclude = {
  memberships: {
    where: { role: "captain" },
    take: 3,
    include: { user: { select: { name: true, username: true } } },
  },
  _count: { select: { memberships: true } },
} as const;

type TeamRow = {
  id: string; name: string; game: string | null; icon: string | null; coverImageUrl: string | null; joinMode: string;
  memberships: { user: { name: string | null; username: string | null } }[];
  _count: { memberships: number };
};

function toCard(t: TeamRow, myRole?: string): TeamCardData {
  return {
    id: t.id, name: t.name, game: t.game, icon: t.icon, coverImageUrl: t.coverImageUrl, joinMode: t.joinMode,
    memberCount: t._count.memberships,
    captains: t.memberships.map(m => m.user.username ?? m.user.name ?? "?"),
    myRole,
  };
}

export default async function TeamsPage() {
  const me = await getSessionUser();
  const isModerator = !!me && hasMinRole(me.role, "moderator");
  const [teams, myMemberships, myPending, hiddenTeams] = await Promise.all([
    prisma.squad.findMany({ where: { hidden: false }, orderBy: { name: "asc" }, include: teamInclude }),
    me ? prisma.squadMembership.findMany({ where: { userId: me.id }, select: { squadId: true, role: true } }) : Promise.resolve([]),
    me
      ? prisma.squadJoinRequest.findMany({
          where: { userId: me.id },
          orderBy: { createdAt: "desc" },
          include: {
            squad: { select: { id: true, name: true, icon: true } },
            invitedBy: { select: { name: true, username: true } },
          },
        })
      : Promise.resolve([]),
    // Ausgeblendete Teams können nur Mods öffnen — für sie stehen sie unten in einem eigenen Abschnitt
    isModerator ? prisma.squad.findMany({ where: { hidden: true }, orderBy: { name: "asc" }, include: teamInclude }) : Promise.resolve([]),
  ]);

  const myRoles = new Map(myMemberships.map(m => [m.squadId, m.role]));
  const mine = (await (myMemberships.length
    ? prisma.squad.findMany({ where: { id: { in: [...myRoles.keys()] }, hidden: false }, orderBy: { name: "asc" }, include: teamInclude })
    : Promise.resolve([]))).map(t => toCard(t, myRoles.get(t.id)));
  const others = teams.filter(t => !myRoles.has(t.id)).map(t => toCard(t));
  const atLimit = myMemberships.length >= MAX_TEAMS_PER_USER;

  const invites = myPending.filter(p => p.kind === "invite").map(p => ({
    teamId: p.squad.id, teamName: p.squad.name, icon: p.squad.icon,
    invitedBy: p.invitedBy ? (p.invitedBy.username ?? p.invitedBy.name) : null,
  }));
  const requests = myPending.filter(p => p.kind === "request").map(p => ({ teamId: p.squad.id, teamName: p.squad.name, icon: p.squad.icon }));

  return (
    <div className="px-4 sm:px-6 py-5 max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Teams"
        description="Finde Mitspieler für feste Teams — oder gründe dein eigenes."
        actions={me && (atLimit
          ? <span className="text-xs text-subtle">Du bist in {MAX_TEAMS_PER_USER} Teams (Höchstzahl).</span>
          : <Link href="/teams/neu" className={buttonClasses("primary", "md")}><Plus className="size-4" /> Team gründen</Link>)}
      />

      {(invites.length > 0 || requests.length > 0) && (
        <TeamInvitesList invites={invites} requests={requests} atLimit={atLimit} />
      )}

      {mine.length > 0 && (
        <section aria-labelledby="my-teams" className="space-y-3">
          <h2 id="my-teams" className="text-base font-extrabold text-fg">
            Meine Teams <span className="text-sm font-semibold text-subtle">{myMemberships.length} / {MAX_TEAMS_PER_USER}</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {mine.map(t => <TeamCard key={t.id} team={t} />)}
          </div>
        </section>
      )}

      <section aria-labelledby="all-teams" className="space-y-3">
        <h2 id="all-teams" className="text-base font-extrabold text-fg">{mine.length > 0 ? "Weitere Teams" : "Alle Teams"}</h2>
        {others.length === 0 ? (
          <EmptyState type="generic" title="Noch keine weiteren Teams" description="Gründe ein Team und lade deine Mitspieler ein." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {others.map(t => <TeamCard key={t.id} team={t} />)}
          </div>
        )}
      </section>

      {hiddenTeams.length > 0 && (
        <section aria-labelledby="hidden-teams" className="space-y-3">
          <h2 id="hidden-teams" className="flex items-center gap-2 text-base font-extrabold text-fg">
            <EyeOff className="size-4 text-subtle" /> Ausgeblendete Teams <span className="text-sm font-semibold text-subtle">{hiddenTeams.length}</span>
          </h2>
          <p className="text-xs text-subtle">Nur Mods sehen diesen Abschnitt. Einblenden geht im Team unter „Verwaltung“.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {hiddenTeams.map(t => <TeamCard key={t.id} team={toCard(t, myRoles.get(t.id))} />)}
          </div>
        </section>
      )}
    </div>
  );
}
