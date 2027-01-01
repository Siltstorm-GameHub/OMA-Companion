"use client";
// OMA Blocks — Umschalter Monat / All-Time / Versus für die Ranglisten im Games-Hub

import { useState, type ReactNode } from "react";

type Key = "month" | "all" | "versus";

export default function BlocksRankingTabs({ monthLabel, month, allTime, versus }: { monthLabel: string; month: ReactNode; allTime: ReactNode; versus: ReactNode }) {
  const [active, setActive] = useState<Key>("month");
  const tabs: { key: Key; label: string }[] = [
    { key: "month", label: monthLabel },
    { key: "all", label: "All-Time" },
    { key: "versus", label: "Versus" },
  ];
  return (
    <section id="blocks-rangliste" aria-label="Rangliste" className="scroll-mt-24 space-y-4 rounded-card border border-line bg-surface p-3.5 shadow-card sm:p-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="font-display text-lg font-bold text-fg">Rangliste</h2>
        <div className="flex rounded-control bg-surface-2 p-1 text-xs font-semibold" role="group" aria-label="Rangliste wählen">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={active === t.key}
              onClick={() => setActive(t.key)}
              className={`min-h-9 rounded-control px-3 transition-colors ${active === t.key ? "bg-surface-3 text-fg" : "text-muted hover:text-fg"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div className={active === "month" ? "" : "hidden"}>{month}</div>
      <div className={active === "all" ? "" : "hidden"}>{allTime}</div>
      <div className={active === "versus" ? "" : "hidden"}>{versus}</div>
    </section>
  );
}
