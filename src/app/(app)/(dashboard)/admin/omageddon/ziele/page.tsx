import SpecialGoalAdmin from "@/components/goals/SpecialGoalAdmin";
import { SPECIAL_METRICS, UNLOCKABLES, unlockLabel } from "@/lib/game-goals/rules";
import { getCommunityUnlocks, listSpecialGoals } from "@/lib/game-goals/service";
import { requireRole } from "@/lib/roles";
import { formatBerlinDateTime, toDatetimeLocalBerlin } from "@/lib/time";

export const dynamic = "force-dynamic";

/** Special Community-Ziele für OMAgeddon: Die Community schaltet damit gemeinsam etwas frei */
export default async function AdminOmageddonGoalsPage() {
  await requireRole("admin");
  const [goals, taken] = await Promise.all([listSpecialGoals(), getCommunityUnlocks()]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-fg sm:text-2xl">Special-Ziele für OMAgeddon</h1>
        <p className="mt-1 text-sm text-muted">Hier legst du fest, was die Community zusammen schaffen muss und was sie damit freischaltet. Veröffentlichte Ziele stehen auf der Übersicht, bei den Events und auf dem Startbildschirm von OMAgeddon. Es zählen Endlos-Modus, Wochenlauf und alle offenen Kampagnen. Die Monatsziele für OMA Blocks und OMAgeddon entstehen von selbst.</p>
      </div>
      <SpecialGoalAdmin
        now={toDatetimeLocalBerlin(new Date())}
        metrics={SPECIAL_METRICS}
        unlocks={UNLOCKABLES.map((u) => ({ ...u, taken: taken.includes(u.key) }))}
        goals={goals.map((g) => ({
          id: g.id, title: g.title, text: g.text, metric: g.metric, unit: g.unit, target: g.target, total: g.total, percent: g.percent, contributors: g.contributors,
          unlocks: g.unlocks, unlockLabels: g.unlocks.map(unlockLabel), status: g.status, published: g.published,
          start: toDatetimeLocalBerlin(g.startAt), end: g.endAt ? toDatetimeLocalBerlin(g.endAt) : "",
          dates: `Ab ${formatBerlinDateTime(g.startAt)}${g.reachedAt ? `, geschafft am ${formatBerlinDateTime(g.reachedAt)}` : g.endAt ? `, bis ${formatBerlinDateTime(g.endAt)}` : ", ohne Enddatum"}`,
        }))}
      />
    </div>
  );
}
