import { requireRole } from "@/lib/roles";
import { seriesCompletionRewards } from "@/lib/reward-rules";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import SeriesCompleteClient from "./SeriesCompleteClient";
import { computeStatStandings, type LegacyStandingRow, type StatConfig } from "@/lib/series-event-points";
import { isOpenSeasonEvent } from "@/lib/series-seasons";

export default async function SeriesCompletePage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("moderator");
  const { id } = await params;

  const series = await prisma.eventSeries.findUnique({
    where: { id },
    include: {
      events: {
        orderBy: { startAt: "asc" },
        include: {
          registrations: { select: { userId: true, role: true } },
          matches: { select: { entries: { select: { userId: true, statsJson: true } } } },
        },
      },
    },
  });

  if (!series) notFound();
  // Vorbereitete Saison hat noch nicht begonnen — nichts abzuschließen
  if (series.status === "planned") redirect(`/events/verwalten/reihen/${id}`);

  const statCfg: StatConfig = (() => {
    try { return series.seriesStatConfig ? JSON.parse(series.seriesStatConfig) : null; } catch { return null; }
  })() ?? { participationPoints: 0, stats: [] };

  const legacyRows: LegacyStandingRow[] = (() => {
    try { return series.legacyStandings ? JSON.parse(series.legacyStandings) : []; } catch { return []; }
  })();

  // Dieselbe Berechnung wie die öffentliche Reihentabelle (eingefrorene Event-Konfiguration,
  // Ausschlüsse, Umfrage- und Dominion-Punkte) — sonst würde die vorgeschlagene Endrangliste von der
  // Tabelle abweichen, die die Spieler sehen. Reine Zuschauer erhalten keine Endplatzierung.
  const { rows } = computeStatStandings(series.events, statCfg, legacyRows);
  const standings = rows.filter(r => r.participations > 0 || r.spectatorParticipations === 0);

  // Collect all participants (unique) in order of standings
  const allParticipantIds = standings.map(r => r.userId);
  const users = await prisma.user.findMany({
    where: { id: { in: allParticipantIds } },
    select: { id: true, name: true, username: true, image: true },
  });
  const userMap = Object.fromEntries(users.map(u => [u.id, u]));
  const orderedUsers = allParticipantIds
    .map(id => userMap[id])
    .filter(Boolean) as { id: string; name: string | null; username: string | null; image: string | null }[];

  // userStats: userId → { totalPoints, participations, ...stats }
  const userStats: Record<string, Record<string, number>> = {};
  for (const row of standings) {
    userStats[row.userId] = { ...row.stats, totalPoints: row.totalPoints, participations: row.participations };
  }

  const isReEdit = series.status === "archived";
  const existingCompletion: Record<string, unknown> = (() => {
    try { return series.seriesCompletionData ? JSON.parse(series.seriesCompletionData) : {}; } catch { return {}; }
  })();
  const pollPhaseComplete = existingCompletion.pollPhaseComplete === true;
  // Genau das, was die Abschluss-Route auszahlt (lib/reward-rules.ts → seriesCompletionRewards)
  const rewardsConfig = seriesCompletionRewards(series);

  // Noch offene Termine — beim ersten Abschluss fragt der Assistent, was mit ihnen passiert
  // Getrennt: kommende (verschieben/löschen/lassen) und bereits gespielte, aber nicht abgeschlossene
  // Termine (sollten vorher abgeschlossen werden — sonst fehlen ihre Punkte in der Endtabelle)
  const nowTs = new Date();
  const toOpen = (e: (typeof series.events)[number]) => ({ id: e.id, title: e.title, startAt: e.startAt.toISOString(), registrations: e.registrations.length });
  const openEvents = isReEdit ? [] : series.events.filter(e => isOpenSeasonEvent(e) && e.startAt > nowTs).map(toOpen);
  const playedOpenEvents = isReEdit ? [] : series.events.filter(e => isOpenSeasonEvent(e) && e.startAt <= nowTs).map(toOpen);
  const isTournamentSeries = series.events[0]?.type === "tournament";
  // Schon vorbereitete Folgesaison: startet automatisch mit diesem Abschluss (lib/series-planned-season.ts)
  const plannedSeason = !isReEdit && series.groupId
    ? await prisma.eventSeries.findFirst({ where: { groupId: series.groupId, status: "planned" }, select: { id: true, name: true } })
    : null;

  return (
    <SeriesCompleteClient
      seriesId={id}
      seriesName={series.name}
      seriesIcon={series.icon}
      statFields={statCfg.stats.map(s => s.field)}
      participants={orderedUsers}
      userStats={userStats}
      rewardsConfig={rewardsConfig}
      isReEdit={isReEdit}
      pollPhaseComplete={pollPhaseComplete}
      initialData={isReEdit ? existingCompletion : null}
      openEvents={openEvents}
      playedOpenEvents={playedOpenEvents}
      isTournamentSeries={isTournamentSeries}
      plannedSeason={plannedSeason}
    />
  );
}
