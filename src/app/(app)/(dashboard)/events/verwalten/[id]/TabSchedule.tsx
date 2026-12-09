"use client";
import { Trophy, Trash2, Plus } from "@/components/icons";
import StatFieldEditor from "@/components/StatFieldEditor";
import StatPointsTable from "@/components/StatPointsTable";
import AvgDirectionToggle from "@/components/AvgDirectionToggle";
import TournamentManager from "../TournamentManager";
import GoalSummaryLink from "./GoalSummaryLink";
import CheckInPanel from "./CheckInPanel";
import { supportsCommunityGoal } from "@/lib/community-goal";
import { supportsMatchWin } from "@/lib/tournaments/stat-rounds";
import { NumberInput } from "@/components/ui/NumberInput";
import { TMT_FORMATS, inputCls, labelCls } from "./edit-shared";
import type { EventEdit } from "./useEventEdit";

/** Reiter "Spielplan" (Einzel-Event): Check-in, Format, Wertung und Turnierbaum. */
export default function TabSchedule({ ctx }: { ctx: EventEdit }) {
  const { event, tmtFormat, setTmtFormat, tmtPlayHomeAway, setTmtPlayHomeAway, tmtPointsMode, setTmtPointsMode, tmtPoints, setTmtPoints, seriesStatRows, seriesStatFieldSet, tmtStatFields, setTmtStatFields, tmtExtraStatFields, tmtStatConfig, setTmtStatConfig, resolvedGoal, tmPointsCfg, tmRankStatField, tmAvgDirection, tmtLoading, hasTournament, hasStat, isRoundRobinFamily, usesMatchResultPoints, saveTmtSettings, startTournament, bracketWinnerStatKeys, bracketMatchWinStatKeys, bracketPlacementPoints, bracketTournament, bracketRegisteredUsers } = ctx;
  // Standardwert der Reihe für Eventpunkte je gespieltem Match (null = Reihe gibt keinen vor)
  const seriesMatchParticipationPoints: number | null = (() => {
    try {
      const v = event.series?.seriesStatConfig ? (JSON.parse(event.series.seriesStatConfig) as { matchParticipationPoints?: unknown }).matchParticipationPoints : undefined;
      return typeof v === "number" && v !== 0 ? v : null;
    } catch { return null; }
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
            <div className="grid grid-cols-2 gap-2">
              {TMT_FORMATS.map(f => (
                <button key={f.value} type="button" onClick={() => setTmtFormat(f.value)}
                  className={`text-left px-3 py-2.5 rounded-control border transition-colors ${
                    tmtFormat === f.value ? "border-amber-500 bg-warning-soft text-fg" : "border-gray-700 bg-gray-800 text-muted hover:border-line-strong"
                  }`}>
                  <p className="text-xs font-medium leading-tight">{f.label}</p>
                  <p className="text-xs text-subtle mt-0.5 leading-tight">{f.desc}</p>
                </button>
              ))}
            </div>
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
              <div>
                <label className={labelCls}>Punktemodus</label>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setTmtPointsMode("placement")}
                    className={`flex-1 text-xs rounded-control px-3 py-1.5 border transition-colors ${
                      tmtPointsMode === "placement" ? "border-amber-500 bg-warning-soft text-fg" : "border-gray-700 text-muted hover:border-line-strong"
                    }`}>
                    Platzierungspunkte
                  </button>
                  <button type="button" onClick={() => setTmtPointsMode("matchResult")}
                    className={`flex-1 text-xs rounded-control px-3 py-1.5 border transition-colors ${
                      tmtPointsMode === "matchResult" ? "border-amber-500 bg-warning-soft text-fg" : "border-gray-700 text-muted hover:border-line-strong"
                    }`}>
                    Sieg/Unentschieden-Münzen
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Belohnungen pro Platzierung werden zentral im Reiter "Belohnungen" gepflegt */}
          <p className="text-xs text-subtle">
            Platzierungsbelohnungen (Münzen/Rang-Punkte je Platz) kommen ausschließlich aus dem Reiter
            {event.series ? " der Eventreihe" : " „Belohnungen“"} und werden beim Abschluss des Events ausgezahlt.
            {usesMatchResultPoints && " Die Münzen pro Match-Ergebnis unten kommen zusätzlich, direkt beim Eintragen."}
          </p>
          {usesMatchResultPoints && (
            <div className="rounded-control border border-warning/30 bg-amber-500/5 p-4">
              <label className="text-xs text-subtle block mb-3">Münzen pro Match-Ergebnis</label>
              <div className="grid grid-cols-2 gap-3">
                {([["🏆 Sieg", "win"], ["🤝 Unentschieden", "draw"]] as const).map(([label, key]) => (
                  <div key={key}>
                    <label className={labelCls}>{label}</label>
                    <NumberInput min={0} value={tmtPoints[key]}
                      onChange={e => setTmtPoints(p => ({ ...p, [key]: Number(e.target.value) }))}
                      className={inputCls} />
                  </div>
                ))}
              </div>
            </div>
          )}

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
                      Werden in jedem Event der Reihe erfasst und zählen für die Eventpunkte und die Reihentabelle.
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
                      Zählen nur für die Eventpunkte dieses Events, nicht für die Reihentabelle.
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
                    : "Wie viele Punkte gibt jede Einheit einer Statistik in diesem Event (Eventpunkte)?"}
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

              <div className="pt-2 border-t border-line space-y-3">
                <label className="flex items-center gap-2 text-sm text-fg/90 cursor-pointer select-none">
                  <input type="checkbox" checked={tmtStatConfig.placementEnabled}
                    onChange={e => setTmtStatConfig(c => ({ ...c, placementEnabled: e.target.checked }))}
                    className="rounded" />
                  <span>Endplatzierung tracken</span>
                </label>
                <p className="text-xs text-subtle -mt-2">
                  Im Reiter „Spielplan“ kann dann jedem Spieler pro Runde ein Platz zugewiesen werden. Die
                  hier hinterlegten Punkte pro Platz ergeben zusammen mit den Stat-Punkten die
                  Eventpunkte dieses Events — sie bestimmen nur die Endplatzierung/den Sieger dieses
                  Events, nicht die Tabellenpunkte der Reihe.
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
                pointsCfg={tmPointsCfg}
                rankStatField={tmRankStatField}
                goal={resolvedGoal.goal}
                avgDirection={tmAvgDirection}
                notReadyNames={notReadyNames}
              />
            </div>
          )}
        </div>
  );
}
