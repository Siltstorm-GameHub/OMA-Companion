/**
 * Team-Modus von Events (Event.teamMode): Spieler treten in Teams an.
 *
 *  - Captain oder Co-Captain eines Teams melden das Team mit einem Lineup an (Stamm- und Ersatzspieler).
 *    Jeder im Lineup bekommt eine normale Spieler-Anmeldung (EventRegistration mit teamEntryId) — damit
 *    gelten Check-in, Teilnahme-Belohnung, Quests usw. unverändert pro Spieler.
 *  - Alle Spieler im Lineup sind spielberechtigt und bekommen die Belohnungen ihres Teams.
 *  - Im Turnierbaum (K.O., Liga, Gruppen) steht die Team-Meldung (EventTeamEntry.id) dort, wo sonst eine
 *    userId steht (Match.player1Id/player2Id/winnerId). Die Spielplan-Generatoren bleiben unverändert.
 *  - Beim Abschluss werden Platzierungen von Team-Meldungen auf alle Lineup-Spieler übertragen
 *    (expandTeamRanking), jedes Team teilt sich seinen Platz.
 *
 * Mods/Admins und Event-Verwalter dürfen jede Meldung ändern; sonst nur Captain/Co-Captain des Teams.
 */

import { prisma } from "@/lib/prisma";
import { hasMinRole } from "@/lib/roles";
import { isTeamLead } from "@/lib/teams-shared";
import { commonBlock, unregisterBlock } from "@/lib/event-registration";
import { isDrawFormat } from "@/lib/tournaments/draw-plan";
import { notifyTeamUsers } from "@/lib/teams";

export class TeamEntryError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

const EVENT_SELECT = {
  id: true, title: true, status: true, startAt: true, endAt: true, hidden: true, approvalStatus: true,
  registrationLocked: true, registrationClosesAt: true, squadId: true, maxPlayers: true, spectatorMode: true,
  format: true, game: true, reportGraceHours: true, completionData: true, createdById: true, checkInEnabled: true,
  teamMode: true, teamSize: true, teamMaxRoster: true, maxTeams: true,
  series: { select: { registrationLocked: true, squadId: true, hidden: true, scheduleMode: true, scheduleJson: true, fixedGame: true, createdById: true } },
} as const;

type Actor = { id: string; role: string };

/** Darf der User für dieses Team melden? Captain/Co-Captain, Mods/Admins und Verwalter des Events. */
async function canManageEntry(actor: Actor, squadId: string | null, event: { createdById: string | null; series: { createdById: string | null } | null }) {
  if (hasMinRole(actor.role, "moderator")) return true;
  if (event.createdById === actor.id || event.series?.createdById === actor.id) return true;
  if (!squadId) return false;
  const m = await prisma.squadMembership.findUnique({ where: { squadId_userId: { squadId, userId: actor.id } }, select: { role: true } });
  return isTeamLead(m?.role);
}

/** Lineup prüfen: Größe, nur Teammitglieder, keine Doppelten. Gibt die bereinigte Liste zurück. */
async function validateLineup(
  squadId: string, raw: unknown, event: { teamSize: number | null; teamMaxRoster: number | null },
): Promise<string[]> {
  const ids = [...new Set((Array.isArray(raw) ? raw : []).filter((x): x is string => typeof x === "string" && x.length > 0))];
  const min = Math.max(1, event.teamSize ?? 1);
  if (ids.length < min) throw new TeamEntryError(`Das Lineup braucht mindestens ${min} Spieler.`);
  if (event.teamMaxRoster && ids.length > event.teamMaxRoster) {
    throw new TeamEntryError(`Höchstens ${event.teamMaxRoster} Spieler im Lineup (inkl. Ersatz).`);
  }
  const members = await prisma.squadMembership.count({ where: { squadId, userId: { in: ids } } });
  if (members !== ids.length) throw new TeamEntryError("Im Lineup dürfen nur Mitglieder des Teams stehen.");
  return ids;
}

/** Wer aus dem Lineup ist schon für ein anderes Team (oder als Einzelspieler) bei diesem Event gemeldet? */
async function lineupConflicts(eventId: string, ids: string[], entryId: string | null) {
  const regs = await prisma.eventRegistration.findMany({
    where: { eventId, userId: { in: ids }, role: { not: "spectator" } },
    select: { userId: true, teamEntryId: true, user: { select: { username: true, name: true } } },
  });
  return regs.filter(r => r.teamEntryId !== entryId && r.teamEntryId !== null);
}

