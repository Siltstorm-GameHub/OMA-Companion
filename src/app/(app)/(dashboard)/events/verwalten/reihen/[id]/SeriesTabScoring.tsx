"use client";
import SeriesTabStats from "./SeriesTabStats";
import SeriesTabRewards from "./SeriesTabRewards";
import SeriesTabLegacy from "./SeriesTabLegacy";
import type { SeriesDetail } from "./useSeriesDetail";

/** Reiter "Wertung": Statistiken und Sieger-Ermittlung, Dominion, Tabellenpunkte, feste Belohnungen und Saisonbonus.
 *  Zuletzt, eingeklappt: Altstand (Legacy, nur Mods). */
export default function SeriesTabScoring({ ctx }: { ctx: SeriesDetail }) {
  return (
    <>
      {ctx.lockedNotice}
      <SeriesTabStats ctx={ctx} />
      <SeriesTabRewards ctx={ctx} />
      {/* Selten gebraucht: Altstand aus der Zeit vor der App (nur Mods) */}
      {ctx.isModerator && (
        <details className="rounded-control border border-line bg-surface-2/50">
          <summary className="cursor-pointer select-none px-4 py-2.5 text-xs font-semibold text-subtle uppercase tracking-wider">
            Erweitert: Altstand (Legacy)
          </summary>
          <div className="p-3"><SeriesTabLegacy ctx={ctx} /></div>
        </details>
      )}
    </>
  );
}
