// ============================================
// /games/omageddon — OMAgeddon im Games-Bereich: Hinweis zur Testversion, eigener Stand, Rangliste
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import GamesSectionTabs from "@/components/games/GamesSectionTabs";
import OmageddonHub from "@/components/omageddon/OmageddonHub";
import { getEndlessRanking, getPlayer, getRanking, getWeekRanking } from "@/lib/omageddon/service";
import { weeklyRun } from "@/lib/omageddon/weekly";

export const metadata = { title: "OMAgeddon (Testversion) | Games | OMA" };

export default async function OmageddonPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?notice=login_required&callbackUrl=/games/omageddon");
  const userId = session.user.id;
  const [player, ranking, endlessRanking, weekRanking] = await Promise.all([getPlayer(userId), getRanking(100), getEndlessRanking(100), getWeekRanking(100)]);

  return (
    <div className="px-5 pb-5 pt-0 sm:p-6 max-w-5xl mx-auto w-full min-w-0 space-y-5 animate-fade-in">
      <GamesSectionTabs active="omageddon" />
      <OmageddonHub userId={userId} player={player} ranking={ranking} endlessRanking={endlessRanking} weekRanking={weekRanking} weekly={weeklyRun()} />
    </div>
  );
}
