// ============================================
// /games/omageddon — OMAgeddon im Games-Bereich: Hinweis zur Testversion, eigener Stand, Rangliste
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import GamesSectionTabs from "@/components/games/GamesSectionTabs";
import OmageddonHub from "@/components/omageddon/OmageddonHub";
import { getMonthView, getSpecialViews } from "@/lib/game-goals/service";
import { seasonKey } from "@/lib/month-season";
import { ALL_TIME, getEndlessRanking } from "@/lib/omageddon/ranking";
import { getPlayer } from "@/lib/omageddon/service";
import { hasMinRole } from "@/lib/roles";
import { visibleScenarios } from "@/lib/omageddon/unlocks";
import { cachedStories } from "@/lib/omageddon/stories-cache";
import { getStoryEvents } from "@/lib/omageddon/story-events";
import { weeklyRun } from "@/lib/omageddon/weekly";

export const metadata = { title: "OMAgeddon (Testversion) | Games | OMA" };

export default async function OmageddonPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?notice=login_required&callbackUrl=/games/omageddon");
  const userId = session.user.id;
  const tester = hasMinRole(session.user.role, "admin");
  const season = seasonKey();
  const [player, month, allTime, goal, specials, stories] = await Promise.all([getPlayer(userId), getEndlessRanking(season, 100), getEndlessRanking(ALL_TIME, 100), getMonthView("omageddon", userId), getSpecialViews(userId), cachedStories()]);
  const events = await getStoryEvents(stories.map((s) => s.campaign.eventId));

  return (
    <div className="px-5 pb-5 pt-0 sm:p-6 max-w-5xl mx-auto w-full min-w-0 space-y-5 animate-fade-in">
      <GamesSectionTabs active="omageddon" />
      <OmageddonHub userId={userId} player={player} stories={stories} events={events} scenarios={visibleScenarios(tester, player.progress)} tester={tester} goal={goal} specials={specials} season={season} month={month} allTime={allTime} weekly={weeklyRun()} />
    </div>
  );
}
