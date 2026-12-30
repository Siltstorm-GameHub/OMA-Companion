"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type PageTab = { href: string; label: string; /** offene Aufgaben */ count?: number };

/** Reiter für Admin-Seiten, die aus mehreren Unterseiten bestehen (Clips & Partner, OMAgeddon). */
export default function PageTabs({ label, tabs }: { label: string; tabs: PageTab[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="flex gap-1 overflow-x-auto whitespace-nowrap border-b border-line scrollbar-none">
      {tabs.map((t) => {
        const on = pathname === t.href;
        return (
          <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined}
            className={`-mb-px flex min-h-11 shrink-0 items-center gap-1.5 border-b-2 px-3 text-sm font-semibold transition-colors ${
              on ? "border-primary text-fg" : "border-transparent text-subtle hover:text-muted"
            }`}>
            {t.label}
            {!!t.count && <span className="rounded-full bg-warning-soft px-1.5 text-xs tabular-nums text-warning">{t.count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
