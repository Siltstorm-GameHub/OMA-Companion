"use client";
import { Vote } from "@/components/icons";
import { inputCls, PollWinnerReward } from "./series-complete-shared";
import type { SeriesComplete } from "./useSeriesComplete";

/** Saison-Abstimmung einrichten (erster Abschluss). */
export default function SeriesCompletePoll({ ctx }: { ctx: SeriesComplete }) {
  const { pollEnabled, setPollEnabled, pollQuestion, setPollQuestion, rewardsConfig } = ctx;
  return (
    <div className="rounded-control p-4 space-y-3" style={{ background: "rgba(124,58,237,0.05)", border: "1px solid rgba(124,58,237,0.15)" }}>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={pollEnabled} onChange={e => setPollEnabled(e.target.checked)}
                  className="rounded accent-primary" />
                <Vote className="w-3.5 h-3.5 text-violet-400" />
                <span className="text-xs font-semibold text-violet-300">Abstimmung zum Abschluss</span>
              </label>

              {pollEnabled && (
                <div className="space-y-3 mt-1">
                  <div>
                    <label className="text-xs text-subtle mb-1 block">Abstimmungsthema</label>
                    <input type="text" value={pollQuestion} onChange={e => setPollQuestion(e.target.value)}
                      placeholder="z.B. MVP der Saison, Trostpreis, …" className={inputCls} />
                  </div>
                  <PollWinnerReward reward={rewardsConfig.pollWinner} />
                </div>
              )}
            </div>
  );
}
