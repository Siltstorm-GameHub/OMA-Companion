// ============================================
// OMAgeddon — Bereich im Games-Hub: Testversion-Hinweis, eigener Stand, Rangliste des Endlos-Modus
// ============================================

import Link from "next/link";
import LeaderboardList from "@/components/games/LeaderboardList";
import { GameMonthGoal } from "@/components/goals/GameMonthGoal";
import { SpecialGoalCard } from "@/components/goals/SpecialGoals";
import OmaWordmark from "@/components/OmaWordmark";
import { Check, Coins, Gamepad2, Monitor, Pencil, Play, Smartphone } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonClasses } from "@/components/ui/button-styles";
import type { MonthView, SpecialView } from "@/lib/game-goals/service";
import { ARENA_H, ARENA_W, ENEMIES, HEROES, heroWith, MAX_DANGER, SCENARIOS, WEAPONS, type ScenarioId } from "@/lib/omageddon/data";
import { storyKey, waveCount, type Story } from "@/lib/omageddon/campaign";
import { FIRST_PAID_SEASON, type EndlessStand, type RankingRow } from "@/lib/omageddon/ranking";
import type { getPlayer } from "@/lib/omageddon/service";
import type { StoryEvent } from "@/lib/omageddon/story-events";
import { formatBerlinDate } from "@/lib/time";
import { isDone, isScenarioOpen, MODES_TASK, modesOpen, scenarioTask, shownUnlocks, wonDangerIn } from "@/lib/omageddon/unlocks";
import type { WeeklyRun } from "@/lib/omageddon/weekly";
import { seasonDaysLeft, seasonLabel } from "@/lib/month-season";
import { BLOCKS_MONTH_PARTICIPATION_COINS, BLOCKS_MONTH_PLACES, blocksMonthPlaceReward, OMAGEDDON_WEEKLY_COINS } from "@/lib/reward-rules";
import { BetaBadge, BetaNotice } from "./BetaNotice";
import { RankingTabs } from "./RankingTabs";
import { groundSvg } from "./rooms";
import { heroIcon, spriteIcon } from "./sprites";

const fmt = (n: number) => n.toLocaleString("de-DE");

interface Props {
  userId: string;
  player: Awaited<ReturnType<typeof getPlayer>>;
  /** Sichtbare Kampagnen */
  scenarios: ScenarioId[];
  /** Veröffentlichte Kampagnen aus dem Workshop */
  stories: Story[];
  /** Verknüpfte Events, die Mitglieder sehen dürfen */
  events: Record<string, StoryEvent>;
  tester: boolean;
  goal: MonthView | null;
  specials: SpecialView[];
  season: string;
  month: RankingRow[];
  allTime: RankingRow[];
  weekly: WeeklyRun;
}

/** Belohnungen zum Monatsende, dieselben wie bei OMA Blocks */
function MonthRewards({ season }: { season: string }) {
  if (season < FIRST_PAID_SEASON) {
    return <p className="rounded-control bg-surface-2 p-3 text-sm text-muted">Zum Üben: Belohnungen gibt es ab {seasonLabel(FIRST_PAID_SEASON)}. Dann startet auch die Monatswertung neu.</p>;
  }
  const days = seasonDaysLeft();
  return (
    <section aria-label="Belohnungen zum Monatsende" className="rounded-control bg-surface-2 p-3 text-sm">
      <h3 className="mb-1.5 font-semibold text-fg">Belohnungen zum Monatsende <span className="font-normal text-muted">({days === 1 ? "letzter Tag" : `noch ${days} Tage`})</span></h3>
      <ul className="space-y-1">
        {[1, 2, 3].map((place) => {
          const r = blocksMonthPlaceReward(place);
          return <li key={place} className="flex justify-between gap-3"><span className="text-muted">Platz {place}</span><span className="font-semibold text-fg">{r.coins} Münzen, {r.rankPoints} Rang-Punkte</span></li>;
        })}
        <li className="flex justify-between gap-3"><span className="text-muted">Platz 4 bis {BLOCKS_MONTH_PLACES}</span><span className="font-semibold text-fg">{blocksMonthPlaceReward(4).rankPoints} bis {blocksMonthPlaceReward(BLOCKS_MONTH_PLACES).rankPoints} Rang-Punkte</span></li>
        <li className="flex justify-between gap-3"><span className="text-muted">Alle mit einem Endlos-Lauf</span><span className="font-semibold text-fg">{BLOCKS_MONTH_PARTICIPATION_COINS} Münzen</span></li>
      </ul>
    </section>
  );
}

