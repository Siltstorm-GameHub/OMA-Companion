"use client";
// Umschalter zwischen den Ranglisten; die Listen selbst kommen fertig vom Server

import { useState, type ReactNode } from "react";

export function RankingTabs({ tabs, label = "Rangliste wählen" }: { label?: string; tabs: { id: string; label: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(tabs[0].id);
  return (
    <div className="space-y-3">
      <div className="flex gap-1 rounded-control border border-line bg-surface p-1" role="group" aria-label={label}>
        {tabs.map((t) => (
          <button key={t.id} type="button" aria-pressed={active === t.id} onClick={() => setActive(t.id)}
            className={`min-h-10 grow rounded-control px-3 text-sm font-semibold transition ${active === t.id ? "bg-primary-soft text-fg" : "text-muted hover:text-fg"}`}>
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t) => <div key={t.id} hidden={t.id !== active}>{t.content}</div>)}
    </div>
  );
}
