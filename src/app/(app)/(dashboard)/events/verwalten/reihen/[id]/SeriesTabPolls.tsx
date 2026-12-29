"use client";
import { ChevronRight } from "@/components/icons";
import { Plus, X, MessageSquare } from "@/components/icons";
import { NumberInput } from "@/components/ui/NumberInput";
import { inputCls, PollConfig, DEFAULT_POLL_ITEM, Section } from "./series-shared";
import type { SeriesDetail } from "./useSeriesDetail";
import PollVoteRewardFields from "@/components/PollVoteRewardFields";
import { eventVoteReward, withVoteReward } from "@/lib/poll-vote-reward";
import { pollWinnerRewardFor, rewardEventTypeOf, rewardsPlacement } from "@/lib/reward-rules";

/** Teil des Reiters "Ziel & Umfragen" (SeriesTabExtras): Umfragen der Reihe. */
export default function SeriesTabPolls({ ctx }: { ctx: SeriesDetail }) {
  const { isArchived, polls, setPolls, expandedPoll, setExpandedPoll } = ctx;
  const type = rewardEventTypeOf({ category: ctx.category, teamBound: !!ctx.squadId });
  // Was ein Umfragesieg neben den Tabellenpunkten bringt — eingestellt im Reiter „Wertung“
  const win = pollWinnerRewardFor(type, ctx.isTournamentSeries, ctx.specialRewards, ctx.pollWinner);
  const winText = [win.coins > 0 && `${win.coins} Münzen`, win.rankPoints > 0 && `${win.rankPoints} Rang-Punkt${win.rankPoints === 1 ? "" : "e"}`].filter(Boolean).join(" und ");
  return (
    <>
          <fieldset disabled={isArchived} className="space-y-4 min-w-0 border-0 p-0 m-0">
          {/* Poll-Konfiguration */}
          <Section title="Umfragen">
            <div className="space-y-2">
              <p className="text-xs text-subtle">{winText ? `Umfragesieger bekommen zusätzlich zu den Tabellenpunkten ${winText}.` : "Umfragesieger bekommen keine Münzen und keine Rang-Punkte, nur die Tabellenpunkte."}
                {rewardsPlacement(type) && " Das stellst du im Reiter „Wertung“ ein."}</p>
              <PollVoteRewardFields polls={polls} inputCls={inputCls} tablePointsOnly
                onChange={patch => setPolls(prev => withVoteReward(prev, patch))} />
              {polls.map((p, i) => (
                <div key={i} className="rounded-control border border-line bg-surface-2 overflow-hidden">
                  {/* Header */}
                  <button
                    type="button"
                    onClick={() => setExpandedPoll(expandedPoll === i ? null : i)}
                    className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-surface-2 transition-colors"
                  >
                    <span className="text-sm font-medium text-fg">{p.label || `Umfrage ${i + 1}`}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={e => { e.stopPropagation(); setPolls(prev => prev.filter((_, j) => j !== i)); if (expandedPoll === i) setExpandedPoll(null); }}
                        className="text-subtle hover:text-danger transition-colors"
                      ><X className="w-3.5 h-3.5" /></button>
                      <ChevronRight className={`w-3.5 h-3.5 text-subtle transition-transform ${expandedPoll === i ? "rotate-90" : ""}`} />
                    </div>
                  </button>
                  {expandedPoll === i && (
                    <div className="px-3 pb-3 space-y-3 border-t border-line pt-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs text-subtle mb-1 block">Label (interner Name)</label>
                          <input type="text" value={p.label}
                            onChange={e => setPolls(prev => prev.map((x, j) => j === i ? { ...x, label: e.target.value } : x))}
                            placeholder="z.B. MVP" className={inputCls} />
                        </div>
                        <div>
                          <label className="text-xs text-subtle mb-1 block">Wer darf abstimmen</label>
                          <select value={p.voterEligibility}
                            onChange={e => setPolls(prev => prev.map((x, j) => j === i ? { ...x, voterEligibility: e.target.value as PollConfig["voterEligibility"] } : x))}
                            className={inputCls}>
                            <option value="all">Alle App-Mitglieder</option>
                            <option value="participants">Mitspieler + Zuschauer</option>
                            <option value="players">Nur Mitspieler</option>
                            <option value="spectators">Nur Zuschauer</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="text-xs text-subtle mb-1 flex items-center gap-1"><MessageSquare className="w-3 h-3" /> Frage</label>
                        <input type="text" value={p.question}
                          onChange={e => setPolls(prev => prev.map((x, j) => j === i ? { ...x, question: e.target.value } : x))}
                          placeholder="z.B. Wer war der MVP?" className={inputCls} />
                      </div>
                      <div>
                        <label className="text-xs text-subtle mb-1 block">Antwort-Typ</label>
                        <select value={p.answerType}
                          onChange={e => setPolls(prev => prev.map((x, j) => j === i ? { ...x, answerType: e.target.value as PollConfig["answerType"], customAnswers: [] } : x))}
                          className={inputCls}>
                          <option value="players">Mitspieler des Events</option>
                          <option value="spectators">Zuschauer des Events</option>
                          <option value="custom">Eigene Antworten</option>
                        </select>
                      </div>
                      {p.answerType === "custom" && (
                        <div className="space-y-1.5">
                          {p.customAnswers.map((ans, ai) => (
                            <div key={ai} className="flex gap-2">
                              <input type="text" value={ans}
                                onChange={e => setPolls(prev => prev.map((x, j) => {
                                  if (j !== i) return x;
                                  const ca = [...x.customAnswers]; ca[ai] = e.target.value; return { ...x, customAnswers: ca };
                                }))}
                                placeholder={`Antwort ${ai + 1}`} className={inputCls} />
                              <button type="button"
                                onClick={() => setPolls(prev => prev.map((x, j) => j !== i ? x : { ...x, customAnswers: x.customAnswers.filter((_, k) => k !== ai) }))}
                                className="text-subtle hover:text-danger transition-colors"><X className="w-3.5 h-3.5" /></button>
                            </div>
                          ))}
                          <button type="button"
                            onClick={() => setPolls(prev => prev.map((x, j) => j !== i ? x : { ...x, customAnswers: [...x.customAnswers, ""] }))}
                            className="flex items-center gap-1 text-xs text-primary hover:text-primary-fg">
                            <Plus className="w-3 h-3" /> Antwort hinzufügen
                          </button>
                        </div>
                      )}
                      {/* Dauer ab Ende der Spielphase (startOffsetHours bleibt 0, endOffsetHours = Dauer) */}
                      <div>
                        <label className="text-xs text-subtle mb-1 block">Dauer der Abstimmung (Stunden)</label>
                        <NumberInput min={1} value={Math.max(1, p.endOffsetHours - p.startOffsetHours)}
                          onChange={e => setPolls(prev => prev.map((x, j) => j === i ? { ...x, startOffsetHours: 0, endOffsetHours: Math.max(1, Number(e.target.value)) } : x))}
                          className={inputCls} />
                        <p className="text-xs text-subtle mt-1">
                          Startet, sobald die Spielphase abgeschlossen ist (oder per Widget-Knopf).
                        </p>
                      </div>
                      <div>
                        <label className="text-xs text-subtle mb-1 block">Tabellenpunkte für den Umfragesieg</label>
                        <NumberInput min={0} value={p.winnerRankPoints}
                          onChange={e => setPolls(prev => prev.map((x, j) => j === i ? { ...x, winnerRankPoints: Number(e.target.value) } : x))}
                          className={inputCls} />
                        <p className="text-xs text-subtle mt-1">Zählen nur in der Tabelle dieser Reihe. Bei Gleichstand bekommen alle Sieger die vollen Punkte.</p>
                      </div>
                    </div>
                  )}
                </div>
              ))}
              {polls.length < 5 && (
                <button type="button"
                  onClick={() => { setPolls(prev => [...prev, { ...DEFAULT_POLL_ITEM, ...(prev.length > 0 ? eventVoteReward(prev) : {}) }]); setExpandedPoll(polls.length); }}
                  className="flex items-center gap-1 text-xs text-primary hover:text-primary-fg transition-colors">
                  <Plus className="w-3 h-3" /> Umfrage hinzufügen
                </button>
              )}
            </div>
          </Section>
          </fieldset>
          </>
  );
}
