import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/roles";
import { GROUP_MAX_MEMBERS, listApprovedGames, listGroupCandidates, listMyTeams, listTopMatches } from "@/lib/games/service";
import { parseGroupParam } from "@/lib/games/group";
import GamesSectionTabs from "@/components/games/GamesSectionTabs";
import GroupFinderClient from "./GroupFinderClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Was zocken wir? · OMA GameSwipe | OMA",
  description: "Spiele finden, die alle in eurer Runde haben.",
};

export default async function GroupFinderPage({ searchParams }: { searchParams: Promise<{ mit?: string | string[] }> }) {
  const { mit } = await searchParams;
  const shared = typeof mit === "string" ? mit : undefined;
  const user = await getSessionUser();
  if (!user) redirect(`/login?notice=login_required&callbackUrl=${encodeURIComponent(`/spiele/gruppe${shared ? `?mit=${shared}` : ""}`)}`);

  const [games, members, topMatches, teams] = await Promise.all([
    listApprovedGames(user.id), listGroupCandidates(), listTopMatches(user.id), listMyTeams(user.id),
  ]);
  // Eigener Eintrag immer dabei, auch wenn er nicht unter den 500 zuletzt Aktiven ist
  if (!members.some(m => m.id === user.id)) {
    members.unshift({ id: user.id, name: user.username ?? user.name ?? "Du", image: user.image, online: true });
  }

  const me = members.find(m => m.id === user.id);
  if (me) me.online = true;
  const group = parseGroupParam(shared, new Set(members.map(m => m.id)), GROUP_MAX_MEMBERS);

  return (
    <GroupFinderClient games={games} members={members} meId={user.id} topMatches={topMatches} teams={teams} initialGroup={group}
      tabs={<GamesSectionTabs active="gameswipe" />} />
  );
}
