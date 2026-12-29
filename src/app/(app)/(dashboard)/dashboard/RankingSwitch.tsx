"use client";

import { useState, type ReactNode } from "react";
import { SectionHeader } from "@/components/ui/SectionHeader";

type View = "month" | "total";

/**
 * Rangliste auf der Übersicht: Umschalter Monat / All-Time. Beide Ansichten kommen fertig vom Server (HomeModules →
 * RankingModule), hier wird nur umgeblendet. Startet bewusst immer mit dem Monat und merkt sich die Wahl nicht.
 */
export default function RankingSwitch({ monthLabel, month, total, footer }: {
  /** "Dezember" */
  monthLabel: string;
  month: ReactNode;
  total: ReactNode;
  /** Steht unter beiden Ansichten (Wanderpokale) */
  footer: ReactNode;
}) {
  const [view, setView] = useState<View>("month");
  const tabs: { key: View; label: string }[] = [{ key: "month", label: monthLabel }, { key: "total", label: "All-Time" }];
  return (
    <section aria-label="Rangliste">
      <SectionHeader title="Rangliste" href={view === "total" ? "/leaderboard?zeitraum=gesamt" : "/leaderboard"}
        extra={
          <div role="group" aria-label="Zeitraum" className="flex rounded-full border border-line bg-surface p-0.5">
            {tabs.map(t => (
              <button key={t.key} type="button" aria-pressed={view === t.key} onClick={() => setView(t.key)}
                className={`min-h-8 rounded-full px-3 text-xs font-semibold transition-colors ${view === t.key ? "bg-primary-soft text-primary-fg" : "text-muted hover:text-fg"}`}>
                {t.label}
              </button>
            ))}
          </div>
        } />
      <div className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
        <div hidden={view !== "month"}>{month}</div>
        <div hidden={view !== "total"}>{total}</div>
        <div className="border-t border-line p-3">{footer}</div>
      </div>
    </section>
  );
}
