// Baut aus einem Event (Prisma-Zeile mit EVENT_CARD_INCLUDE) die Plain-Daten für <EventCard>.
// Server-seitig — Status, Datum, Relevanz und Dringlichkeit kommen aus lib/event-display.ts.

import type { Prisma } from "@prisma/client";
import { isNotHeld } from "@/lib/event-completion";
import { eventKindOf } from "@/lib/event-placement";
import type { EventCardData } from "@/components/events/EventCard";
import { categoryLabel } from "@/components/EventCategoryBadge";
import { dateBlock, eventPhase, friendsFirst, relevanceTags, urgencyHint } from "@/lib/event-display";
import type { EventViewerContext } from "@/lib/event-viewer";
import { formatLabel } from "@/lib/event-placeholders";
import { eventPayout } from "@/lib/placement-rewards";
import { isOmaOriginal } from "@/lib/oma-original";
import { isOwnTimeEvent } from "@/lib/own-time";
import { resolveSeriesColor } from "@/lib/series-icons";
import { termLabel } from "@/lib/series-schedule";

/** Relationen, die eine Event-Kachel braucht */
export const EVENT_CARD_INCLUDE = {
  series: {
    select: {
      id: true, name: true, icon: true, registrationLocked: true, squadId: true, approvalStatus: true,
      category: true, registrationGateJson: true, // Anmeldung mit Bestätigung (lib/registration-gate.ts)
      coverImageUrl: true, omaOriginal: true, fixedGame: true,
      // Für eventPayout(): Reihen-Termine zahlen Teilnahme + Bonus je Event aus der Reihentabelle
      seriesStatConfig: true, placementRewardsJson: true,
      // Reihen mit Terminplanung: in Übersichten nur der nächste Termin (lib/series-schedule.ts → showsOnlyNextTerm)
      scheduleMode: true, cycleConfigJson: true,
      // Meldefrist einer Challenge-Reihe (lib/challenge.ts)
      scheduleJson: true,
    },
  },
  createdBy: { select: { username: true, name: true } },
  registrations: {
    orderBy: { joinedAt: "asc" },
    select: {
      userId: true, role: true,
      user: { select: { id: true, name: true, username: true, image: true, rankPoints: true } },
    },
  },
  gameVote: { select: { status: true } },
} satisfies Prisma.EventInclude;

export type EventCardSource = Prisma.EventGetPayload<{ include: typeof EVENT_CARD_INCLUDE }>;

/** Link zum Discord-Event (falls synchronisiert) */
export function eventDiscordUrl(ev: { discordEventId: string | null }): string | null {
  const guild = process.env.DISCORD_GUILD_ID ?? "";
  return ev.discordEventId && guild ? `https://discord.com/events/${guild}/${ev.discordEventId}` : null;
}

export function playersOf(ev: Pick<EventCardSource, "registrations">) {
  return ev.registrations.filter(r => r.role === "player");
}

export function isUserRegistered(ev: Pick<EventCardSource, "registrations">, userId: string | null | undefined): boolean {
  return !!userId && ev.registrations.some(r => r.userId === userId);
}

export function toEventCardData(
  ev: EventCardSource,
  viewer: EventViewerContext,
  userId: string | null | undefined,
  now: Date,
): EventCardData {
  const players = playersOf(ev);
  const isRegistered = isUserRegistered(ev, userId);
  const basePhase = eventPhase({
    status: ev.status, startAt: ev.startAt, endAt: ev.endAt, maxPlayers: ev.maxPlayers,
    playerCount: players.length, isRegistered, gameVoteOpen: ev.gameVote?.status === "open",
  }, now);
  // Abgeschlossen als "Fand nicht statt" (lib/event-completion.ts)
  const phase = basePhase.phase === "finished" && ev.status === "finished" && isNotHeld(ev.completionData)
    ? { ...basePhase, label: "Fand nicht statt" } : basePhase;

  const others = players.map(p => p.user).filter(u => u.id !== userId);
  const sorted = friendsFirst(others, viewer.friendIds);
  const friendNames = sorted
    .filter(u => viewer.friendIds.has(u.id))
    .slice(0, 2)
    .map(u => u.username ?? u.name ?? "Mitglied");

  const communityCreator = ev.approvalStatus || ev.series?.approvalStatus ? ev.createdBy : null;
  const meta = [
    ev.format ? formatLabel(ev.format) : null,
    categoryLabel(ev.category),
  ].filter(Boolean).join(" · ");

  const isOpenPhase = phase.phase === "open" || phase.phase === "full";

  return {
    id: ev.id,
    href: `/tournament/${ev.id}`,
    // Challenge-Reihe: "Runde 12 · 17.–23. Nov." statt des fortlaufenden Titels (lib/series-schedule.ts)
    title: ev.series?.scheduleMode === "runden" ? (termLabel("runden", ev) ?? ev.title) : ev.title,
    // Reihen mit festem Spiel: Termine ohne eigenes Spiel erben es (Cover, "Dein Spiel", Filter)
    game: ev.game ?? ev.series?.fixedGame ?? null,
    coverUrl: ev.coverImageUrl ?? ev.series?.coverImageUrl ?? null,
    omaOriginal: isOmaOriginal(ev),
    phase,
    // Laufendes Zeitraum-Event: Kalenderblock zeigt das Ende ("BIS 19."), nicht den längst vergangenen Start
    date: phase.phase === "period" && ev.endAt
      ? { ...dateBlock(ev.endAt, now), top: "BIS" }
      : dateBlock(ev.startAt, now),
    series: ev.series
      ? { name: ev.series.name, color: resolveSeriesColor(ev.series.icon), href: `/events/series/${ev.series.id}` }
      : null,
    metaLine: meta,
    playerCount: players.length,
    maxPlayers: ev.maxPlayers,
    // Was DIESES Event fürs Mitmachen zahlt (Reihen-Termin: aus der Reihentabelle, lib/placement-rewards.ts)
    coins: eventPayout(ev).participationCoins,
    isRegistered,
    urgency: isOpenPhase
      ? urgencyHint({ startAt: ev.startAt, maxPlayers: ev.maxPlayers, playerCount: players.length, isRegistered }, now)
      : null,
    relevance: relevanceTags({ game: ev.game ?? ev.series?.fixedGame ?? null, squadId: ev.squadId ?? ev.series?.squadId ?? null }, viewer),
    avatars: sorted.slice(0, 3),
    friendNames,
    communityBy: communityCreator ? (communityCreator.username ?? communityCreator.name ?? "Mitglied") : null,
    kind: eventKindOf(ev),
    // Nur solange man noch mitmachen kann, nicht bei Abstimmung oder nach dem Ende
    ownTime: phase.phase !== "finished" && phase.phase !== "poll" && isOwnTimeEvent(ev),
  };
}
