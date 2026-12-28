// ============================================
// OMA Blocks — Bereich im Games-Hub (/games/blocks)
// ============================================
// Kopf mit Solo (eigener Monatsstand, nächstes Monatsziel) und Versus (Live-Raumliste), Monats-, All-Time- und
// Versus-Rangliste, Community-Ziel. Belohnungen, Monatsziele, frühere Sieger und Steuerung sind aufklappbar.

import Link from "next/link";
import { seasonDaysLeft, seasonKey, seasonLabel } from "@/lib/month-season";
import { ALL_TIME, getBlocksPlace, getBlocksRanking, getFinishedBlocksSeasons, getVersusWins, type BlocksRankingRow } from "@/lib/blocks/scores";
import LeaderboardList, { type LeaderboardEntry } from "@/components/games/LeaderboardList";
import { AreaHeader, BlocksArt, Fold, Stat } from "@/components/games/look";
import { CalendarDays, ChevronRight, Crown, Trophy } from "@/components/icons";
import BlocksRankingTabs from "./BlocksRankingTabs";
import { getBlocksRewards, rewardLabel } from "@/lib/blocks/rewards-config";
import { getBlocksGoals } from "@/lib/blocks/goals-config";
import { getActiveChallenges } from "@/lib/blocks/challenge";
import { getActiveTournaments } from "@/lib/blocks/tournament";
import ChallengeCard from "./ChallengeCard";
import TournamentTeaser from "./TournamentTeaser";
import { BlocksControls, BlocksGoalList, BlocksPlaceRewards, BlocksSoloCard } from "./BlocksStartCard";
import { GameMonthGoal } from "@/components/goals/GameMonthGoal";
import { getMonthView } from "@/lib/game-goals/service";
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

  const score = monthPlace?.score ?? 0, first = rewardRows[0];
  return (
    <div className="space-y-3 lg:space-y-4">
      <AreaHeader area="blocks" art={<><span className="block sm:hidden"><BlocksArt size={15} /></span><span className="hidden sm:block"><BlocksArt size={18} /></span></>}
        stats={<>{monthPlace && <Stat icon={Trophy}>Platz {monthPlace.place} im {label.split(" ")[0]}</Stat>}<Stat icon={CalendarDays}>{daysLeft === 1 ? "letzter Tag" : `noch ${daysLeft} Tage`}</Stat></>}>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-6 sm:gap-4">
          <BlocksSoloCard month={monthPlace} allTime={allPlace} neighbourScore={neighbourScore} goals={goals} />
          <VersusLobbyLive />
        </div>
      </AreaHeader>

      {/* Laufende / anstehende Events */}
      {tournaments.map((t) => <TournamentTeaser key={t.eventId} t={t} />)}
      {challenges.map((c) => <ChallengeCard key={c.eventId} p={c} compact />)}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start lg:gap-4">
        <BlocksRankingTabs
          monthLabel={label}
          month={
            <LeaderboardList
              rows={monthRows.map(toEntry)}
              viewerId={userId}
              limit={PREVIEW}
              note={`Dein bester Solo-Lauf im ${label} zählt, danach beginnt die Wertung neu.`}
              emptyText="In diesem Monat hat noch niemand gespielt. Hol dir Platz 1!"
              absentText="Spiel eine Solo-Runde, um in der Monatswertung zu erscheinen."
            />
          }
          allTime={
            <LeaderboardList
              rows={allRows.map(toEntry)}
              viewerId={userId}
              limit={PREVIEW}
              note="Der beste Solo-Lauf je Mitglied, für immer."
              emptyText="Noch keine Einträge."
              absentText="Spiel eine Solo-Runde, um in der All-Time-Wertung zu erscheinen."
            />
          }
          versus={
            <LeaderboardList
              rows={versusEntries}
              viewerId={userId}
              limit={PREVIEW}
              note={`Gewonnene Versus-Runden im ${label}.`}
              emptyText="In diesem Monat wurde noch keine Versus-Runde gewonnen."
              absentText="Gewinne eine Versus-Runde, um hier zu erscheinen."
            />
          }
        />
        <div className="min-w-0 max-lg:contents lg:space-y-3">
          {/* Gemeinsames Ziel aller Mitglieder; die Monatsziele darunter sind die persönlichen */}
          <div id="community-ziel" className="scroll-mt-24 max-lg:-order-1"><GameMonthGoal goal={community} /></div>
          <Fold title="Belohnungen" short={first && `${first.label} für Platz 1`}><BlocksPlaceRewards places={rewardRows} /></Fold>
          {goals.length > 0 && <Fold title="Deine Monatsziele" short={`${goals.filter((g) => score >= g.score).length} von ${goals.length} geschafft`}><BlocksGoalList goals={goals} score={score} /></Fold>}
          {pastWinners.length > 0 && (
            <Fold title="Letzte Sieger" short={`${pastWinners[0].label.split(" ")[0]}: ${pastWinners[0].top[0].name}`}>
              <ul className="space-y-1.5 text-sm">
                {pastWinners.map((s) => <li key={s.season} className="flex justify-between gap-3"><span className="text-muted">{s.label}</span><Link href={`/profile/${s.top[0].userId}`} className="flex items-center gap-1.5 font-semibold text-fg hover:underline"><Crown className="size-3.5 shrink-0 text-coin" />{s.top[0].name}</Link></li>)}
              </ul>
            </Fold>
          )}
          <Fold title="Steuerung" short="Tastatur, Handy, Controller"><BlocksControls /></Fold>
          {/* Eigenes Versus-Turnier als Event planen (Event-Assistent mit OMA Blocks vorausgewählt) */}
          <Link href="/events/verwalten/neu?mode=event&blocks=1" className="flex min-h-12 items-center gap-2 rounded-card border border-line bg-surface px-4 py-2 text-sm font-bold text-fg shadow-card hover:border-line-strong">
            <span className="grow">Versus-Turnier planen <span className="font-normal text-muted">mit Gruppen und Finale</span></span><ChevronRight className="size-4 shrink-0 text-subtle" />
          </Link>
        </div>
      </div>
    </div>
  );
}
