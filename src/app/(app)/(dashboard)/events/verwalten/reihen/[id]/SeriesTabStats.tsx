"use client";
import { ruleCategory } from "@/lib/event-rules-guard";
import SeriesTabLegacy from "./SeriesTabLegacy";
import { Vote, Flame, Trophy } from "@/components/icons";
import { dominionTriggerOptions, DOMINION_SPECTATOR } from "@/lib/dominion-triggers";
import StatRowsEditor from "@/components/admin/StatRowsEditor";
import MatchParticipationField from "@/components/admin/MatchParticipationField";
import { deriveEventStatFields } from "@/lib/series-stat-fields";
import { EVENTPUNKTE_LABEL, TURNIERPUNKTE_STAT } from "@/lib/series-event-points";
import { inputCls, Section } from "./series-shared";
import type { SeriesDetail } from "./useSeriesDetail";
import { supportsMatchWin } from "@/lib/tournaments/stat-rounds";

/** Reiter "Stats & Bonus": Statistiken, Sieger-Ermittlung, Dominion Bonus. */
export default function SeriesTabStats({ ctx }: { ctx: SeriesDetail }) {
  const { fixedFormat, isTournamentSeries, isModerator, isArchived, statRows, setStatRows, statMatchParticipationPts, setStatMatchParticipationPts, eventStatFields, winnerStatField, setWinnerStatField, dominionEnabled, setDominionEnabled, dominionTriggerStats, setDominionTriggerStats, dominionThreshold, setDominionThreshold, setDominionCoins, dominionSeriesPoints, setDominionSeriesPoints, polls, termTemplate, lockedNotice, aliasSection } = ctx;
  const ruleCat = ruleCategory(ctx.category, !!ctx.squadId);
  // Eventpunkte wirken nur, wenn die Summe der Eventpunkte (oder niemand) den Sieger bestimmt —
  // entscheidet ein Stat (z. B. Kills), sind die Punkte am Stat reine Tabellenpunkte (lib/series-event-points.ts → eventPointsActive)
  const eventPointsUsed = !winnerStatField || winnerStatField === TURNIERPUNKTE_STAT;
  return (
    <>
          {lockedNotice}
          <fieldset disabled={isArchived} className="space-y-4 min-w-0 border-0 p-0 m-0">
          {/* Statistiken — EINE Liste: wird in jedem Event erfasst, Punkte gelten für den Skill-Index im
              Event und (gleich oder mit ⇄ abweichend) für die Reihentabelle */}
          <Section title="Statistiken">
            <p className="text-xs text-subtle mb-2">
              {eventPointsUsed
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
                  <div className="flex gap-2">
                    {([3, 5] as const).map(n => {
                      const on = dominionThreshold === n && dominionSeriesPoints === n;
                      return (
                        <button key={n} type="button" aria-pressed={on}
                          onClick={() => { setDominionThreshold(n); setDominionSeriesPoints(n); setDominionCoins(0); }}
                          className={`flex-1 rounded-control border px-3 py-2 text-xs text-left transition-colors ${on ? "border-warning/50 bg-amber-500/10 text-amber-300" : "border-line text-subtle hover:border-line-strong"}`}>
                          <span className="block text-sm font-semibold">{n}er-Bonus</span>
                          {n}× in Folge → {n} Tabellenpunkte
                        </button>
                      );
                    })}
                  </div>
                  {!((dominionThreshold === 3 || dominionThreshold === 5) && dominionSeriesPoints === dominionThreshold) && (
                    <p className="text-xs text-amber-200/80">
                      Bisherige Einstellung: {dominionThreshold}× in Folge → {dominionSeriesPoints} Tabellenpunkte. Sie gilt bis zum Saisonende weiter, solange du sie nicht änderst.
                    </p>
                  )}
                  <p className="text-xs text-subtle">Nur Tabellenpunkte für die Reihentabelle — keine Münzen und keine Rang-Punkte.</p>
                </div>
              )}
            </div>
          </Section>
          )}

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
