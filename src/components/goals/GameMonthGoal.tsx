// ============================================
// Community-Ziel des Monats auf den Seiten von OMA Blocks und OMAgeddon (lib/game-goals)
// ============================================

import CoinIcon from "@/components/CoinIcon";
import { Check, Target } from "@/components/icons";
import { GAME_GOALS_START } from "@/lib/game-goals/rules";
import type { MonthView } from "@/lib/game-goals/service";
import { seasonKey, seasonLabel } from "@/lib/month-season";
import { GAME_GOAL_STEPS } from "@/lib/reward-rules";
import { GoalBar } from "./GoalBar";

const fmt = (n: number) => n.toLocaleString("de-DE");

export function GameMonthGoal({ goal }: { goal: MonthView | null }) {
  if (!goal) {
    if (seasonKey() >= GAME_GOALS_START) return null;
    return <p className="flex items-center gap-2 rounded-card border border-line bg-surface p-4 text-sm text-muted"><Target className="size-4 shrink-0 text-primary-fg" /> Ab {seasonLabel(GAME_GOALS_START)} gibt es hier jeden Monat ein gemeinsames Community-Ziel mit Münzen für alle, die mitmachen.</p>;
  }
  const { metric, target, total, percent, mine, contributors } = goal;
  return (
    <section aria-label="Community-Ziel des Monats" className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-control bg-primary-soft text-primary-fg"><Target className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-primary-fg">Community-Ziel im {seasonLabel(goal.month)}</p>
          <h2 className="text-lg font-extrabold leading-snug text-fg">{metric.title}</h2>
          <p className="text-sm text-muted">{metric.pitch.replace("{n}", fmt(target))}</p>
        </div>
        <span className="shrink-0 text-lg font-extrabold tabular-nums text-fg">{percent} %</span>
      </div>
      <GoalBar percent={percent} label={metric.title} marks={GAME_GOAL_STEPS.map((s) => s.pct)} className="mt-3 h-3" />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
        <span className="font-bold tabular-nums text-fg">{fmt(total)} von {fmt(target)} <span className="font-normal text-muted">{metric.unit}</span></span>
        <ul aria-label="Münzen je Stufe" className="flex flex-wrap gap-2">
          {GAME_GOAL_STEPS.map((s) => (
            <li key={s.pct} className={`flex items-center gap-1 rounded-control px-2 py-1 text-xs font-semibold tabular-nums ${percent >= s.pct ? "bg-success/10 text-success" : "bg-surface-2 text-muted"}`}>
              {percent >= s.pct && <Check className="size-3" aria-label="erreicht" />}{s.pct} %: <span className="flex items-center gap-0.5 text-coin">+{s.coins}<CoinIcon size={12} /></span>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-2 text-sm text-muted">
        {mine > 0 ? <>Dein Beitrag: <b className="font-semibold tabular-nums text-fg">{fmt(mine)}</b>. Du bekommst jede erreichte Stufe.</> : "Du hast noch nichts beigetragen. Schon ein kleiner Beitrag reicht, um die Münzen zu bekommen."}
        {" "}{contributors === 1 ? "1 Mitglied macht" : `${fmt(contributors)} Mitglieder machen`} bisher mit. Die Münzen kommen am Morgen, nachdem eine Stufe erreicht ist.
      </p>
    </section>
  );
}
