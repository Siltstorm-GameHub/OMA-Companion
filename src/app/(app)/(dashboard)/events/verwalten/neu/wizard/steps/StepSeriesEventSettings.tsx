"use client";
import { Check } from "@/components/icons";
import StatRowsEditor from "@/components/admin/StatRowsEditor";
import MatchParticipationField from "@/components/admin/MatchParticipationField";
import TournamentTemplateEditor from "@/components/TournamentTemplateEditor";
import SeriesGoalEditor from "@/components/SeriesGoalEditor";
import { EVENTPUNKTE_LABEL, TURNIERPUNKTE_STAT } from "@/lib/series-event-points";
import { inputCls, inputStyle, labelCls } from "../shared";
import type { EventWizard } from "../useEventWizard";
import { dominionTriggerOptions } from "@/lib/dominion-triggers";
import ScoreFactorEditor from "@/components/admin/ScoreFactorEditor";
import { SCORE_FACTOR_FORMAT } from "@/lib/score-factor";
import { canPickDecidingStat, supportsMatchWin } from "@/lib/tournaments/stat-rounds";

// ── Step 3 (Series): Statistiken & Events ────────────────────────────────────
// EINE Statistik-Liste für die ganze Reihe: Was hier steht, wird in jedem Event erfasst, zählt mit
// den Punkten für den Skill-Index im Event und — gleich oder mit ⇄ abweichend — für die
// Reihentabelle. Einzelne Events können im Reiter "Turnier" eigene Zusatz-Stats ergänzen.
export default function StepSeriesEventSettings({ w }: { w: EventWizard }) {
  const { statMatchParticipationPts, setStatMatchParticipationPts, eventType, seriesFormat, tournamentTemplate, setTournamentTemplate, spectatorMode, variousGames, statRows, setStatRows, polls, eventStatFields, winnerStatField, setWinnerStatField, dominionEnabled, setDominionEnabled, dominionTriggerStats, setDominionTriggerStats, dominionThreshold, dominionSeriesPoints } = w;
  const winnerStatKeys = statRows.filter(r => r.isWinnerStat).map(r => r.field);
  const matchWinStatKeys = statRows.filter(r => r.isMatchWinStat).map(r => r.field);
  // Eventpunkte wirken nur, wenn ihre Summe (oder niemand) den Sieger bestimmt — sonst sind die Punkte reine Tabellenpunkte
  const eventPointsUsed = !winnerStatField || winnerStatField === TURNIERPUNKTE_STAT;
  // Festes Spiel: nur Tabellenpunkte, 🏆 markiert den entscheidenden Stat (lib/table-scoring.ts)
  const tableScoring = !variousGames;
  const deciderAvailable = eventType === "tournament" && canPickDecidingStat(seriesFormat);
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-lg">📋</span>
          <h2 className="text-base font-semibold text-fg">Statistiken &amp; Events</h2>
        </div>
        <p className="text-xs text-subtle">
          Vorlage für alle Events dieser Reihe. Wird beim Anlegen neuer Events und beim Abschluss automatisch übernommen.
        </p>
      </div>

      <div className="rounded-control p-4 border border-warning/30 bg-amber-500/5 space-y-2">
        <p className="text-sm font-medium text-amber-300">Statistiken</p>
        <p className="text-xs text-subtle">
          {!tableScoring && <>Diese Werte trägst du <strong className="text-muted">in jedem Event</strong> ein.{" "}</>}
          {tableScoring
            ? <>Werden in jedem Event der Reihe erfasst. Die Punkte sind <strong className="text-muted">Tabellenpunkte</strong> für die Reihentabelle. {deciderAvailable
                ? winnerStatField && winnerStatField !== TURNIERPUNKTE_STAT
                  ? <>Den Platz im Termin entscheidet „{winnerStatField}“ (🏆).</>
                  : <>Den Platz im Termin entscheidet die Summe der Stat-Punkte. Mit 🏆 entscheidet stattdessen ein einzelner Stat.</>
                : <>Den Platz im Termin entscheidet das Format.</>} Den Sieg zählt die Tabelle automatisch unter „Event-Siege“, Punkte dafür legst du beim 1. Platz fest.</>
            : eventPointsUsed
            ? <>Die Punkte pro Einheit sind <strong className="text-muted">Eventpunkte</strong> (ihre Summe entscheidet den Platz im Termin) und zählen gleichzeitig als <strong className="text-muted">Tabellenpunkte</strong> für die Reihentabelle — mit ⇄ legst du eigene Tabellenpunkte fest.</>
            : <>Den Platz im Termin entscheidet „{winnerStatField}“ (Sieger-Ermittlung unten), daher sind die Punkte pro Einheit reine <strong className="text-muted">Tabellenpunkte</strong> für die Reihentabelle.</>}
          {" "}„Teilnahme“ wird automatisch gezählt.
        </p>
        {variousGames && (
          <p className="text-xs text-muted rounded-control px-3 py-2 border border-line bg-surface-2">
            Bei wechselnden Spielen: Lege hier nur Stats an, die es in jedem Spiel gibt. Spielspezifische Stats ergänzt
            du im jeweiligen Event (Reiter „Spielplan“) — die zählen dann nur im Event, nicht für die Reihentabelle.
          </p>
        )}
        <StatRowsEditor
          rows={statRows}
          onChange={rows => {
            setStatRows(rows);
            if (winnerStatField && winnerStatField !== TURNIERPUNKTE_STAT && !rows.some(r => r.field === winnerStatField && !r.isWinnerStat && !r.isMatchWinStat)) setWinnerStatField("");
          }}
          showWinnerToggle={eventType === "tournament" && (!tableScoring || deciderAvailable)}
          tableScoring={tableScoring}
          decidingField={winnerStatField}
          onDecidingFieldChange={setWinnerStatField}
          // Match Wins gibt es nur bei Punktewertung/Durchschnittswerten (bzw. wechselnden Spielen/Formaten)
          showMatchWinToggle={eventType === "tournament" && (variousGames || supportsMatchWin(seriesFormat))}
          showLeagueOverride
          eventPointsUsed={eventPointsUsed}
          showLatestToggle
          accentClassName="text-amber-400 hover:text-amber-300"
          inputClassName={inputCls}
          inputStyle={inputStyle}
        />
        {eventType === "tournament" && (variousGames || supportsMatchWin(seriesFormat)) && (
          <p className="text-xs text-muted rounded-control px-3 py-2 border border-line bg-surface-2">
            ⚔️ Match Win: Im Skill-Index-Modus und bei Durchschnittswerten markierst du pro Runde, wer sie gewonnen hat. Setzt du
            bei einem Stat (z. B. „Siege“) das ⚔️, zählt jeder Match Win dort +1 und bringt dessen Punkte in Event und Reihentabelle.
          </p>
        )}
        {eventType === "tournament" && (
          <MatchParticipationField tableScoring={tableScoring} value={statMatchParticipationPts} onChange={setStatMatchParticipationPts}
            className={inputCls} style={inputStyle} />
        )}
        {eventType === "tournament" && (variousGames || seriesFormat === SCORE_FACTOR_FORMAT) && (
          <div className="mt-3 pt-3 border-t border-line">
            <ScoreFactorEditor tableScoring={tableScoring} value={w.scoreFactors} onChange={w.setScoreFactors} statFields={eventStatFields}
              warning={!tableScoring && !eventPointsUsed ? `Den Platz im Termin entscheidet „${winnerStatField}“, nicht die Eventpunkte. Multiplikatoren wirken erst, wenn du die Sieger-Ermittlung auf Eventpunkte stellst.` : null}
              hint={variousGames ? "Gilt für Termine im Skill-Index-Modus, einzelne können abweichen." : "Einzelne Termine können abweichen."} />
          </div>
        )}
      </div>

      {!tableScoring && eventStatFields.length > 0 && (
        <div className="rounded-control p-4 border border-primary/20 bg-primary/5 space-y-3">
          <p className="text-sm font-medium text-primary-fg">🏆 Sieger-Ermittlung</p>
          <p className="text-xs text-subtle">
            Welcher Stat bestimmt den Sieger eines Events? Der Spieler mit dem höchsten Wert gewinnt.
          </p>
          <div>
            <label className={labelCls}>Sieger-Stat</label>
            <select value={winnerStatField} onChange={e => setWinnerStatField(e.target.value)}
              className={inputCls} style={inputStyle}>
              <option value="">– Kein / manuell festlegen –</option>
              {eventStatFields.map(f => <option key={f} value={f}>{f}</option>)}
              <option value={TURNIERPUNKTE_STAT}>{EVENTPUNKTE_LABEL} (Summe der Stat-Punkte im Event)</option>
            </select>
          </div>
          {winnerStatKeys.length > 0 && (
            <p className="text-xs text-primary">
              🏆 +1 für den Event-Sieger auf: {winnerStatKeys.join(", ")}
            </p>
          )}
          {matchWinStatKeys.length > 0 && (
            <p className="text-xs text-primary">
              ⚔️ +1 pro Match Win (aus einzelnen Runden) auf: {matchWinStatKeys.join(", ")}
            </p>
          )}
        </div>
      )}

      {/* "Ohne Platzierung": gemeinsames Ziel je Termin — legt für alle Termine eine Werte-Erfassung an */}
      {eventType === "community" && (
        <div className="rounded-control p-4 border border-primary/20 bg-primary/[0.04] space-y-2">
          <p className="text-sm font-semibold text-primary-fg">🎯 Community-Ziel (optional)</p>
          {eventStatFields.length === 0 ? (
            <p className="text-xs text-subtle">Lege oben unter „Statistiken“ fest, welche Werte gezählt werden (z. B. Tore). Dann kannst du hier ein gemeinsames Ziel setzen.</p>
          ) : (
            <SeriesGoalEditor format="coop_stats" value={tournamentTemplate} onChange={setTournamentTemplate} statFields={eventStatFields}
              rewardLimit={w.ruleCategoryValue === "training" ? 0 : null} seriesPointsLimit={null} />
          )}
        </div>
      )}

      {eventType === "tournament" && (
        <div className="rounded-control p-4 border border-primary/20 bg-primary/[0.04] space-y-3">
          <div>
            <p className="text-sm font-semibold text-primary-fg">Turniervorlage</p>
            <p className="text-xs text-subtle">
              Jeder Termin der Reihe übernimmt diese Turnier-Einstellungen. Im einzelnen Turnier bleiben sie änderbar.
            </p>
          </div>
          <TournamentTemplateEditor format={variousGames ? null : seriesFormat} value={tournamentTemplate} onChange={setTournamentTemplate} statFields={eventStatFields}
            goalRewardLimit={w.ruleCategoryValue === "training" ? 0 : null} goalSeriesPointsLimit={null} />
        </div>
      )}

      {/* Dominion Bonus — nur Turnier und Special, nur Tabellenpunkte (lib/event-rules-guard.ts) */}
      {(w.ruleCategoryValue === "competitive" || w.ruleCategoryValue === "special") && (
      <div className="rounded-control p-4 border border-coin/40 bg-coin-soft space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-coin">⚡ Dominion Bonus</p>
            <p className="text-xs text-subtle mt-0.5">
              Tabellenpunkte für Spieler, die einen Auslöser mehrmals in Folge erreichen (z.B. 3× Eventsieg). Keine Münzen, keine Rang-Punkte — die Punkte zählen in der Reihentabelle.
            </p>
          </div>
          <button type="button" onClick={() => setDominionEnabled(p => !p)}
            className={`relative w-10 h-5 rounded-full transition-colors flex-shrink-0 ${dominionEnabled ? "bg-yellow-500" : "bg-gray-700"}`}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${dominionEnabled ? "left-5" : "left-0.5"}`} />
          </button>
        </div>

        {dominionEnabled && (
          <div className="space-y-3 pt-1">
            <div>
              <label className={labelCls}>Trigger-Stats <span className="text-subtle font-normal">(mind. eine muss X-mal in Folge eintreten)</span></label>
              {(() => {
                const allTracked = dominionTriggerOptions({
                  statFields: [...winnerStatKeys, ...eventStatFields],
                  pollLabels: polls.map(p => p.label),
                  spectators: !!spectatorMode,
                });
                return allTracked.length > 0 ? (
                  <div className="space-y-1.5">
                    {allTracked.map(({ key: f, kind }) => {
                      const checked = dominionTriggerStats.includes(f);
                      return (
                        <button key={f} type="button"
                          onClick={() => setDominionTriggerStats(prev =>
                            checked ? prev.filter(s => s !== f) : [...prev, f]
                          )}
                          className={`w-full flex items-center gap-3 rounded-control px-3 py-2 border text-xs text-left transition-all ${
                            checked ? "border-coin/40 bg-coin-soft text-coin" : "border-line-strong bg-line text-muted"
                          }`}>
                          <div className={`w-3.5 h-3.5 rounded border flex-shrink-0 flex items-center justify-center ${checked ? "border-yellow-400 bg-yellow-500" : "border-gray-600"}`}>
                            {checked && <Check className="w-2.5 h-2.5 text-fg" />}
                          </div>
                          {f}
                          {kind === "event_win" && <span className="text-subtle">· Termin gewonnen</span>}
                          {kind === "poll" && <span className="text-subtle">· Umfrage gewonnen</span>}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-amber-500/80 rounded-control px-3 py-2 border border-warning/30 bg-amber-500/5">
                    Noch keine summierten Stats konfiguriert. Lege oben Statistiken an oder im nächsten Schritt Umfragen.
                  </p>
                );
              })()}
            </div>
            <p className="text-xs text-subtle">Feste Regel: {dominionThreshold}× in Folge → {dominionSeriesPoints} Tabellenpunkte.</p>
            {dominionTriggerStats.length > 0 && (
              <p className="text-xs text-coin">
                Bei {dominionThreshold}× mind. eine von [{dominionTriggerStats.join(", ")}] in Folge: +{dominionSeriesPoints} Tabellenpunkte. Wird in der Reihentabelle als „Dominion Bonus“ gezählt.
              </p>
            )}
          </div>
        )}
      </div>
      )}

    </div>
  );
}
