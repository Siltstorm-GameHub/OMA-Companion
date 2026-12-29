"use client";
import { Trophy, Trash2, Plus } from "@/components/icons";
import StatFieldEditor from "@/components/StatFieldEditor";
import StatPointsTable from "@/components/StatPointsTable";
import AvgDirectionToggle from "@/components/AvgDirectionToggle";
import TournamentManager from "../TournamentManager";
import { resolveAvgPlacement } from "@/lib/avg-stats";
import GoalSummaryLink from "./GoalSummaryLink";
import CheckInPanel from "./CheckInPanel";
import { supportsCommunityGoal } from "@/lib/community-goal";
import { supportsMatchWin } from "@/lib/tournaments/stat-rounds";
import { NumberInput } from "@/components/ui/NumberInput";
import { inputCls, labelCls } from "./edit-shared";
import ScoreFactorEditor from "@/components/admin/ScoreFactorEditor";
import { ownScoreFactors, ruleSummary, SCORE_FACTOR_FORMAT } from "@/lib/score-factor";
import { resolveRankStatField, TURNIERPUNKTE_STAT } from "@/lib/series-event-points";
import FormatPicker from "@/components/FormatPicker";
import type { EventEdit } from "./useEventEdit";

/** Reiter "Spielplan" (Einzel-Event): Check-in, Format, Wertung und Turnierbaum. */
export default function TabSchedule({ ctx }: { ctx: EventEdit }) {
  const { event, tmtFormat, setTmtFormat, tmtPlayHomeAway, setTmtPlayHomeAway, seriesStatRows, seriesStatFieldSet, tmtStatFields, setTmtStatFields, tmtExtraStatFields, tmtStatConfig, setTmtStatConfig, resolvedGoal, tmPointsCfg, tmTableCfg, tmRankStatField, tmAvgDirection, tmtLoading, hasTournament, hasStat, isRoundRobinFamily, saveTmtSettings, startTournament, bracketWinnerStatKeys, bracketMatchWinStatKeys, bracketPlacementPoints, bracketTournament, bracketRegisteredUsers } = ctx;
  // Standardwert der Reihe für Eventpunkte je gespieltem Match (null = Reihe gibt keinen vor)
  const seriesMatchParticipationPoints: number | null = (() => {
    try {
      const v = event.series?.seriesStatConfig ? (JSON.parse(event.series.seriesStatConfig) as { matchParticipationPoints?: unknown }).matchParticipationPoints : undefined;
      return typeof v === "number" && v !== 0 ? v : null;
    } catch { return null; }
  })();
  // Multiplikatoren: Vorgabe der Reihe und ob sie überhaupt wirken (nur, wenn Eventpunkte den Platz entscheiden)
  const seriesFactors = ownScoreFactors(event.series?.seriesStatConfig) ?? [];
  const factorMode = tmtStatConfig.scoreFactors === null ? "inherit" : tmtStatConfig.scoreFactors.length > 0 ? "own" : "off";
  const factorWarning = (() => {
    let cfg: { winnerStatField?: string; defaultWinnerStatField?: string } | null = null;
    let own: string | null | undefined;
    try { cfg = event.series?.seriesStatConfig ? JSON.parse(event.series.seriesStatConfig) : null; } catch { cfg = null; }
    try { own = event.seriesEventConfigJson ? (JSON.parse(event.seriesEventConfigJson) as { winnerStatField?: string }).winnerStatField : null; } catch { own = null; }
    const winner = [own, cfg?.winnerStatField, cfg?.defaultWinnerStatField].find(f => !!f && (f === TURNIERPUNKTE_STAT || tmtStatFields.includes(f)));
    if (winner && winner !== TURNIERPUNKTE_STAT && !tmTableCfg) {
      return `Den Sieger entscheidet gerade „${resolveRankStatField(tmtStatFields, event.seriesEventConfigJson, cfg) ?? winner}“, nicht die Eventpunkte. Multiplikatoren wirken erst, wenn du die Sieger-Ermittlung auf Eventpunkte stellst.`;
    }
    const anyPoints = seriesStatRows.some(r => r.points) || tmtStatFields.some(f => tmtStatConfig.pointsByField[f]);
    return anyPoints ? null : "Noch gibt keine Statistik Punkte. Trage oben Punkte pro Statistik ein, z. B. 1.";
  })();
  const notReadyNames =event.checkInEnabled ? bracketRegisteredUsers.filter(u => !ctx.checkedInIds.has(u.id)).map(ctx.userName) : null;
  return (
    <div className="space-y-4">
          <p className="text-xs text-subtle">
            Den Check-in speichert die Leiste unten. Format und Wertung haben eigene Knöpfe, weil sie den Spielplan anlegen oder ändern.
          </p>
          {/* Check-in vor Turnierstart — nur Bereite werden ausgelost */}
          <CheckInPanel ctx={ctx} drawn={(bracketTournament?.matches.length ?? 0) > 0} />

          {!hasTournament && (
          <div>
            <label className={labelCls}>Format</label>
            <FormatPicker value={tmtFormat} onChange={setTmtFormat} />
          </div>
          )}

          {/* Round-Robin-Zusatzparameter (Hin-/Rückrunde + Punktemodus, ersetzt das ehemalige Format "liga") */}
          {isRoundRobinFamily && (
            <div className="rounded-control border border-warning/30 bg-amber-500/5 p-4 space-y-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={tmtPlayHomeAway}
                  onChange={e => setTmtPlayHomeAway(e.target.checked)}
                  className="rounded shrink-0" />
                <span className="text-sm text-fg">Hin- und Rückrunde spielen</span>
              </label>
              {/* Münzen pro Match gibt es nicht mehr (feste Belohnungsregeln, lib/reward-rules.ts) */}
            </div>
          )}

          {/* Belohnungen sind fest (lib/reward-rules.ts), siehe Reiter "Belohnungen" */}
          <p className="text-xs text-subtle">
            Die Belohnungen sind fest und werden beim Abschluss des Events ausgezahlt (siehe Reiter „Belohnungen“).
          </p>

          {hasStat && (
            <div className="rounded-control border border-warning/30 bg-amber-500/5 p-4">
              {seriesStatRows.length > 0 ? (
                <div className="space-y-3">
                  <div>
                    <label className={labelCls}>Statistiken der Reihe</label>
                    <div className="flex flex-wrap gap-1.5">
                      {seriesStatRows.map(r => (
                        <span key={r.field} className="text-xs px-2 py-1 rounded-control bg-line border border-line text-fg/90">
                          {r.field} <span className="text-subtle">· {r.points} Pkt.</span>
                        </span>
                      ))}
                    </div>
                    <p className="text-xs text-subtle mt-1">
                      {tmTableCfg ? "Werden in jedem Event der Reihe erfasst und zählen als Tabellenpunkte." : "Werden in jedem Event der Reihe erfasst und zählen für die Eventpunkte und die Reihentabelle."}
                      Ändern kannst du sie in den Einstellungen der Eventreihe.
                    </p>
                  </div>
                  <div>
                    <label className={labelCls}>Zusatz-Stats nur für dieses Event</label>
                    <StatFieldEditor
                      fields={tmtExtraStatFields}
                      onChange={extra => setTmtStatFields([...seriesStatRows.map(r => r.field), ...extra.filter(f => !seriesStatFieldSet.has(f))])}
                      isAvg={tmtFormat === "avg_stats"}
                    />
                    <p className="text-xs text-subtle mt-1">
                      {tmTableCfg ? "Ihre Punkte zählen in diesem Event und in der Reihentabelle." : "Zählen nur für die Eventpunkte dieses Events, nicht für die Reihentabelle."}
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <label className={labelCls}>Statistik-Felder</label>
                  <StatFieldEditor fields={tmtStatFields} onChange={setTmtStatFields} isAvg={tmtFormat === "avg_stats"} />
                </>
              )}
              {tmtFormat === "avg_stats" && (
                <div className="mt-3">
                  <AvgDirectionToggle
                    value={tmtStatConfig.avgDirection}
                    onChange={v => setTmtStatConfig(c => ({ ...c, avgDirection: v }))}
                  />
                </div>
              )}
            </div>
          )}

          {/* Community-Ziel: Kurzfassung, eingestellt wird es im Reiter "Ziel" */}
          {hasTournament ? <GoalSummaryLink ctx={ctx} /> : supportsCommunityGoal(tmtFormat) && (
            <p className="text-xs text-primary-fg/80">🎯 Mit diesem Format ist ein Community-Ziel möglich. Du richtest es nach dem Anlegen im Reiter „Ziel“ ein.</p>
          )}

          {/* Event-eigene Stat-Punkte-Konfiguration (Eventpunkte) — für alle Stats-Formate (ffa,
              coop_stats, avg_stats): legt fest, wie viele Punkte jeder Stat gibt, und optional wie
              viele Punkte welche Endplatzierung gibt. Für Reihen ohne festes Format/Spiel überschreibt
              das die Reihen-weite Konfiguration nur für dieses eine Event. */}
          {["ffa", "coop_stats", "avg_stats"].includes(tmtFormat) && (
            <div className="rounded-control border border-warning/30 bg-amber-500/5 p-4 space-y-4">
              <div>
                <label className={labelCls}>Stat-Punkte-Konfiguration (nur dieses Event)</label>
                <p className="text-xs text-subtle -mt-1 mb-2">
                  {tmtFormat === "avg_stats"
                    ? "Durchschnittswerte: Gewertet wird der Ø der eingetragenen Werte (höchster oder niedrigster gewinnt), Punkte je Einheit gibt es nicht."
                    : seriesStatRows.length > 0
                    ? "Punkte für die Zusatz-Stats dieses Events. Die Statistiken der Reihe bringen ihre Punkte aus der Reihe mit."
                    : "Wie viele Punkte gibt jede Einheit einer Statistik in diesem Event?"}
                </p>
              </div>

              {tmtFormat !== "avg_stats" && (seriesStatRows.length === 0 || tmtExtraStatFields.length > 0) && (
              <div className="space-y-2">
                <p className="text-xs text-subtle uppercase tracking-wide">Punkte pro Statistik</p>
                <StatPointsTable
                  fields={seriesStatRows.length > 0 ? tmtExtraStatFields : tmtStatFields}
                  values={tmtStatConfig.pointsByField}
                  onChange={(f, v) => setTmtStatConfig(c => ({ ...c, pointsByField: { ...c.pointsByField, [f]: v } }))}
                />
              </div>
              )}

              {/* Multiplikator-Regeln (lib/score-factor.ts) für die Eventpunkte */}
              {tmtFormat === SCORE_FACTOR_FORMAT && (
                <div className="pt-3 border-t border-line space-y-3">
                  {seriesFactors.length > 0 && (
                    <label className="block space-y-1">
                      <span className={labelCls}>Multiplikatoren</span>
                      <select value={factorMode} className={inputCls}
                        onChange={e => {
                          const mode = e.target.value;
                          // Eigene Regeln starten mit denen der Reihe
                          setTmtStatConfig(c => ({ ...c, scoreFactors: mode === "inherit" ? null : mode === "off" ? [] : seriesFactors }));
                        }}>
                        <option value="inherit">Wie in der Reihe ({seriesFactors.map(f => f.name).join(", ")})</option>
                        <option value="own">Eigene für dieses Event</option>
                        <option value="off">Aus</option>
                      </select>
                      {factorMode === "inherit" && (
                        <span className="block text-xs text-subtle">
                          {seriesFactors.map(f => <span key={f.id} className="block">{ruleSummary(f)}</span>)}
                          {factorWarning && <span className="block text-warning">{factorWarning}</span>}
                        </span>
                      )}
                    </label>
                  )}
                  {(seriesFactors.length === 0 || factorMode === "own") && (
                    <ScoreFactorEditor value={tmtStatConfig.scoreFactors ?? []} statFields={tmtStatFields} warning={factorWarning} tableScoring={!!tmTableCfg}
                      onChange={v => setTmtStatConfig(c => ({ ...c, scoreFactors: v }))} />
                  )}
                </div>
              )}

              {/* Punkte je Match: Teilnahme (jeder Spieler der Runde, auch bei Niederlage) und Match Win */}
              <div className="pt-2 border-t border-line space-y-2">
                <p className="text-xs text-subtle uppercase tracking-wide">Punkte pro Match</p>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-fg/90 flex-1">Je gespieltem Match (Teilnahme)</span>
                  <div className="w-24 shrink-0">
                    {/* Leer = Standard der Reihe übernehmen; deshalb String-Wert (NumberInput reicht ihn durch) */}
                    <NumberInput step="0.1" value={tmtStatConfig.matchParticipationPoints ?? ""}
                      placeholder={seriesMatchParticipationPoints !== null ? String(seriesMatchParticipationPoints) : "0"}
                      onChange={e => setTmtStatConfig(c => ({ ...c, matchParticipationPoints: e.target.value === "" ? null : Number(e.target.value) || 0 }))}
                      className={`${inputCls} text-center`} />
                  </div>
                </div>
                {seriesMatchParticipationPoints !== null && (
                  <p className="text-xs text-subtle">
                    {tmtStatConfig.matchParticipationPoints === null
                      ? `Leer: Es gilt der Wert der Reihe (${seriesMatchParticipationPoints}).`
                      : `Eigener Wert für dieses Event. Die Reihe gibt ${seriesMatchParticipationPoints} vor. Leere das Feld, um den Wert der Reihe zu übernehmen.`}
                  </p>
                )}
                {supportsMatchWin(tmtFormat) && (bracketMatchWinStatKeys.length > 0 ? (
                  <p className="text-xs text-subtle">
                    ⚔️ Match Win: Die Punkte dafür kommen aus der Eventreihe ({bracketMatchWinStatKeys.join(", ")}).
                  </p>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-fg/90 flex-1">⚔️ Je Match Win</span>
                    <div className="w-24 shrink-0">
                      <NumberInput step="0.1" value={tmtStatConfig.matchWinPoints}
                        onChange={e => setTmtStatConfig(c => ({ ...c, matchWinPoints: Number(e.target.value) || 0 }))}
                        className={`${inputCls} text-center`} />
                    </div>
                  </div>
                ))}
                <p className="text-xs text-subtle">
                  Jeder in der Runde eingetragene Spieler bekommt die Teilnahme-Punkte, sobald die Runde gespeichert ist, auch wenn er verloren hat oder überall 0 steht.
                  {supportsMatchWin(tmtFormat) && " Die Sieger bekommen die Punkte für den Match Win noch dazu. Beispiel: 1 für die Teilnahme und 2 für den Sieg ergibt 3 Punkte für den Sieger und 1 Punkt für den Verlierer."}
                  {" "}0 = aus.
                </p>
              </div>

              {/* Durchschnittswerte: Plätze je Runde fließen in den Ø Platz ein (keine Punkte je Platz),
                  leere Plätze zählen als nächster Platz, siehe roundPlacements in avg-stats.ts */}
              {tmtFormat === "avg_stats" ? (
                <div className="pt-2 border-t border-line space-y-3">
                  <label className="flex items-center gap-2 text-sm text-fg/90 cursor-pointer select-none">
                    <input type="checkbox" checked={tmtStatConfig.placementEnabled}
                      onChange={e => setTmtStatConfig(c => ({ ...c, placementEnabled: e.target.checked }))}
                      className="rounded" />
                    <span>Endplatzierung tracken</span>
                  </label>
                  <p className="text-xs text-subtle -mt-2">
                    Im Reiter „Spielplan“ trägst du dann jedem Spieler pro Runde einen Platz ein. Gewertet wird der Ø Platz
                    (niedrigster gewinnt), die übrigen Stats entscheiden nur bei Gleichstand. Du musst nicht alle Plätze eintragen:
                    Wer in der Runde steht, aber keinen Platz hat, bekommt den nächsten Platz nach dem letzten eingetragenen
                    (nur Platz 1–3 eingetragen → alle anderen Platz 4). Runden ganz ohne Platz zählen nicht.
                  </p>
                </div>
              ) : (
              <div className="pt-2 border-t border-line space-y-3">
                <label className="flex items-center gap-2 text-sm text-fg/90 cursor-pointer select-none">
                  <input type="checkbox" checked={tmtStatConfig.placementEnabled}
                    onChange={e => setTmtStatConfig(c => ({ ...c, placementEnabled: e.target.checked }))}
                    className="rounded" />
                  <span>Endplatzierung tracken</span>
                </label>
                <p className="text-xs text-subtle -mt-2">
                  Im Reiter „Spielplan“ kann dann jedem Spieler pro Runde ein Platz zugewiesen werden. Die
                  {tmTableCfg
                    ? "hier hinterlegten Punkte pro Platz kommen zu den Stat-Punkten dazu und zählen auch in der Reihentabelle."
                    : "hier hinterlegten Punkte pro Platz ergeben zusammen mit den Stat-Punkten die Eventpunkte dieses Events — sie bestimmen nur die Endplatzierung/den Sieger dieses Events, nicht die Tabellenpunkte der Reihe."}
                </p>

                {tmtStatConfig.placementEnabled && (
                  <div className="space-y-2">
                    {tmtStatConfig.placementPoints.map((row, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <span className="text-xs text-subtle w-14 shrink-0">Platz</span>
                        <div className="w-16 shrink-0">
                          <NumberInput min={1} value={row.place}
                            onChange={e => setTmtStatConfig(c => ({
                              ...c, placementPoints: c.placementPoints.map((r, ri) => ri === i ? { ...r, place: Number(e.target.value) } : r),
                            }))}
                            className={`${inputCls} text-center`} />
                        </div>
                        <span className="text-xs text-subtle shrink-0">Punkte</span>
                        <div className="flex-1">
                          <NumberInput step="0.1" value={row.points}
                            onChange={e => setTmtStatConfig(c => ({
                              ...c, placementPoints: c.placementPoints.map((r, ri) => ri === i ? { ...r, points: Number(e.target.value) } : r),
                            }))}
                            className={`${inputCls} text-center`} />
                        </div>
                        <button type="button"
                          onClick={() => setTmtStatConfig(c => ({ ...c, placementPoints: c.placementPoints.filter((_, ri) => ri !== i) }))}
                          className="p-2 text-subtle hover:text-danger transition-colors shrink-0">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    <button type="button"
                      onClick={() => setTmtStatConfig(c => ({
                        ...c,
                        placementPoints: [...c.placementPoints, { place: (c.placementPoints.at(-1)?.place ?? 0) + 1, points: 1 }],
                      }))}
                      className="flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 transition-colors">
                      <Plus className="w-3.5 h-3.5" /> Platz hinzufügen
                    </button>
                  </div>
                )}
              </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            {hasTournament ? (
              <button onClick={() => saveTmtSettings()} disabled={tmtLoading}
                className="w-full flex items-center justify-center gap-2 rounded-control py-2.5 text-sm font-semibold text-fg bg-amber-700 hover:bg-amber-600 transition-colors disabled:opacity-50">
                <Trophy className="w-4 h-4" />
                {tmtLoading ? "Speichert…" : "Turnier-Einstellungen speichern"}
              </button>
            ) : (
              <>
                <button onClick={() => saveTmtSettings("pending")} disabled={tmtLoading}
                  className="w-full flex items-center justify-center gap-2 rounded-control py-2.5 text-sm font-semibold text-fg bg-amber-700 hover:bg-amber-600 transition-colors disabled:opacity-50">
                  <Trophy className="w-4 h-4" />
                  {tmtLoading ? "Speichert…" : "Einstellungen speichern (Turnier noch nicht starten)"}
                </button>
                <button onClick={() => saveTmtSettings("active")} disabled={tmtLoading}
                  className="w-full flex items-center justify-center gap-2 rounded-control py-2.5 text-sm font-semibold text-amber-300 border border-amber-700/60 hover:bg-warning-soft transition-colors disabled:opacity-50">
                  Turnier erstellen & direkt starten
                </button>
              </>
            )}
            {hasTournament && event.tournamentStatus !== "active" && event.tournamentStatus !== "finished" && event.tournamentStatus !== "finalized" && (
              <button onClick={startTournament} disabled={tmtLoading}
                className="w-full flex items-center justify-center gap-2 rounded-control py-2.5 text-sm font-semibold text-success border border-emerald-700/60 hover:bg-success-soft transition-colors disabled:opacity-50">
                Turnier jetzt starten
              </button>
            )}
          </div>

          {/* Turnierbaum — im selben Reiter wie die Turnier-Einstellungen */}
          {bracketTournament && (
            <div className="pt-4 border-t border-line">
              <TournamentManager
                event={{ id: event.id, startAt: event.startAt, endAt: event.endAt ?? null }}
                tournament={bracketTournament}
                allUsers={bracketRegisteredUsers}
                winnerStatKeys={bracketWinnerStatKeys}
                matchWinStatKeys={bracketMatchWinStatKeys}
                standaloneEvent={!event.series}
                singleMatch={event.series?.scheduleMode === "runden"}
                placementPoints={bracketPlacementPoints}
                pointsCfg={tmPointsCfg} tableCfg={tmTableCfg}
                rankStatField={tmRankStatField}
                goal={resolvedGoal.goal}
                avgDirection={tmAvgDirection}
                avgPlacement={resolveAvgPlacement(event.statConfigJson)}
                notReadyNames={notReadyNames}
              />
            </div>
          )}
        </div>
  );
}
