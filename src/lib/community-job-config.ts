import { prisma } from "./prisma";

/**
 * Discord-Kanal für neue Beiträge aus dem Community-Board. Vorrang hat der Kanal der jeweiligen
 * Benachrichtigungsregel (Admin → Benachrichtigungen, siehe discord-community-jobs.ts). Ist dort keiner
 * gewählt, gilt der hier gespeicherte aus der Zeit der Community-Jobs, sonst DISCORD_COMMUNITY_JOBS_CHANNEL_ID.
 */
const CHANNELS_KEY = "community_job_announcement_channels";

export async function getAnnouncementChannel(jobKey: string): Promise<string | null> {
  const row = await prisma.botConfig.findUnique({ where: { key: CHANNELS_KEY } }).catch(() => null);
  let stored: Record<string, string> = {};
  try { if (row) stored = JSON.parse(row.value); } catch { /* unlesbar: wie nicht gesetzt */ }
  return stored[jobKey] ?? process.env.DISCORD_COMMUNITY_JOBS_CHANNEL_ID ?? null;
}
