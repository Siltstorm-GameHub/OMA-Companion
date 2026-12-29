// ============================================
// /games/omageddon/workshop — Werkstatt: eigene Kampagnen für OMAgeddon (vorerst nur Admins)
// ============================================

import { WorkshopList } from "@/components/omageddon/workshop/Loader";
import { campaignPrint, scenesDone, waveCount } from "@/lib/omageddon/campaign";
import { listCampaigns } from "@/lib/omageddon/campaigns";
import { getStoryStats, storyStatsShort } from "@/lib/omageddon/story-stats";
import { requireRole } from "@/lib/roles";
import { formatBerlinDate } from "@/lib/time";

export const metadata = { title: "OMAgeddon-Werkstatt | Games | OMA" };

export default async function OmageddonWorkshopPage() {
  await requireRole("admin");
  const [rows, stats] = await Promise.all([listCampaigns(), getStoryStats()]);
  return (
    <WorkshopList rows={rows.map(({ id, title, status, version, changed, campaign: c, author, updatedAt }) => {
      const waves = waveCount(c.length);
      return {
        id, title, status, version, changed, waves, room: c.rooms[0], boss: c.bosses[waves / 5 - 1], scenes: scenesDone(c), print: campaignPrint(c), stats: version > 0 ? storyStatsShort(stats[id]) : null,
        note: `${formatBerlinDate(updatedAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}${author ? `, von ${author}` : ""}`,
      };
    })} />
  );
}
