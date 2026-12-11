import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "@/components/icons";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/roles";
import { MAX_TEAMS_PER_USER, normalizeJoinMode } from "@/lib/teams-shared";
import TeamHeader from "@/components/teams/TeamHeader";
import TeamMembershipActions from "@/components/teams/TeamMembershipActions";

/** Einladungslink eines Teams: zeigt das Team und tritt mit dem Code ohne Anfrage bei. */
export default async function JoinTeamByLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const me = await getSessionUser();
  if (!me) redirect(`/login?callbackUrl=${encodeURIComponent(`/teams/beitreten/${code}`)}`);
  const team = await prisma.squad.findUnique({
    where: { inviteCode: code },
    select: { id: true, name: true, game: true, icon: true, coverImageUrl: true, hidden: true, joinMode: true, description: true, _count: { select: { memberships: true } } },
  });

  if (!team) {
    return (
      <div className="px-4 sm:px-6 py-5 max-w-3xl mx-auto space-y-4">
        <Link href="/teams" className="inline-flex min-h-9 items-center gap-1 text-sm text-muted hover:text-fg"><ChevronLeft className="w-4 h-4" /> Teams</Link>
        <p className="rounded-card border border-line bg-surface p-4 text-sm text-muted">
          Dieser Einladungslink gilt nicht mehr. Frag im Team nach einem neuen Link.
        </p>
      </div>
    );
  }

  const membership = await prisma.squadMembership.findUnique({ where: { squadId_userId: { squadId: team.id, userId: me.id } } });
  if (membership) redirect(`/teams/${team.id}`);
  const myTeamCount = await prisma.squadMembership.count({ where: { userId: me.id } });

  return (
    <div className="px-4 sm:px-6 py-5 max-w-3xl mx-auto space-y-5">
      <Link href="/teams" className="inline-flex min-h-9 items-center gap-1 text-sm text-muted hover:text-fg"><ChevronLeft className="w-4 h-4" /> Teams</Link>
      <p className="text-sm font-semibold text-primary-fg">Du wurdest in dieses Team eingeladen.</p>
      <TeamHeader team={team} memberCount={team._count.memberships}>
        <TeamMembershipActions teamId={team.id} teamName={team.name} state="none" joinMode={normalizeJoinMode(team.joinMode)}
          atLimit={myTeamCount >= MAX_TEAMS_PER_USER} isCaptain={false} memberCount={team._count.memberships} code={code} />
      </TeamHeader>
      {team.description && <p className="text-base text-muted leading-relaxed whitespace-pre-line">{team.description}</p>}
    </div>
  );
}
