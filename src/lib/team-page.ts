// ============================================
// Daten der Teamseite (teams/[id]): Spieler-Statistik, nächstes Training, Aufgaben für Captains
// ============================================

import { prisma } from "@/lib/prisma";
import { checkInState } from "@/lib/checkin";

export type MemberStats = Record<string, { tournaments: number; trainings: number }>;

/** Team-Events bzw. Events aus Team-Reihen */
const teamOwned = (squadId: string) => ({ OR: [{ squadId }, { series: { squadId } }] });

/** Je Mitglied: abgeschlossene Turniere im Lineup dieses Teams und abgeschlossene Team-Trainings. */
export async function loadMemberStats(squadId: string, memberIds: string[]): Promise<MemberStats> {
  if (memberIds.length === 0) return {};
  const [tournaments, trainings] = await Promise.all([
    prisma.eventRegistration.groupBy({
      by: ["userId"],
      where: { userId: { in: memberIds }, role: { not: "spectator" }, teamEntry: { squadId }, event: { status: "finished" } },
      _count: { _all: true },
    }),
    prisma.eventRegistration.groupBy({
      by: ["userId"],
      where: { userId: { in: memberIds }, role: { not: "spectator" }, event: { category: "training", status: "finished", ...teamOwned(squadId) } },
      _count: { _all: true },
    }),
  ]);
  const out: MemberStats = Object.fromEntries(memberIds.map(id => [id, { tournaments: 0, trainings: 0 }]));
  for (const r of tournaments) out[r.userId].tournaments = r._count._all;
  for (const r of trainings) out[r.userId].trainings = r._count._all;
  return out;
}

export type NextTraining = {
  id: string; title: string; startAt: Date; teamMode: boolean;
  going: { id: string; name: string }[];
  meGoing: boolean;
};

/** Nächstes Team-Training (Kategorie "training") mit den bisherigen Zusagen. */
export async function loadNextTraining(squadId: string, meId: string | null, includeHidden: boolean): Promise<NextTraining | null> {
  const ev = await prisma.event.findFirst({
    where: {
      category: "training", status: { notIn: ["finished", "cancelled"] }, ...(!includeHidden && { hidden: false }),
      // Laufende Trainings bleiben bis 3 h nach Beginn "das nächste"
      startAt: { gte: new Date(Date.now() - 3 * 3600_000) },
      ...teamOwned(squadId),
    },
    orderBy: { startAt: "asc" },
    select: {
      id: true, title: true, startAt: true, teamMode: true,
      registrations: { where: { role: { not: "spectator" } }, select: { user: { select: { id: true, name: true, username: true } } } },
    },
  });
  if (!ev) return null;
  const going = ev.registrations.map(r => ({ id: r.user.id, name: r.user.username ?? r.user.name ?? "?" })).sort((a, b) => a.name.localeCompare(b.name, "de"));
  return { id: ev.id, title: ev.title, startAt: ev.startAt, teamMode: ev.teamMode, going, meGoing: !!meId && going.some(g => g.id === meId) };
}

export type LeadTodo = { key: string; text: string; href: string };

/**
 * Offene Aufgaben für Captain/Co-Captain: Beitrittsanfragen, unvollständige Lineups, Team noch nicht bereit
 * gemeldet, Team-Turniere ohne Anmeldung des Teams.
 */
export async function loadLeadTodos(squadId: string, openRequests: number): Promise<LeadTodo[]> {
  const todos: LeadTodo[] = [];
  if (openRequests > 0) {
    todos.push({ key: "requests", text: `${openRequests} ${openRequests === 1 ? "Beitrittsanfrage wartet" : "Beitrittsanfragen warten"}`, href: "#verwaltung" });
  }
  const now = new Date();
  const [entries, openTeamEvents] = await Promise.all([
    prisma.eventTeamEntry.findMany({
      where: { squadId, event: { status: { notIn: ["finished", "cancelled"] } } },
      select: {
        registrations: { select: { checkedInAt: true } },
        event: { select: { id: true, title: true, startAt: true, teamSize: true, checkInEnabled: true, _count: { select: { matches: true } } } },
      },
    }),
    // Turniere des Teams im Team-Modus, für die das Team noch nicht gemeldet ist
    prisma.event.findMany({
      where: {
        teamMode: true, status: "open", startAt: { gt: now }, ...teamOwned(squadId),
        teamEntries: { none: { squadId } }, matches: { none: {} },
      },
      orderBy: { startAt: "asc" },
      take: 3,
      select: { id: true, title: true },
    }),
  ]);
  for (const { registrations, event } of entries.sort((a, b) => a.event.startAt.getTime() - b.event.startAt.getTime())) {
    const lineup = registrations.length;
    if (event.teamSize && lineup < event.teamSize && event._count.matches === 0) {
      todos.push({ key: `lineup-${event.id}`, text: `Lineup für „${event.title}“ unvollständig (${lineup}/${event.teamSize})`, href: `/tournament/${event.id}#teams` });
      continue;
    }
    const ready = registrations.filter(r => r.checkedInAt).length;
    if (checkInState(event, event._count.matches > 0, now) === "open" && ready < lineup) {
      todos.push({ key: `ready-${event.id}`, text: `Team für „${event.title}“ noch nicht bereit gemeldet (${ready}/${lineup})`, href: `/tournament/${event.id}#teams` });
    }
  }
  for (const e of openTeamEvents) {
    todos.push({ key: `join-${e.id}`, text: `„${e.title}“: Team noch nicht angemeldet`, href: `/tournament/${e.id}#teams` });
  }
  return todos;
}