/** Lineup in den Anmeldungen festschreiben (innerhalb einer Transaktion). */
async function writeLineup(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0], eventId: string, entryId: string, ids: string[],
) {
  // Wer nicht mehr im Lineup steht, ist nicht mehr angemeldet (auch kein Turnier-Eintrag)
  await tx.eventRegistration.deleteMany({ where: { eventId, teamEntryId: entryId, userId: { notIn: ids } } });
  for (const userId of ids) {
    await tx.eventRegistration.upsert({
      where: { userId_eventId: { userId, eventId } },
      create: { userId, eventId, role: "player", teamEntryId: entryId },
      update: { role: "player", teamEntryId: entryId },
    });
  }
  await tx.eventWaitlistEntry.deleteMany({ where: { eventId, userId: { in: ids } } });
}

/** Team anmelden (oder Lineup einer bestehenden Meldung ersetzen). */
export async function registerTeam(actor: Actor, eventId: string, squadId: string, lineup: unknown, now = new Date()) {
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: EVENT_SELECT });
  if (!event) throw new TeamEntryError("Event nicht gefunden", 404);
  if (!event.teamMode) throw new TeamEntryError("Bei diesem Event treten keine Teams an.");
  if (!(await canManageEntry(actor, squadId, event))) {
    throw new TeamEntryError("Nur Captain oder Co-Captain können das Team anmelden.", 403);
  }
  const existing = await prisma.eventTeamEntry.findUnique({ where: { eventId_squadId: { eventId, squadId } }, select: { id: true } });
  if (existing) return updateLineup(actor, existing.id, lineup);

  const block = commonBlock(event, now);
  if (block) throw new TeamEntryError(block.error, block.status);
  const restricted = event.squadId ?? event.series?.squadId ?? null;
  if (restricted && restricted !== squadId) throw new TeamEntryError("Dieses Event ist nur für ein bestimmtes Team.", 403);

  const squad = await prisma.squad.findUnique({ where: { id: squadId }, select: { name: true, icon: true } });
  if (!squad) throw new TeamEntryError("Team nicht gefunden", 404);
  const ids = await validateLineup(squadId, lineup, event);
  const conflicts = await lineupConflicts(eventId, ids, null);
  if (conflicts.length) {
    const who = conflicts.map(c => c.user.username ?? c.user.name ?? "Jemand").join(", ");
    throw new TeamEntryError(`Schon für ein anderes Team gemeldet: ${who}`, 409);
  }

  const entry = await prisma.$transaction(async (tx) => {
    // Gleiche Sperre wie Einzel-Anmeldung und Auslosung (lib/tournaments/draw.ts)
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"register:" + eventId}))`;
    if (isDrawFormat(event.format) && await tx.match.count({ where: { eventId } }) > 0) {
      throw new TeamEntryError("Das Turnier ist schon ausgelost, neue Teams kommen nicht mehr in den Spielplan.", 409);
    }
    const count = await tx.eventTeamEntry.count({ where: { eventId } });
    if (event.maxTeams && count >= event.maxTeams) throw new TeamEntryError("Alle Team-Plätze sind vergeben.", 409);
    const created = await tx.eventTeamEntry.create({
      data: { eventId, squadId, name: squad.name, icon: squad.icon, registeredById: actor.id, seed: count + 1 },
    });
    await writeLineup(tx, eventId, created.id, ids);
    return created;
  });

  await notifyTeamUsers(ids.filter(id => id !== actor.id), {
    title: `${squad.name} ist angemeldet`,
    body: `Du stehst im Lineup für „${event.title}“.`,
    url: `/tournament/${eventId}`,
  }).catch(() => {});
  return entry;
}

/** Lineup einer Team-Meldung ändern. Geht bis zum Abschluss (auch nach der Auslosung: Ersatzspieler). */
export async function updateLineup(actor: Actor, entryId: string, lineup: unknown) {
  const entry = await prisma.eventTeamEntry.findUnique({
    where: { id: entryId },
    select: { id: true, eventId: true, squadId: true, name: true, event: { select: EVENT_SELECT } },
  });
  if (!entry) throw new TeamEntryError("Team-Meldung nicht gefunden", 404);
  const event = entry.event;
  if (!entry.squadId) throw new TeamEntryError("Das Team gibt es nicht mehr, das Lineup lässt sich nicht ändern.", 409);
  if (!(await canManageEntry(actor, entry.squadId, event))) throw new TeamEntryError("Nur Captain oder Co-Captain können das Lineup ändern.", 403);
  if (event.completionData || ["finished", "archived", "umfrage", "cancelled"].includes(event.status)) {
    throw new TeamEntryError("Das Event ist abgeschlossen, das Lineup steht fest.", 409);
  }
  const ids = await validateLineup(entry.squadId, lineup, event);
  const conflicts = await lineupConflicts(entry.eventId, ids, entry.id);
  if (conflicts.length) {
    const who = conflicts.map(c => c.user.username ?? c.user.name ?? "Jemand").join(", ");
    throw new TeamEntryError(`Schon für ein anderes Team gemeldet: ${who}`, 409);
  }
  const before = await prisma.eventRegistration.findMany({ where: { teamEntryId: entry.id }, select: { userId: true } });
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"register:" + entry.eventId}))`;
    await writeLineup(tx, entry.eventId, entry.id, ids);
  });
  const added = ids.filter(id => id !== actor.id && !before.some(b => b.userId === id));
  await notifyTeamUsers(added, {
    title: `Du bist im Lineup von ${entry.name}`,
    body: `Event: „${event.title}“`,
    url: `/tournament/${entry.eventId}`,
  }).catch(() => {});
  return entry;
}

