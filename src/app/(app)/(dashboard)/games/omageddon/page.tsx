// ============================================
// /games/omageddon — OMAgeddon im Games-Bereich: Hinweis zur Testversion, eigener Stand, Rangliste
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import GamesSectionTabs from "@/components/games/GamesSectionTabs";
import OmageddonHub from "@/components/omageddon/OmageddonHub";
import { getEndlessRanking, getPlayer, getRanking, getWeekRanking } from "@/lib/omageddon/service";
import { hasMinRole } from "@/lib/roles";
import { visibleScenarios } from "@/lib/omageddon/unlocks";
import { weeklyRun } from "@/lib/omageddon/weekly";

export const metadata = { title: "OMAgeddon (Testversion) | Games | OMA" };

export default async function OmageddonPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?notice=login_required&callbackUrl=/games/omageddon");
  const userId = session.user.id;
  const ids = visibleScenarios(hasMinRole(session.user.role, "admin"));
  const [player, weekRanking, scenarios] = await Promise.all([
    getPlayer(userId, ids), getWeekRanking(100),
    Promise.all(ids.map(async (id) => { const [ranking, endlessRanking] = await Promise.all([getRanking(100, id), getEndlessRanking(100, id)]); return { id, ranking, endlessRanking }; })),
  ]);

  return (
    <div className="px-5 pb-5 pt-0 sm:p-6 max-w-5xl mx-auto w-full min-w-0 space-y-5 animate-fade-in">
      <GamesSectionTabs active="omageddon" />
      <OmageddonHub userId={userId} player={player} scenarios={scenarios} weekRanking={weekRanking} weekly={weeklyRun()} />
    </div>
  );
}
