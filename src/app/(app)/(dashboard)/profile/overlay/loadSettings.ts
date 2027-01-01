import { CONTROL_PRESENCE } from "@/lib/overlay-watch";
import { prisma } from "@/lib/prisma";
import { ensureUserOverlayToken, buildStreamerOverlayUrl } from "@/lib/overlay";
import { getStreamerActiveEventId, getStreamerUpcomingEvents, explainStreamerEventMode, getStreamerConfig } from "@/lib/overlay-state";
import { parseStreamerConfig, defaultStreamerEventLayout, defaultProfileLayout } from "@/components/overlay/layout";
import { defaultPauseLayout, defaultClipLayout, defaultCameraScene } from "@/components/overlay/sceneLayouts";
import { defaultTwitchLayout } from "@/components/overlay/twitchTypes";
import { allyInStreams } from "@/lib/ally-stream";
import { emptyFrameLayout } from "@/components/overlay/frames";

/**
 * Daten der Overlay-Einstellungen eines Mitglieds — gemeinsam für die Webseite (/profile/overlay)
 * und den in die Desktop-App eingebetteten Editor (/studio/overlay-editor).
 * `null` = Mitglied nicht gefunden, `"no-twitch"` = noch kein Twitch-Konto im Profil.
 */
export async function loadOverlaySettings(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, twitchLogin: true, overlayLayoutJson: true },
  });
  if (!user) return null;
  if (!user.twitchLogin) return "no-twitch" as const;

  const token = await ensureUserOverlayToken(user.id);
  const config = parseStreamerConfig(user.overlayLayoutJson);

  // Status: was zeigt der Link genau jetzt — und für welche kommenden Events ist der User als
  // Streamer angemeldet (die erscheinen dann automatisch, ohne hier etwas tun zu müssen)?
  const [activeEventId, streamingEvents, presenceCount, eventReason, twitchConnected, gameOptions, seriesOptions, communityMembers, allyAvailable] = await Promise.all([
    getStreamerConfig(user.id).then(s => getStreamerActiveEventId(user.id, s?.control.eventChoice)),
    getStreamerUpcomingEvents(user.id),
    prisma.overlayPresence.count({ where: { userId: user.id, scene: { not: CONTROL_PRESENCE } } }),
    explainStreamerEventMode(user.id).catch(() => null),
    prisma.twitchBroadcaster.count({ where: { userId: user.id } }).then(n => n > 0),
    // Auswahl für eigene Design-Regeln je Spiel bzw. Eventreihe (themeRules.ts)
    prisma.game.findMany({ select: { name: true }, orderBy: { name: "asc" }, take: 600 }).then(g => g.map(x => x.name)),
    prisma.eventSeries.findMany({ where: { status: "active", hidden: false }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    // Auswahl für die Community-Chats im Overlay-Chat (communityChat.ts): Mitglieder mit Twitch, ohne einen selbst.
    prisma.user.findMany({
      where: { twitchLogin: { not: null }, leftServerAt: null, id: { not: user.id } },
      select: { id: true, name: true, username: true, twitchLogin: true },
    }).then(us => us
      .map(u => ({ id: u.id, name: u.username ?? u.name ?? u.twitchLogin!, login: u.twitchLogin!.toLowerCase() }))
      .sort((a, b) => a.name.localeCompare(b.name))),
    allyInStreams(user.id).catch(() => false),
  ]);
  const activeEvent = activeEventId
    ? await prisma.event.findUnique({ where: { id: activeEventId }, select: { id: true, title: true } })
    : null;

  return {
    overlayUrl: buildStreamerOverlayUrl(user.id, token),
    initialLayouts: {
      event: config.event ?? defaultStreamerEventLayout(),
      profile: config.profile ?? defaultProfileLayout(),
      pause: config.pauseLayout ?? defaultPauseLayout(),
      clips: config.clipLayout ?? defaultClipLayout(),
      twitch: config.twitchLayout ?? defaultTwitchLayout(),
      frames: config.frameLayout ?? emptyFrameLayout(),
      pauseFrames: config.pauseFrameLayout ?? emptyFrameLayout(),
      camera: config.cameraScene ?? defaultCameraScene(),
    },
    initialPauseText: config.pauseText,
    initialLite: config.lite,
    initialSceneTransitions: config.sceneTransitions,
    initialTogetherHint: config.togetherHint,
    initialStatusHint: config.statusHint,
    initialPauseBackground: config.pauseBackground,
    initialClips: config.clips,
    activeEvent,
    streamingEvents,
    everConnected: presenceCount > 0,
    eventReason: activeEventId ? null : eventReason,
    initialAlerts: config.alerts,
    allyAvailable,
    initialTheme: config.theme,
    initialEventLook: config.eventLook,
    initialThemeRules: config.themeRules,
    gameOptions,
    seriesOptions,
    initialFrames: config.frames,
    initialFollowGoal: config.followGoal,
    initialCommunityChat: config.communityChat,
    communityMembers,
    twitchConnected,
  };
}
