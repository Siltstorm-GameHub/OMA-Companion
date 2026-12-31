"use client";
import ScheduleEditor from "@/components/ScheduleEditor";
import FormatPicker from "@/components/FormatPicker";
import GenrePlanEditor from "@/components/GenrePlanEditor";
import { previewTerms } from "@/lib/series-schedule";
import type { EventWizard } from "../useEventWizard";

// ── Step 2 (Series): Ablaufart und Termine ────────────────────────────────────
// Eventreihe (feste Termine) oder Challenge-Reihe (lückenlose Runden) — siehe lib/series-schedule.ts.
// Beim Anlegen entsteht der erste Termin, die weiteren legt die Terminplanung im Vorlauf an.
export default function StepSchedule({ w }: { w: EventWizard }) {
  const { eventType, variousGames, seriesFormat, setSeriesFormat, schedule, setSchedule, createFirstEvent, setCreateFirstEvent, seasonPrefill } = w;
  // Spielwahl je Termin: Genres (und Wanderpokal) der ersten Termine schon hier festlegen
  const withGenrePlan = variousGames && w.gameVoteEnabled && !w.isCommunity;
  const planTerms = withGenrePlan ? previewTerms(schedule, 12).map(t => ({ startAt: t.startAt.toISOString() })) : [];
  return (
    <div className="space-y-5">
      <ScheduleEditor value={schedule} onChange={setSchedule} canAutoComplete={!w.isCommunity} />

      {withGenrePlan && (
        <div className="rounded-control border border-line bg-surface-2 p-3 space-y-2">
          <h2 className="text-base font-semibold text-fg">Spielwahl: Genres je Termin</h2>
          <GenrePlanEditor terms={planTerms} value={w.genrePlan} onChange={w.setGenrePlan} seriesGenre={w.fixedGenre} />
          <p className="text-xs text-subtle">Weitere Termine planst du später in der Reihen-Verwaltung (Reiter „Allgemein“ → Spielwahl).</p>
        </div>
      )}

      {!schedule.rhythm && (
        <label className="flex items-start gap-2 text-sm text-fg/90 cursor-pointer select-none">
          <input type="checkbox" checked={createFirstEvent} onChange={e => setCreateFirstEvent(e.target.checked)} className="rounded mt-0.5" />
          <span>
            Ersten Termin gleich anlegen
            <span className="block text-xs text-subtle">Sonst entsteht nur die Reihe — Termine legst du danach einzeln an.</span>
          </span>
        </label>
      )}

      {seasonPrefill && (
        <p className="text-xs text-subtle">
          Regel und Einstellungen stammen aus „{seasonPrefill.oldSeriesName}“. Der erste Termin ist der nächste reguläre Platz{seasonPrefill.prepare ? " nach dem letzten Termin der laufenden Saison" : ""} — passe ihn bei Bedarf an.
          {seasonPrefill.prepare && " Endet die laufende Saison später, beginnt die neue mit dem ersten regulären Platz nach ihrem Abschluss."}
          Die Ablaufart lässt sich nur hier, beim Start einer neuen Saison, wechseln.
        </p>
      )}

      {eventType === "tournament" && !variousGames && (
        <div>
          <h2 className="text-base font-semibold text-fg mb-1">Format</h2>
          <p className="text-xs text-subtle mb-3">Standard-Format für alle Termine dieser Reihe</p>
          <FormatPicker value={seriesFormat} onChange={setSeriesFormat}
            homeAway={{ checked: seriesFormat === "liga", onChange: on => setSeriesFormat(on ? "liga" : "round_robin") }} />
          {schedule.mode === "runden" && (
            <p className="text-xs text-subtle mt-2">
              Challenge-Reihe: Jede Runde hat genau ein Match. Teilnehmer tragen ihre Werte selbst ein — eine neue Meldung ersetzt die vorige.
              Bei „Skill-Index-Modus“ und „Durchschnittswerte“ startet das Match automatisch mit der Runde.
            </p>
          )}
        </div>
      )}
      {eventType === "tournament" && variousGames && (
        <div className="rounded-control px-4 py-3 border border-warning/30 bg-amber-500/5">
          <p className="text-xs text-amber-400">⚠️ Format wird pro Termin einzeln festgelegt, da verschiedene Spiele ausgewählt sind.</p>
        </div>
      )}
    </div>
  );
}
