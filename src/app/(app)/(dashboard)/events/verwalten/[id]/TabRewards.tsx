"use client";
import { Trash2, Plus } from "@/components/icons";
import { NumberInput } from "@/components/ui/NumberInput";
import { PollConfig, inputCls, labelCls } from "./edit-shared";
import RewardRulesPanel from "@/components/RewardRulesPanel";
import { MAX_POLLS_PER_EVENT, parsePollWinnerReward } from "@/lib/reward-rules";
import PollVoteRewardFields from "@/components/PollVoteRewardFields";
import type { EventEdit } from "./useEventEdit";

/** Reiter "Belohnungen": feste Belohnungen (lib/reward-rules.ts) als Vorschau, Special-Werte nach Rolle, Umfragen. */
export default function TabRewards({ ctx }: { ctx: EventEdit }) {
  const { event, hasPlacement, polls, addPoll, updatePoll, removePoll } = ctx;
  return (
    <div className="space-y-4">
          <RewardRulesPanel
            category={ctx.category} teamBound={!!(ctx.squadId || event.series?.squadId)} hasWinner={hasPlacement}
            spectatorMode={ctx.spectatorMode} canEditPolls={ctx.isModerator} canEditPodium={ctx.isAdmin}
            special={ctx.specialRewards} onSpecialChange={ctx.setSpecialRewards}
            pollWinner={parsePollWinnerReward(event.placementRewardsJson)} />
          {event.series && (
            <p className="text-xs text-subtle">
              Termin der Eventreihe „{event.series.name}“: Jeder Termin zählt wie ein eigenes Event.
            </p>
          )}

          {/* Polls */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-fg/90">Umfragen</h3>
              {polls.length < MAX_POLLS_PER_EVENT && (
                <button type="button" onClick={addPoll}
                  className="flex items-center gap-1 text-xs text-primary hover:text-primary-fg transition-colors">
                  <Plus className="w-3.5 h-3.5" /> Hinzufügen
                </button>
              )}
            </div>
            {polls.length === 0 && <p className="text-xs text-subtle">Keine Umfragen konfiguriert.</p>}
            <PollVoteRewardFields polls={polls} inputCls={inputCls}
              showSeriesPoints={!!event.series}
              onChange={patch => polls.forEach((_, i) => updatePoll(i, patch))} />
            {polls.map((poll, i) => (
              <div key={i} className="rounded-control border border-violet-500/20 bg-violet-500/5 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-violet-300">Umfrage {i + 1}</p>
                  <button type="button" onClick={() => removePoll(i)} className="text-subtle hover:text-danger transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelCls}>Label (z.B. MVP)</label>
                    <input type="text" value={poll.label} onChange={e => updatePoll(i, { label: e.target.value })}
                      placeholder="MVP" className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Frage</label>
                    <input type="text" value={poll.question} onChange={e => updatePoll(i, { question: e.target.value })}
                      placeholder="Wer war der MVP?" className={inputCls} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelCls}>Wer darf abstimmen?</label>
                    <select value={poll.voterEligibility}
                      onChange={e => updatePoll(i, { voterEligibility: e.target.value as PollConfig["voterEligibility"] })}
                      className={inputCls}>
                      <option value="all">Alle App-Mitglieder</option>
                      <option value="participants">Mitspieler + Zuschauer</option>
                      <option value="players">Nur Mitspieler</option>
                      <option value="spectators">Nur Zuschauer</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Antwortoptionen</label>
                    <select value={poll.answerType}
                      onChange={e => updatePoll(i, { answerType: e.target.value as PollConfig["answerType"], customAnswers: [] })}
                      className={inputCls}>
                      <option value="players">Mitspieler des Events</option>
                      <option value="spectators">Zuschauer des Events</option>
                      <option value="custom">Eigene Antworten</option>
                    </select>
                  </div>
                </div>
                {poll.answerType === "custom" && (
                  <div className="space-y-1.5">
                    {poll.customAnswers.map((ans, ai) => (
                      <div key={ai} className="flex gap-2">
                        <input type="text" value={ans}
                          onChange={e => {
                            const ca = [...poll.customAnswers]; ca[ai] = e.target.value;
                            updatePoll(i, { customAnswers: ca });
                          }}
                          placeholder={`Antwort ${ai + 1}`} className={inputCls} />
                        <button type="button"
                          onClick={() => updatePoll(i, { customAnswers: poll.customAnswers.filter((_, k) => k !== ai) })}
                          className="text-subtle hover:text-danger transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                    <button type="button"
                      onClick={() => updatePoll(i, { customAnswers: [...poll.customAnswers, ""] })}
                      className="flex items-center gap-1 text-xs text-primary hover:text-primary-fg">
                      <Plus className="w-3 h-3" /> Antwort hinzufügen
                    </button>
                  </div>
                )}
                {/* Dauer ab Ende der Spielphase (startOffsetHours bleibt 0, endOffsetHours = Dauer) */}
                <div>
                  <label className={labelCls}>Dauer der Abstimmung (Std.)</label>
                  <NumberInput min={1} value={Math.max(1, poll.endOffsetHours - poll.startOffsetHours)}
                    onChange={e => updatePoll(i, { startOffsetHours: 0, endOffsetHours: Math.max(1, Number(e.target.value)) })} className={inputCls} />
                  <p className="text-xs text-subtle mt-1">
                  Startet, sobald die Spielphase abgeschlossen ist (oder per Widget-Knopf). Die Sieger-Belohnung ist fest (siehe oben).
                </p>
                </div>
                {event.series && (
                  <div>
                    <label className={labelCls}>Sieger — Tabellenpunkte <span className="text-subtle font-normal">(Reihentabelle)</span></label>
                    <NumberInput min={0} value={poll.winnerRankPoints}
                      onChange={e => updatePoll(i, { winnerRankPoints: Number(e.target.value) })} className={inputCls} />
                  </div>
                )}
              </div>
            ))}
          </div>

        </div>
  );
}