/** Team abmelden: Meldung und alle Lineup-Anmeldungen löschen — nur vor Start bzw. Auslosung. */
export async function withdrawTeam(actor: Actor, entryId: string, now = new Date()) {
  const entry = await prisma.eventTeamEntry.findUnique({
    where: { id: entryId },
    select: { id: true, eventId: true, squadId: true, name: true, event: { select: { ...EVENT_SELECT, _count: { select: { matches: true } } } } },
  });
  if (!entry) throw new TeamEntryError("Team-Meldung nicht gefunden", 404);
  if (!(await canManageEntry(actor, entry.squadId, entry.event))) throw new TeamEntryError("Nur Captain oder Co-Captain können das Team abmelden.", 403);
  const blocked = unregisterBlock(entry.event, entry.event._count.matches > 0, now);
  if (blocked) throw new TeamEntryError(blocked, 409);
  const lineup = await prisma.eventRegistration.findMany({ where: { teamEntryId: entry.id }, select: { userId: true } });
  await prisma.$transaction([
    prisma.eventRegistration.deleteMany({ where: { teamEntryId: entry.id } }),
    prisma.eventTeamEntry.delete({ where: { id: entry.id } }),
  ]);
  await notifyTeamUsers(lineup.map(l => l.userId).filter(id => id !== actor.id), {
    title: `${entry.name} ist abgemeldet`,
    body: `Euer Team ist nicht mehr bei „${entry.event.title}“ angemeldet.`,
    url: `/tournament/${entry.eventId}`,
  }).catch(() => {});
}

// ─── Turnier-Pool und Anzeige ────────────────────────────────────────────────

type Db = typeof prisma | Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/**
 * Pool für die Auslosung im Team-Modus: Team-Meldungen mit genug Spielern (bei aktivem Check-in genug
 * eingecheckte Spieler). Gegenstück zu prepareTournamentPool für Einzelspieler.
 */
export async function prepareTeamPool(eventId: string, db: Db = prisma): Promise<{ ids: string[]; notCheckedIn: number }> {
  const event = await db.event.findUnique({
    where: { id: eventId },
    select: {
      checkInEnabled: true, teamSize: true,
      teamEntries: {
        orderBy: [{ seed: "asc" }, { createdAt: "asc" }],
        select: { id: true, registrations: { select: { checkedInAt: true } } },
      },
    },
  });
  if (!event) return { ids: [], notCheckedIn: 0 };
  const min = Math.max(1, event.teamSize ?? 1);
  const ready = event.teamEntries.filter(t => {
    const players = event.checkInEnabled ? t.registrations.filter(r => r.checkedInAt).length : t.registrations.length;
    return players >= min;
  });
  return { ids: ready.map(t => t.id), notCheckedIn: event.teamEntries.length - ready.length };
}

/** Team-Meldungen eines Events mit Lineup (für Turnierseite, Verwaltung, Abschluss). */
export async function loadTeamEntries(eventId: string) {
  return prisma.eventTeamEntry.findMany({
    where: { eventId },
    orderBy: [{ seed: "asc" }, { createdAt: "asc" }],
    select: {
      id: true, name: true, icon: true, squadId: true, seed: true, groupIndex: true,
      squad: { select: { coverImageUrl: true } },
      registrations: {
        orderBy: { joinedAt: "asc" },
        select: { userId: true, checkedInAt: true, user: { select: { id: true, username: true, name: true, image: true } } },
      },
    },
  });
}

export type TeamEntryWithLineup = Awaited<ReturnType<typeof loadTeamEntries>>[number];

