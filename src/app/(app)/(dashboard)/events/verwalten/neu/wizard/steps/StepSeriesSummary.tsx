"use client";
import { describeEventRewards, rewardEventTypeOf, SPECIAL_BONUS_FACTOR, seasonBonusPayout } from "@/lib/reward-rules";
import { isBlocksGame } from "@/lib/oma-original";
import { GENRES } from "@/lib/app-icons";
import AppIcon from "@/components/AppIcon";
import { formatBerlinDateTime } from "@/lib/time";
import { reportGraceLabel } from "@/lib/report-grace";
import { MODE_LABEL, TERM_LABEL, describeSchedule } from "@/lib/series-schedule";
import { CATEGORIES, FORMATS } from "../shared";
import type { EventWizard } from "../useEventWizard";
import { gateSummary } from "@/lib/registration-gate";
import { seasonChanges } from "../seasonDiff";
import { statDisplayName, TURNIERPUNKTE_STAT } from "@/lib/series-event-points";
import { canPickDecidingStat } from "@/lib/tournaments/stat-rounds";

// ── Step 4 (Series): Zusammenfassung ──────────────────────────────────────────
export default function StepSeriesSummary({ w }: { w: EventWizard }) {
  const { seasonPrefill, variousGames, statParticipationPts, statSpectatorParticipationPts, statMatchParticipationPts, dominionEnabled, dominionTriggerStats, dominionThreshold, dominionSeriesPoints, tournamentTemplate, squads, category, eventType, spectatorMode, seriesName, fixedGame, fixedGenre, seriesDiscordId, seriesFormat, schedule, createFirstEvent, statRows, seriesHidden, seriesRegistrationLocked, seriesSquadId, eventStatFields, winnerStatField, eventPlacementPoints, polls, isSeriesMode } = w;
  const catCfg   = CATEGORIES.find(c => c.value === category);
  const genreCfg = fixedGenre ? GENRES.find(g => g.value === fixedGenre) : null;
  const term = TERM_LABEL[schedule.mode];
  const firstCreated = !!schedule.rhythm || createFirstEvent;
  // Neue Saison: was ist anders als in der Vorsaison?
  const changes = seasonPrefill ? seasonChanges(seasonPrefill, {
    name: seriesName, category, eventType, variousGames, fixedGame, gameVote: variousGames && w.gameVoteEnabled, seriesFormat, schedule, spectatorMode,
    statParticipationPts, statSpectatorParticipationPts, statMatchParticipationPts, scoreFactors: w.scoreFactors, statRows, eventStatFields, winnerStatField,
    eventPlacementPoints, polls,
    dominion: { enabled: dominionEnabled, triggerStats: dominionTriggerStats, threshold: dominionThreshold, seriesPoints: dominionSeriesPoints },
    seriesHidden, seriesRegistrationLocked, registrationGate: w.seriesGateAvail ? w.seriesGate : null, seriesSquadId, tournamentTemplate,
  }) : [];
  return (
    <div className="space-y-4">
      {seasonPrefill && (
        <div className={`rounded-control p-4 border text-sm space-y-1.5 ${changes.length > 0 ? "border-warning/30 bg-warning-soft" : "border-line bg-surface-2"}`}>
          <p className="text-xs font-semibold uppercase tracking-wider mb-1 text-amber-300">
            Gegenüber „{seasonPrefill.oldSeriesName}“ {changes.length > 0 ? `geändert (${changes.length})` : "unverändert"}
          </p>
          {changes.length === 0 ? (
            <p className="text-xs text-subtle">Alle Einstellungen werden 1:1 aus der Vorsaison übernommen.</p>
          ) : (
            <ul className="space-y-0.5">
              {changes.map((c, i) => <li key={i} className="text-xs text-fg/90">• {c}</li>)}
            </ul>
          )}
        </div>
      )}
      <div className={`rounded-card p-5 border-2 ${catCfg?.border ?? ""} ${catCfg?.bg ?? ""}`}>
        <div className="flex items-center gap-3 mb-3">
          <span className="text-2xl">🔁</span>
          {catCfg && <AppIcon kind="category" name={catCfg.value} size={40} className="text-3xl" />}
          <div>
            <p className={`text-lg font-bold ${catCfg?.color}`}>{seriesName || "Eventreihe"}</p>
            <p className="text-xs text-subtle">{MODE_LABEL[schedule.mode]} · {catCfg?.label} · {eventType === "tournament" ? "Turnier" : "Community"}</p>
          </div>
        </div>
        <div className="space-y-1 text-sm text-fg/90">
          {fixedGame && <p>🎮 {fixedGame}{genreCfg ? ` · ${genreCfg.label}` : ""}</p>}
          {variousGames && w.gameVoteEnabled && !w.isCommunity && (
            <p>🗳️ Spiel per Abstimmung · {w.gameVoteCfg.opensMode === "on_create" ? "ab Anlegen des Termins" : `ab ${w.gameVoteCfg.opensDaysBefore} Tagen vor Start`} bis {w.gameVoteCfg.closesHoursBefore} Std. vor Start</p>
          )}
          {eventType === "tournament" && <p>⚔️ Format: {FORMATS.find(f => f.value === seriesFormat)?.label}</p>}
          <p>🔄 {describeSchedule(schedule)}</p>
          {schedule.mode === "runden" && <p>⏳ Ergebnisse melden: {reportGraceLabel(schedule.reportGraceHours)}{schedule.autoComplete ? " · Runden werden automatisch abgeschlossen" : ""}</p>}
          {firstCreated && <p>📅 {schedule.mode === "runden" ? "Erste Runde" : "Erster Termin"}: {formatBerlinDateTime(schedule.anchorAt, { dateStyle: "medium", timeStyle: "short" })}</p>}
          {schedule.rhythm && <p>📋 Immer {schedule.aheadCount === 1 ? (schedule.mode === "runden" ? "die nächste Runde" : "der nächste Termin") : `die nächsten ${schedule.aheadCount} ${term.many}`} im Voraus angelegt{schedule.carryParticipants ? " · Teilnehmer werden übernommen" : ""}</p>}
          {schedule.rhythm && schedule.end.type !== "none" && <p>⏹️ Ende: {schedule.end.type === "date" ? formatBerlinDateTime(schedule.end.at, { dateStyle: "medium" }) : `nach ${schedule.end.count} ${term.many}`}</p>}
          {!firstCreated && <p>📋 Noch kein Termin — Termine legst du in der Reihe einzeln an</p>}
          {seriesDiscordId && <p>📢 Kanal: {seriesDiscordId}</p>}
          {spectatorMode && <p>👁️ Zuschauer-Standard aktiv</p>}
          {((w.seriesOmaOriginal && !w.isCommunity) || (!w.variousGames && isBlocksGame(w.fixedGame))) && <p className="text-primary-fg font-semibold">OMA Original · Logo auf allen Termin-Covern</p>}
          {seriesHidden && <p className="text-primary-fg">🔒 Unsichtbar – wird nicht veröffentlicht</p>}
          {seriesRegistrationLocked && <p className="text-primary-fg">🔐 Selbst-Anmeldung deaktiviert</p>}
          {w.seriesGateAvail && w.seriesGate?.approval && <p className="text-primary-fg">✅ {gateSummary(w.seriesGate, true)}</p>}
          {seriesSquadId && <p className="text-primary-fg">🛡️ Nur für Team: {squads.find(s => s.id === seriesSquadId)?.name}</p>}
        </div>
      </div>
      <div className="rounded-control p-4 border border-line bg-surface-2 text-sm space-y-1.5 text-muted">
        <p className="text-xs text-subtle font-semibold uppercase tracking-wider mb-2">Standard-Belohnungen</p>
        {describeEventRewards({ category: w.ruleCategoryValue, teamBound: w.teamBound, hasWinner: w.ruleEventType === "tournament", spectatorMode: w.ruleSpectatorMode, special: w.specialRewards, pollWinner: w.pollWinner }).map(line => (
          <p key={line}>{line}</p>
        ))}
        {(w.ruleCategoryValue === "special" || w.ruleCategoryValue === "competitive") && !w.teamBound && w.seasonBonus.some(b => b.coins + b.rankPoints > 0) && (
          <p>🏆 Saisonbonus{w.ruleCategoryValue === "special" ? ` (mit Special-Bonus ×${SPECIAL_BONUS_FACTOR})` : ""}: {seasonBonusPayout(w.seasonBonus, rewardEventTypeOf({ category: w.ruleCategoryValue, teamBound: w.teamBound })).map(b => `Platz ${b.place}: ${b.coins} Münzen + ${b.rankPoints} RP`).join(" · ")}</p>
        )}
        {polls.length > 0 && <p>📊 {polls.map((poll, i) => poll.label || `Umfrage ${i + 1}`).join(", ")}</p>}
        {isSeriesMode && statRows.some(r => r.field.trim()) && (
          <p>📋 Statistiken: {statRows.filter(r => r.field.trim()).map(r =>
            variousGames && typeof r.eventPointsPer === "number"
              ? `${r.field} (Event ${r.eventPointsPer} · Reihentabelle ${r.pointsPer} Pkt/Einheit)`
              : `${r.field} (${r.pointsPer} Pkt/Einheit)`,
          ).join(", ")}</p>
        )}
{!variousGames && isSeriesMode && w.eventType === "tournament" && canPickDecidingStat(w.seriesFormat) && (
          <p>🏆 Den Platz entscheidet: {winnerStatField && winnerStatField !== TURNIERPUNKTE_STAT ? winnerStatField : "Summe der Stat-Punkte"}</p>
        )}
        {variousGames && winnerStatField && (
          <p>🏆 Sieger via: {statDisplayName(winnerStatField)}{statRows.filter(r => r.isWinnerStat && r.field).length > 0 ? ` → Reihenstat(s) „${statRows.filter(r => r.isWinnerStat && r.field).map(r => r.field).join(", ")}" +1` : ""}</p>
        )}
      </div>
    </div>
  );
}
