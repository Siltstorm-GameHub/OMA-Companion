// ============================================
// /games/omageddon/spielen — OMAgeddon im Vollbild
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import OmageddonLoader from "@/components/omageddon/OmageddonLoader";
import { getResetMark } from "@/lib/omageddon/reset";
import { getPlayer } from "@/lib/omageddon/service";
import { cachedHeroTexts } from "@/lib/omageddon/stories-cache";
import { hasMinRole } from "@/lib/roles";
import { weeklyRun } from "@/lib/omageddon/weekly";

export const metadata = { title: "OMAgeddon (Testversion) | Games | OMA" };

export default async function OmageddonPlayPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?notice=login_required&callbackUrl=/games/omageddon/spielen");
  const tester = hasMinRole(session.user.role, "admin");
  const [{ progress, bests, week, endless }, resetMark, heroTexts] = await Promise.all([getPlayer(session.user.id), getResetMark(), cachedHeroTexts()]);
  return <OmageddonLoader userId={session.user.id} heroTexts={heroTexts} initialProgress={progress} initialBests={bests} tester={tester} weekly={weeklyRun()} initialWeek={week} initialEndless={endless} resetMark={resetMark} />;
}
