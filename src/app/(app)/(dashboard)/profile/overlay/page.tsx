import { redirect } from "next/navigation";
import { auth } from "@/auth";
import ProfileOverlayButton from "@/components/ProfileOverlayButton";
import StreamerOverlaySettings from "./StreamerOverlaySettings";
import StudioAppCard from "./StudioAppCard";
import { SETTINGS_TABS, type SettingsTab } from "./settingsTabs";
import { loadOverlaySettings } from "./loadSettings";

export const metadata = { title: "OBS-Overlay – Old Masters Ally" };

/** Einstellungen des festen Streamer-Links: Szenen-Links (Spiel, Pause, Intro, Clip-Pause, Outro),
 *  zwei Layouts (mit/ohne laufendes Event), Pausentext, Clip-Szenen und Leicht-Modus. */
export default async function StreamerOverlaySettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/profile/overlay");

  const data = await loadOverlaySettings(session.user.id);
  if (!data) redirect("/login");

  if (data === "no-twitch") {
    return (
      <div className="max-w-3xl mx-auto w-full p-4 sm:p-8">
        <h1 className="text-lg font-semibold text-white mb-4">OBS-Overlay</h1>
        <ProfileOverlayButton hasTwitch={false} />
        <div className="mt-4"><StudioAppCard /></div>
      </div>
    );
  }

  return (
    <StreamerOverlaySettings
      {...data}
      initialSettingsTab={SETTINGS_TABS.includes(tab as SettingsTab) ? tab as SettingsTab : undefined}
    />
  );
}
