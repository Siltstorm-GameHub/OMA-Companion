import { prisma } from "@/lib/prisma";
import { isDuelMatch } from "@/lib/tournaments/matchSubmissions";

/**
 * Was die Desktop-App für ein verbundenes Mitglied anzeigt (GET /api/studio/me):
 *  - events:  angemeldete Events, die noch kommen oder gerade laufen
 *  - matches: offene Matches in laufenden Turnieren, für die man ein Ergebnis melden kann
 */

const DONE_STATUS = ["finished", "archived"];
const MAX_EVENTS = 8;
const MAX_MATCHES = 10;

export async function studioOverview(userId: string, origin: string) {
  const now = new Date();
  const recent = new Date(now.getTime() - 12 * 60 * 60 * 1000);

  const regs = await prisma.eventRegistration.findMany({
    where: {
      userId,
      event: {
        hidden: false,
        status: { notIn: DONE_STATUS },
        OR: [{ startAt: { gte: recent } }, { endAt: { gte: now } }, { tournamentStatus: "active" }],
      },
    },
    orderBy: { event: { startAt: "asc" } },
    take: MAX_EVENTS,
    select: {
      role: true,
      checkedInAt: true,
      event: {
        select: {
          id: true, title: true, game: true, startAt: true, endAt: true, status: true, tournamentStatus: true,
          checkInEnabled: true, checkInMinutes: true, coverImageUrl: true, format: true,
        },
      },
    },
  });

  const events = regs.map(({ role, checkedInAt, event: e }) => ({
    id: e.id,
    title: e.title,
    game: e.game,
    startAt: e.startAt.toISOString(),
    endAt: e.endAt?.toISOString() ?? null,
    live: e.tournamentStatus === "active" || (e.startAt <= now && (!e.endAt || e.endAt >= now)),
    role,
    checkIn: e.checkInEnabled ? { minutes: e.checkInMinutes, done: !!checkedInAt } : null,
    cover: e.coverImageUrl && /^https:\/\//.test(e.coverImageUrl) ? e.coverImageUrl : null,
    url: `${origin}/tournament/${e.id}`,
  }));

  // Offene Matches in laufenden Turnieren (1-gegen-1 über player1/2, FFA/Coop über Einträge)
  const matches = await prisma.match.findMany({
    where: {
      playedAt: null,
      event: { tournamentStatus: "active", hidden: false, status: { notIn: DONE_STATUS } },
      OR: [{ player1Id: userId }, { player2Id: userId }, { entries: { some: { userId } } }],
    },
    orderBy: [{ scheduledAt: "asc" }, { round: "asc" }, { position: "asc" }],
    take: MAX_MATCHES,
    select: {
      id: true, eventId: true, round: true, title: true, scheduledAt: true, player1Id: true, player2Id: true,
      isThirdPlace: true, leg: true,
      entries: { select: { userId: true } },
      event: { select: { title: true, game: true, statFields: true, format: true } },
      submissions: {
        where: { userId, forUserId: "" },
        select: { status: true, score1: true, score2: true, placement: true, score: true, statsJson: true, updatedAt: true },
        take: 1,
      },
    },
  });

  const ids = [...new Set(matches.flatMap((m) => [m.player1Id, m.player2Id]).filter((x): x is string => !!x))];
  const users = ids.length
    ? await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, username: true } })
    : [];
  const nameOf = (id: string | null) => {
    if (!id) return "Offen";
    const u = users.find((x) => x.id === id);
    return u?.name || u?.username || "Spieler";
  };

  return {
    events,
    matches: matches.map((m) => {
      const duel = isDuelMatch(m);
      const mine = m.submissions[0];
      let statFields: string[] = [];
      try { const s = JSON.parse(m.event.statFields || "[]"); if (Array.isArray(s)) statFields = s.filter((x) => typeof x === "string").slice(0, 12); } catch { /* egal */ }
      let stats: Record<string, number> | null = null;
      try { const s = mine?.statsJson ? JSON.parse(mine.statsJson) : null; if (s && typeof s === "object") stats = s; } catch { /* egal */ }
      return {
        id: m.id,
        eventId: m.eventId,
        eventTitle: m.event.title,
        game: m.event.game,
        label: m.title || (m.isThirdPlace ? "Spiel um Platz 3" : `Runde ${m.round}${m.leg ? ` · Spiel ${m.leg}` : ""}`),
        scheduledAt: m.scheduledAt?.toISOString() ?? null,
        kind: duel ? "duel" : "ffa",
        // Turnierformat (ffa, avg_stats, coop_stats, …). Außer im 1 gegen 1 zählen nur die Stat-Werte (statFields).
        format: m.event.format ?? null,
        // 1-gegen-1: score1 gehört immer zu player1 — die App zeigt die Namen in dieser Reihenfolge
        player1: duel ? { name: nameOf(m.player1Id), me: m.player1Id === userId } : null,
        player2: duel ? { name: nameOf(m.player2Id), me: m.player2Id === userId } : null,
        statFields,
        mySubmission: mine ? { ...mine, statsJson: undefined, stats, updatedAt: mine.updatedAt.toISOString() } : null,
        url: `${origin}/tournament/${m.eventId}`,
      };
    }),
  };
}
