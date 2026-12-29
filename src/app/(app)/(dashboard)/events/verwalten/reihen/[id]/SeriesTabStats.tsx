"use client";
import { DOMINION_POINTS, DOMINION_STREAK } from "@/lib/reward-rules";
import { ruleCategory } from "@/lib/event-rules-guard";
import { Vote, Flame, Trophy } from "@/components/icons";
import { dominionTriggerOptions, DOMINION_SPECTATOR } from "@/lib/dominion-triggers";
import StatRowsEditor from "@/components/admin/StatRowsEditor";
import MatchParticipationField from "@/components/admin/MatchParticipationField";
import ScoreFactorEditor from "@/components/admin/ScoreFactorEditor";
import { SCORE_FACTOR_FORMAT } from "@/lib/score-factor";
import { deriveEventStatFields } from "@/lib/series-stat-fields";
import { EVENTPUNKTE_LABEL, TURNIERPUNKTE_STAT } from "@/lib/series-event-points";
import { inputCls, Section } from "./series-shared";
import type { SeriesDetail } from "./useSeriesDetail";
import { canPickDecidingStat, supportsMatchWin } from "@/lib/tournaments/stat-rounds";

/** Teil des Reiters "Wertung" (SeriesTabScoring): Statistiken, Sieger-Ermittlung, Dominion Bonus. */
export default function SeriesTabStats({ ctx }: { ctx: SeriesDetail }) {
  const { tableScoring, fixedFormat, isTournamentSeries, isArchived, statRows, setStatRows, statMatchParticipationPts, setStatMatchParticipationPts, scoreFactors, setScoreFactors, eventStatFields, winnerStatField, setWinnerStatField, dominionEnabled, setDominionEnabled, dominionTriggerStats, setDominionTriggerStats, dominionThreshold, setDominionThreshold, dominionSeriesPoints, setDominionSeriesPoints, polls, termTemplate, aliasSection } = ctx;
  const ruleCat = ruleCategory(ctx.category, !!ctx.squadId);
  // Eventpunkte wirken nur, wenn die Summe der Eventpunkte (oder niemand) den Sieger bestimmt —
  // entscheidet ein Stat (z. B. Kills), sind die Punkte am Stat reine Tabellenpunkte (lib/series-event-points.ts → eventPointsActive)
  const eventPointsUsed = !winnerStatField || winnerStatField === TURNIERPUNKTE_STAT;
  // 🏆 wirkt nur, wo die Statistiken den Platz bestimmen (nicht bei Turnierbaum, Liga und Durchschnitt)
  const deciderAvailable = isTournamentSeries && canPickDecidingStat(fixedFormat);
  return (
    <>
          <fieldset disabled={isArchived} className="space-y-4 min-w-0 border-0 p-0 m-0">
          {/* Statistiken — EINE Liste: wird in jedem Event erfasst, Punkte gelten für den Skill-Index im
              Event und (gleich oder mit ⇄ abweichend) für die Reihentabelle */}
          <Section title="Statistiken">
            <p className="text-xs text-subtle mb-2">
              {tableScoring
                ? <>Werden in jedem Event der Reihe erfasst. Die Punkte sind <strong className="text-muted">Tabellenpunkte</strong> für die Reihentabelle. {deciderAvailable
                    ? winnerStatField && winnerStatField !== TURNIERPUNKTE_STAT
                      ? <>Den Platz im Termin entscheidet „{winnerStatField}“ (🏆).</>
                      : <>Den Platz im Termin entscheidet die Summe der Stat-Punkte. Mit 🏆 entscheidet stattdessen ein einzelner Stat.</>
                    : <>Den Platz im Termin entscheidet das Format.</>} Den Sieg zählt die Tabelle automatisch unter „Event-Siege“, Punkte dafür legst du beim 1. Platz fest.</>
                : eventPointsUsed
                ? <>Werden in jedem Event der Reihe erfasst. Die Punkte sind <strong className="text-muted">Eventpunkte</strong> (ihre Summe entscheidet den Platz im Termin) und zählen gleichzeitig als <strong className="text-muted">Tabellenpunkte</strong> für die Reihentabelle — mit ⇄ legst du eigene Tabellenpunkte fest.</>
                : <>Werden in jedem Event der Reihe erfasst. Den Platz im Termin entscheidet „{winnerStatField}“ (Sieger-Ermittlung), daher sind die Punkte hier reine <strong className="text-muted">Tabellenpunkte</strong> für die Reihentabelle.</>}
              {" "}Zusatz-Stats nur für ein einzelnes Event ergänzt du dort im Reiter „Spielplan“.
            </p>
            <StatRowsEditor
              rows={statRows}
              onChange={rows => {
                setStatRows(rows);
                if (winnerStatField && winnerStatField !== TURNIERPUNKTE_STAT && !deriveEventStatFields(rows).includes(winnerStatField)) setWinnerStatField("");
              }}
              showLeagueOverride
              eventPointsUsed={eventPointsUsed}
              showLatestToggle
              tableScoring={tableScoring}
              decidingField={winnerStatField}
              onDecidingFieldChange={setWinnerStatField}
              showWinnerToggle={!tableScoring || deciderAvailable}
              // Match Wins gibt es nur bei Punktewertung/Durchschnittswerten (ohne festes Format: je Termin möglich)
              showMatchWinToggle={isTournamentSeries && (!fixedFormat || supportsMatchWin(fixedFormat))}
            />
            <MatchParticipationField value={statMatchParticipationPts} onChange={setStatMatchParticipationPts} tableScoring={tableScoring} className={inputCls} />
            {isTournamentSeries && (!fixedFormat || fixedFormat === SCORE_FACTOR_FORMAT) && (
              <div className="mt-3 pt-3 border-t border-line">
                <ScoreFactorEditor value={scoreFactors} onChange={setScoreFactors} statFields={eventStatFields} tableScoring={tableScoring}
                  warning={!tableScoring && !eventPointsUsed ? `Den Platz im Termin entscheidet „${winnerStatField}“, nicht die Eventpunkte. Multiplikatoren wirken erst, wenn du die Sieger-Ermittlung auf Eventpunkte stellst.` : null}
                  hint={fixedFormat ? "Einzelne Termine können abweichen (Reiter „Spielplan“)." : "Gilt für Termine im Skill-Index-Modus, einzelne können abweichen (Reiter „Spielplan“)."} />
              </div>
            )}
          </Section>

          {/* Nur ohne festes Spiel — sonst entscheidet das 🏆 an der Statistik */}
          {!tableScoring && eventStatFields.length > 0 && (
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

          {/* Dominion Bonus — nur Turnier und Special, nur Tabellenpunkte (lib/event-rules-guard.ts) */}
          {(ruleCat === "competitive" || ruleCat === "special" || dominionEnabled) && (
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
                  {dominionThreshold === DOMINION_STREAK && dominionSeriesPoints === DOMINION_POINTS ? (
                    <p className="text-xs text-amber-300">Feste Regel: {DOMINION_STREAK}× in Folge → {DOMINION_POINTS} Tabellenpunkte.</p>
                  ) : (
                    <div className="space-y-1.5">
                      <p className="text-xs text-amber-200/80">
                        Bisherige Einstellung: {dominionThreshold}× in Folge → {dominionSeriesPoints} Tabellenpunkte. Sie gilt bis zum Saisonende weiter, solange du sie nicht änderst.
                      </p>
                      <button type="button" onClick={() => { setDominionThreshold(DOMINION_STREAK); setDominionSeriesPoints(DOMINION_POINTS); }}
                        className="text-xs rounded-control border border-warning/30 px-2.5 py-1.5 text-amber-300 hover:bg-amber-500/10 max-lg:min-h-10">
                        Auf feste Regel umstellen ({DOMINION_STREAK}× → {DOMINION_POINTS} Tabellenpunkte)
                      </button>
                    </div>
                  )}
                  <p className="text-xs text-subtle">Nur Tabellenpunkte für die Reihentabelle — keine Münzen und keine Rang-Punkte.</p>
                </div>
              )}
            </div>
          </Section>
          )}

          </fieldset>
          {aliasSection}

          </>
  );
}
