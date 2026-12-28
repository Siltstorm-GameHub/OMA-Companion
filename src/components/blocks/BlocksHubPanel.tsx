// ============================================
// OMA Blocks — Bereich im Games-Hub (/games)
// ============================================
// Start-Block (eigener Monatsstand, Abstand nach oben, Monatsziel), Versus mit Live-Raumliste,
// Belohnungen zum Monatsende, Monats- und All-Time-Rangliste, Versus-Siege im Monat und die Sieger der
// letzten Monate.

import Link from "next/link";
import { seasonDaysLeft, seasonKey, seasonLabel } from "@/lib/month-season";
import { ALL_TIME, getBlocksPlace, getBlocksRanking, getFinishedBlocksSeasons, getVersusWins, type BlocksRankingRow } from "@/lib/blocks/scores";
import LeaderboardList, { type LeaderboardEntry } from "@/components/games/LeaderboardList";
import { Crown } from "@/components/icons";
import BlocksRankingTabs from "./BlocksRankingTabs";
import { getBlocksRewards, rewardLabel } from "@/lib/blocks/rewards-config";
import { getBlocksGoals } from "@/lib/blocks/goals-config";
import { getActiveChallenges } from "@/lib/blocks/challenge";
import { getActiveTournaments } from "@/lib/blocks/tournament";
import ChallengeCard from "./ChallengeCard";
import TournamentTeaser from "./TournamentTeaser";
import BlocksStartCard, { BlocksRewardsOverview } from "./BlocksStartCard";
import { GameMonthGoal } from "@/components/goals/GameMonthGoal";
import { getMonthView } from "@/lib/game-goals/service";
import OmaWordmark from "@/components/OmaWordmark";
import { PageHeader } from "@/components/ui/PageHeader";
import VersusLobbyLive from "./VersusLobbyLive";

const PREVIEW = 10;
const fmt = (n: number) => n.toLocaleString("de-DE");

function toEntry(r: BlocksRankingRow): LeaderboardEntry {
  return { userId: r.userId, name: r.name, image: r.image, value: fmt(r.score), detail: `${r.lines} Linien · Level ${r.level}` };
}

export default async function BlocksHubPanel({ userId }: { userId: string }) {
  const season = seasonKey();
  const label = seasonLabel(season);
  const [monthRows, allRows, monthPlace, allPlace, finished, versus, rewards, goals, challenges, tournaments, community] = await Promise.all([
    getBlocksRanking(season, 100),
    getBlocksRanking(ALL_TIME, 100),
    getBlocksPlace(userId, season),
    getBlocksPlace(userId, ALL_TIME),
    getFinishedBlocksSeasons(6),
    getVersusWins(season, 10),
    getBlocksRewards(),
    getBlocksGoals(),
    getActiveChallenges(userId),
    getActiveTournaments(),
    getMonthView("blocks", userId),
  ]);
  const rewardRows = rewards.slice(0, 3).map((r, i) => ({ place: i + 1, label: rewardLabel(r) })).filter((r) => r.label);
  const daysLeft = seasonDaysLeft();
  // Wer direkt vor einem liegt (bzw. als Erster: direkt dahinter) — aus der geladenen Top 100.
  const neighbourScore = !monthPlace
    ? null
    : monthPlace.place === 1
      ? monthRows[1]?.score ?? null
      : monthRows[monthPlace.place - 2]?.score ?? null;

  const versusEntries: LeaderboardEntry[] = versus.map((v) => ({
    userId: v.userId, name: v.name, image: v.image,
    value: `${v.wins} ${v.wins === 1 ? "Sieg" : "Siege"}`,
    detail: `${v.played} ${v.played === 1 ? "Runde" : "Runden"} gespielt`,
  }));

  // Letzte Monatssieger als eine Zeile unter der Rangliste
  const pastWinners = finished.filter((s) => s.top.length > 0);

  return (
    <div className="space-y-5">
      {/* Kopf: OMA Blocks als eigenes Produkt — OMA-Logo + Name (components/OmaWordmark.tsx) */}
      <PageHeader
        title={<OmaWordmark product="blocks" size="lg" />}
        description="Das Community-Spiel der Old Masters Allies: Solo um den Monatssieg, Versus und Live-Turniere."
        actions={
          <span className="inline-flex min-h-9 items-center rounded-full border border-coin/30 bg-coin-soft px-3 text-xs font-semibold text-coin">
            {label} · noch {daysLeft} {daysLeft === 1 ? "Tag" : "Tage"}
          </span>
        }
      />

      {/* Laufende / anstehende Events */}
      {(tournaments.length > 0 || challenges.length > 0) && (
        <div className="grid gap-3">
          {tournaments.map((t) => <TournamentTeaser key={t.eventId} t={t} />)}
          {challenges.map((c) => <ChallengeCard key={c.eventId} p={c} compact />)}
        </div>
      )}

      {/* Gemeinsames Ziel aller Mitglieder; „Monatsziele“ weiter unten sind die persönlichen */}
      <div id="community-ziel" className="scroll-mt-24"><GameMonthGoal goal={community} /></div>

      {/* Spielen: Solo und Versus gleichrangig nebeneinander */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-stretch">
        <BlocksStartCard
          monthLabel={label}
          daysLeft={daysLeft}
          month={monthPlace}
          allTime={allPlace}
          neighbourScore={neighbourScore}
          goals={goals}
        />
        <VersusLobbyLive />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] items-start">
        {/* Belohnungen zum Monatsende: Top 3 und persönliche Monatsziele */}
        <BlocksRewardsOverview monthLabel={label} places={rewardRows} goals={goals} score={monthPlace?.score ?? 0} />

        {/* Ranglisten + letzte Monatssieger */}
        <div className="space-y-3 min-w-0">
          <BlocksRankingTabs
            monthLabel={label}
            month={
              <LeaderboardList
                rows={monthRows.map(toEntry)}
                viewerId={userId}
                limit={PREVIEW}
                note={`Höchster Score im ${label} · am Monatsende gibt es Belohnungen für die Top 3, danach beginnt die Wertung neu`}
                emptyText="In diesem Monat hat noch niemand gespielt — hol dir Platz 1!"
                absentText="Spiel eine Solo-Runde, um in der Monatswertung zu erscheinen."
              />
            }
            allTime={
              <LeaderboardList
                rows={allRows.map(toEntry)}
                viewerId={userId}
                limit={PREVIEW}
                note="Höchster Score aller Zeiten"
                emptyText="Noch keine Einträge."
                absentText="Spiel eine Solo-Runde, um in der All-Time-Wertung zu erscheinen."
              />
            }
            versus={
              <LeaderboardList
                rows={versusEntries}
                viewerId={userId}
                limit={PREVIEW}
                note={`Gewonnene Versus-Runden im ${label}`}
                emptyText="In diesem Monat wurde noch keine Versus-Runde gewonnen."
                absentText="Gewinne eine Versus-Runde, um hier zu erscheinen."
              />
            }
          />
          {pastWinners.length > 0 && (
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 px-0.5 text-xs text-subtle">
              <Crown className="w-3.5 h-3.5 text-coin shrink-0" /> Letzte Sieger:
              {pastWinners.map((s, i) => (
                <span key={s.season}>
                  {s.label.split(" ")[0].slice(0, 3)}{" "}
                  <Link href={`/profile/${s.top[0].userId}`} className="text-fg/85 hover:text-fg">{s.top[0].name}</Link>
                  {i < pastWinners.length - 1 && " ·"}
                </span>
              ))}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
