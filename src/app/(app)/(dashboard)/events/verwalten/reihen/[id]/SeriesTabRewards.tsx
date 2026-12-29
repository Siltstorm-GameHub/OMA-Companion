"use client";
import PlaceMedal from "@/components/PlaceMedal";
import { BarChart2 } from "@/components/icons";
import RewardRulesPanel from "@/components/RewardRulesPanel";
import RecalculateSeriesButton from "./RecalculateSeriesButton";
import { NumberInput } from "@/components/ui/NumberInput";
import { inputCls, numCls, Section, Field, Collapsible } from "./series-shared";
import type { SeriesDetail } from "./useSeriesDetail";
import type { SettingsTabKey } from "./series-shared";
import { eventVoteReward } from "@/lib/poll-vote-reward";

type TpSource = { label: string; value: string; note?: string; tab?: SettingsTabKey; tabLabel?: string };

/** Alle Quellen für Tabellenpunkte auf einen Blick — eingestellt wird jeweils am verlinkten Ort. */
function TablePointsOverview({ ctx }: { ctx: SeriesDetail }) {
  const { statRows, statParticipationPts, statSpectatorPts, eventPlacementPoints, polls, dominionEnabled, dominionThreshold,
    dominionSeriesPoints, statMatchParticipationPts, tableScoring, initialStatCfg, winnerStatField, setActiveSettingsTab } = ctx;
  const rows = statRows.filter(r => r.field.trim());
  const sources: TpSource[] = [];
  if (statParticipationPts > 0) sources.push({ label: "Teilnahme", value: `+${statParticipationPts}`, tab: "scoring" });
  if (statSpectatorPts > 0) sources.push({ label: "Zuschauen", value: `+${statSpectatorPts}`, tab: "scoring" });
  const placed = [...eventPlacementPoints].filter(p => p.points > 0).sort((a, b) => a.place - b.place);
  if (placed.length) sources.push({ label: "Platz im Termin", value: placed.map(p => `${p.place}. +${p.points}`).join(" · "), tab: "scoring" });
  for (const r of rows) {
    if (!r.pointsPer) continue;
    const label = r.isWinnerStat ? `Event-Sieg (auf „${r.field}“)` : r.isMatchWinStat ? `Match Win (auf „${r.field}“)` : `je ${r.field}`;
    sources.push({ label, value: `+${r.pointsPer}`, note: r.latest ? "neuester Wert statt Summe" : undefined, tab: "scoring" });
  }
  if (tableScoring && statMatchParticipationPts) sources.push({ label: "je gespieltes Match", value: `+${statMatchParticipationPts}`, tab: "scoring" });
  const mvp = (initialStatCfg as { mvpStatField?: string }).mvpStatField;
  const mvpRow = mvp ? rows.find(r => r.field === mvp) : undefined;
  if (mvpRow && mvpRow.pointsPer) sources.push({ label: `MVP (auf „${mvp}“)`, value: `+${mvpRow.pointsPer}`, note: "wird beim Abschluss gewählt" });
  const votePts = eventVoteReward(polls).participationSeriesPoints;
  if (votePts > 0) sources.push({ label: "Abstimmen", value: `+${votePts}`, note: "einmal pro Termin", tab: "extras", tabLabel: "Umfragen" });
  for (const p of polls) {
    if (p.winnerRankPoints > 0) sources.push({ label: `Umfragesieg „${p.label || "Umfrage"}“`, value: `+${p.winnerRankPoints}`, tab: "extras", tabLabel: "Umfragen" });
  }
  if (dominionEnabled && dominionSeriesPoints > 0) {
    sources.push({ label: "Dominion Bonus", value: `+${dominionSeriesPoints}`, note: `${dominionThreshold}× in Folge`, tab: "scoring" });
  }
  return (
    <div className="space-y-2">
      <p className="text-xs text-subtle">
        Alles, was in die Gesamttabelle der Reihe zählt. Münzen und Rang-Punkte gibt es getrennt davon je Termin.
        {winnerStatField && <> Den Platz im Termin entscheidet „{winnerStatField === "Turnierpunkte" ? (tableScoring ? "Summe der Stat-Punkte" : "Summe der Eventpunkte") : winnerStatField}“.</>}
      </p>
      {sources.length === 0 ? (
        <p className="text-sm text-muted">Noch keine Tabellenpunkte eingestellt.</p>
      ) : (
        <ul className="divide-y divide-line rounded-control border border-line bg-surface-2">
          {sources.map((src, i) => (
            <li key={i} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="text-fg">{src.label}</span>
                {src.note && <span className="ml-1.5 text-xs text-subtle">· {src.note}</span>}
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="font-semibold tabular-nums text-primary-fg">{src.value}</span>
                {src.tab && src.tab !== "scoring" && (
                  <button type="button" onClick={() => setActiveSettingsTab(src.tab!)}
                    className="text-xs text-primary hover:text-primary-fg">
                    {src.tabLabel} →
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Teil des Reiters "Wertung" (SeriesTabScoring): Tabellenpunkte, feste Belohnungen (lib/reward-rules.ts) mit
 *  Special-Werten nach Rolle. Reine Übersichten und das Nachrechnen sind eingeklappt. */
export default function SeriesTabRewards({ ctx }: { ctx: SeriesDetail }) {
  const { series, isArchived, statParticipationPts, setStatParticipationPts, statSpectatorPts, setStatSpectatorPts, eventPlacementPoints, updateEventPlacementPoints } = ctx;
  const finishedCount = (series.events as { status: string }[]).filter(e => e.status === "finished").length;
  return (
          <fieldset disabled={isArchived} className="space-y-4 min-w-0 border-0 p-0 m-0">
          {/* Tabellenpunkte (nur Reihentabelle) */}
          <Section title="Tabellenpunkte">
            <div className="grid grid-cols-2 gap-3">
              <Field label={<><BarChart2 className="w-3 h-3" /> Pro Teilnahme</>}>
                <NumberInput min={0} value={statParticipationPts}
                  onChange={e => setStatParticipationPts(Number(e.target.value))}
                  className={inputCls} />
              </Field>
              <Field label="Pro Zuschauer-Teilnahme">
                <NumberInput min={0} value={statSpectatorPts}
                  onChange={e => setStatSpectatorPts(Number(e.target.value))}
                  className={inputCls} />
              </Field>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs text-subtle">Für den Platz im Termin (Gleichplatzierte bekommen die Punkte ihres Platzes):</p>
              {eventPlacementPoints.map(r => (
                <div key={r.place} className="flex items-center gap-2">
                  <span className="text-sm text-fg/90 flex items-center gap-1.5 w-24 shrink-0">
                    <PlaceMedal place={r.place} /> {r.place}. Platz
                  </span>
                  <NumberInput min={0} value={r.points}
                    onChange={e => updateEventPlacementPoints(r.place, Number(e.target.value))}
                    className={numCls} />
                </div>
              ))}
            </div>
            <p className="text-xs text-subtle">Zählen nur in der Reihentabelle, vergeben beim Abschluss des jeweiligen Termins.</p>
          </Section>

          {/* Feste Münzen und Rang-Punkte je Termin, Special-Werte und Saisonbonus */}
          <RewardRulesPanel
            category={ctx.category} teamBound={!!ctx.squadId} hasWinner={ctx.isTournamentSeries}
            spectatorMode={ctx.termTemplate.spectatorMode} isSeries
            canEditPolls={ctx.isModerator} canEditPodium={ctx.isAdmin}
            special={ctx.specialRewards} onSpecialChange={ctx.setSpecialRewards}
            seasonBonus={ctx.seasonBonus} onSeasonBonusChange={ctx.setSeasonBonus}
            pollWinner={ctx.pollWinner} onPollWinnerChange={ctx.setPollWinner} />

          {/* Übersichten: nur zum Nachsehen, daher eingeklappt */}
          <Collapsible title="Übersicht Tabellenpunkte" hint="alle Quellen auf einen Blick">
            <TablePointsOverview ctx={ctx} />
          </Collapsible>
          {ctx.payouts.length > 0 && (
            <Collapsible title="Auszahlungen je Termin" hint={`${ctx.payouts.length} abgeschlossen`}>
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
            </Collapsible>
          )}

          {/* Geänderte Einstellungen auf bereits beendete Termine anwenden */}
          {!isArchived && series.status !== "finished" && series.status !== "closed" && finishedCount > 0 && (
            <Collapsible title="Abgeschlossene Termine neu berechnen">
              <p className="text-xs text-subtle">
                Änderungen an Punkten und Statistiken gelten zunächst nur für noch offene Termine. Hiermit werden alle
                abgeschlossenen Termine der Reihe mit den gespeicherten Einstellungen neu berechnet (einzeln geht es über „Ergebnisse“ am Termin).
              </p>
              <RecalculateSeriesButton seriesId={series.id} finishedCount={finishedCount} />
            </Collapsible>
          )}
          </fieldset>
  );
}
