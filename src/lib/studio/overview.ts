import { prisma } from "@/lib/prisma";
import { isDuelMatch } from "@/lib/tournaments/matchSubmissions";
import { eventScopeWhere, getCaptainedSquadIds, hasMinRole } from "@/lib/roles";
import { resolveGameKey } from "@/lib/studio/calibration";
import { ingameNames } from "@/lib/studio/identities";
import { seriesEventStatFieldsFromConfig } from "@/lib/series-stat-fields";
import { tracksMatchWin } from "@/lib/tournaments/match-win-tracking";
import { teamOf } from "@/lib/tournaments/match-teams";
import { canManageEvent } from "@/lib/roles";
import { resultsBlockedReason, resultsOpenWhere } from "@/lib/studio/lead";
import { checkInOpensAt, checkInState } from "@/lib/checkin";
import { CHALLENGE_SELECT } from "@/lib/challenge";
import { matchReportable, studioChallenge } from "@/lib/studio/challenge";

/**
 * Was die Desktop-App für ein verbundenes Mitglied anzeigt (GET /api/studio/me):
 *  - events:  angemeldete Events, die noch kommen oder gerade laufen
 *  - matches: offene Matches in laufenden Turnieren, für die man ein Ergebnis melden kann
 *             (eigene + die aus Events, die man verwaltet)
 * Challenges sind gekennzeichnet (challenge): Die App zeigt sie eigens und ohne Leitung (lib/studio/challenge.ts).
 */

const DONE_STATUS = ["finished", "archived"];
const MAX_EVENTS = 8;
const MAX_MATCHES = 10;

