import { prisma } from "@/lib/prisma";
import { ensureUserOverlayToken, buildStreamerOverlayUrl } from "@/lib/overlay";
import { getStreamerUpcomingEvents } from "@/lib/overlay-state";
import { CONTROL_PRESENCE, STUDIO_PRESENCE } from "@/lib/overlay-watch";
import { parseStreamerConfig } from "@/components/overlay/layout";
import { webOverlayOf } from "@/components/overlay/webOverlay";

/** Daten der Seite /profile/overlay. `null` = Mitglied nicht gefunden, `"no-twitch"` = noch kein Twitch-Konto im Profil. */
export async function loadWebSettings(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, twitchLogin: true, overlayLayoutJson: true } });
  if (!user) return null;
  if (!user.twitchLogin) return "no-twitch" as const;
  const token = await ensureUserOverlayToken(user.id);
  const config = parseStreamerConfig(user.overlayLayoutJson);
  const [streamingEvents, seen, twitchConnected, members] = await Promise.all([
    getStreamerUpcomingEvents(user.id),
    prisma.overlayPresence.findMany({ where: { userId: user.id, scene: { not: CONTROL_PRESENCE } }, select: { scene: true } }),
    prisma.twitchBroadcaster.count({ where: { userId: user.id } }).then(n => n > 0),
    // Auswahl für die Community-Chats der Chat-Quelle: Mitglieder mit Twitch, ohne einen selbst
    prisma.user.findMany({ where: { twitchLogin: { not: null }, leftServerAt: null, id: { not: user.id } }, select: { id: true, name: true, username: true, twitchLogin: true } }),
  ]);
  return {
    overlayUrl: buildStreamerOverlayUrl(user.id, token),
    initialWeb: webOverlayOf(config),
    initialCommunityChat: config.communityChat,
    streamingEvents, twitchConnected,
    /** War der Link schon einmal in OBS offen bzw. lief OMA Hub Studio schon? */
    linkUsed: seen.some(s => s.scene !== STUDIO_PRESENCE),
    studioUsed: seen.some(s => s.scene === STUDIO_PRESENCE),
    communityMembers: members
      .map(u => ({ id: u.id, name: u.username ?? u.name ?? u.twitchLogin!, login: u.twitchLogin!.toLowerCase() }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}