/** Kampagnen aus dem Workshop. Admins sehen den Bereich auch leer, für den Weg in den Workshop */
function Stories({ stories, events, tester, open, player: { progress, bests } }: { stories: Story[]; events: Props["events"]; tester: boolean; open: boolean; player: Props["player"] }) {
  if (!stories.length && !tester) return null;
  return (
    <section id="geschichten" aria-labelledby="omageddon-stories" className="scroll-mt-24 space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="omageddon-stories" className="font-display text-lg font-bold text-fg">Geschichten</h2>
          <p className="text-sm text-muted">{open ? "Eigene Kampagnen aus der Community. Hier zählt nur dein eigener Bestwert, ohne Münzen, Rangliste oder Freischaltungen." : `Gesperrt: ${MODES_TASK}`}</p>
        </div>
        {tester && <Link href="/games/omageddon/workshop" className={buttonClasses("secondary", "sm")}><Pencil className="size-3.5" /> Zum Workshop</Link>}
      </div>
      {!stories.length && <p className="rounded-card border border-dashed border-line p-4 text-sm text-muted">Noch ist keine Geschichte veröffentlicht. Diesen Hinweis sehen nur Admins.</p>}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {stories.map(({ id, campaign: c }) => {
          const waves = waveCount(c.length), boss = c.bosses[waves / 5 - 1], won = progress.stories[id] ?? 0, best = bests[storyKey(id)] ?? 0, event = c.eventId ? events[c.eventId] : undefined;
          return (
            <li key={id} className="flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-card">
              <div className="relative h-28 overflow-hidden" aria-hidden>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`data:image/svg+xml,${encodeURIComponent(groundSvg(c.rooms[0], ARENA_W, ARENA_H))}`} alt="" loading="lazy" className={`absolute inset-0 size-full object-cover ${open ? "brightness-75" : "brightness-50 grayscale"}`} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={spriteIcon(boss)} alt="" className="absolute bottom-2 left-1/2 h-20 w-auto -translate-x-1/2" />
              </div>
              <div className="flex grow flex-col gap-2 p-4">
                <h3 className="font-bold text-fg [overflow-wrap:anywhere]">{c.title}</h3>
                <p className="text-sm text-muted [overflow-wrap:anywhere]">{c.story}</p>
                {event && <p className="text-sm text-muted">Erzählt von: <Link href={`/tournament/${event.id}`} className="font-semibold text-primary-fg hover:underline [overflow-wrap:anywhere]">{event.title}</Link>, {formatBerlinDate(event.startAt)}</p>}
                <p className="mt-auto text-xs text-muted">{waves} Wellen, Endgegner: {ENEMIES[boss].name}. {won > 0 ? `Gewonnen bis Stufe ${won} von ${MAX_DANGER}` : "Noch nicht gewonnen"}{best > 0 && `. Dein Bestwert: ${fmt(best)}`}</p>
                {open && <Link href={`/games/omageddon/geschichten/${id}`} aria-label={`„${c.title}“ spielen`} className={`${buttonClasses("primary", "sm")} w-full`}><Play className="size-4" /> Spielen</Link>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function OmageddonHub({ userId, player, scenarios, stories, events, tester, goal, specials, season, month, allTime, weekly }: Props) {
  const { progress, bests, week, endless } = player;
  const list = (rows: RankingRow[]) => rows.map((r) => ({ userId: r.userId, name: r.name, image: r.image, value: fmt(r.score), detail: `Bis Welle ${r.wave}, ${HEROES[r.hero]?.name ?? ""}` }));
  const controls = [
    { icon: Monitor, name: "Tastatur", text: "Laufen mit WASD oder Pfeiltasten, Pause mit P" },
    { icon: Smartphone, name: "Handy", text: "Finger auflegen und ziehen" },
    { icon: Gamepad2, name: "Controller", text: "Laufen mit dem linken Stick, Pause mit Start. In Menüs steht die Taste auf den wichtigen Knöpfen, der rechte Stick scrollt" },
  ];
  // Belohnungen eines Szenarios nur, wenn es selbst zu sehen ist
  const unlocks = shownUnlocks(true).filter((u) => !u.from || scenarios.includes(u.from));
  const modes = modesOpen(progress);
  const place = (label: string, s: EndlessStand) => s.place && <p>{label}: <b className="font-semibold text-fg">Platz {s.place}</b> mit {fmt(s.best)} Punkten, Welle {s.wave}</p>;
  const ranking = (rows: RankingRow[], note: string) => (
    <LeaderboardList rows={list(rows)} viewerId={userId} limit={10} note={note} emptyText="Noch hat niemand den Endlos-Modus gespielt. Hol dir Platz 1!" absentText="Spiel den Endlos-Modus, um hier zu erscheinen." />
  );
  return (
    <div className="space-y-5">
      <PageHeader
        title={<OmaWordmark product="omageddon" size="lg" />}
        description="Die Altmeisterin räumt auf: In der Kampagne erlebst du, wie die Old Masters Allies entstanden sind. Im Endlos-Modus kämpfst du um die Rangliste."
        actions={<BetaBadge />}
      />
      <BetaNotice />
      <div id="community-ziel" className="scroll-mt-24 space-y-3">
        {specials.map((g) => <SpecialGoalCard key={g.id} goal={g} />)}
        <GameMonthGoal goal={goal} />
      </div>
      <Stories stories={stories} events={events} tester={tester} open={modesOpen(progress) || tester} player={player} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section aria-label="Dein Stand" className="space-y-4 rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={heroIcon("normal")} alt="Die Altmeisterin" className="h-28 w-auto shrink-0" />
            <div className="min-w-0 space-y-1 text-sm text-muted">
              <h2 className="text-lg font-bold text-fg">Endlos-Modus</h2>
              {endless.all.place ? <>{place(seasonLabel(season), endless.month) || <p>Diesen Monat hast du noch keinen Lauf.</p>}{place("All-Time", endless.all)}</> : <p>{modes ? "Orte, Gegner und Endgegner kommen wild durcheinander, bis du verlierst. Wie weit kommst du?" : `Gesperrt: ${MODES_TASK}`}</p>}
              <p>{unlocks.filter((u) => isDone(u, progress)).length} von {unlocks.length} Belohnungen freigeschaltet</p>
            </div>
          </div>
          <div>
            <h2 className="mb-2 font-bold text-fg">Kampagnen</h2>
            <ol className="space-y-2">
              {scenarios.map((id, i) => {
                const won = wonDangerIn(progress, id), best = bests[id] ?? 0;
                return (
                  <li key={id} className="rounded-control bg-surface-2 px-3 py-2 text-sm">
                    <p className="font-semibold text-fg">Kapitel {i + 1}: {SCENARIOS[id].name}{SCENARIOS[id].status === "vorschau" && !progress.community.includes(`scenario:${id}`) && <span className="ml-2 text-xs font-semibold text-coin">Vorschau, nur für Admins</span>}</p>
                    <p className="text-muted">{!isScenarioOpen(id, progress, tester) ? `Gesperrt: ${scenarioTask(id)}` : won > 0 ? `Gewonnen bis Stufe ${won} von ${MAX_DANGER}` : "Noch nicht gewonnen"}{best > 0 && `. Dein Bestwert: ${fmt(best)}`}</p>
                  </li>
                );
              })}
            </ol>
          </div>
          <div className={`flex items-start gap-3 rounded-control border p-3 text-sm ${week.won || !modes ? "border-line" : "border-coin/40 bg-coin-soft"}`}>
            {week.won ? <Check className="mt-0.5 size-4 shrink-0 text-success" /> : <Coins className="mt-0.5 size-4 shrink-0 text-coin" />}
            <div>
              <p className="font-semibold text-fg">{week.won ? "Wochenlauf gewonnen" : `Wochenlauf: ${OMAGEDDON_WEEKLY_COINS} Münzen fürs Gewinnen`}</p>
              <p className="text-muted">{week.won ? "Deine Münzen hast du bekommen. Ab Montag gibt es einen neuen." : !modes ? `Gesperrt: ${MODES_TASK}` : `Bis Sonntag spielen alle mit ${heroWith(weekly.hero)} und ${WEAPONS[weekly.weapon].name} in „${SCENARIOS[weekly.scenario].name}“. Du hast beliebig viele Versuche.`}</p>
            </div>
          </div>
          <Link href="/games/omageddon/spielen" className={`${buttonClasses("primary", "md")} w-full`}><Play className="size-4" /> Testversion spielen</Link>
          <ul className="space-y-1.5 text-sm text-muted">
            {controls.map(({ icon: Icon, name, text }) => (
              <li key={name} className="flex gap-2"><Icon className="mt-0.5 size-4 shrink-0 text-subtle" /><span><b className="font-semibold text-fg">{name}:</b> {text}</span></li>
            ))}
            <li>Die Waffen zielen und schießen von selbst.</li>
          </ul>
        </section>
        <section aria-labelledby="omageddon-ranking" className="min-w-0 space-y-3">
          <h2 id="omageddon-ranking" className="scroll-mt-24 font-display text-lg font-bold text-fg">Rangliste im Endlos-Modus</h2>
          <RankingTabs tabs={[
            { id: "monat", label: seasonLabel(season), content: <div className="space-y-3">{ranking(month, "Dein bester Lauf im Monat zählt. Am Monatsersten beginnt die Wertung neu.")}<MonthRewards season={season} /></div> },
            { id: "alle", label: "All-Time", content: ranking(allTime, "Der beste Endlos-Lauf je Mitglied, für immer") },
          ]} />
        </section>
      </div>
    </div>
  );
}
