// ============================================
// OMAgeddon — Inhalt des Fensters „Community-Ziel“ auf dem Startbildschirm: Ziele, Testversion-Hinweis, Geschichten
// ============================================

import Link from "next/link";
import { Check, FlaskConical, Pencil, Play, ScrollText, Users } from "lucide-react";
import { SpecialGoalCard } from "@/components/goals/SpecialGoals";
import { GoalBar } from "@/components/goals/GoalBar";
import { GAME_GOALS_START } from "@/lib/game-goals/rules";
import type { MonthView, SpecialView } from "@/lib/game-goals/service";
import { ARENA_H, ARENA_W, ENEMIES, MAX_DANGER } from "@/lib/omageddon/data";
import { storyKey, waveCount, type Story } from "@/lib/omageddon/campaign";
import type { getPlayer } from "@/lib/omageddon/service";
import type { StoryEvent } from "@/lib/omageddon/story-events";
import { MODES_TASK, modesOpen } from "@/lib/omageddon/unlocks";
import { seasonLabel } from "@/lib/month-season";
import { GAME_GOAL_STEPS } from "@/lib/reward-rules";
import { formatBerlinDate } from "@/lib/time";
import { groundSvg } from "./rooms";
import { spriteIcon } from "./sprites";

const fmt = (n: number) => n.toLocaleString("de-DE");
const PILL = "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-white/35 bg-black/40 px-4 text-sm font-bold hover:border-primary";

