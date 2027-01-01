import Link from "next/link";
import { ChevronRight, Monitor } from "@/components/icons";

/** Hinweis auf der OBS-Overlay-Seite: Desktop-App "OMA Hub Studio" mit dem Konto verbinden (/profile/overlay/studio). */
export default function StudioAppCard() {
  return (
    <Link
      href="/profile/overlay/studio"
      className="glass flex items-center gap-3 rounded-2xl p-4 transition-colors hover:border-teal-500/30"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-500/15 text-teal-300">
        <Monitor className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-gray-100">Mehr gestalten mit OMA Hub Studio</span>
        <span className="block text-xs text-gray-500">
          Stile, Farben, Kamera-Szene und Kamera-Rahmen, Alert-Texte: Im Programm für den PC stellst du dein Overlay bis ins Detail ein.
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-gray-500" />
    </Link>
  );
}
