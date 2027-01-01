import Link from "next/link";
import { ChevronRight, Tv2 } from "@/components/icons";
import { STREAMER_OVERLAY_SETTINGS_PATH } from "@/components/overlay/types";

/** Einstieg zur Overlay-Seite (Steuern, Anpassen, In OBS einrichten) — der EINZIGE Ort dafür (Events verlinken bewusst nicht mehr selbst dorthin). Nur nutzbar, wenn im Profil
 *  ein Twitch-Konto hinterlegt ist (Grundvoraussetzung dafür, dass der Link je in einem Stream landet). */
export default function ProfileOverlayButton({ hasTwitch }: { hasTwitch: boolean }) {
  if (!hasTwitch) {
    return (
      <div className="glass rounded-2xl px-4 py-3 flex items-center gap-3">
        <Tv2 className="w-4 h-4 text-gray-600 shrink-0" />
        <p className="text-xs text-gray-500">
          Hinterlege dein Twitch-Konto oben, um dein OBS-Overlay einzurichten.
        </p>
      </div>
    );
  }

  return (
    <Link href={STREAMER_OVERLAY_SETTINGS_PATH} className="flex items-center gap-3 px-4 py-3 rounded-2xl border border-line text-gray-300 hover:text-primary-fg hover:border-primary/30 transition-all">
      <Tv2 className="w-4 h-4 text-primary shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm">Stream-Overlay</span>
        <span className="block text-xs text-gray-500">Steuern, anpassen und in OBS einrichten</span>
      </span>
      <ChevronRight className="w-4 h-4 text-gray-500 shrink-0" />
    </Link>
  );
}