function MonthGoal({ goal }: { goal: MonthView | null }) {
  return (
    <section aria-label="Community-Ziel des Monats" className="rounded-2xl border-4 border-[#9ff0e2] bg-[radial-gradient(circle_at_50%_15%,#1f8f81,#0c3b38)] p-4">
      <h3 className="flex items-center gap-2 text-lg font-extrabold"><Users size={20} className="shrink-0 text-coin" aria-hidden />{goal ? goal.metric.title : `Ab ${seasonLabel(GAME_GOALS_START)}`}</h3>
      {!goal ? <p className="mt-1 text-sm">Dann gibt es hier jeden Monat ein gemeinsames Ziel. Wer mitmacht, bekommt Münzen.</p> : <>
        <p className="mt-1 text-sm">{seasonLabel(goal.month)}: {goal.metric.pitch.replace("{n}", fmt(goal.target))}</p>
        <GoalBar percent={goal.percent} label={goal.metric.title} marks={GAME_GOAL_STEPS.map((s) => s.pct)} className="mt-3 h-4" />
        <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-sm font-bold tabular-nums"><span>{fmt(goal.total)} von {fmt(goal.target)} {goal.metric.unit}</span><span className="text-[#8ff5cf]">Du: {fmt(goal.mine)}</span></p>
        <ul aria-label="Münzen je Stufe" className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
          {GAME_GOAL_STEPS.map((s) => <li key={s.pct} className={`rounded-xl px-1 py-1.5 font-bold ${goal.percent >= s.pct ? "bg-coin text-[#2a1a00]" : "bg-black/40"}`}><span className="block text-xs font-semibold">{goal.percent >= s.pct && <Check size={12} className="mr-0.5 inline" aria-label="erreicht" />}{s.pct} %</span>{s.coins} Münzen</li>)}
        </ul>
        <p className="mt-2.5 text-xs text-white/85">{goal.mine > 0 ? "Du bekommst jede erreichte Stufe." : "Schon ein kleiner Beitrag reicht, um die Münzen zu bekommen."} {goal.contributors === 1 ? "1 Mitglied macht" : `${fmt(goal.contributors)} Mitglieder machen`} bisher mit. Die Münzen kommen am Morgen, nachdem eine Stufe erreicht ist.</p>
      </>}
    </section>
  );
}

export function CommunityPanel({ goal, specials, stories, events, player: { progress, bests }, tester }: {
  goal: MonthView | null; specials: SpecialView[]; /** Veröffentlichte Kampagnen aus dem Workshop */ stories: Story[];
  /** Verknüpfte Events, die Mitglieder sehen dürfen */ events: Record<string, StoryEvent>; player: Awaited<ReturnType<typeof getPlayer>>; tester: boolean;
}) {
  const open = modesOpen(progress) || tester;
  return (
    <>
      <div className="space-y-3 only:mx-auto only:w-full only:max-w-xl only:lg:col-span-2 only:short:col-span-2">
        {specials.map((g) => <SpecialGoalCard key={g.id} goal={g} />)}
        <MonthGoal goal={goal} />
        <section className="flex items-center gap-3 rounded-2xl bg-black/50 p-3 text-sm">
          <FlaskConical size={22} className="shrink-0 text-coin" aria-hidden />
          <p className="grow"><b className="block">OMAgeddon ist noch eine Testversion</b>Was fällt dir auf?</p>
          <Link href="/funktionen/omageddon" className={PILL}>Sag Bescheid</Link>
        </section>
      </div>
      {(stories.length > 0 || tester) && (
        <section id="geschichten" aria-labelledby="omageddon-stories" className="scroll-mt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 id="omageddon-stories" className="flex items-center gap-2 text-lg font-extrabold"><ScrollText size={20} className="shrink-0 text-coin" aria-hidden /> Geschichten aus der Community</h3>
            {tester && <Link href="/games/omageddon/workshop" className={PILL}><Pencil size={14} aria-hidden /> Zum Workshop</Link>}
          </div>
          <p className="mb-3 text-sm text-white/85">{!open ? `Gesperrt: ${MODES_TASK}` : !stories.length ? "Noch ist keine Geschichte veröffentlicht. Diesen Hinweis sehen nur Admins." : "Hier zählt nur dein eigener Bestwert, ohne Münzen, Rangliste oder Freischaltungen."}</p>
          <ul className="grid gap-3">
            {stories.map(({ id, campaign: c }) => {
              const waves = waveCount(c.length), boss = c.bosses[waves / 5 - 1], won = progress.stories[id] ?? 0, best = bests[storyKey(id)] ?? 0, event = c.eventId ? events[c.eventId] : undefined;
              return (
                <li key={id} className={`relative flex items-center gap-3 overflow-hidden rounded-2xl border-3 border-[#cfdaf0] p-3 ${open ? "" : "grayscale"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`data:image/svg+xml,${encodeURIComponent(groundSvg(c.rooms[0], ARENA_W, ARENA_H))}`} alt="" loading="lazy" className="absolute inset-0 size-full object-cover brightness-[.32]" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={spriteIcon(boss)} alt="" className="relative h-18 w-16 shrink-0 object-contain" />
                  <div className="relative min-w-0 grow text-sm [text-shadow:0_1px_3px_#000]">
                    <h4 className="text-base font-extrabold leading-tight [overflow-wrap:anywhere]">{c.title}</h4>
                    <p className="[overflow-wrap:anywhere]">{c.story}</p>
                    <p className="mt-1 text-xs text-white/85">{waves} Wellen, Endgegner: {ENEMIES[boss].name}. {won > 0 ? `Gewonnen bis Stufe ${won} von ${MAX_DANGER}` : "Noch nicht gewonnen"}{best > 0 && `. Dein Bestwert: ${fmt(best)}`}</p>
                    {event && <p className="mt-1 text-xs">Erzählt von: <Link href={`/tournament/${event.id}`} className="font-bold underline [overflow-wrap:anywhere]">{event.title}</Link>, {formatBerlinDate(event.startAt)}</p>}
                  </div>
                  {open && <Link href={`/games/omageddon/geschichten/${id}`} aria-label={`„${c.title}“ spielen`} title="Spielen" className="relative grid size-13 shrink-0 place-items-center rounded-full bg-primary text-primary-ink shadow-[0_4px_0_#0b6b5f] hover:bg-primary-hover"><Play size={22} fill="currentColor" aria-hidden /></Link>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
