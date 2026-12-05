import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ensureUserOverlayToken, buildStreamerOverlayUrl } from "@/lib/overlay";
import { getStreamerActiveEventId, getStreamerUpcomingEvents, explainStreamerEventMode, getStreamerConfig } from "@/lib/overlay-state";
import { parseStreamerConfig, defaultStreamerEventLayout, defaultProfileLayout } from "@/components/overlay/layout";
import { defaultPauseLayout, defaultClipLayout } from "@/components/overlay/sceneLayouts";
import { defaultTwitchLayout } from "@/components/overlay/twitchTypes";
import ProfileOverlayButton from "@/components/ProfileOverlayButton";
import StreamerOverlaySettings from "./StreamerOverlaySettings";
import StudioAppCard from "./StudioAppCard";
import { SETTINGS_TABS, type SettingsTab } from "./settingsTabs";

export const metadata = { title: "OBS-Overlay – Old Masters Ally" };

/** Einstellungen des festen Streamer-Links: Szenen-Links (Spiel, Pause, Intro, Clip-Pause, Outro),
 *  zwei Layouts (mit/ohne laufendes Event), Pausentext, Clip-Szenen und Leicht-Modus. */
export default async function StreamerOverlaySettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/profile/overlay");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, twitchLogin: true, overlayLayoutJson: true },
  });
  if (!user) redirect("/login");

  if (!user.twitchLogin) {
    return (
      <div className="max-w-3xl mx-auto w-full p-4 sm:p-8">
        <h1 className="text-lg font-semibold text-white mb-4">OBS-Overlay</h1>
        <ProfileOverlayButton hasTwitch={false} />
        <div className="mt-4"><StudioAppCard /></div>
      </div>
    );
  }

  const token = await ensureUserOverlayToken(user.id);
  const config = parseStreamerConfig(user.overlayLayoutJson);

  // Status: was zeigt der Link genau jetzt — und für welche kommenden Events ist der User als
  // Streamer angemeldet (die erscheinen dann automatisch, ohne hier etwas tun zu müssen)?
  const [activeEventId, streamingEvents, presenceCount, eventReason, twitchConnected] = await Promise.all([
    getStreamerConfig(user.id).then(s => getStreamerActiveEventId(user.id, s?.control.eventChoice)),
    getStreamerUpcomingEvents(user.id),
    prisma.overlayPresence.count({ where: { userId: user.id } }),
    explainStreamerEventMode(user.id).catch(() => null),
    prisma.twitchBroadcaster.count({ where: { userId: user.id } }).then(n => n > 0),
  ]);
  const activeEvent = activeEventId
    ? await prisma.event.findUnique({ where: { id: activeEventId }, select: { id: true, title: true } })
    : null;

  return (
    <StreamerOverlaySettings
      overlayUrl={buildStreamerOverlayUrl(user.id, token)}
      initialLayouts={{
        event: config.event ?? defaultStreamerEventLayout(),
        profile: config.profile ?? defaultProfileLayout(),
        pause: config.pauseLayout ?? defaultPauseLayout(),
        clips: config.clipLayout ?? defaultClipLayout(),
        twitch: config.twitchLayout ?? defaultTwitchLayout(),
      }}
      initialPauseText={config.pauseText}
      initialLite={config.lite}
      initialTogetherHint={config.togetherHint}
      initialPauseBackground={config.pauseBackground}
      initialClips={config.clips}
      activeEvent={activeEvent}
      streamingEvents={streamingEvents}
      everConnected={presenceCount > 0}
      eventReason={activeEventId ? null : eventReason}
      initialSettingsTab={SETTINGS_TABS.includes(tab as SettingsTab) ? tab as SettingsTab : "look"}
      initialAlerts={config.alerts}
      initialFollowGoal={config.followGoal}
      twitchConnected={twitchConnected}
    />
  );
}
