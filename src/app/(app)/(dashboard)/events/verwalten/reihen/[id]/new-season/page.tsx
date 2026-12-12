import { normalizeCategory } from "@/lib/event-category";
import { requireRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { randomUUID } from "crypto";
import EventSetupWizard from "../../../neu/EventSetupWizard";
import type { EventCategory, EventGenre } from "@prisma/client";
import { parseTournamentTemplate } from "@/lib/series-seasons";
import { parseTermTemplate } from "@/lib/series-term-template";
import { parseGameVoteConfig } from "@/lib/game-vote/rules";
import { MAX_END_COUNT, nextSeasonSchedule, parseSchedule, planUpcoming, suggestSchedule } from "@/lib/series-schedule";

type StatRow = { field: string; pointsPer: number; eventPointsPer?: number; isWinnerStat?: boolean; isMatchWinStat?: boolean };
type PlacementReward = { place: number; coins: number; rankPoints: number };
type PollConfig = {
  label: string;
  question: string;
  voterEligibility: "all" | "participants" | "players" | "spectators";
  answerType: "players" | "spectators" | "custom";
  customAnswers: string[];
  startOffsetHours: number;
  endOffsetHours: number;
  participationCoins: number;
  participationSeriesPoints: number;
  winnerCoins: number;
  winnerRankPoints: number;
};

type StatConfig = {
  eventPlacementPoints?: { place: number; points: number }[];
  participationPoints?: number;
  spectatorParticipationPoints?: number;
  matchParticipationPoints?: number;
  participationCoins?: number;
  spectatorParticipationCoins?: number;
  transferToGlobalRanking?: boolean;
  stats?: StatRow[];
  winnerStatKeys?: string[];
  matchWinStatKeys?: string[];
  eventStatFields?: string[];
  winnerStatField?: string;
  dominionBonus?: {
    enabled?: boolean;
    triggerStats?: string[];
    threshold?: number;
    coins?: number;
    seriesPoints?: number;
  };
};

function parsePollConfigs(json: string | null | undefined): PollConfig[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? (parsed as PollConfig[]) : [];
  } catch { return []; }
}

function suggestNextSeasonName(name: string, currentSeason: number): string {
  const base = name.replace(/\s*[-–]\s*Saison\s+\d+$/i, "").replace(/\s*Season\s+\d+$/i, "").trim();
  return `${base} – Saison ${currentSeason + 1}`;
}

