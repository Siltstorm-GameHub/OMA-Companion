"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin/clips", label: "App-Clips" },
  { href: "/admin/clips/abstimmungen", label: "Abstimmungen" },
  { href: "/admin/clips/overlay", label: "Overlay-Clips" },
  { href: "/admin/clips/partner", label: "Partner" },
];

export default function ClipTabs({ pending }: { pending: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Clips & Partner" className="flex gap-1 overflow-x-auto whitespace-nowrap border-b border-line scrollbar-none">
      {TABS.map((t) => {
        const on = pathname === t.href;
        return (
          <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined}
            className={`-mb-px flex min-h-11 shrink-0 items-center gap-1.5 border-b-2 px-3 text-sm font-semibold transition-colors ${
              on ? "border-primary text-fg" : "border-transparent text-subtle hover:text-muted"
            }`}>
            {t.label}
            {t.href === "/admin/clips" && pending > 0 && <span className="rounded-full bg-warning-soft px-1.5 text-xs tabular-nums text-warning">{pending}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
