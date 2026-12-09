"use client";
import SeriesTabLegacy from "./SeriesTabLegacy";
import { Coins, Vote, Flame, Trophy } from "@/components/icons";
import { dominionTriggerOptions, DOMINION_SPECTATOR } from "@/lib/dominion-triggers";
import RankPointsIcon from "@/components/RankPointsIcon";
import StatRowsEditor from "@/components/admin/StatRowsEditor";
import MatchParticipationField from "@/components/admin/MatchParticipationField";
import { deriveEventStatFields } from "@/lib/series-stat-fields";
import { EVENTPUNKTE_LABEL, TURNIERPUNKTE_STAT } from "@/lib/series-event-points";
import { NumberInput } from "@/components/ui/NumberInput";
import { inputCls, Section } from "./series-shared";
import { LimitHint } from "../../neu/wizard/shared";
import type { SeriesDetail } from "./useSeriesDetail";
import { supportsMatchWin } from "@/lib/tournaments/stat-rounds";

/** Reiter "Stats & Bonus": Statistiken, Sieger-Ermittlung, Dominion Bonus. */
export default function SeriesTabStats({ ctx }: { ctx: SeriesDetail }) {
  const { fixedFormat, isTournamentSeries, isModerator, rewardLimits, isArchived, statRows, setStatRows, statMatchParticipationPts, setStatMatchParticipationPts, eventStatFields, winnerStatField, setWinnerStatField, dominionEnabled, setDominionEnabled, dominionTriggerStats, setDominionTriggerStats, dominionThreshold, setDominionThreshold, dominionCoins, setDominionCoins, dominionSeriesPoints, setDominionSeriesPoints, polls, termTemplate, lockedNotice, aliasSection } = ctx;
  return (
    <>
          {lockedNotice}
          <fieldset disabled={isArchived} className="space-y-4 min-w-0 border-0 p-0 m-0">
          {/* Statistiken — EINE Liste: wird in jedem Event erfasst, Punkte gelten für den Skill-Index im
              Event und (gleich oder mit ⇄ abweichend) für die Reihentabelle */}
          <Section title="Statistiken">
            <p className="text-xs text-subtle mb-2">
              Werden in jedem Event der Reihe erfasst. Die Punkte gelten im Event (Eventpunkte) und in der
              Reihentabelle — mit ⇄ legst du für die Reihentabelle eigene Punkte fest. Zusatz-Stats nur für ein
              einzelnes Event ergänzt du dort im Reiter „Spielplan“.
            </p>
            <StatRowsEditor
              rows={statRows}
              onChange={rows => {
                setStatRows(rows);
                if (winnerStatField && winnerStatField !== TURNIERPUNKTE_STAT && !deriveEventStatFields(rows).includes(winnerStatField)) setWinnerStatField("");
              }}
              showLeagueOverride
              showLatestToggle
              // Match Wins gibt es nur bei Punktewertung/Durchschnittswerten (ohne festes Format: je Termin möglich)
              showMatchWinToggle={isTournamentSeries && (!fixedFormat || supportsMatchWin(fixedFormat))}
            />
            <MatchParticipationField value={statMatchParticipationPts} onChange={setStatMatchParticipationPts} className={inputCls} />
          </Section>

          {eventStatFields.length > 0 && (
            <Section title="Sieger-Ermittlung">
              <p className="text-xs text-subtle mb-2">
                Welcher Stat bestimmt den Sieger eines Events? Der Spieler mit dem höchsten Wert gewinnt.
              </p>
              <select value={winnerStatField} onChange={e => setWinnerStatField(e.target.value)} className={inputCls}>
                <option value="">– Kein / manuell festlegen –</option>
                {eventStatFields.map(f => <option key={f} value={f}>{f}</option>)}
                <option value={TURNIERPUNKTE_STAT}>{EVENTPUNKTE_LABEL} (Summe der Stat-Punkte im Event)</option>
              </select>
            </Section>
          )}

          {/* Dominion Bonus */}
          <Section title="Dominion Bonus">
            <div className="space-y-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={dominionEnabled} onChange={e => setDominionEnabled(e.target.checked)}
                  className="rounded accent-amber-500" />
                <span className="text-sm text-fg/90 flex items-center gap-1.5"><Flame className="w-3.5 h-3.5 text-amber-400" /> Dominion Bonus aktivieren</span>
              </label>
              {dominionEnabled && (
                <div className="space-y-3 pl-1">
                  <div>
                    <p className="text-xs text-subtle mb-1.5">Auslöser (mind. einer muss bei jedem Termin der Serie erfüllt sein)</p>
                    <div className="flex flex-wrap gap-2">
                      {dominionTriggerOptions({
                        statFields: statRows.map(r => r.field),
                        pollLabels: polls.map(p => p.label),
                        // Zuschauer-Auslöser nur anbieten, wenn Termine Zuschauer haben (oder er schon gewählt ist)
                        spectators: termTemplate.spectatorMode || dominionTriggerStats.includes(DOMINION_SPECTATOR),
                      }).map(({ key, kind }) => (
                        <button key={`${kind}:${key}`} type="button"
                          onClick={() => setDominionTriggerStats(prev =>
                            prev.includes(key) ? prev.filter(s => s !== key) : [...prev, key]
                          )}
                          title={kind === "event_win" ? "Termin gewonnen" : kind === "poll" ? "Umfragesieg" : undefined}
                          className={`text-xs px-2 py-1 rounded-control border transition-colors flex items-center gap-1 ${
                            dominionTriggerStats.includes(key)
                              ? "text-amber-300 bg-amber-500/10 border-warning/30"
                              : "text-subtle border-line hover:border-line-strong"
                          } max-lg:min-h-10`}
                        >
                          {kind === "event_win" && <Trophy className="w-3 h-3" />}
                          {kind === "poll" && <Vote className="w-3 h-3" />}
                          {key}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-xs text-subtle mb-1 block">Streak-Schwelle</label>
                      <NumberInput min={1} value={dominionThreshold}
                        onChange={e => setDominionThreshold(Number(e.target.value))} className={inputCls} />
                    </div>
                    <div>
                      <label className="text-xs text-subtle mb-1 flex items-center gap-1"><Coins className="w-3 h-3 text-amber-400" /> Münzen</label>
                      <NumberInput min={0} value={dominionCoins}
                        onChange={e => setDominionCoins(Number(e.target.value))} className={inputCls} />
                      <LimitHint value={dominionCoins} max={rewardLimits?.dominionCoins} />
                    </div>
                    <div>
                      <label className="text-xs text-subtle mb-1 flex items-center gap-1"><RankPointsIcon size={12} /> Tabellenpkt.</label>
                      <NumberInput min={0} value={dominionSeriesPoints}
                        onChange={e => setDominionSeriesPoints(Number(e.target.value))} className={inputCls} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Section>

          </fieldset>
          {aliasSection}

          {/* Selten gebraucht: Altstand aus der Zeit vor der App (nur Mods) — eingeklappt */}
          {isModerator && (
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
