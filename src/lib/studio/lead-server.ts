/**
 * Event-Leitung aus OMA Hub Studio — Datenbank-Teil (siehe lib/studio/lead.ts).
 *  - leadUser:   Website-Login oder Geräte-Schlüssel der App
 *  - leadEvents: Events, die das Mitglied gerade leiten kann (laufend, bereit oder bald)
 *  - leadState:  alles, was die App für die Leitung eines Events braucht
 */
import { prisma } from "@/lib/prisma";
import { canManageEvent, eventScopeWhere, getCaptainedSquadIds, getSessionUser, hasMinRole } from "@/lib/roles";
import { getStudioUser } from "@/lib/studio/auth";
import { resolveGameKey } from "@/lib/studio/calibration";
import { ingameNames } from "@/lib/studio/identities";
import { isDuelMatch } from "@/lib/tournaments/matchSubmissions";
import { isStatFormat, statRoundLabel } from "@/lib/tournaments/stat-rounds";
import { tracksMatchWin } from "@/lib/tournaments/match-win-tracking";
import { seriesEventStatFieldsFromConfig } from "@/lib/series-stat-fields";
import { CHALLENGE_SELECT } from "@/lib/challenge";
import { studioChallenge } from "@/lib/studio/challenge";
import { CLOSED_TOURNAMENT_STATUS, resultsBlockedReason, resultsOpenWhere } from "@/lib/studio/lead";

export async function leadUser(req: Request) {
  return (await getSessionUser()) ?? (await getStudioUser(req));
}

export async function canLead(user: { id: string; role: string } | null, eventId: string) {
  return canManageEvent(user, eventId);
}

const DONE = ["finished", "archived", "cancelled"];

export async function leadEvents(user: { id: string; role: string }) {
  const scope = hasMinRole(user.role, "moderator") ? null : { userId: user.id, captainedSquadIds: await getCaptainedSquadIds(user.id) };
  const now = Date.now();
  const events = await prisma.event.findMany({
    where: {
      ...eventScopeWhere(scope),
      status: { notIn: DONE },
      AND: [
        { OR: [{ tournamentStatus: null }, { tournamentStatus: { notIn: CLOSED_TOURNAMENT_STATUS } }] },
        { OR: [
          { tournamentStatus: { in: ["active", "pending"] } },
          // laufend (ab Starttermin, bis von Hand abgeschlossen — höchstens 30 Tage zurück) oder bald
          { ...resultsOpenWhere(new Date(now)), startAt: { gte: new Date(now - 30 * 24 * 3600_000), lte: new Date(now) } },
          { startAt: { gte: new Date(now), lte: new Date(now + 14 * 24 * 3600_000) } },
        ] },
      ],
    },
    orderBy: { startAt: "asc" },
    take: 20,
    select: {
      ...CHALLENGE_SELECT, id: true, title: true, status: true, tournamentStatus: true, type: true,
      coverImageUrl: true, maxPlayers: true,
      _count: { select: { registrations: { where: { role: { not: "spectator" } } } } },
    },
  });
  const nowDate = new Date(now);
  return events.map((e) => ({
    id: e.id, title: e.title, game: e.game, format: e.format, tournamentStatus: e.tournamentStatus,
    startAt: e.startAt.toISOString(), endAt: e.endAt?.toISOString() ?? null,
    // Ergebnisse eintragen geht ab dem Starttermin bis zum Abschluss auf der Website
    resultsOpen: !resultsBlockedReason(e, nowDate),
    live: !resultsBlockedReason(e, nowDate),
    players: e._count.registrations,
    maxPlayers: e.maxPlayers,
    coverImageUrl: e.coverImageUrl,
    // Challenge: braucht keine Leitung, die App zeigt sie nur bei den Challenges
    ...studioChallenge(e, nowDate),
  }));
}

const parse = (j: string | null) => {
  try { const s = j ? JSON.parse(j) : null; return s && typeof s === "object" ? s as Record<string, unknown> : null; } catch { return null; }
};

