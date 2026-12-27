// Hinweis „Testversion“ — überall gleich, solange OMAgeddon noch gebaut wird.

import Link from "next/link";
import { FlaskConical } from "lucide-react";

export function BetaBadge({ className = "" }: { className?: string }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-coin/40 bg-coin-soft px-2.5 py-0.5 text-xs font-bold text-coin ${className}`}><FlaskConical size={13} aria-hidden /> Testversion</span>;
}

export function BetaNotice() {
  return (
    <section aria-label="Hinweis zur Testversion" className="flex gap-3 rounded-card border border-coin/40 bg-coin-soft p-4 text-left">
      <FlaskConical className="mt-0.5 size-5 shrink-0 text-coin" aria-hidden />
      <div className="text-sm">
        <h2 className="font-bold text-fg">OMAgeddon ist noch eine Testversion</h2>
        <p className="mt-1 text-muted">
          Du kannst schon spielen, aber es ist noch nicht fertig: Waffen, Gegner und Schwierigkeit können sich ändern. Rangliste und Freischaltungen setzen wir
          vielleicht noch einmal zurück. Münzen und Rang-Punkte gibt es dafür noch nicht.
        </p>
        <Link href="/funktionen/omageddon" className="mt-2 inline-block font-semibold text-primary-fg hover:underline">Sag uns, was dir auffällt</Link>
      </div>
    </section>
  );
}
