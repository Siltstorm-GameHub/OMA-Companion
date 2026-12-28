// ============================================
// Special Community-Ziele aus OMAgeddon — Karten für Übersicht, Events und Spielseite (lib/game-goals)
// ============================================

import Link from "next/link";
import { CalendarDays, Check, ChevronRight, Unlock, Users } from "@/components/icons";
import { heroIcon, spriteIcon } from "@/components/omageddon/sprites";
import { metricEnemy, unlockLabel } from "@/lib/game-goals/rules";
import { getSpecialViews, type SpecialView } from "@/lib/game-goals/service";
import { formatBerlinDate } from "@/lib/time";
import { GoalBar } from "./GoalBar";

const fmt = (n: number) => n.toLocaleString("de-DE");
const day = (d: Date) => formatBerlinDate(d, { day: "numeric", month: "long" });

export function SpecialGoalCard({ goal, link }: { goal: SpecialView; link?: string }) {
  const { status } = goal, enemy = metricEnemy(goal.metric), done = status === "geschafft";
  const badge = done ? "Geschafft" : status === "bald" ? `Startet am ${day(goal.startAt)}` : status === "beendet" ? "Zeit abgelaufen" : goal.endAt ? `Läuft bis ${day(goal.endAt)}` : "Läuft, bis ihr es schafft";
  const card = (
    <>
      <div className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={enemy ? spriteIcon(enemy) : heroIcon("level")} alt="" className="h-20 w-20 shrink-0 object-contain sm:h-24 sm:w-24" />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold">
            <span className="text-primary-fg">Special Community-Ziel in OMAgeddon</span>
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${done ? "bg-success/10 text-success" : "bg-surface-2 text-muted"}`}>{done ? <Check className="size-3" /> : <CalendarDays className="size-3" />}{badge}</span>
          </p>
          <h3 className="mt-1 text-lg font-extrabold leading-snug text-fg">{goal.title}</h3>
          {goal.text && <p className="mt-0.5 whitespace-pre-line text-sm text-muted">{goal.text}</p>}
        </div>
        {link && <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />}
      </div>
      {status !== "bald" && <GoalBar percent={goal.percent} label={goal.title} className="mt-3 h-3" />}
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
        <span className="font-bold tabular-nums text-fg">{status === "bald" ? `Ziel: ${fmt(goal.target)}` : `${fmt(goal.total)} von ${fmt(goal.target)}`} <span className="font-normal text-muted">{goal.unit}</span></span>
        {status !== "bald" && <span className="inline-flex items-center gap-1 text-muted"><Users className="size-3.5" />{goal.contributors === 1 ? "1 Mitglied" : `${fmt(goal.contributors)} Mitglieder`}{goal.mine > 0 && <>, dein Beitrag: <b className="font-semibold tabular-nums text-fg">{fmt(goal.mine)}</b></>}</span>}
      </div>
      <p className={`mt-3 flex items-start gap-2 rounded-control px-3 py-2 text-sm ${done ? "bg-success/10" : "bg-coin-soft"}`}>
        <Unlock className={`mt-0.5 size-4 shrink-0 ${done ? "text-success" : "text-coin"}`} />
        <span className="text-fg"><b className="font-semibold">{done ? "Gemeinsam freigeschaltet:" : "Das schaltet ihr frei:"}</b> {goal.unlocks.map(unlockLabel).join(", ")}</span>
      </p>
    </>
  );
  const box = "block rounded-card border border-line bg-surface p-4 shadow-card sm:p-5";
  return link ? <Link href={link} className={`${box} transition-colors hover:border-line-strong`}>{card}</Link> : <article className={box}>{card}</article>;
}

/** Übersicht und Events-Seite. Zeigt nichts, solange es kein Special-Ziel gibt. */
export async function SpecialGoalsSection({ userId }: { userId: string | null }) {
  const goals = await getSpecialViews(userId).catch((err) => { console.error("[special-ziele]", err); return []; });
  if (goals.length === 0) return null;
  return (
    <section aria-label="Special Community-Ziele" className="space-y-3">
      {goals.map((g) => <SpecialGoalCard key={g.id} goal={g} link="/games/omageddon#community-ziel" />)}
    </section>
  );
}
