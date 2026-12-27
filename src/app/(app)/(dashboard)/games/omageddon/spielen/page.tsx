// ============================================
// /games/omageddon/spielen — OMAgeddon im Vollbild
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import OmageddonLoader from "@/components/omageddon/OmageddonLoader";
import { getPlayer } from "@/lib/omageddon/service";
import { hasMinRole } from "@/lib/roles";
import { visibleScenarios } from "@/lib/omageddon/unlocks";
import { weeklyRun } from "@/lib/omageddon/weekly";

export const metadata = { title: "OMAgeddon (Testversion) | Games | OMA" };

export default async function OmageddonPlayPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?notice=login_required&callbackUrl=/games/omageddon/spielen");
  const tester = hasMinRole(session.user.role, "admin");
  const { progress, stands, week } = await getPlayer(session.user.id, visibleScenarios(tester));
  return <OmageddonLoader userId={session.user.id} initialProgress={progress} initialStands={stands} tester={tester} weekly={weeklyRun()} initialWeekBest={week.best} />;
}