export default async function NewSeasonPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("moderator");
  const { id } = await params;

  const series = await prisma.eventSeries.findUnique({ where: { id } });
  if (!series) notFound();

  // Pro Saison-Gruppe höchstens eine aktive und eine vorbereitete Saison. Läuft die Saison noch, wird
  // die nächste nur vorbereitet (status "planned") und startet mit ihrem Abschluss
  // (lib/series-planned-season.ts). Gibt es schon eine vorbereitete, dorthin statt eine zweite anzulegen.
  if (series.status === "planned") redirect(`/events/verwalten/reihen/${id}`);
  const groupSeasons = series.groupId
    ? await prisma.eventSeries.findMany({ where: { groupId: series.groupId }, select: { id: true, status: true, seasonNumber: true } })
    : [];
  const plannedSeason = groupSeasons.find(s => s.status === "planned");
  if (plannedSeason) redirect(`/events/verwalten/reihen/${plannedSeason.id}`);
  const activeSeason = series.status === "active" ? series : groupSeasons.find(s => s.status === "active");
  // Aus einer älteren, abgeschlossenen Saison aufgerufen, während eine andere läuft → zur laufenden
  if (activeSeason && activeSeason.id !== series.id) redirect(`/events/verwalten/reihen/${activeSeason.id}/new-season`);
  const prepare = series.status === "active";
  const nextSeasonNumber = Math.max(series.seasonNumber ?? 1, ...groupSeasons.map(s => s.seasonNumber ?? 1)) + 1;

  // Terminplanung der neuen Saison: Regel der Vorsaison (alte Reihen: Vorschlag aus der alten Planung),
  // erster Termin = nächster regulärer Platz nach dem letzten Termin. Ablaufart ist hier änderbar.
  // Läuft die Saison noch und hat ein festes Ende, zählen auch ihre noch kommenden Termine mit.
  const seasonEvents = await prisma.event.findMany({ where: { seriesId: id }, select: { startAt: true, endAt: true, slotIndex: true, status: true } });
  const ownSchedule = parseSchedule(series.scheduleJson);
  const baseSchedule = ownSchedule
    ?? (seasonEvents.length > 0 ? suggestSchedule(series, seasonEvents) : null);
  const remainingTerms = prepare && ownSchedule && ownSchedule.end.type !== "none"
    ? planUpcoming({ ...ownSchedule, aheadCount: MAX_END_COUNT }, seasonEvents)
    : [];
  const schedule = baseSchedule ? nextSeasonSchedule(baseSchedule, [...seasonEvents, ...remainingTerms]) : null;

  // Bis wann läuft die aktuelle Saison voraussichtlich (Hinweis im Assistenten)
  const lastTerm = [...seasonEvents, ...remainingTerms].reduce<Date | null>((max, e) => {
    const t = e.endAt ?? e.startAt;
    return !max || t > max ? t : max;
  }, null);

  // Repräsentatives Event der alten Saison, um Zuschauer-Modus & Event-Typ (Community/Turnier) abzuleiten —
  // diese Werte werden nicht direkt auf der EventSeries gespeichert.
  const sampleEvent = await prisma.event.findFirst({
    where: { seriesId: id },
    orderBy: { startAt: "desc" },
    select: { type: true, spectatorMode: true, spectatorRewardJson: true },
  });

  const statCfg: StatConfig = (() => {
    try { return series.seriesStatConfig ? JSON.parse(series.seriesStatConfig) : {}; } catch { return {}; }
  })();
  const rewards: { participationCoins?: number; placements?: PlacementReward[] } = (() => {
    try { return series.placementRewardsJson ? JSON.parse(series.placementRewardsJson) : {}; } catch { return {}; }
  })();
  const polls = parsePollConfigs(series.pollsConfigJson ?? series.pollConfigJson);
  const spectatorReward: { coins?: number; rankPoints?: number } = (() => {
    try { return sampleEvent?.spectatorRewardJson ? JSON.parse(sampleEvent.spectatorRewardJson) : {}; } catch { return {}; }
  })();

  const winnerStatKeySet = new Set(statCfg.winnerStatKeys ?? []);
  const matchWinStatKeySet = new Set(statCfg.matchWinStatKeys ?? []);
  const statRows: StatRow[] = (statCfg.stats ?? []).map(s => ({
    field: s.field,
    pointsPer: s.pointsPer,
    isWinnerStat: winnerStatKeySet.has(s.field),
    isMatchWinStat: matchWinStatKeySet.has(s.field),
  }));

  // groupId sollte beim Abschluss der alten Saison immer gesetzt worden sein. Eine laufende Saison ohne
  // Gruppe (erste Saison) bekommt sie hier, damit die vorbereitete Saison dazugehört.
  let groupId = series.groupId;
  if (!groupId) {
    groupId = randomUUID();
    await prisma.eventSeries.update({ where: { id }, data: { groupId, seasonNumber: series.seasonNumber ?? 1 } });
  }

  const prefill = {
    oldSeriesId: series.id,
    oldSeriesName: series.name,
    prepare,
    currentSeasonEndsAt: prepare && lastTerm ? lastTerm.toISOString() : null,
    groupId,
    seasonNumber: nextSeasonNumber,
    name: suggestNextSeasonName(series.name, nextSeasonNumber - 1),
    description: series.description ?? "",
    category: (normalizeCategory(series.category) ?? "fun") as EventCategory,
    eventType: (sampleEvent?.type === "tournament" ? "tournament" : "community") as "community" | "tournament",
    fixedGenre: (series.genre ?? null) as EventGenre | null,
    platforms: series.platform ? series.platform.split(",").map(p => p.trim()).filter(Boolean) : [],
    variousGames: !series.fixedGame,
    fixedGame: series.fixedGame ?? "",
    gameVote: parseGameVoteConfig(series.gameVoteJson),
    seriesFormat: series.fixedFormat ?? "single_elimination",
    seriesDiscordId: series.discordChannelId ?? "",
    schedule,
    seriesHidden: series.hidden,
    seriesRegistrationLocked: series.registrationLocked,
    seriesOmaOriginal: series.omaOriginal,
    seriesSquadId: series.squadId ?? "",
    icon: series.icon ?? "",
    rules: series.rules ?? "",
    maxPlayers: parseTermTemplate(series.termTemplateJson)?.maxPlayers ? String(parseTermTemplate(series.termTemplateJson)!.maxPlayers) : "",
    spectatorMode: sampleEvent?.spectatorMode ?? false,
    spectatorCoins: spectatorReward.coins ?? 5,
    spectatorRankPts: spectatorReward.rankPoints ?? 0,
    statParticipationPts: statCfg.participationPoints ?? 5,
    statSpectatorParticipationPts: statCfg.spectatorParticipationPoints ?? 3,
    eventPlacementPoints: statCfg.eventPlacementPoints,
    statMatchParticipationPts: statCfg.matchParticipationPoints ?? 0,
    statPtsToGlobalRanking: statCfg.transferToGlobalRanking ?? false,
    statRows,
    eventStatFields: statCfg.eventStatFields ?? [],
    winnerStatField: statCfg.winnerStatField ?? "",
    participationCoins: statCfg.participationCoins ?? rewards.participationCoins ?? 10,
    participationRankPts: 0,
    placements: rewards.placements ?? [
      { place: 1, coins: 500, rankPoints: 3 },
      { place: 2, coins: 250, rankPoints: 2 },
      { place: 3, coins: 100, rankPoints: 1 },
    ],
    polls,
    tournamentTemplate: parseTournamentTemplate(series.tournamentTemplateJson),
    dominion: {
      enabled: statCfg.dominionBonus?.enabled ?? false,
      triggerStats: statCfg.dominionBonus?.triggerStats ?? [],
      threshold: statCfg.dominionBonus?.threshold ?? 3,
      coins: statCfg.dominionBonus?.coins ?? 0,
      seriesPoints: statCfg.dominionBonus?.seriesPoints ?? 5,
    },
  };

  const squads = await prisma.squad.findMany({
    where: { hidden: false },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return <EventSetupWizard series={[]} squads={squads} initialMode="series" seasonPrefill={prefill} />;
}
