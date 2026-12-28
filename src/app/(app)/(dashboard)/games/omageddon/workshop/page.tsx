// ============================================
// /games/omageddon/workshop — eigene Kampagnen für OMAgeddon (vorerst nur Admins)
// ============================================

import Link from "next/link";
import { Pencil } from "@/components/icons";
import CampaignList from "@/components/omageddon/workshop/CampaignList";
import { buttonClasses } from "@/components/ui/button-styles";
import { PageHeader } from "@/components/ui/PageHeader";
import { listCampaigns } from "@/lib/omageddon/campaigns";
import { getStoryStats, storyStatsText } from "@/lib/omageddon/story-stats";
import { requireRole } from "@/lib/roles";
import { formatBerlinDateTime } from "@/lib/time";

export const metadata = { title: "OMAgeddon-Workshop | Games | OMA" };

export default async function OmageddonWorkshopPage() {
  await requireRole("admin");
  const [rows, stats] = await Promise.all([listCampaigns(), getStoryStats()]);
  return (
    <div className="mx-auto w-full min-w-0 max-w-4xl space-y-5 px-5 pb-5 pt-0 sm:p-6">
      <PageHeader title="OMAgeddon-Workshop" description="Erzähl eigene Geschichten: Du schreibst die Szenen und suchst Räume, Gegner und Endgegner aus. Mitglieder sehen eine Kampagne erst, wenn du sie veröffentlichst." />
      <Link href="/games/omageddon/workshop/figuren" className={buttonClasses("secondary", "sm")}><Pencil className="size-3.5" /> Beschreibungen der User-Figuren</Link>
      <CampaignList rows={rows.map((r) => ({ id: r.id, title: r.title, status: r.status, version: r.version, stats: r.version > 0 ? storyStatsText(stats[r.id]) : null, note: `${r.author ? `Von ${r.author}, zuletzt` : "Zuletzt"} geändert am ${formatBerlinDateTime(r.updatedAt)}` }))} />
    </div>
  );
}