/** Team-Meldung als "Teilnehmer" in der Form, die Turnier-Ansichten für Spieler nutzen. */
export function entryAsParticipant(e: { id: string; name: string; squad?: { coverImageUrl: string | null } | null }) {
  return { id: e.id, name: e.name, username: e.name, image: e.squad?.coverImageUrl ?? null };
}

/** Team-Meldung → userIds im Lineup. */
export function lineupMap(entries: { id: string; registrations: { userId: string }[] }[]): Map<string, string[]> {
  return new Map(entries.map(e => [e.id, e.registrations.map(r => r.userId)]));
}

/** Für Benachrichtigungen: Team-Meldungen unter diesen IDs → Teamname und Lineup (Spieler-IDs fehlen in der Map). */
export async function teamEntryInfo(ids: string[]): Promise<Map<string, { name: string; userIds: string[] }>> {
  if (ids.length === 0) return new Map();
  const entries = await prisma.eventTeamEntry.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, registrations: { select: { userId: true } } },
  });
  return new Map(entries.map(e => [e.id, { name: e.name, userIds: e.registrations.map(r => r.userId) }]));
}

/** Team-Meldung, für die der User bei diesem Event spielt (null = keine / kein Team-Modus). */
export async function myTeamEntryId(eventId: string, userId: string): Promise<string | null> {
  const reg = await prisma.eventRegistration.findUnique({
    where: { userId_eventId: { userId, eventId } }, select: { teamEntryId: true, role: true },
  });
  return reg && reg.role !== "spectator" ? reg.teamEntryId : null;
}

/** Team-Tabelle einer Reihe (lib/series-team-table.ts): abgeschlossene Termine mit Teams. null = keine. */
export async function loadSeriesTeamTable(seriesId: string) {
  const { computeTeamTable, termRankingGroups } = await import("@/lib/series-team-table");
  const events = await prisma.event.findMany({
    where: { seriesId, teamMode: true, completionData: { not: null }, status: { not: "cancelled" } },
    select: {
      completionData: true, finalRankingJson: true,
      teamEntries: { select: { id: true, squadId: true, name: true, registrations: { select: { userId: true } } } },
    },
  });
  const terms = events.filter(e => e.teamEntries.length > 0).map(e => ({
    groups: termRankingGroups(e.completionData, e.finalRankingJson),
    entries: e.teamEntries.map(t => ({ id: t.id, squadId: t.squadId, name: t.name })),
    teamOfUser: new Map(e.teamEntries.flatMap(t => t.registrations.map(r => [r.userId, t.id] as const))),
  }));
  return terms.length ? { rows: computeTeamTable(terms), terms: terms.length } : null;
}

/**
 * Team-Meldungen unter diesen IDs in der Form eines Users (Name = Teamname, Bild = Team-Cover,
 * Rangpunkte = Summe des Lineups) — für Overlay und Stream-Widget, die Matches über User auflösen.
 */
export async function teamEntriesAsUsers(ids: string[]): Promise<Map<string, { id: string; name: string; username: string; image: string | null; rankPoints: number }>> {
  if (ids.length === 0) return new Map();
  const entries = await prisma.eventTeamEntry.findMany({
    where: { id: { in: ids } },
    select: {
      id: true, name: true, squad: { select: { coverImageUrl: true } },
      registrations: { select: { user: { select: { rankPoints: true } } } },
    },
  });
  return new Map(entries.map(e => [e.id, {
    id: e.id, name: e.name, username: e.name, image: e.squad?.coverImageUrl ?? null,
    rankPoints: e.registrations.reduce((n, r) => n + r.user.rankPoints, 0),
  }]));
}

/**
 * Team-Check-in: Captain/Co-Captain (oder ein Verwalter) melden Spieler ihres Lineups gesammelt bereit
 * bzw. nehmen das zurück. Ohne userIds gilt es für das ganze Lineup. Für Leads nur im Check-in-Fenster
 * (wie das Selbst-Einchecken), Verwalter dürfen jederzeit (wie der manuelle Check-in im Teilnehmer-Reiter).
 */
