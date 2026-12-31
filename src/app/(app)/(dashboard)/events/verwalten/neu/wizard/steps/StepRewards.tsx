"use client";
import { Plus, Trash2 } from "@/components/icons";
import { PollConfig, inputCls, inputStyle, labelCls } from "../shared";
import RewardRulesPanel from "@/components/RewardRulesPanel";
import PlaceMedal from "@/components/PlaceMedal";
import { MAX_POLLS_PER_EVENT } from "@/lib/reward-rules";
import { goalAllowance, ruleCategory } from "@/lib/event-rules-guard";
import type { EventWizard } from "../useEventWizard";
import { NumberInput } from "@/components/ui/NumberInput";
import AutoCompleteField from "@/components/events/AutoCompleteField";
import ReportGraceField from "@/components/events/ReportGraceField";
import CommunityGoalEditor from "@/components/CommunityGoalEditor";
import StatFieldEditor from "@/components/StatFieldEditor";
import PollVoteRewardFields from "@/components/PollVoteRewardFields";

// ── Step 3: Belohnungen (shared, with stat config for series tournament) ──────
export default function StepRewards({ w }: { w: EventWizard }) {
  const { seriesMode, statParticipationPts, setStatParticipationPts, statSpectatorParticipationPts, setStatSpectatorParticipationPts, statRows, polls, isEventMode, isSeriesMode, belongsToSeries, addPoll, updatePoll, removePoll } = w;
  const eventType = w.ruleEventType;
  const spectatorMode = w.ruleSpectatorMode;
  // Community-Ziele: nur Mods; bei Training auch Captain/Co-Captain (ohne Münzen) — lib/event-rules-guard.ts
  const goalRule = goalAllowance({ role: w.isAdmin ? "admin" : w.isCommunity ? "user" : "moderator", category: ruleCategory(w.ruleCategoryValue, w.teamBound), isTeamCaptain: w.teamBound });
  if (w.isBlocksChallenge) {
    return (
      <div className="rounded-control p-4 border border-line bg-surface-2 text-sm text-fg/90">
        Bei einer OMA-Blocks-Challenge gibt es keine Platzierungen — die Belohnung für alle mit Mindestbeitrag
        hast du schon in den Grunddaten festgelegt. Sie wird nach dem Ende automatisch ausgezahlt, wenn das Ziel erreicht ist.
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <RewardRulesPanel
        category={w.ruleCategoryValue} teamBound={w.teamBound} hasWinner={w.ruleEventType === "tournament"}
        spectatorMode={w.ruleSpectatorMode} isSeries={isSeriesMode}
        canEditPolls={!w.isCommunity} canEditPodium={w.isAdmin}
        special={w.specialRewards} onSpecialChange={w.setSpecialRewards}
        seasonBonus={w.seasonBonus} onSeasonBonusChange={w.setSeasonBonus}
        pollWinner={isSeriesMode ? w.pollWinner : w.eventPollWinner} onPollWinnerChange={w.setPollWinner} />

      {/* "Ohne Platzierung": gemeinsames Community-Ziel (legt eine Werte-Erfassung an, keine Platzierung) */}
      {isEventMode && eventType === "community" && !w.isBlocksEvent && seriesMode === "none" && goalRule !== "none" && (
        <div className="rounded-control p-4 border border-primary/20 bg-primary/5 space-y-3">
          <CommunityGoalEditor value={w.communityGoal} onChange={w.setCommunityGoal} statFields={w.statFields}
            rewardLimit={goalRule === "no_coins" ? 0 : null} hasEnd={!!w.endAt} />
          {goalRule === "no_coins" && <p className="text-xs text-subtle">Training: Community-Ziele ohne Münzen.</p>}
          {w.communityGoal.enabled && (
            <div>
              <p className="text-xs text-subtle uppercase tracking-wide mb-1.5">Erfasste Werte</p>
              <StatFieldEditor fields={w.statFields} onChange={w.setStatFields} isAvg={false} />
              <p className="text-xs text-subtle mt-1">
                Diese Werte trägst du (oder tragen die Teilnehmer per Screenshot) im Reiter „Spielplan“ ein. Eine Platzierung gibt es weiterhin nicht.
              </p>
              {w.isChallengeEvent && (
                <div className="mt-3 space-y-3">
                  <ReportGraceField value={w.reportGraceHours} onChange={w.setReportGraceHours} endAt={w.endDate} />
                  {!w.isCommunity && <AutoCompleteField value={w.autoComplete} onChange={w.setAutoComplete} />}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {isEventMode && eventType === "community" && seriesMode !== "none" && (
        <p className="text-xs text-subtle -mt-3 px-1">🎯 Ein Community-Ziel kommt bei Terminen einer Reihe aus der Reihe (Reiter „Ziel“ der Reihe).</p>
      )}

      {isSeriesMode && (
        <div className="rounded-control p-4 border border-indigo-500/20 bg-indigo-500/5 space-y-3">
          <p className="text-sm font-medium text-indigo-300">📊 Reihentabelle</p>
          <p className="text-xs text-subtle -mt-1">
            Die Reihentabelle der ganzen Reihe (Tabellenpunkte, über alle Events aufsummiert): Teilnahme plus
            die Punkte aus den Statistiken des vorigen Schritts.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Punkte pro Mitspieler-Teilnahme <span className="text-subtle font-normal">(Reihentabelle)</span></label>
              <NumberInput min="0" value={statParticipationPts}
                onChange={e => setStatParticipationPts(Number(e.target.value))}
                className={inputCls} style={inputStyle} />
            </div>
            {spectatorMode && (
              <div>
                <label className={labelCls}>Punkte pro Zuschauer-Teilnahme <span className="text-subtle font-normal">(Reihentabelle)</span></label>
                <NumberInput min="0" value={statSpectatorParticipationPts}
                  onChange={e => setStatSpectatorParticipationPts(Number(e.target.value))}
                  className={inputCls} style={inputStyle} />
              </div>
            )}
          </div>
          {eventType === "tournament" && (
            <div>
              <label className={labelCls}>Tabellenpunkte je Platz im Termin <span className="text-subtle font-normal">(Reihentabelle, 0 = keine)</span></label>
              <div className="grid grid-cols-3 gap-2">
                {w.eventPlacementPoints.map(p => (
                  <div key={p.place} className="flex items-center gap-1.5">
                    <PlaceMedal place={p.place} />
                    <NumberInput min="0" value={p.points} aria-label={`Tabellenpunkte Platz ${p.place}`}
                      onChange={e => w.setEventPlacementPoints(prev => prev.map(x => x.place === p.place ? { ...x, points: Math.max(0, Math.round(Number(e.target.value) || 0)) } : x))}
                      className={inputCls} style={inputStyle} />
                  </div>
                ))}
              </div>
              <p className="text-xs text-subtle mt-1">Für die Endplatzierung im jeweiligen Termin, bei Gleichstand bekommen alle den Wert ihres Platzes.</p>
            </div>
          )}
          <p className="text-xs text-subtle">
            Tabellenpunkte zählen nur in der Reihentabelle. Rang-Punkte gibt es pro Termin nach Platzierung (siehe oben).
          </p>
          {statRows.some(r => r.field.trim()) && (
            <p className="text-xs text-subtle">
              Punkte aus Statistiken (aus „Statistiken &amp; Events“):{" "}
              {statRows.filter(r => r.field.trim()).map(r => `${r.field} ×${r.pointsPer}`).join(" · ")}
            </p>
          )}
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-medium text-fg">Umfragen</p>
          {polls.length < MAX_POLLS_PER_EVENT && (
            <button type="button" onClick={addPoll}
              className="flex items-center gap-1 text-xs text-primary hover:text-primary-fg transition-colors">
              <Plus className="w-3.5 h-3.5" /> Hinzufügen
            </button>
          )}
        </div>
        {polls.length === 0 && <p className="text-xs text-subtle">Keine Umfragen konfiguriert.</p>}
        <div className="space-y-3">
          <PollVoteRewardFields polls={polls} inputCls={inputCls} inputStyle={inputStyle}
            showSeriesPoints={isSeriesMode || belongsToSeries}
            onChange={patch => polls.forEach((_, i) => updatePoll(i, patch))} />
          {polls.map((poll, i) => (
            <div key={i} className="rounded-control p-4 border border-violet-500/20 bg-violet-500/5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-violet-300">Umfrage {i + 1}</p>
                <button type="button" onClick={() => removePoll(i)} className="text-subtle hover:text-danger transition-colors">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelCls}>Label (z.B. MVP)</label>
                  <input type="text" value={poll.label} onChange={e => updatePoll(i, { label: e.target.value })}
                    placeholder="MVP" className={inputCls} style={inputStyle} />
                </div>
                <div>
                  <label className={labelCls}>Frage</label>
                  <input type="text" value={poll.question} onChange={e => updatePoll(i, { question: e.target.value })}
                    placeholder="Wer war der MVP?" className={inputCls} style={inputStyle} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelCls}>Wer darf abstimmen?</label>
                  <select value={poll.voterEligibility} onChange={e => updatePoll(i, { voterEligibility: e.target.value as PollConfig["voterEligibility"] })}
                    className={inputCls} style={inputStyle}>
                    <option value="all">Alle App-Mitglieder</option>
                    <option value="participants">Mitspieler + Zuschauer</option>
                    <option value="players">Nur Mitspieler</option>
                    <option value="spectators">Nur Zuschauer</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Antwortoptionen</label>
                  <select value={poll.answerType} onChange={e => updatePoll(i, { answerType: e.target.value as PollConfig["answerType"], customAnswers: [] })}
                    className={inputCls} style={inputStyle}>
                    <option value="players">Mitspieler des Events</option>
                    <option value="spectators">Zuschauer des Events</option>
                    <option value="custom">Eigene Antworten</option>
                  </select>
                </div>
              </div>
              {poll.answerType === "custom" && (
                <div>
                  <label className={labelCls}>Antworten (eine pro Zeile)</label>
                  <textarea rows={3}
                    value={poll.customAnswers.join("\n")}
                    onChange={e => updatePoll(i, { customAnswers: e.target.value.split("\n").map(s => s.trim()).filter(Boolean) })}
                    placeholder={"Option A\nOption B\nOption C"}
                    className={`${inputCls} resize-none`} style={inputStyle} />
                </div>
              )}
              {/* Dauer ab Ende der Spielphase (startOffsetHours bleibt 0, endOffsetHours = Dauer) */}
              <div>
                <label className={labelCls}>Dauer der Abstimmung (Std.)</label>
                <NumberInput min="1" value={Math.max(1, poll.endOffsetHours - poll.startOffsetHours)}
                  onChange={e => updatePoll(i, { startOffsetHours: 0, endOffsetHours: Math.max(1, Number(e.target.value)) })}
                  className={inputCls} style={inputStyle} />
                <p className="text-xs text-subtle mt-1">
                  Startet, sobald die Spielphase abgeschlossen ist (oder per Widget-Knopf). Die Sieger-Belohnung ist fest (siehe oben).
                </p>
              </div>
              {(isSeriesMode || belongsToSeries) && (
                <div>
                  <label className={labelCls}>Sieger — Tabellenpunkte <span className="text-subtle font-normal">(Reihentabelle)</span></label>
                  <NumberInput min="0" value={poll.winnerRankPoints}
                    onChange={e => updatePoll(i, { winnerRankPoints: Number(e.target.value) })}
                    className={inputCls} style={inputStyle} />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
