// Hinweis „Testversion“ — überall gleich, solange OMAgeddon noch gebaut wird.

import Link from "next/link";
import { FlaskConical } from "lucide-react";

export function BetaBadge({ className = "" }: { className?: string }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-coin/40 bg-coin-soft px-2.5 py-0.5 text-xs font-bold text-coin ${className}`}><FlaskConical size={13} aria-hidden /> Testversion</span>;
}

export function BetaNotice() {
  return (
    <section aria-label="Hinweis zur Testversion" className="flex items-center gap-3 rounded-card border border-coin/40 bg-coin-soft px-4 py-3 text-left">
      <FlaskConical className="size-5 shrink-0 text-coin" aria-hidden />
      <div className="flex grow flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        <h2 className="font-bold text-fg">OMAgeddon ist noch eine Testversion</h2>
        <Link href="/funktionen/omageddon" className="font-semibold text-primary-fg hover:underline">Sag uns, was dir auffällt</Link>
      </div>
    </section>
  );
}
