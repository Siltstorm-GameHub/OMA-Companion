import { prisma } from "./prisma";
import { countPendingApplications } from "./gameservers";
import { APPROVAL_PENDING, pendingApprovalEventWhere } from "./community-events";
import type { AdminCounts } from "./admin-nav";
import { eventScopeWhere, type EventScope } from "./roles";
import { coinsAwarded, isLate, pulse, type PulseValue } from "./admin-overview";
import { getReadyServerCandidates } from "./games/server-candidates-server";
import { leftLabel, ROUND_ENDING_MS } from "./event-manage";
import { featureTitle } from "./funktionen/catalog";

/*
 * Admin: offene Aufgaben für die Zähler in der Seitenleiste (/api/admin/nav-counts) und die
 * Übersicht (/admin). Eine Quelle, damit Zähler und Liste nie auseinanderlaufen.
 */

// "closed" heißt "voll" — das Event steht noch an bzw. braucht nach dem Ende einen Abschluss
const NOT_ACTIVE = ["finished", "archived"];

/** Event-Freigaben: Einzel-Events (nicht in wartender Reihe) und wartende Reihen */
const pendingEventWhere = pendingApprovalEventWhere;
const pendingSeriesWhere = { approvalStatus: APPROVAL_PENDING, status: "active" };

const DISPUTED = { disputed: true, disputeResolution: "PENDING" } as const;

function overdueWhere(now: Date) {
  return {
    tournamentStatus: null,
    status: { notIn: [...NOT_ACTIVE, "umfrage"] },
    // Events mit Zeitraum gelten erst nach ihrem Ende als "vorbei"
    OR: [{ endAt: null, startAt: { lt: now } }, { endAt: { lt: now } }],
  };
}
/**
 * Turniere, die gerade etwas brauchen. Dauer-Events mit Zeitraum (Zyklen) erst in den letzten 24 Std
 * vor dem Rundenende — vorher laufen sie nur mit (gleiche Regel wie lib/event-manage.ts → roundEndingSoon).
 */
function tournamentWhere(now: Date) {
  return {
    tournamentStatus: { in: ["pending", "active"] }, status: { notIn: [...NOT_ACTIVE, "umfrage"] },
    OR: [{ endAt: null }, { startAt: { gt: now } }, { endAt: { lte: new Date(now.getTime() + ROUND_ENDING_MS) } }],
  };
}

export async function loadAdminCounts(now: Date = new Date()): Promise<AdminCounts> {
  const [tournaments, polls, overdue, pendingEvents, pendingSeries, servers, games, d1, d2, d3, studioClips] = await Promise.all([
    prisma.event.count({ where: tournamentWhere(now) }),
    prisma.event.count({ where: { status: "umfrage" } }),
    prisma.event.count({ where: overdueWhere(now) }),
    prisma.event.count({ where: pendingEventWhere }),
    prisma.eventSeries.count({ where: pendingSeriesWhere }),
    countPendingApplications(),
    prisma.game.count({ where: { status: "PENDING" } }),
    prisma.jobReportVote.count({ where: DISPUTED }),
    prisma.jobReportContributionVote.count({ where: DISPUTED }),
    prisma.coachRating.count({ where: DISPUTED }),
    prisma.studioClip.count({ where: { status: "pending" } }),
  ]);
  return {
    eventActions: tournaments + polls + overdue,
    eventApprovals: pendingEvents + pendingSeries,
    serverApplications: servers,
    gameSuggestions: games,
    jobDisputes: d1 + d2 + d3,
    studioClips,
  };
}

/**
 * Zahl am Reiter "Verwalten" (Events-Seite und Verwaltung): was gerade auf dich wartet —
 * laufende Turniere, Umfragephasen, vorbeigegangene Events ohne Abschluss; für Mods zusätzlich
 * Freigaben. Mitglieder zählen nur Events in ihrem Bereich (eigene, eigene Reihen, Squads als Captain).
 */
