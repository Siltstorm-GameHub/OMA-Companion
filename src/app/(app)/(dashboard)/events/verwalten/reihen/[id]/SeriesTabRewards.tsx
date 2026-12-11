"use client";
import PlaceMedal from "@/components/PlaceMedal";
import { BarChart2 } from "@/components/icons";
import RewardRulesPanel from "@/components/RewardRulesPanel";
import RecalculateSeriesButton from "./RecalculateSeriesButton";
import { NumberInput } from "@/components/ui/NumberInput";
import { inputCls, numCls, Section, Field } from "./series-shared";
import type { SeriesDetail } from "./useSeriesDetail";

/** Reiter "Belohnungen": feste Belohnungen (lib/reward-rules.ts), Special-Werte nach Rolle, Tabellenpunkte. */
export default function SeriesTabRewards({ ctx }: { ctx: SeriesDetail }) {
  const { series, isArchived, statParticipationPts, setStatParticipationPts, statSpectatorPts, setStatSpectatorPts, eventPlacementCoins, eventPlacementPoints, updateEventPlacementPoints, lockedNotice } = ctx;
  return (
    <>
          {lockedNotice}
          <fieldset disabled={isArchived} className="space-y-4 min-w-0 border-0 p-0 m-0">
          <RewardRulesPanel
            category={ctx.category} teamBound={!!ctx.squadId} hasWinner={ctx.isTournamentSeries}
            spectatorMode={ctx.termTemplate.spectatorMode} isSeries
            canEditPolls={ctx.isModerator} canEditPodium={ctx.isAdmin}
            special={ctx.specialRewards} onSpecialChange={ctx.setSpecialRewards}
            seasonBonus={ctx.seasonBonus} onSeasonBonusChange={ctx.setSeasonBonus} />

          {/* Auszahlungsübersicht je Termin (aus dem Abschluss, nach den festen Regeln) */}
          {ctx.payouts.length > 0 && (
            <Section title="Auszahlungen je Termin">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="text-subtle text-left">
                    <tr><th className="py-1 pr-2 font-medium">Termin</th><th className="py-1 px-2 font-medium text-right">User</th><th className="py-1 px-2 font-medium text-right">Münzen</th><th className="py-1 pl-2 font-medium text-right">Rang-Punkte</th></tr>
                  </thead>
                  <tbody>
                    {[...ctx.payouts].sort((a, b) => a.startAt.localeCompare(b.startAt)).map(p => (
                      <tr key={p.id} className="border-t border-line">
                        <td className="py-1 pr-2 text-fg/90">{new Date(p.startAt).toLocaleDateString("de-DE")} · {p.title}</td>
                        <td className="py-1 px-2 text-right tabular-nums">{p.users}</td>
                        <td className="py-1 px-2 text-right tabular-nums text-amber-300">{p.coins.toLocaleString("de-DE")}</td>
                        <td className="py-1 pl-2 text-right tabular-nums">{p.rankPoints}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-subtle">Summe der beim Abschluss gebuchten Belohnungen. Ältere Termine zeigen die Werte nach der Neuberechnung.</p>
            </Section>
          )}

          {/* Tabellenpunkte pro Teilnahme (nur Reihentabelle) */}
          <Section title="Tabellenpunkte pro Teilnahme">
            <div className="grid grid-cols-2 gap-3">
              <Field label={<><BarChart2 className="w-3 h-3" /> Punkte pro Teilnahme</>}>
                <NumberInput min={0} value={statParticipationPts}
                  onChange={e => setStatParticipationPts(Number(e.target.value))}
                  className={inputCls} />
              </Field>
              <Field label="Punkte pro Zuschauer-Teilnahme">
                <NumberInput min={0} value={statSpectatorPts}
                  onChange={e => setStatSpectatorPts(Number(e.target.value))}
                  className={inputCls} />
              </Field>
            </div>
            <p className="text-xs text-subtle">
              Zählen nur in der Reihentabelle. Münzen und Rang-Punkte sind fest (siehe oben) und werden nicht auf die Rangliste übertragen.
            </p>
          </Section>

          {/* Platzierungs-Bonus je Event */}
          <Section title="Platzierungspunkte je Termin">
            <p className="text-xs text-subtle">
              Tabellenpunkte für die Platzierung im jeweiligen Termin (nur Reihentabelle)
            </p>
            <div className="space-y-1.5">
              {eventPlacementCoins.map(r => (
                <div key={r.place} className="flex items-center gap-2">
                  <span className="text-sm text-fg/90 flex items-center gap-1.5 w-24 shrink-0">
                    <PlaceMedal place={r.place} /> {r.place}. Platz
                  </span>
                  <NumberInput min={0} value={eventPlacementPoints.find(p => p.place === r.place)?.points ?? 0}
                    onChange={e => updateEventPlacementPoints(r.place, Number(e.target.value))}
                    className={numCls} />
                </div>
              ))}
            </div>
            <p className="text-xs text-subtle">
              Wird direkt bei Abschluss des jeweiligen Events anhand seiner Finalen Platzierung vergeben (bei
              Gleichstand bekommen alle Gleichplatzierten die Punkte dieses Platzes), unabhängig von der
              Endplatzierung der gesamten Reihe. Die Platzierung ergibt sich aus dem Sieger-Stat des Events.
              Die Tabellenpunkte erscheinen in der Reihentabelle als Spalte „Platzierungspunkte“.
            </p>
          </Section>

          {/* Geänderte Einstellungen auf bereits beendete Events anwenden */}
          {!isArchived && series.status !== "finished" && series.status !== "closed" && (
            <Section title="Bereits abgeschlossene Events">
              <p className="text-xs text-subtle">
                Änderungen an Punkten und Statistiken gelten zunächst nur für noch nicht abgeschlossene Events — jedes
                beendete Event behält die Einstellungen von seinem Abschluss. Hiermit werden alle beendeten Events der
                Reihe mit den aktuell gespeicherten Einstellungen neu berechnet (einzeln geht es über „Ergebnisse“ am Event).
              </p>
              <RecalculateSeriesButton
                seriesId={series.id}
                finishedCount={(series.events as { status: string }[]).filter(e => e.status === "finished").length}
              />
            </Section>
          )}
          </fieldset>
          </>
  );
}
