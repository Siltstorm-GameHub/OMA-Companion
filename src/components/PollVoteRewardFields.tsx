"use client";
import CoinIcon from "@/components/CoinIcon";
import TablePointsIcon from "@/components/TablePointsIcon";
import { NumberInput } from "@/components/ui/NumberInput";
import { eventVoteReward, type VoteRewardFields } from "@/lib/poll-vote-reward";
import { VOTE_COINS } from "@/lib/reward-rules";

/**
 * Ein gemeinsames Feld "Belohnung fürs Abstimmen" für alle Umfragen eines Events (bzw. der Termine
 * einer Reihe). Ausgezahlt wird sie einmal pro Event, egal bei wie vielen Umfragen jemand abstimmt —
 * siehe lib/poll-vote-reward.ts. `onChange` muss den Wert in ALLE Umfragen schreiben.
 */
export default function PollVoteRewardFields({
  polls, onChange, inputCls, inputStyle, showSeriesPoints = true, tablePointsOnly = false,
}: {
  polls: readonly VoteRewardFields[];
  onChange: (patch: Partial<VoteRewardFields>) => void;
  coinLimit?: number | null;
  inputCls: string;
  inputStyle?: React.CSSProperties;
  showSeriesPoints?: boolean;
  /** Nur die Tabellenpunkte zeigen (Münzen/Rang-Punkte stehen im Reiter Belohnungen) */
  tablePointsOnly?: boolean;
  /** Hinweis zur Obergrenze (LimitHint), vom Aufrufer gerendert */
  limitHint?: (value: number, max: number | null | undefined) => React.ReactNode;
}) {
  if (polls.length === 0) return null;
  const reward = eventVoteReward(polls);
  if (tablePointsOnly) {
    return (
      <div className="rounded-control border border-line bg-surface-2 p-4 space-y-2">
        <div>
          <p className="text-sm font-medium text-fg">Tabellenpunkte fürs Abstimmen</p>
          <p className="text-xs text-subtle mt-0.5">
            Für die Tabelle dieser Reihe. Gilt für alle Umfragen zusammen: einmal pro Termin, egal bei wie vielen Umfragen.
          </p>
        </div>
        <NumberInput min={0} value={reward.participationSeriesPoints}
          onChange={e => onChange({ participationSeriesPoints: Math.max(0, Number(e.target.value) || 0) })}
          className={inputCls} style={inputStyle} />
      </div>
    );
  }
  return (
    <div className="rounded-control border border-line bg-surface-2 p-4 space-y-3">
      <div>
        <p className="text-sm font-medium text-fg">Belohnung fürs Abstimmen</p>
        <p className="text-xs text-subtle mt-0.5">
          Gilt für alle Umfragen zusammen: Wer bei mindestens einer Umfrage abstimmt, bekommt sie einmal pro
          Event, egal bei wie vielen Umfragen.
        </p>
      </div>
      <div className={showSeriesPoints ? "grid grid-cols-2 gap-2" : ""}>
        <div>
          <label className="text-xs text-subtle mb-1 flex items-center gap-1"><CoinIcon size={12} /> Münzen</label>
          {/* Fest (lib/reward-rules.ts) — nicht mehr einstellbar */}
          <p className="py-1.5 text-sm font-medium text-fg">{VOTE_COINS} Münzen <span className="text-xs font-normal text-subtle">(fest)</span></p>
        </div>
        {showSeriesPoints && (
          <div>
            <label className="text-xs text-subtle mb-1 flex items-center gap-1"><TablePointsIcon size={12} /> Tabellenpunkte</label>
            <NumberInput min={0} value={reward.participationSeriesPoints}
              onChange={e => onChange({ participationSeriesPoints: Math.max(0, Number(e.target.value) || 0) })}
              className={inputCls} style={inputStyle} />
          </div>
        )}
      </div>
    </div>
  );
}
