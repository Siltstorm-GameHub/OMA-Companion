// Hinweis „Testversion“ — überall gleich, solange OMAgeddon noch gebaut wird.

import { FlaskConical } from "lucide-react";

export function BetaBadge({ className = "" }: { className?: string }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-coin/40 bg-coin-soft px-2.5 py-0.5 text-xs font-bold text-coin ${className}`}><FlaskConical size={13} aria-hidden /> Testversion</span>;
}
