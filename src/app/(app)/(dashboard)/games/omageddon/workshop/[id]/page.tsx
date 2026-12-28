// ============================================
// /games/omageddon/workshop/[id] — Kampagne bearbeiten (vorerst nur Admins)
// ============================================

import { notFound } from "next/navigation";
import CampaignEditor from "@/components/omageddon/workshop/CampaignEditor";
import { getCommunityUnlocks } from "@/lib/game-goals/service";
import { allyStage } from "@/lib/omageddon/ally-stage";
import { getDraft } from "@/lib/omageddon/campaigns";
import { listPlayedEvents } from "@/lib/omageddon/story-events";
import { requireRole } from "@/lib/roles";
import { formatBerlinDate } from "@/lib/time";

export const metadata = { title: "OMAgeddon-Workshop | Games | OMA" };

export default async function OmageddonCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin");
  const [draft, community, events] = await Promise.all([getDraft((await params).id), getCommunityUnlocks(), listPlayedEvents()]);
  if (!draft) notFound();
  return (
    <div className="mx-auto w-full min-w-0 max-w-4xl px-5 pb-5 pt-0 sm:p-6">
      <CampaignEditor key={draft.stamp} draft={draft} events={events.map((e) => ({ id: e.id, title: e.title, date: formatBerlinDate(e.startAt) }))} secret={allyStage(community) === "geheim"} />
    </div>
  );
}
