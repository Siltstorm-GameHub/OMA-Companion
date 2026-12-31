"use client";
import StatFieldEditor from "@/components/StatFieldEditor";
import ScoreFactorEditor from "@/components/admin/ScoreFactorEditor";
import { SCORE_FACTOR_FORMAT } from "@/lib/score-factor";
import StatPointsTable from "@/components/StatPointsTable";
import AvgDirectionToggle from "@/components/AvgDirectionToggle";
import CommunityGoalEditor from "@/components/CommunityGoalEditor";
import { RESULT_SCORE_FIELD, isResultGoalFormat, supportsCommunityGoal } from "@/lib/community-goal";
import { inputCls, inputStyle } from "../shared";
import AutoCompleteField from "@/components/events/AutoCompleteField";
import ReportGraceField from "@/components/events/ReportGraceField";
import FormatPicker from "@/components/FormatPicker";
import type { EventWizard } from "../useEventWizard";
import { NumberInput } from "@/components/ui/NumberInput";

// ── Step 2 (Event): Turnier ───────────────────────────────────────────────────
export default function StepTournament({ w }: { w: EventWizard }) {
  const { format, setFormat, statFields, setStatFields, statPointsByField, setStatPointsByField, avgDirection, setAvgDirection, communityGoal, setCommunityGoal, selectedSeries, seriesFixedFormat, formatObj, hasStat, playHomeAway, setPlayHomeAway, checkInEnabled, setCheckInEnabled } = w;
  return (
    <div className="space-y-6">
      {seriesFixedFormat ? (
      <div>
        <h2 className="text-base font-semibold text-fg mb-1">Format</h2>
        <p className="text-sm text-amber-300">{formatObj?.label ?? seriesFixedFormat}</p>
        <p className="text-xs text-subtle mt-1">
          Festgelegt durch die Eventreihe „{selectedSeries?.name}“ — alle Turniere dieser Reihe nutzen dieses Format.
        </p>
      </div>
      ) : (
      <div>
        <h2 className="text-base font-semibold text-fg mb-1">Format</h2>
        <p className="text-xs text-subtle mb-3">
          Ein gemeinsames Community-Ziel (z. B. „1.000 Tore zusammen“) gibt es bei Formaten mit „🎯 Ziel möglich“. Ganz ohne
          Sieger geht es auch: wähle in Schritt 1 „Freies Spiel“.
        </p>
        <FormatPicker value={format} onChange={setFormat} />
      </div>
      )}

      {w.isChallengeEvent && (
        <div className="rounded-control p-4 border border-primary/20 bg-primary/5 space-y-3">
          <p className="text-sm text-fg"><span className="font-semibold">Challenge:</span> Jeder spielt im Zeitraum, wann er will, und meldet sein Ergebnis selbst.</p>
          <ReportGraceField value={w.reportGraceHours} onChange={w.setReportGraceHours} endAt={w.endDate} />
          {!w.isCommunity && <AutoCompleteField value={w.autoComplete} onChange={w.setAutoComplete} />}
        </div>
      )}

      {hasStat && !seriesFixedFormat && (
        <div className="rounded-control p-4 border border-warning/30 bg-amber-500/5">
          <p className="text-sm font-medium text-amber-300 mb-3">Stat-Felder</p>
          <StatFieldEditor fields={statFields} onChange={setStatFields} isAvg={format === "avg_stats"} />
          {format === "avg_stats" && (
            <div className="mt-3">
              <AvgDirectionToggle value={avgDirection} onChange={setAvgDirection} />
            </div>
          )}
          {/* Durchschnittswerte: es zählt der Ø der eingetragenen Werte, Punkte je Einheit gibt es nicht */}
          {statFields.length > 0 && format !== "avg_stats" && (
            <div className="mt-4 space-y-2">
              <p className="text-sm font-medium text-amber-300">Punkte pro Statistik</p>
              <p className="text-xs text-subtle">
                Wie viele Punkte gibt jede Einheit einer Statistik? Lässt sich später im Reiter „Spielplan“ des Events ändern.
              </p>
              <StatPointsTable
                fields={statFields}
                values={statPointsByField}
                onChange={(f, v) => setStatPointsByField(prev => ({ ...prev, [f]: v }))}
              />
            </div>
          )}
          {/* Punkte je Match: Teilnahme und Match Win (Runden einer Punktewertung bzw. Durchschnittswerte) */}
          <div className="mt-4 pt-4 border-t border-line space-y-2">
            <p className="text-sm font-medium text-amber-300">Punkte pro Match</p>
            <div className="flex items-center gap-2">
              <span className="text-sm text-fg/90 flex-1">Je gespieltem Match (Teilnahme)</span>
              <div className="w-24 shrink-0">
                <NumberInput step="0.1" min={0} value={w.matchParticipationPts}
                  onChange={e => w.setMatchParticipationPts(Math.max(0, Number(e.target.value) || 0))}
                  className={`${inputCls} text-center`} style={inputStyle} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-fg/90 flex-1">⚔️ Je Match Win</span>
              <div className="w-24 shrink-0">
                <NumberInput step="0.1" min={0} value={w.matchWinPts}
                  onChange={e => w.setMatchWinPts(Math.max(0, Number(e.target.value) || 0))}
                  className={`${inputCls} text-center`} style={inputStyle} />
              </div>
            </div>
            <p className="text-xs text-subtle">
              Ein Event besteht aus Runden (Matches). Pro Runde markierst du in der Turnierverwaltung, wer sie gewonnen hat
              (Match Win). Jeder eingetragene Spieler bekommt die Teilnahme-Punkte, die Sieger zusätzlich die Punkte für den
              Match Win. Beispiel: 1 für die Teilnahme und 2 für den Sieg ergibt 3 Punkte für den Sieger. Zählt für die
              Eventpunkte, 0 = aus. Später änderbar im Reiter „Spielplan“.
            </p>
          </div>
          {format === SCORE_FACTOR_FORMAT && (
            <div className="mt-4 pt-4 border-t border-line">
              <ScoreFactorEditor value={w.scoreFactors} onChange={w.setScoreFactors} statFields={statFields}
                hint={selectedSeries ? "Ohne eigene Regeln gelten die der Reihe, falls sie welche hat." : undefined}
                warning={statFields.some(f => statPointsByField[f]) ? null : "Noch gibt keine Statistik Punkte. Trage oben Punkte pro Statistik ein, z. B. 1."} />
            </div>
          )}
          {supportsCommunityGoal(format) && (
            <div className="mt-4 pt-4 border-t border-line">
              <CommunityGoalEditor value={communityGoal} onChange={setCommunityGoal} statFields={statFields} inSeries={!!selectedSeries}
                rewardLimit={w.rewardLimits?.goalRewardCoins ?? null} seriesPointsLimit={w.rewardLimits?.goalSeriesPoints ?? null} hasEnd={!!w.endAt} />
            </div>
          )}
        </div>
      )}

      {/* Liga, K.O. & Co.: Community-Ziel auf die Tore laut Spielergebnis (lib/community-goal.ts) */}
      {!hasStat && !seriesFixedFormat && isResultGoalFormat(format) && (
        <div className="rounded-control p-4 border border-primary/20 bg-primary/5">
          <CommunityGoalEditor value={communityGoal} onChange={setCommunityGoal} statFields={[RESULT_SCORE_FIELD]} inSeries={!!selectedSeries}
            rewardLimit={w.rewardLimits?.goalRewardCoins ?? null} seriesPointsLimit={w.rewardLimits?.goalSeriesPoints ?? null} hasEnd={!!w.endAt} />
        </div>
      )}

      {(seriesFixedFormat ?? format) === "group_knockout" && (
        <p className="text-xs text-subtle">
          Gruppenanzahl und Weiterkommende pro Gruppe legst du nach dem Erstellen im Reiter „Spielplan“ des
          Events fest — dort werden die angemeldeten Spieler auch ausgelost.
        </p>
      )}

      {!seriesFixedFormat && format === "round_robin" && (
        <div className="rounded-control p-4 border border-warning/30 bg-amber-500/5 space-y-3">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input type="checkbox" checked={playHomeAway} onChange={e => setPlayHomeAway(e.target.checked)} className="rounded shrink-0" />
            <span className="text-sm text-fg">Hin- und Rückrunde spielen</span>
          </label>
          {/* Münzen pro Match gibt es seit den festen Belohnungsregeln nicht mehr (lib/reward-rules.ts) */}
        </div>
      )}

      {/* Check-in vor Turnierstart — nur Eingecheckte werden ausgelost */}
      <div className="rounded-control p-4 border border-primary/20 bg-primary/5 space-y-2">
        <label className="flex items-start gap-3 cursor-pointer select-none">
          <input type="checkbox" checked={checkInEnabled} onChange={e => setCheckInEnabled(e.target.checked)} className="w-4 h-4 mt-0.5 rounded shrink-0" />
          <div>
            <p className="text-sm text-fg">Check-in vor Turnierstart</p>
            <p className="text-xs text-subtle mt-0.5">
              Angemeldete Spieler bestätigen ab 30 Minuten vor dem Start ihre Teilnahme („Bin bereit“). Ausgelost
              werden dann nur Eingecheckte — wer nicht erscheint, landet nicht im Turnierbaum.
            </p>
          </div>
        </label>
      </div>
    </div>
  );
}
