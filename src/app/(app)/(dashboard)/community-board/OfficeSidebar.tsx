"use client";
// ============================================
// Büro in kurz — rechte Spalte des Community-Boards (Desktop): die ersten Vorschläge, ein Klick öffnet das
// Verfassen-Feld nebenan. Das ganze Büro liegt unter /community-board/buero; am Handy ist das der Reiter "Büro".
// ============================================

import Link from "next/link";
import { ChevronRight, GraduationCap, Wand2 } from "@/components/icons";
import OfficeTipRow from "@/components/community/OfficeTipRow";
import { useOfficeTips } from "@/components/community/office-tips";
import type { ComposeRequest } from "./compose";

const SHOWN = 3;
const LINKS = [
  { href: "/community-board/buero", label: "Alle Werkzeuge im Büro", icon: Wand2 },
  { href: "/community-board/buero/helfen", label: "Anderen helfen", icon: GraduationCap },
];

export default function OfficeSidebar({ onCompose }: { onCompose: (req: ComposeRequest) => void }) {
  const { tips, dismiss } = useOfficeTips();
  const hidden = (tips?.length ?? 0) - SHOWN;
  return (
    <div className="space-y-3">
      <section className="rounded-card border border-line bg-surface p-4 shadow-card">
        <h2 className="text-sm font-extrabold text-fg">Vorschläge für dich</h2>
        {tips === null ? (
          <p className="mt-2 text-xs text-subtle">Lädt …</p>
        ) : tips.length === 0 ? (
          <p className="mt-2 text-xs text-muted">Gerade nichts offen. Teil einfach, was dir gefällt.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {tips.slice(0, SHOWN).map(t => <OfficeTipRow key={t.key} tip={t} compact onCompose={onCompose} onDismiss={dismiss} />)}
          </ul>
        )}
        {hidden > 0 && (
          <Link href="/community-board/buero" className="mt-3 inline-block text-xs font-semibold text-primary-fg hover:text-fg">{hidden} {hidden === 1 ? "weiterer" : "weitere"} im Büro</Link>
        )}
      </section>
      {LINKS.map(l => (
        <Link key={l.href} href={l.href}
          className="flex min-h-11 items-center justify-between rounded-card border border-line bg-surface px-4 text-sm font-semibold text-fg shadow-card transition-colors hover:border-line-strong">
          <span className="flex items-center gap-2"><l.icon className="size-4 text-subtle" aria-hidden /> {l.label}</span>
          <ChevronRight className="size-4 text-subtle" aria-hidden />
        </Link>
      ))}
    </div>
  );
}
