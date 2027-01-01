import { redirect } from "next/navigation";
import { auth } from "@/auth";
import ProfileOverlayButton from "@/components/ProfileOverlayButton";
import OverlayPage from "./OverlayPage";
import StudioAppCard from "./StudioAppCard";
import { parseOverlayTab } from "./settingsTabs";
import { loadWebSettings } from "./loadWebSettings";

export const metadata = { title: "OBS-Overlay – Old Masters Ally" };

/** Overlay-Seite: steuern, das einfache Overlay anpassen und in OBS einrichten. Alles Weitere gestaltet man in OMA Hub Studio. */
export default async function OverlaySettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/profile/overlay");

  const data = await loadWebSettings(session.user.id);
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

  return <OverlayPage {...data} initialTab={parseOverlayTab(tab) ?? (data.linkUsed || data.studioUsed ? "steuern" : "obs")} />;
}
