import Link from "next/link";
import { Glyph } from "@/components/ui/Glyph";
import { buttonClasses } from "@/components/ui/button-styles";
import CoinIcon from "@/components/CoinIcon";
import { Check, ChevronRight } from "@/components/icons";
import { getMonthGoalView, type MonthGoalView } from "@/lib/month-goal-service";
import { goalPitch, MONTH_GOAL_META, MONTH_GOAL_STEPS, monthName } from "@/lib/month-goal";
import MonthGoalVote from "./MonthGoalVote";

const fmt = (n: number) => n.toLocaleString("de-DE");

/** Balken mit Marken bei 50 und 75 % */
function GoalBar({ goal, className = "h-3" }: { goal: MonthGoalView; className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-full bg-line ${className}`} role="progressbar"
      aria-label={`Monatsziel ${MONTH_GOAL_META[goal.type].title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={goal.percent}>
      <div className={`h-full rounded-full ${goal.percent >= 100 ? "bg-success" : "bg-primary"}`} style={{ width: `${goal.percent}%` }} />
      {MONTH_GOAL_STEPS.filter(s => s.pct < 100).map(s => (
        <span key={s.pct} aria-hidden className="absolute inset-y-0 w-0.5 bg-surface" style={{ left: `${s.pct}%` }} />
      ))}
    </div>
  );
}

/** Übersicht: eine kompakte Karte mit Stand und eigenem Beitrag. Zeigt nichts, solange es kein Monatsziel gibt. */
export async function MonthGoalHome({ userId }: { userId: string | null }) {
  const goal = await getMonthGoalView(userId).catch(err => { console.error("[monatsziel]", err); return null; });
  if (!goal) return null;
  const meta = MONTH_GOAL_META[goal.type];
  return (
    <section aria-label="Monatsziel">
      <Link href={userId ? "/quests#monatsziel" : meta.href === "discord" ? "/events" : meta.href} className="block rounded-card border border-line bg-surface p-4 transition-colors hover:border-line-strong">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-control bg-primary-soft text-primary-fg"><Glyph name={meta.glyph} className="size-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-primary-fg">Monatsziel im {monthName(goal.month)}</span>
            <span className="block truncate text-base font-extrabold text-fg">{meta.title}</span>
          </span>
          <span className="shrink-0 text-lg font-extrabold tabular-nums text-fg">{goal.percent} %</span>
          <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
        </div>
        <GoalBar goal={goal} className="mt-3 h-2" />
        <p className="mt-2 text-xs text-muted">
          <span className="tabular-nums">{fmt(goal.total)} von {fmt(goal.target)}</span> {meta.unit}
          {userId && (goal.vote && !goal.vote.mine
            ? <span className="text-primary-fg"> · Stimm über das nächste Ziel ab</span>
            : goal.mine > 0 ? <> · dein Beitrag: <span className="tabular-nums">{fmt(goal.mine)}</span></> : <> · mach mit, jeder Beitrag zählt</>)}
        </p>
      </Link>
    </section>
  );
}

/** Quests-Seite: volle Karte mit Stufen, eigenem Beitrag, Link und Abstimmung. */
export function MonthGoalPanel({ goal, discordUrl }: { goal: MonthGoalView; discordUrl: string | null }) {
  const meta = MONTH_GOAL_META[goal.type];
  const href = meta.href === "discord" ? discordUrl : meta.href;
  const left = Math.max(0, goal.target - goal.total);
  return (
    <section id="monatsziel" aria-label="Monatsziel" className="scroll-mt-24 space-y-4 rounded-card border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-control bg-primary-soft text-primary-fg"><Glyph name={meta.glyph} className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-primary-fg">Monatsziel im {monthName(goal.month)}</p>
          <h2 className="text-lg font-extrabold leading-snug text-fg">{meta.title}</h2>
          <p className="mt-0.5 text-sm text-muted">{goalPitch(goal.type, goal.target)}</p>
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
          <span className="font-bold tabular-nums text-fg">{fmt(goal.total)} / {fmt(goal.target)} <span className="font-normal text-muted">{meta.unit}</span></span>
          <span className="font-bold tabular-nums text-primary-fg">{goal.percent} %</span>
        </div>
        <GoalBar goal={goal} />
        <ul className="mt-3 grid grid-cols-3 gap-2" aria-label="Belohnungen">
          {MONTH_GOAL_STEPS.map(s => {
            const reached = goal.percent >= s.pct;
            return (
              <li key={s.pct} className={`rounded-control border px-2 py-2 text-center ${reached ? "border-success/30 bg-success/10" : "border-line bg-surface-2"}`}>
                <span className={`flex items-center justify-center gap-1 text-xs font-semibold ${reached ? "text-success" : "text-muted"}`}>
                  {reached && <Check className="size-3" aria-label="erreicht" />}{s.pct} %
                </span>
                <span className="mt-0.5 flex items-center justify-center gap-1 text-sm font-bold tabular-nums text-coin">+{s.coins}<CoinIcon size={12} /></span>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="text-sm text-muted">
        {goal.mine > 0
          ? <>Dein Beitrag: <span className="font-bold tabular-nums text-fg">{fmt(goal.mine)}</span>. Du bekommst jede erreichte Stufe.</>
          : <>Du hast noch nichts beigetragen. Schon ein Beitrag reicht, um die Münzen zu bekommen.</>}
        {" "}{goal.contributors === 1 ? "1 Mitglied macht" : `${fmt(goal.contributors)} Mitglieder machen`} bisher mit.
        {left > 0 && <> Es fehlen noch {fmt(left)}.</>}
      </p>
      <p className="text-xs text-subtle">{meta.counts} Die Münzen kommen am Morgen, nachdem eine Stufe erreicht ist.</p>

      {goal.vote
        ? <MonthGoalVote monthLabel={monthName(goal.vote.month)} mine={goal.vote.mine}
            options={goal.vote.options.map(o => ({ type: o.type, votes: o.votes, title: MONTH_GOAL_META[o.type].title, counts: MONTH_GOAL_META[o.type].counts }))} />
        : <p className="text-xs text-subtle">Bei 100 % stimmt ihr über das Ziel für den nächsten Monat ab.</p>}

      {href && (meta.href === "discord"
        ? <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClasses("secondary", "md")}>{meta.action} ↗</a>
        : <Link href={href} className={buttonClasses("secondary", "md")}>{meta.action} <ChevronRight className="size-4" /></Link>)}
    </section>
  );
}
