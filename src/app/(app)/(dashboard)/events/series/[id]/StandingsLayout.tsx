"use client";
import { useState, type ReactNode } from "react";

export type StandingsTab = {
  key: string; label: ReactNode;
  /** Kompakter Inhalt in der linken Spalte */
  panel: ReactNode;
  /** Breiter Inhalt (Vollständige Tabelle): am PC unter beiden Spalten, am Handy direkt unter der kompakten Tabelle */
  wide?: ReactNode;
};

/**
 * Tabellenbereich der Reihenseite: links Reiter mit der kompakten Tabelle, rechts aside (Dein Stand, Events),
 * darunter über die ganze Breite die Vollständige Tabelle des offenen Reiters. Inaktive Reiter bleiben im DOM
 * (hidden), damit Sprunganker wie #all-time funktionieren.
 */
export default function StandingsLayout({ header, tabs, aside }: { header: ReactNode; tabs: StandingsTab[]; aside: ReactNode }) {
  const [active, setActive] = useState(tabs[0]?.key);
  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-start">
      <section id="tabelle" aria-label="Tabelle" className="lg:col-span-3 space-y-3 min-w-0 scroll-mt-36">
        {header}
        {tabs.length > 1 && (
          <div role="tablist" aria-label="Tabelle" className="flex gap-1.5 overflow-x-auto scrollbar-none">
            {tabs.map(t => (
              <button key={t.key} type="button" role="tab" aria-selected={active === t.key} id={`tab-${t.key}`} aria-controls={`panel-${t.key}`}
                onClick={() => setActive(t.key)}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active === t.key ? "border-primary bg-primary text-primary-ink" : "border-line-strong text-gray-300 hover:border-line-strong hover:bg-line"
                }`}>
                {t.label}
              </button>
            ))}
          </div>
        )}
        {tabs.map(t => (
          <div key={t.key} hidden={active !== t.key} id={`panel-${t.key}`}
            {...(tabs.length > 1 && { role: "tabpanel", "aria-labelledby": `tab-${t.key}` })}>
            {t.panel}
          </div>
        ))}
      </section>
      {tabs.map(t => t.wide && (
        <div key={t.key} hidden={active !== t.key} className="min-w-0 lg:order-last lg:col-span-5">{t.wide}</div>
      ))}
      <div className="lg:col-span-2 space-y-5 min-w-0">{aside}</div>
    </div>
  );
}
