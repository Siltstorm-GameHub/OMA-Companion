// ============================================
// /games/omageddon/spielen — OMAgeddon im Vollbild
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import OmageddonLoader from "@/components/omageddon/OmageddonLoader";
import { getPlayer } from "@/lib/omageddon/service";
import { weeklyRun } from "@/lib/omageddon/weekly";

export const metadata = { title: "OMAgeddon (Testversion) | Games | OMA" };

export default async function OmageddonPlayPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?notice=login_required&callbackUrl=/games/omageddon/spielen");
  const { progress, best, place, week } = await getPlayer(session.user.id);
  return <OmageddonLoader userId={session.user.id} initialProgress={progress} initialBest={best} initialPlace={place} weekly={weeklyRun()} initialWeekBest={week.best} />;
}
