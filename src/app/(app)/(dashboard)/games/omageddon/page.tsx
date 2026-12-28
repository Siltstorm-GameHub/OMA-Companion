// ============================================
// /games/omageddon — OMAgeddon im Vollbild, beginnt mit dem Startbildschirm
// ============================================
// Rangliste, Community-Ziele und Geschichten sind Fenster auf dem Startbildschirm. #omageddon-ranking, #community-ziel und
// #geschichten öffnen sie direkt (components/omageddon/HubWindows.tsx).

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { CommunityPanel } from "@/components/omageddon/CommunityPanel";
import OmageddonLoader from "@/components/omageddon/OmageddonLoader";
import { getMonthView, getSpecialViews } from "@/lib/game-goals/service";
import { seasonKey, seasonLabel } from "@/lib/month-season";
import { ALL_TIME, FIRST_PAID_SEASON, getEndlessRanking } from "@/lib/omageddon/ranking";
import { getResetMark } from "@/lib/omageddon/reset";
import { getPlayer } from "@/lib/omageddon/service";
import { cachedHeroTexts, cachedStories } from "@/lib/omageddon/stories-cache";
import { getStoryEvents } from "@/lib/omageddon/story-events";
import { weeklyRun } from "@/lib/omageddon/weekly";
import { hasMinRole } from "@/lib/roles";

export const metadata = { title: "OMAgeddon (Testversion) | Games | OMA" };

export default async function OmageddonPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?notice=login_required&callbackUrl=/games/omageddon");
  const userId = session.user.id, tester = hasMinRole(session.user.role, "admin"), season = seasonKey();
  const [player, resetMark, heroTexts, month, allTime, goal, specials, stories] = await Promise.all([
    getPlayer(userId), getResetMark(), cachedHeroTexts(), getEndlessRanking(season, 100), getEndlessRanking(ALL_TIME, 100), getMonthView("omageddon", userId), getSpecialViews(userId), cachedStories(),
  ]);
  const events = await getStoryEvents(stories.map((s) => s.campaign.eventId));
  return (
    <OmageddonLoader userId={userId} heroTexts={heroTexts} initialProgress={player.progress} initialBests={player.bests} tester={tester} weekly={weeklyRun()} initialWeek={player.week} initialEndless={player.endless} resetMark={resetMark}
      hub={{
        ranking: { label: seasonLabel(season), month, allTime, paidFrom: season < FIRST_PAID_SEASON ? seasonLabel(FIRST_PAID_SEASON) : null },
        community: <CommunityPanel goal={goal} specials={specials} stories={stories} events={events} player={player} tester={tester} />,
        goalPercent: goal?.percent ?? null,
      }} />
  );
}
