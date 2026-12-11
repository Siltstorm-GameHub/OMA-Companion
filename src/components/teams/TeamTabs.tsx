"use client";
import { useEffect, useState, type ReactNode } from "react";

export type TeamTab = { key: string; label: string; count?: number; panel: ReactNode };

/**
 * Reiter der Teamseite. Der aktive Reiter steht im Hash (#roster, #verwaltung …), damit Links wie
 * „Beitrittsanfrage wartet“ direkt den passenden Reiter öffnen und Neuladen den Reiter behält.
 * Panels rendert der Server; inaktive bleiben im DOM (hidden).
 */
export default function TeamTabs({ tabs }: { tabs: TeamTab[] }) {
  const [active, setActive] = useState(tabs[0]?.key);

  const keys = tabs.map(t => t.key).join(",");
  useEffect(() => {
    const sync = () => {
      const key = window.location.hash.slice(1);
      if (keys.split(",").includes(key)) setActive(key);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [keys]);

  function select(key: string) {
    setActive(key);
    // Hash setzen, ohne zu springen
    history.replaceState(null, "", key === tabs[0]?.key ? window.location.pathname + window.location.search : `#${key}`);
  }

  // Nur ein Reiter (z. B. Mitglieder ohne Verwaltung): keine Reiterleiste
  if (tabs.length === 1) return <div className="space-y-6">{tabs[0].panel}</div>;

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Teamseite" className="flex gap-1 overflow-x-auto scrollbar-none border-b border-line">
        {tabs.map(t => (
          <button key={t.key} type="button" role="tab" aria-selected={active === t.key} id={`tab-${t.key}`} aria-controls={`panel-${t.key}`}
            onClick={() => select(t.key)}
            className={`-mb-px flex min-h-11 shrink-0 items-center gap-1.5 border-b-2 px-3 text-sm font-semibold transition-colors ${
              active === t.key ? "border-primary text-fg" : "border-transparent text-muted hover:text-fg"}`}>
            {t.label}
            {t.count !== undefined && t.count > 0 && (
              <span className={`rounded-full px-1.5 text-xs tabular-nums ${active === t.key ? "bg-primary text-primary-ink" : "bg-line text-muted"}`}>{t.count}</span>
            )}
          </button>
        ))}
      </div>
      {tabs.map(t => (
        <div key={t.key} role="tabpanel" id={`panel-${t.key}`} aria-labelledby={`tab-${t.key}`} hidden={active !== t.key} className="space-y-6">
          {t.panel}
        </div>
      ))}
    </div>
  );
}