export async function studioOverview(user: { id: string; role: string }, origin: string) {
  const userId = user.id;
  const now = new Date();
  const recent = new Date(now.getTime() - 12 * 60 * 60 * 1000);

  const allRegs = await prisma.eventRegistration.findMany({
    where: {
      userId,
      event: {
        hidden: false,
        status: { notIn: DONE_STATUS },
        OR: [
          { startAt: { gte: recent } }, { endAt: { gte: now } }, { tournamentStatus: "active" },
          // begonnen und noch nicht abgeschlossen (höchstens 30 Tage zurück)
          { AND: [resultsOpenWhere(now), { startAt: { gte: new Date(now.getTime() - 30 * 24 * 3600_000) } }] },
        ],
      },
    },
    orderBy: { event: { startAt: "asc" } },
    take: MAX_EVENTS * 3,
    select: {
      role: true,
      checkedInAt: true,
      event: {
        select: {
          ...CHALLENGE_SELECT,
          id: true, title: true, status: true, tournamentStatus: true, checkInEnabled: true, coverImageUrl: true,
          _count: { select: { matches: true } },
        },
      },
    },
  });

  // Lange laufende Challenges sollen die anstehenden Events nicht aus der Liste drängen: beide Arten für sich begrenzt
  const count = { true: 0, false: 0 };
  const regs = allRegs.filter((r) => ++count[studioChallenge(r.event, now).challenge ? "true" : "false"] <= MAX_EVENTS);

  // Darf man das Event leiten (Ersteller, Captain, Mods)? Dann bietet die App "Leiten" an.
  const manages = new Map<string, boolean>();
  for (const { event: e } of regs) manages.set(e.id, await canManageEvent(user, e.id));
  const events = regs.map(({ role, checkedInAt, event: e }) => ({
    id: e.id,
    title: e.title,
    game: e.game,
    startAt: e.startAt.toISOString(),
    endAt: e.endAt?.toISOString() ?? null,
    live: e.tournamentStatus === "active" || (e.startAt <= now && (!e.endAt || e.endAt >= now)),
    // Ergebnisse eintragen geht ab dem Starttermin bis zum Abschluss auf der Website
    resultsOpen: !resultsBlockedReason(e, now),
    canLead: manages.get(e.id) ?? false,
    format: e.format,
    ...studioChallenge(e, now),
    role,
    // "Bin bereit": öffnet fest 30 Min. vor dem Start, bis ausgelost ist (lib/checkin.ts)
    checkIn: e.checkInEnabled && role !== "spectator" ? {
      state: checkInState(e, e._count.matches > 0, now),
      opensAt: checkInOpensAt(e).toISOString(),
      done: !!checkedInAt,
    } : null,
    cover: e.coverImageUrl && /^https:\/\//.test(e.coverImageUrl) ? e.coverImageUrl : null,
    url: `${origin}/tournament/${e.id}`,
  }));

  // Offene Matches in laufenden Turnieren (1-gegen-1 über player1/2, FFA/Coop über Einträge):
  //  - eigene Matches
  //  - Matches aus Events, die man verwaltet (Ersteller, Captain, Mods) — zum Eintragen für die ganze Lobby
  // Ab dem Starttermin bis zum Abschluss auf der Website (kein eigenes "Turnier starten" nötig)
  const openEvent = { ...resultsOpenWhere(now), hidden: false };
  const isMod = hasMinRole(user.role, "moderator");
  const scope = isMod ? null : { userId, captainedSquadIds: await getCaptainedSquadIds(userId) };
  const select = {
    id: true, eventId: true, round: true, title: true, scheduledAt: true, player1Id: true, player2Id: true,
    isThirdPlace: true, leg: true, playedAt: true,
    entries: { select: { userId: true } },
    event: { select: {
      ...CHALLENGE_SELECT, title: true, statFields: true, seriesId: true, statConfigJson: true, seriesEventConfigJson: true,
      series: { select: { ...CHALLENGE_SELECT.series.select, seriesStatConfig: true } },
    } },
    submissions: {
      where: { userId },
      select: { forUserId: true, status: true, score1: true, score2: true, placement: true, score: true, statsJson: true, updatedAt: true },
    },
  } as const;
  const order = [{ scheduledAt: "asc" as const }, { round: "asc" as const }, { position: "asc" as const }];
  // Challenge: Das gemeinsame Match gilt ab der ersten Meldung als gespielt, die anderen melden trotzdem noch
  const mineWhere = { OR: [{ player1Id: userId }, { player2Id: userId }, { entries: { some: { userId } } }] };
  const own = (await prisma.match.findMany({
    where: { event: openEvent, AND: [mineWhere, { OR: [{ playedAt: null }, { event: { endAt: { not: null }, startAt: { gte: new Date(now.getTime() - 120 * 24 * 3600_000) } } }] }] },
    orderBy: order, take: MAX_MATCHES * 6, select,
  })).filter((m) => matchReportable(m, now)).slice(0, MAX_MATCHES);
  // Challenges anderer öffnet man in der App eigens (dort steht der Stand aller Teilnehmer)
  const managed = (await prisma.match.findMany({
    where: { playedAt: null, event: { ...openEvent, ...eventScopeWhere(scope) }, id: { notIn: own.map((m) => m.id) } },
    orderBy: order, take: MAX_MATCHES * 3, select,
  })).filter((m) => !studioChallenge(m.event, now).challenge).slice(0, MAX_MATCHES);
  const matches = [...own, ...managed];

  const ids = [...new Set(matches.flatMap((m) => [m.player1Id, m.player2Id, ...m.entries.map((e) => e.userId)]).filter((x): x is string => !!x))];
  const users = ids.length
    ? await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, username: true } })
    : [];
  const nameOf = (id: string | null) => {
    if (!id) return "Offen";
    const u = users.find((x) => x.id === id);
    return u?.name || u?.username || "Spieler";
  };
  // Namen im Spiel der Teilnehmer (für das Einlesen eines Scoreboards)
  const gameKeys = new Map<string, string>();
  for (const g of new Set(matches.map((m) => m.event.game).filter((x): x is string => !!x))) {
    const r = await resolveGameKey(g);
    if (r) gameKeys.set(g, r.key);
  }
  const ingameLookup = await ingameNames(gameKeys.size ? ids : []);
  const ingameOf = (uid: string, game: string | null) => ingameLookup(uid, game ? gameKeys.get(game) : null);
  const parseStats = (json: string | null) => {
    try { const s = json ? JSON.parse(json) : null; return s && typeof s === "object" ? s as Record<string, number> : null; } catch { return null; }
  };

  return {
    events,
    matches: matches.map((m) => {
      const duel = isDuelMatch(m);
      const mine = m.player1Id === userId || m.player2Id === userId || m.entries.some((e) => e.userId === userId);
      const own = m.submissions.find((x) => x.forUserId === "");
      let statFields: string[] = [];
      try { const s = JSON.parse(m.event.statFields || "[]"); if (Array.isArray(s)) statFields = s.filter((x) => typeof x === "string"); } catch { /* egal */ }
      // Termine einer Reihe haben oft keine eigenen Felder -> die der Reihe (wie in der Ergebnis-Prüfung)
      if (!statFields.length) statFields = seriesEventStatFieldsFromConfig(m.event.series?.seriesStatConfig);
      // "Match Win" (Sieg je Runde, alle zusammen oder Team A/B) ist kein normales Feld — die App fragt es eigens ab
      const trackMatchWin = !duel && tracksMatchWin({ ...m.event, seriesStatConfig: m.event.series?.seriesStatConfig ?? null });
      statFields = statFields.filter((f) => f !== "Match Win").slice(0, 12);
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
        mine, // selbst Teilnehmer dieses Matches
        manage: !mine, // nur über die Event-Verwaltung sichtbar
        ...studioChallenge(m.event, now),
        // 1-gegen-1: score1 gehört immer zu player1 — die App zeigt die Namen in dieser Reihenfolge
        player1: duel ? { name: nameOf(m.player1Id), me: m.player1Id === userId } : null,
        player2: duel ? { name: nameOf(m.player2Id), me: m.player2Id === userId } : null,
        // FFA/Stat-Formate: alle Teilnehmer des Matches (für "ganze Lobby melden")
        players: duel ? [] : m.entries.filter((e): e is { userId: string } => !!e.userId).map((e) => {
          const sub = m.submissions.find((x) => (x.forUserId || userId) === e.userId);
          return {
            userId: e.userId,
            name: nameOf(e.userId),
            ingameName: ingameOf(e.userId, m.event.game),
            me: e.userId === userId,
            reported: sub ? { status: sub.status, stats: parseStats(sub.statsJson), team: teamOf(parseStats(sub.statsJson)) } : null,
          };
        }),
        statFields,
        // Match Win wird erfasst: Meldungen schicken "Match Win" (0/1) und team ("own"/"enemy" aus Sicht des Melders)
        trackMatchWin,
        mySubmission: own ? { status: own.status, score1: own.score1, score2: own.score2, placement: own.placement, score: own.score, stats: parseStats(own.statsJson), updatedAt: own.updatedAt.toISOString() } : null,
        url: `${origin}/tournament/${m.eventId}`,
      };
    }),
  };
}
