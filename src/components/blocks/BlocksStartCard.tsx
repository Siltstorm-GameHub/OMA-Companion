// ============================================
// OMA Blocks — Solo-Karte, Belohnungen, Monatsziele und Steuerung der Blocks-Seite
// ============================================
// Monatsziele sind PERSÖNLICH: Es zählt nur der eigene beste Solo-Score im Monat — kein
// Gemeinschaftsziel wie bei manchen Events. Ausgezahlt wird die höchste erreichte Stufe, zusätzlich
// zu einer Top-3-Platzierung.

import { BLOCKS_MONTH_PARTICIPATION_COINS, BLOCKS_MONTH_PLACES, blocksMonthPlaceReward } from "@/lib/reward-rules";
import { Check, ChevronRight, Gamepad2, Lock, Monitor, Play, Smartphone, Target } from "@/components/icons";
import { AREAS, GoLink, ModeCard } from "@/components/games/look";
import { MEDAL } from "@/components/ui/Podium";
import { rewardLabel } from "@/lib/blocks/rewards-config";
import { goalProgress, type BlocksGoal } from "@/lib/blocks/goals-config";

const fmt = (n: number) => n.toLocaleString("de-DE");
interface Standing { place: number; score: number }

export function BlocksSoloCard({ month, allTime, neighbourScore, goals }: {
  month: Standing | null; allTime: Standing | null; goals: BlocksGoal[];
  /** Score des Spielers direkt vor bzw. (als Erster) direkt hinter einem, falls bekannt */
  neighbourScore: number | null;
}) {
  const score = month?.score ?? 0, { reached, next } = goalProgress(score, goals), from = reached?.score ?? 0;
  const pct = next ? Math.max(4, Math.min(100, Math.round(((score - from) / (next.score - from)) * 100))) : 100;
  const gap = !month || neighbourScore === null ? null : month.place === 1 ? `${fmt(month.score - neighbourScore)} Punkte Vorsprung` : `noch ${fmt(neighbourScore - month.score + 1)} bis Platz ${month.place - 1}`;
  return (
    <ModeCard icon={Target} name="Solo" color={AREAS.blocks.color} headline={month ? fmt(month.score) : allTime ? "Neuer Monat" : "Erste Runde"}
      text={<>{!allTime ? "Volle Linien bringen Punkte. Eine Runde dauert ein paar Minuten." : gap ?? (month ? "Dein bester Lauf im Monat" : "Diesen Monat noch keine Runde")}{allTime && <span className="block text-white/70">Rekord: {fmt(allTime.score)}, Platz {allTime.place}</span>}</>}>
      {goals.length > 0 && <>
        <p className="text-xs leading-snug text-white/85">{next ? <>Ziel {fmt(next.score)}: <b className="text-coin">{rewardLabel(next)}</b></> : "Alle Monatsziele geschafft"}</p>
        <div aria-hidden className="h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-coin" style={{ width: `${pct}%` }} /></div>
      </>}
      <GoLink area="blocks" href="/games/blocks/solo?los=1" label="Blocks solo spielen" className="w-full"><Play className="size-4" /> {allTime ? "Spielen" : "Los geht’s"}</GoLink>
    </ModeCard>
  );
}

export function BlocksPlaceRewards({ places }: { places: { place: number; label: string }[] }) {
  return (
    <>
      <ul className="space-y-2 text-sm">
        {places.map((r) => (
          <li key={r.place} className="flex items-center gap-2.5">
            <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-black ${MEDAL[r.place - 1].badge}`}>{r.place}</span>
            <span className="flex-1 text-muted">Platz {r.place}</span><span className="text-right font-semibold text-fg">{r.label}</span>
          </li>
        ))}
      </ul>
      {/* Feste Werte (lib/reward-rules.ts): Platz 4–10 → 7…1 Rang-Punkte, Teilnahme 20 Münzen */}
      <p className="mt-3 text-xs text-muted">
        Platz 4 bis {BLOCKS_MONTH_PLACES}: {blocksMonthPlaceReward(4).rankPoints} bis {blocksMonthPlaceReward(BLOCKS_MONTH_PLACES).rankPoints} Rang-Punkte. Wer im Monat mindestens ein gewertetes Spiel hat, bekommt {BLOCKS_MONTH_PARTICIPATION_COINS} Münzen.
      </p>
    </>
  );
}

export function BlocksGoalList({ goals, score }: { goals: BlocksGoal[]; /** dein bester Solo-Score in diesem Monat */ score: number }) {
  const { next } = goalProgress(score, goals);
  return (
    <>
      <ul className="space-y-2 text-sm">
        {goals.map((g) => {
          const done = score >= g.score, isNext = next?.score === g.score;
          return (
            <li key={g.score} className={`flex items-center gap-2.5 ${done ? "text-success" : isNext ? "text-fg" : "text-muted"}`}>
              {done ? <Check className="size-4 shrink-0" aria-label="geschafft" /> : isNext ? <ChevronRight className="size-4 shrink-0 text-coin" /> : <Lock className="size-4 shrink-0" />}
              <span className="flex-1"><b className="font-semibold tabular-nums">{fmt(g.score)}</b> Punkte{isNext && <span className="block text-xs text-coin">noch {fmt(g.score - score)}</span>}</span>
              <span className="text-right font-semibold">{rewardLabel(g)}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-muted">Es zählt nur dein eigener bester Solo-Lauf im Monat, egal wie die anderen spielen. Am Monatsende bekommst du deine höchste Stufe, zusätzlich zu einem Platz unter den ersten drei.</p>
    </>
  );
}

const CONTROLS = [
  { icon: Monitor, name: "Tastatur", text: "← → bewegen, ↑ drehen, Leertaste fallen lassen, C halten" },
  { icon: Smartphone, name: "Handy", text: "ziehen bewegt, tippen dreht, nach unten wischen lässt fallen" },
  { icon: Gamepad2, name: "Controller", text: "wird automatisch erkannt, Belegung in den Einstellungen" },
];
export function BlocksControls() {
  return <ul className="space-y-2 text-sm text-muted">{CONTROLS.map(({ icon: Icon, name, text }) => <li key={name} className="flex gap-2.5"><Icon className="mt-0.5 size-4 shrink-0 text-subtle" /><span><b className="font-semibold text-fg">{name}:</b> {text}</span></li>)}</ul>;
}
