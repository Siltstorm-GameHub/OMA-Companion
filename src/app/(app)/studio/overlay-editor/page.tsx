import { headers } from "next/headers";
import { getStudioUser } from "@/lib/studio/auth";
import StreamerOverlaySettings from "@/app/(app)/(dashboard)/profile/overlay/StreamerOverlaySettings";
import { SETTINGS_TABS, type SettingsTab } from "@/app/(app)/(dashboard)/profile/overlay/settingsTabs";
import { loadOverlaySettings } from "@/app/(app)/(dashboard)/profile/overlay/loadSettings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Overlay gestalten – OMA Hub Studio", robots: { index: false } };

/**
 * Overlay-Editor zum Einbetten in die Desktop-App "OMA Hub Studio" (Stream → Einrichten): dieselben
 * Einstellungen wie /profile/overlay, aber ohne Webseiten-Navigation, OBS-Anleitung und Assistent.
 * Angemeldet wird nur über den Geräte-Schlüssel, den die App an Anfragen an diese Webseite hängt.
 */
export default async function StudioOverlayEditorPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const user = await getStudioUser(await headers());
  if (!user) return <Notice title="Nicht verbunden" text="Verbinde die App unter Einstellungen → Community mit deinem oma-app.de-Konto." />;

  const data = await loadOverlaySettings(user.id);
  if (!data) return <Notice title="Nicht verbunden" text="Das verbundene Konto wurde nicht gefunden. Verbinde die App neu." />;
  if (data === "no-twitch") {
    return <Notice title="Twitch-Konto fehlt" text="Das Streamer-Overlay braucht ein Twitch-Konto in deinem Profil auf oma-app.de. Danach kannst du es hier gestalten." />;
  }

  return (
    <StreamerOverlaySettings
      {...data}
      embedded
      initialSettingsTab={SETTINGS_TABS.includes(tab as SettingsTab) ? tab as SettingsTab : undefined}
    />
  );
}

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <div className="max-w-xl mx-auto w-full p-8">
      <h1 className="text-base font-semibold text-white mb-2">{title}</h1>
      <p className="text-sm text-gray-400">{text}</p>
    </div>
  );
}