export async function checkInTeam(actor: Actor, entryId: string, checkIn: boolean, userIds?: unknown): Promise<number> {
  const entry = await prisma.eventTeamEntry.findUnique({
    where: { id: entryId },
    select: {
      squadId: true, registrations: { select: { userId: true } },
      event: { select: { ...EVENT_SELECT, _count: { select: { matches: true } } } },
    },
  });
  if (!entry) throw new TeamEntryError("Team-Meldung nicht gefunden", 404);
  const { event } = entry;
  if (!(await canManageEntry(actor, entry.squadId, event))) {
    throw new TeamEntryError("Nur Captain oder Co-Captain können ihr Team bereit melden.", 403);
  }
  const { checkInState } = await import("@/lib/checkin");
  const state = checkInState(event, event._count.matches > 0);
  if (state === "disabled") throw new TeamEntryError("Für dieses Event gibt es keine Bereit-Meldung");
  const manager = hasMinRole(actor.role, "moderator") || event.createdById === actor.id || event.series?.createdById === actor.id;
  if (!manager && state === "not_yet_open") throw new TeamEntryError("„Bin bereit“ ist noch nicht geöffnet");
  if (!manager && state === "closed") throw new TeamEntryError("Die Bereit-Meldung ist geschlossen — das Turnier wurde bereits ausgelost");

  const lineup = entry.registrations.map(r => r.userId);
  const wanted = Array.isArray(userIds) ? lineup.filter(id => userIds.includes(id)) : lineup;
  if (wanted.length === 0) return 0;
  await prisma.eventRegistration.updateMany({
    where: { eventId: event.id, teamEntryId: entryId, userId: { in: wanted } },
    data: { checkedInAt: checkIn ? new Date() : null },
  });
  // Gleicher Stand in den Absprachen wie beim Selbst-Einchecken
  const { syncReadyStatus } = await import("@/lib/event-comments");
  await Promise.all(wanted.map(id => syncReadyStatus(id, event.id, checkIn).catch(() => {})));
  return wanted.length;
}

export type TeamHistoryItem = {
  entryId: string; eventId: string; title: string; startAt: Date; status: string; hidden: boolean;
  series: { id: string; name: string } | null; lineupCount: number;
  /** Event gehört dem Team selbst (Team-Event bzw. Team-Reihe) — nur für Mitglieder sichtbar */
  internal: boolean;
  /** Platz (nur abgeschlossene Termine mit Platzierung) und Anzahl Teams */
  place: number | null; teams: number;
  wins: number; losses: number; draws: number;
};

/**
 * Turniere, bei denen dieses Team (Squad) mit einer Team-Meldung angetreten ist bzw. gemeldet ist — für die
 * Teamseite: kommende Termine, Ergebnisse (Platz, Siege/Niederlagen) und daraus die Bilanz.
 */
export async function loadTeamHistory(squadId: string, includeHidden: boolean): Promise<TeamHistoryItem[]> {
  const { termPlaces, termRankingGroups } = await import("@/lib/series-team-table");
  const entries = await prisma.eventTeamEntry.findMany({
    where: { squadId, event: { status: { not: "cancelled" }, ...(!includeHidden && { hidden: false }) } },
    orderBy: { event: { startAt: "desc" } },
    take: 60,
    select: {
      id: true, _count: { select: { registrations: true } },
      event: {
        select: {
          id: true, title: true, startAt: true, status: true, hidden: true, completionData: true, finalRankingJson: true,
          squadId: true, series: { select: { id: true, name: true, squadId: true } },
          teamEntries: { select: { id: true, squadId: true, name: true, registrations: { select: { userId: true } } } },
        },
      },
    },
  });
  if (entries.length === 0) return [];
  const ids = entries.map(e => e.id);
  const matches = await prisma.match.findMany({
    where: { OR: [{ player1Id: { in: ids } }, { player2Id: { in: ids } }], player1Id: { not: null }, player2Id: { not: null } },
    select: { player1Id: true, player2Id: true, winnerId: true, playedAt: true },
  });
  return entries.map(({ id, _count, event }) => {
    const done = event.status === "finished" && !!event.completionData;
    const place = done
      ? termPlaces({
          groups: termRankingGroups(event.completionData, event.finalRankingJson),
          entries: event.teamEntries.map(t => ({ id: t.id, squadId: t.squadId, name: t.name })),
          teamOfUser: new Map(event.teamEntries.flatMap(t => t.registrations.map(r => [r.userId, t.id] as const))),
        }).get(id) ?? null
      : null;
    let wins = 0, losses = 0, draws = 0;
    for (const m of matches) {
      if (m.player1Id !== id && m.player2Id !== id) continue;
      if (m.winnerId === id) wins++;
      else if (m.winnerId) losses++;
      else if (m.playedAt) draws++;
    }
    return {
      entryId: id, eventId: event.id, title: event.title, startAt: event.startAt, status: event.status, hidden: event.hidden,
      series: event.series ? { id: event.series.id, name: event.series.name } : null, lineupCount: _count.registrations,
      internal: event.squadId === squadId || event.series?.squadId === squadId, place, teams: event.teamEntries.length, wins, losses, draws,
    };
  });
}