export async function leadState(eventId: string, origin: string) {
  const ev = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      ...CHALLENGE_SELECT, id: true, title: true, status: true, tournamentStatus: true,
      maxPlayers: true, spectatorMode: true,
      statFields: true, seriesId: true, statConfigJson: true, seriesEventConfigJson: true,
      series: { select: { ...CHALLENGE_SELECT.series.select, seriesStatConfig: true } },
      participants: { select: { userId: true } },
      registrations: { select: { userId: true, checkedInAt: true, role: true } },
      matches: {
        orderBy: [{ round: "asc" }, { position: "asc" }],
        select: {
          id: true, round: true, position: true, title: true, groupIndex: true, leg: true, isThirdPlace: true,
          player1Id: true, player2Id: true, winnerId: true, score1: true, score2: true,
          playedAt: true, startedAt: true, resultConfirmed: true, walkover: true, scheduledAt: true,
          entries: { select: { id: true, userId: true, statsJson: true } },
          submissions: { where: { status: "pending" }, select: { id: true } },
        },
      },
    },
  });
  if (!ev) return null;

  let statFields: string[] = [];
  try { const s = JSON.parse(ev.statFields || "[]"); if (Array.isArray(s)) statFields = s.filter((x) => typeof x === "string"); } catch { /* egal */ }
  if (!statFields.length) statFields = seriesEventStatFieldsFromConfig(ev.series?.seriesStatConfig);
  statFields = statFields.filter((f) => f !== "Match Win").slice(0, 12);
  const trackMatchWin = tracksMatchWin({ ...ev, seriesStatConfig: ev.series?.seriesStatConfig ?? null });

  // Spieler: Turnier-Teilnehmer + angemeldete Spieler (für neue Runden), mit Namen im Spiel.
  // Zuschauer stehen getrennt (spectators) — sie spielen keine Runden.
  const playerRegs = ev.registrations.filter((r) => r.role !== "spectator");
  const spectatorIds = ev.registrations.filter((r) => r.role === "spectator").map((r) => r.userId);
  const ids = [...new Set([
    ...ev.participants.map((p) => p.userId),
    ...playerRegs.map((r) => r.userId),
    ...ev.matches.flatMap((m) => [m.player1Id, m.player2Id, ...m.entries.map((e) => e.userId)]),
  ].filter((x): x is string => !!x))];
  const users = ids.length || spectatorIds.length
    ? await prisma.user.findMany({ where: { id: { in: [...ids, ...spectatorIds] } }, select: { id: true, name: true, username: true } })
    : [];
  const nameOf = (u: { name: string | null; username: string | null }) => u.name || u.username || "Spieler";
  const gk = ev.game ? await resolveGameKey(ev.game) : null;
  const ingameOf = await ingameNames(gk ? ids : []);
  const participantIds = new Set(ev.participants.map((p) => p.userId));
  const checkedIn = new Map(playerRegs.map((r) => [r.userId, !!r.checkedInAt]));
  const idSet = new Set(ids);
  const spectators = users.filter((u) => spectatorIds.includes(u.id) && !idSet.has(u.id)).map((u) => ({ id: u.id, name: nameOf(u) }));
  const players = users.filter((u) => idSet.has(u.id)).map((u) => ({
    id: u.id,
    name: nameOf(u),
    ingameName: ingameOf(u.id, gk?.key),
    participant: participantIds.has(u.id),
    registered: checkedIn.has(u.id),
    checkedIn: checkedIn.get(u.id) ?? false,
  }));

  const stat = isStatFormat(ev.format);
  const matches = ev.matches.map((m) => {
    const duel = isDuelMatch(m);
    return {
      id: m.id,
      round: m.round,
      position: m.position,
      label: stat ? statRoundLabel(m) : m.title || (m.isThirdPlace ? "Spiel um Platz 3" : `Runde ${m.round} · Spiel ${m.position}${m.leg ? ` (${m.leg === 1 ? "Hin" : "Rück"}spiel)` : ""}`),
      kind: duel ? "duel" : "entries",
      groupIndex: m.groupIndex,
      player1Id: m.player1Id, player2Id: m.player2Id, winnerId: m.winnerId, score1: m.score1, score2: m.score2,
      played: !!m.playedAt,
      live: !!m.startedAt && !m.playedAt,
      confirmed: m.resultConfirmed,
      walkover: m.walkover,
      scheduledAt: m.scheduledAt?.toISOString() ?? null,
      entries: m.entries.map((e) => ({ id: e.id, userId: e.userId, stats: parse(e.statsJson) })),
      pendingSubmissions: m.submissions.length,
    };
  });

  return {
    event: {
      id: ev.id, title: ev.title, game: ev.game, format: ev.format, status: ev.status,
      tournamentStatus: ev.tournamentStatus, startAt: ev.startAt.toISOString(), endAt: ev.endAt?.toISOString() ?? null,
      ...studioChallenge(ev),
      statFormat: stat, statFields, trackMatchWin,
      maxPlayers: ev.maxPlayers, spectatorMode: ev.spectatorMode,
      resultsOpen: !resultsBlockedReason(ev),
      resultsBlocked: resultsBlockedReason(ev),
      manageUrl: `${origin}/events/verwalten/${ev.id}`,
      pageUrl: `${origin}/tournament/${ev.id}`,
    },
    players,
    spectators,
    matches,
  };
}
