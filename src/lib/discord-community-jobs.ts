import { fillPlaceholders, getNotificationRule } from "@/lib/notify-dispatch";
import { DISCORD_COLORS } from "@/lib/discord-colors";

/**
 * Discord-Ankündigungen für neue Beiträge aus dem Community-Board (Beiträge/Ideen), analog zu announceNewEvent in discord-events.ts. Postet ein Embed in
 * einen konfigurierbaren Kanal und gibt die Discord-Nachrichten-ID zurück — die
 * wird als `discordMessageId` auf dem jeweiligen Content-Datensatz gespeichert,
 * damit 👍-Reaktionen später als In-App-Upvote zurückgeführt werden können.
 */
export async function announceCommunityJobContent(content: {
  title: string;
  description: string;
  authorName: string;
  jobEmoji: string;
  channelId: string | null;
  url?: string;
  imageUrl?: string;
  /** Benachrichtigungsregel (Admin → Benachrichtigungen): An/Aus, Titel/Text, Ersatz-Kanal */
  ruleKey: "job_report_posted" | "job_idea_posted";
}): Promise<string | null> {
  const botToken = process.env.DISCORD_BOT_TOKEN;
  const rule = await getNotificationRule(content.ruleKey);
  if (rule && !rule.discordChanEnabled) return null;
  // Kanal: der in der Regel gewählte, sonst der hinterlegte Standard-Kanal
  const channelId = rule?.discordChannelId || content.channelId || null;
  if (!channelId || !botToken) return null;

  const placeholders = {
    "{emoji}": content.jobEmoji, "{title}": content.title,
    "{description}": content.description, "{author}": content.authorName,
  };
  const embed = {
    color: rule?.discordColor ?? DISCORD_COLORS.eventNew,
    title: rule ? fillPlaceholders(rule.titleTemplate, placeholders) : `${content.jobEmoji} ${content.title}`,
    description: rule ? fillPlaceholders(rule.bodyTemplate, placeholders) : content.description,
    ...(content.url && { url: content.url }),
    ...(content.imageUrl && { image: { url: content.imageUrl } }),
    footer: { text: `OMA Companion · Community-Board · von ${content.authorName}` },
    timestamp: new Date().toISOString(),
  };

  try {
    const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bot ${botToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ embeds: [embed] }),
    });
    if (!res.ok) {
      console.error("[Discord] Ankündigung aus dem Community-Board fehlgeschlagen:", res.status, await res.text());
      return null;
    }
    const data = await res.json() as { id: string };
    return data.id;
  } catch (err) {
    console.error("[Discord] Ankündigung aus dem Community-Board fehlgeschlagen:", err);
    return null;
  }
}
