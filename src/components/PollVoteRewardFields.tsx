"use client";
import CoinIcon from "@/components/CoinIcon";
import RankPointsIcon from "@/components/RankPointsIcon";
import { NumberInput } from "@/components/ui/NumberInput";
import { eventVoteReward, type VoteRewardFields } from "@/lib/poll-vote-reward";

/**
 * Ein gemeinsames Feld "Belohnung fürs Abstimmen" für alle Umfragen eines Events (bzw. der Termine
 * einer Reihe). Ausgezahlt wird sie einmal pro Event, egal bei wie vielen Umfragen jemand abstimmt —
 * siehe lib/poll-vote-reward.ts. `onChange` muss den Wert in ALLE Umfragen schreiben.
 */
export default function PollVoteRewardFields({
  polls, onChange, coinLimit, inputCls, inputStyle, showSeriesPoints = true, limitHint,
}: {
  polls: readonly VoteRewardFields[];
  onChange: (patch: Partial<VoteRewardFields>) => void;
  coinLimit?: number | null;
  inputCls: string;
  inputStyle?: React.CSSProperties;
  showSeriesPoints?: boolean;
  /** Hinweis zur Obergrenze (LimitHint), vom Aufrufer gerendert */
  limitHint?: (value: number, max: number | null | undefined) => React.ReactNode;
}) {
  if (polls.length === 0) return null;
  const reward = eventVoteReward(polls);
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
          <NumberInput min={0} value={reward.participationCoins}
            onChange={e => onChange({ participationCoins: Math.max(0, Number(e.target.value) || 0) })}
            className={inputCls} style={inputStyle} />
          {limitHint?.(reward.participationCoins, coinLimit)}
        </div>
        {showSeriesPoints && (
          <div>
            <label className="text-xs text-subtle mb-1 flex items-center gap-1"><RankPointsIcon size={12} /> Tabellenpunkte</label>
            <NumberInput min={0} value={reward.participationSeriesPoints}
              onChange={e => onChange({ participationSeriesPoints: Math.max(0, Number(e.target.value) || 0) })}
              className={inputCls} style={inputStyle} />
          </div>
        )}
      </div>
    </div>
  );
}