export async function loadManageAttentionCount(scope: EventScope, now: Date = new Date()): Promise<number> {
  const inScope = eventScopeWhere(scope);
  const [tournaments, polls, overdue, registrations, approvals] = await Promise.all([
    prisma.event.count({ where: { AND: [inScope, tournamentWhere(now)] } }),
    prisma.event.count({ where: { AND: [inScope, { status: "umfrage" }] } }),
    prisma.event.count({ where: { AND: [inScope, overdueWhere(now)] } }),
    // Anmeldungen, die auf Bestätigung warten (lib/registration-requests.ts) — je Event einmal
    prisma.event.count({ where: { AND: [inScope, {
      status: { in: ["open", "active", "closed"] }, OR: [{ startAt: { gte: now } }, { endAt: { gte: now } }],
      registrationRequests: { some: { status: "pending" } },
    }] } }),
    scope
      ? Promise.resolve(0)
      : Promise.all([prisma.event.count({ where: pendingEventWhere }), prisma.eventSeries.count({ where: pendingSeriesWhere })]).then(([a, b]) => a + b),
  ]);
  return tournaments + polls + overdue + registrations + approvals;
}

export type InboxTone = "amber" | "teal" | "blue" | "red" | "violet";
export type InboxItem = {
  key: string; tone: InboxTone; icon: string; title: string; hint: string; href: string; action: string;
  /** Seit wann es ansteht (Wartezeit) — null, wenn unbekannt oder nicht sinnvoll */
  since: Date | null;
  /** Wartet schon zu lange (z.B. Event seit 2+ Tagen nicht abgeschlossen) */
  late?: boolean;
};
export type RunningItem = { key: string; title: string; endsAt: Date; href: string };
export type UpcomingEvent = {
  id: string; title: string; startAt: Date; players: number; maxPlayers: number | null;
  /** Sichtbar und nicht in Freigabe, aber ohne Discord-Ankündigung */
  notAnnounced: boolean;
  awaitingApproval: boolean;
};
export type AdminPulse = { activeMembers: PulseValue; newMembers: PulseValue; participations: PulseValue; coinsAwarded: PulseValue };

const DAY_MS = 24 * 60 * 60 * 1000;
/** Pro Art höchstens so viele Einzel-Einträge, der Rest als Sammelzeile */
const MAX_PER_KIND = 5;
const who = (u: { name: string | null; username: string | null } | null) => u?.username ?? u?.name ?? "Unbekannt";

/**
 * Übersicht: "Dringend" (Turniere, Umfragephasen, vorbei und nicht abgeschlossen) und "Prüfen"
 * (Freigaben, Bewerbungen, Spiel-Vorschläge, Einsprüche) jeweils mit Wartezeit, die nächsten
 * 48 Stunden, der Wochen-Puls und was gerade läuft.
 */
