import type { Metadata } from "next";
import Link from "next/link";
import SoundtrackPlayer from "@/components/hub/SoundtrackPlayer";
import { ArrowLeft, Music } from "@/components/icons";

export const metadata: Metadata = { title: "Soundtrack | OMA Hub" };

/** OMA Hub → Soundtrack: alle Lieder der Community anhören, Download beim Original (Grund: lib/music/soundtrack.ts). */
export default function HubSoundtrackPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="space-y-1">
        <Link href="/hub/downloads" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-muted hover:text-fg">
          <ArrowLeft className="size-4" /> Downloads
        </Link>
        <div className="flex items-center gap-2 text-primary">
          <Music className="size-5" />
          <span className="text-xs font-semibold uppercase tracking-widest">OMA Soundtrack</span>
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-fg sm:text-3xl">So klingt die Community</h1>
        <p className="text-sm text-muted">Die Lieder aus unseren Events, Streams und Spielen. Hör rein, und was dir gefällt, lädst du dir kostenlos beim Original auf Pixabay.</p>
      </header>
      <SoundtrackPlayer />
      <p className="text-xs text-subtle">
        Bei uns sind die Lieder etwas gekürzt, auf Pixabay bekommst du sie in voller Länge. Dort gilt die{" "}
        <a href="https://pixabay.com/service/license-summary/" target="_blank" rel="noopener noreferrer" className="underline hover:text-fg">Lizenz von Pixabay</a>.
      </p>
    </div>
  );
}
