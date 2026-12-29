// ============================================
// /games/omageddon/workshop/[id]/probe?ab=4&stufe=1 — gespeicherten Entwurf probespielen, ohne Wertung
// ============================================

import { notFound } from "next/navigation";
import OmageddonLoader from "@/components/omageddon/OmageddonLoader";
import { waveCount } from "@/lib/omageddon/campaign";
import { getDraft } from "@/lib/omageddon/campaigns";
import { MAX_DANGER } from "@/lib/omageddon/data";
import { getPlayer } from "@/lib/omageddon/service";
import { cachedHeroTexts } from "@/lib/omageddon/stories-cache";
import { weeklyRun } from "@/lib/omageddon/weekly";
import { requireRole } from "@/lib/roles";

export const metadata = { title: "Probelauf | OMAgeddon-Werkstatt | OMA" };

const within = (raw: string | string[] | undefined, max: number): number => { const n = Number(raw); return Number.isInteger(n) && n >= 1 && n <= max ? n : 1; };

export default async function OmageddonTrialPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireRole("admin");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [draft, { progress, bests, week, endless }, heroTexts] = await Promise.all([getDraft(id), getPlayer(user.id), cachedHeroTexts()]);
  if (!draft) notFound();
  const { campaign } = draft;
  return <OmageddonLoader userId={user.id} heroTexts={heroTexts} story={{ id, version: 0, campaign }} trial={{ from: within(query.ab, waveCount(campaign.length)), danger: within(query.stufe, MAX_DANGER) }} initialProgress={progress} initialBests={bests} tester weekly={weeklyRun()} initialWeek={week} initialEndless={endless} resetMark={null} />;
}
