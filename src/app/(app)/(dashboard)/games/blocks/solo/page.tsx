// ============================================
// /games/blocks/solo — OMA Blocks Solo (Marathon)
// ============================================

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { seasonKey, seasonLabel } from "@/lib/month-season";
import { getBlocksRivals } from "@/lib/blocks/scores";
import { getBlocksGoals } from "@/lib/blocks/goals-config";
import { rewardLabel } from "@/lib/blocks/rewards-config";
import BlocksSoloClient from "@/components/blocks/BlocksSoloClient";

export const metadata = {
  title: "OMA Blocks | Games | OMA",
};

export default async function BlocksSoloPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?notice=login_required&callbackUrl=/games/blocks/solo");
  const userId = session.user.id;
  const season = seasonKey();

  const [best, rivals, goals] = await Promise.all([
    prisma.blocksBest.findUnique({ where: { userId_season: { userId, season } }, select: { score: true } }),
    getBlocksRivals(userId, season),
    getBlocksGoals(),
  ]);

  return (
    <BlocksSoloClient
      initialMonthBest={best?.score ?? 0}
      initialRivals={rivals}
      goals={goals.map((g) => ({ score: g.score, label: rewardLabel(g) }))}
      month={seasonLabel(season).split(" ")[0]}
    />
  );
}
