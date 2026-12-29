// ============================================
// /games/omageddon/geschichten/[id] — eine Kampagne aus der Werkstatt spielen
// ============================================

import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import OmageddonLoader from "@/components/omageddon/OmageddonLoader";
import { getResetMark } from "@/lib/omageddon/reset";
import { getPlayer } from "@/lib/omageddon/service";
import { cachedHeroTexts, cachedStories } from "@/lib/omageddon/stories-cache";
import { modesOpen } from "@/lib/omageddon/unlocks";
import { weeklyRun } from "@/lib/omageddon/weekly";
import { hasMinRole } from "@/lib/roles";

export const metadata = { title: "OMAgeddon (Testversion) | Games | OMA" };

export default async function OmageddonStoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect(`/login?notice=login_required&callbackUrl=/games/omageddon/geschichten/${encodeURIComponent(id)}`);
  const tester = hasMinRole(session.user.role, "admin");
  const [stories, { progress, bests, week, endless }, resetMark, heroTexts] = await Promise.all([cachedStories(), getPlayer(session.user.id), getResetMark(), cachedHeroTexts()]);
  const story = stories.find((s) => s.id === id);
  if (!story) notFound();
  // Alle lernen das Spiel mit Kapitel 1 kennen
  if (!modesOpen(progress) && !tester) redirect("/games/omageddon#geschichten");
  return <OmageddonLoader userId={session.user.id} heroTexts={heroTexts} story={story} initialProgress={progress} initialBests={bests} tester={tester} weekly={weeklyRun()} initialWeek={week} initialEndless={endless} resetMark={resetMark} />;
}