export async function loadAdminInbox(now: Date = new Date()) {
  const in48h = new Date(now.getTime() + 2 * DAY_MS);
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const twoWeeksAgo = new Date(now.getTime() - 14 * DAY_MS);
  const disputeQuery = { where: DISPUTED, orderBy: { createdAt: "asc" as const }, take: 1, select: { createdAt: true } };
  // Server-Kandidaten mit genug Zusagen — parallel zu den übrigen Abfragen
  const readyServersP = getReadyServerCandidates().catch(err => { console.error("[admin] Server-Kandidaten", err); return []; });
  // Offenes Feedback von /funktionen (Probleme und Fragen ohne Team-Reaktion, neue Wünsche)
  const feedbackWhere = { status: "open", hiddenAt: null, kind: { in: ["problem", "question", "wish"] } };
  const feedbackP = Promise.all([
    prisma.featureFeedback.findMany({
      where: feedbackWhere, orderBy: { createdAt: "asc" }, take: MAX_PER_KIND,
      select: { id: true, kind: true, body: true, feature: true, createdAt: true, author: { select: { name: true, username: true } }, _count: { select: { votes: true } } },
    }),
    prisma.featureFeedback.count({ where: feedbackWhere }),
  ]).catch(err => { console.error("[admin] Feedback", err); return [[], 0] as const; });

  const [
    counts, tournaments, pollEvents, overdue, pendingEvents, pendingSeries, applications, games,
    d1, d2, d3, upcoming, monthly, yearly, dailyPolls,
    activeNow, activePrev, newNow, newPrev, partNow, partPrev, txNow, txPrev,
  ] = await Promise.all([
    loadAdminCounts(now),
    prisma.event.findMany({ where: tournamentWhere(now), orderBy: { startAt: "asc" }, select: {
      id: true, title: true, startAt: true, endAt: true, tournamentStatus: true,
      _count: { select: { matches: { where: { playedAt: { not: null } } } } },
    } }),
    prisma.event.findMany({
      where: { status: "umfrage" }, orderBy: { startAt: "asc" },
      select: { id: true, title: true, polls: { orderBy: { endAt: "desc" }, select: { endAt: true }, take: 1 } },
    }),
    prisma.event.findMany({ where: overdueWhere(now), orderBy: { startAt: "asc" }, select: { id: true, title: true, startAt: true, endAt: true } }),
    prisma.event.findMany({
      where: pendingEventWhere, orderBy: { createdAt: "asc" }, take: MAX_PER_KIND,
      select: { id: true, title: true, createdAt: true, createdBy: { select: { name: true, username: true } } },
    }),
    prisma.eventSeries.findMany({
      where: pendingSeriesWhere, orderBy: { createdAt: "asc" }, take: MAX_PER_KIND,
      select: { id: true, name: true, createdAt: true, createdBy: { select: { name: true, username: true } } },
    }),
    prisma.serverApplication.findMany({
      where: { status: "pending" }, orderBy: { appliedAt: "asc" }, take: MAX_PER_KIND,
      select: { id: true, appliedAt: true, server: { select: { name: true } }, user: { select: { name: true, username: true } } },
    }),
    prisma.game.findMany({
      where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, take: MAX_PER_KIND,
      select: { id: true, name: true, createdAt: true, addedBy: { select: { name: true, username: true } } },
    }),
    prisma.jobReportVote.findMany(disputeQuery),
    prisma.jobReportContributionVote.findMany(disputeQuery),
    prisma.coachRating.findMany(disputeQuery),
    prisma.event.findMany({
      where: { startAt: { gte: now, lt: in48h }, status: { notIn: NOT_ACTIVE } },
      orderBy: { startAt: "asc" }, take: 8,
      select: {
        id: true, title: true, startAt: true, maxPlayers: true, hidden: true, discordMessageId: true, approvalStatus: true,
        series: { select: { hidden: true, approvalStatus: true } },
        _count: { select: { registrations: { where: { role: "player" } } } },
      },
    }),
    prisma.monthlyClipContest.findMany({ where: { status: "voting" }, orderBy: { votingEndsAt: "asc" }, select: { id: true, month: true, year: true, votingEndsAt: true } }),
    prisma.yearlyClipContest.findMany({ where: { status: "voting" }, orderBy: { votingEndsAt: "asc" }, select: { id: true, year: true, votingEndsAt: true } }),
    prisma.dailyPoll.findMany({ where: { isActive: true, startDate: { lte: now }, endDate: { gt: now } }, orderBy: { endDate: "asc" }, select: { id: true, title: true, endDate: true } }),
    // Puls: diese Woche vs. Vorwoche
    prisma.user.count({ where: { lastActiveAt: { gte: weekAgo } } }),
    prisma.user.count({ where: { lastActiveAt: { gte: twoWeeksAgo, lt: weekAgo } } }),
    prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.user.count({ where: { createdAt: { gte: twoWeeksAgo, lt: weekAgo } } }),
    prisma.eventRegistration.count({ where: { role: "player", joinedAt: { gte: weekAgo } } }),
    prisma.eventRegistration.count({ where: { role: "player", joinedAt: { gte: twoWeeksAgo, lt: weekAgo } } }),
    prisma.pointTransaction.findMany({ where: { createdAt: { gte: weekAgo }, amount: { gt: 0 } }, select: { amount: true, reason: true } }),
    prisma.pointTransaction.findMany({ where: { createdAt: { gte: twoWeeksAgo, lt: weekAgo }, amount: { gt: 0 } }, select: { amount: true, reason: true } }),
  ]);

  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  // ── Dringend ──
  const urgent: InboxItem[] = [
    ...tournaments.map((e): InboxItem => {
      // Vorbei und kein Match gespielt: abschließen ("Fand nicht statt") statt Spielplan
      const since = e.endAt ?? e.startAt;
      if (e._count.matches === 0 && since < now) {
        const late = isLate(since, now);
        return {
          key: `t-${e.id}`, tone: late ? "red" : "blue", icon: "CalendarClock", title: e.title, href: `/events/verwalten/${e.id}/complete`,
          since, late, action: "Abschließen", hint: "Vorbei, kein Match eingetragen",
        };
      }
      const roundEnds = e.endAt && e.startAt <= now && e.endAt > now ? e.endAt : null;
      return {
        key: `t-${e.id}`, tone: "amber", icon: "Trophy", title: e.title, href: `/events/verwalten/${e.id}/bracket`, since: e.startAt,
        hint: roundEnds ? `Runde endet bald (${leftLabel(roundEnds, now)}), Ergebnisse eintragen`
          : e.tournamentStatus === "active" ? "Turnier läuft, Ergebnisse eintragen" : "Turnier bereit zum Start",
        action: "Öffnen",
      };
    }),
    ...pollEvents.map((e): InboxItem => {
      const pollEnd = e.polls[0]?.endAt ?? null;
      const open = !!pollEnd && pollEnd > now;
      return {
        key: `p-${e.id}`, tone: "teal", icon: "Vote", title: e.title, href: `/events/verwalten/${e.id}/complete`,
        since: open ? null : pollEnd, late: !open && !!pollEnd && isLate(pollEnd, now),
        hint: open ? `Umfrage läuft, ${leftLabel(pollEnd!, now)} · danach abschließen` : "Umfragephase vorbei, jetzt abschließen", action: "Abschließen",
      };
    }),
    ...overdue.map((e): InboxItem => {
      const since = e.endAt ?? e.startAt;
      const late = isLate(since, now);
      return {
        key: `o-${e.id}`, tone: late ? "red" : "blue", icon: "CalendarClock", title: e.title, href: `/events/verwalten/${e.id}/complete`,
        since, late, action: "Abschließen",
        hint: late ? "Vorbei, noch nicht abgeschlossen · Belohnungen stehen aus" : "Vorbei, noch nicht abgeschlossen",
      };
    }),
  ];
  // Überfälliges zuerst, dann am längsten Wartendes; ohne Wartezeit (läuft gerade) ans Ende
  urgent.sort((a, b) => Number(!!b.late) - Number(!!a.late) || (a.since?.getTime() ?? Infinity) - (b.since?.getTime() ?? Infinity));

  // ── Prüfen ──
  const review: InboxItem[] = [];
  const more = (shown: number, total: number, label: string, href: string, icon: string) => {
    if (total > shown) review.push({ key: `more-${label}`, tone: "teal", icon, title: `+${total - shown} weitere ${label}`, hint: "", href, action: "Alle", since: null });
  };
  for (const s of pendingSeries) review.push({
    key: `ps-${s.id}`, tone: "teal", icon: "UserCheck", href: `/events/verwalten/reihen/${s.id}`, since: s.createdAt, action: "Prüfen",
    title: `Freigabe: Eventreihe „${s.name}“`, hint: `von ${who(s.createdBy)} · erst danach Discord-Post und Push`,
  });
  for (const e of pendingEvents) review.push({
    key: `pe-${e.id}`, tone: "teal", icon: "UserCheck", href: `/events/verwalten/${e.id}`, since: e.createdAt, action: "Prüfen",
    title: `Freigabe: „${e.title}“`, hint: `von ${who(e.createdBy)} · erst danach Discord-Post und Push`,
  });
  more(pendingEvents.length + pendingSeries.length, counts.eventApprovals, "Freigaben", "/events/verwalten", "UserCheck");
  for (const a of applications) review.push({
    key: `sa-${a.id}`, tone: "teal", icon: "Server", href: "/admin/servers", since: a.appliedAt, action: "Prüfen",
    title: `Gameserver-Bewerbung: ${a.server.name}`, hint: `von ${who(a.user)}`,
  });
  more(applications.length, counts.serverApplications, "Bewerbungen", "/admin/servers", "Server");
  for (const c of (await readyServersP).slice(0, MAX_PER_KIND)) review.push({
    key: `sc-${c.id}`, tone: "violet", icon: "Server", href: "/servers#kandidaten", since: null, action: "Ansehen",
    title: `Server-Kandidat bereit: ${c.name}`,
    hint: `${plural(c.regular + c.casual, "Zusage", "Zusagen")}, davon ${c.regular} regelmäßig · Server einrichten oder als nicht tauglich markieren`,
  });
  for (const g of games) review.push({
    key: `g-${g.id}`, tone: "teal", icon: "Gamepad2", href: "/admin/spiele", since: g.createdAt, action: "Prüfen",
    title: `Spiel vorgeschlagen: ${g.name}`, hint: g.addedBy ? `von ${who(g.addedBy)}` : "für die Spieleliste freischalten",
  });
  more(games.length, counts.gameSuggestions, "Vorschläge", "/admin/spiele", "Gamepad2");
  const [feedback, feedbackCount] = await feedbackP;
  const FEEDBACK_LABEL: Record<string, string> = { problem: "Problem", question: "Frage", wish: "Wunsch" };
  for (const f of feedback) review.push({
    key: `fb-${f.id}`, tone: f.kind === "problem" ? "red" : "teal", icon: "Flag", href: `/funktionen/${f.feature}#feedback-${f.id}`,
    since: f.createdAt, action: f.kind === "question" ? "Antworten" : "Ansehen",
    title: `${FEEDBACK_LABEL[f.kind] ?? "Feedback"} #${f.id}: ${f.body.length > 70 ? `${f.body.slice(0, 70)}…` : f.body}`,
    hint: `${featureTitle(f.feature)} · von ${who(f.author)}${f._count.votes > 0 ? ` · ${f._count.votes}× „Ich auch“` : ""}`,
  });
  more(feedback.length, feedbackCount, "Feedback", "/admin/feedback", "Flag");
  if (counts.jobDisputes > 0) {
    const oldest = [d1[0]?.createdAt, d2[0]?.createdAt, d3[0]?.createdAt]
      .filter((d): d is Date => !!d)
      .sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
    review.push({
      key: "disputes", tone: "red", icon: "Flag", href: "/admin/community-jobs", since: oldest, action: "Prüfen",
      title: plural(counts.jobDisputes, "Einspruch bei Community-Jobs", "Einsprüche bei Community-Jobs"), hint: "Bewertungen, gegen die Einspruch erhoben wurde",
    });
  }

  if (counts.studioClips > 0) {
    const oldestClip = await prisma.studioClip.findFirst({ where: { status: "pending" }, orderBy: { createdAt: "asc" }, select: { createdAt: true } });
    review.push({
      key: "studio-clips", tone: "teal", icon: "Clapperboard", href: "/admin/studio-clips", since: oldestClip?.createdAt ?? null, action: "Prüfen",
      title: plural(counts.studioClips, "Clip aus der App", "Clips aus der App"), hint: "Für Galerie und Clip des Monats freigeben",
    });
  }

  // ── Nächste 48 Stunden ──
  const upcomingEvents: UpcomingEvent[] = upcoming
    .filter((e) => !e.hidden && !e.series?.hidden)
    .map((e) => {
      const awaitingApproval = e.approvalStatus === APPROVAL_PENDING || e.series?.approvalStatus === APPROVAL_PENDING;
      return {
        id: e.id, title: e.title, startAt: e.startAt, players: e._count.registrations, maxPlayers: e.maxPlayers,
        awaitingApproval, notAnnounced: !awaitingApproval && !e.discordMessageId,
      };
    });

  const running: RunningItem[] = [
    ...monthly.map((c) => ({ key: `m-${c.id}`, title: `Clip des Monats · ${c.month}/${c.year}`, endsAt: c.votingEndsAt, href: "/admin/highlight-clips" })),
    ...yearly.map((c) => ({ key: `y-${c.id}`, title: `Clip des Jahres · ${c.year}`, endsAt: c.votingEndsAt, href: "/admin/highlight-clips" })),
    ...dailyPolls.map((p) => ({ key: `d-${p.id}`, title: `Umfrage: ${p.title}`, endsAt: p.endDate, href: "/admin/daily-message" })),
  ].sort((a, b) => a.endsAt.getTime() - b.endsAt.getTime());

  const pulseData: AdminPulse = {
    activeMembers: pulse(activeNow, activePrev),
    newMembers: pulse(newNow, newPrev),
    participations: pulse(partNow, partPrev),
    coinsAwarded: pulse(coinsAwarded(txNow), coinsAwarded(txPrev)),
  };

  return { urgent, review, upcoming: upcomingEvents, running, pulse: pulseData, counts };
}
