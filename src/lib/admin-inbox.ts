import { prisma } from "./prisma";
import { countPendingApplications } from "./gameservers";
import { APPROVAL_PENDING, pendingApprovalEventWhere } from "./community-events";
import type { AdminCounts } from "./admin-nav";
import { eventScopeWhere, type EventScope } from "./roles";
import { coinsAwarded, pulse, type PulseValue } from "./admin-overview";
import { getReadyServerCandidates } from "./games/server-candidates-server";
import { ROUND_ENDING_MS } from "./event-manage";
import { featureTitle } from "./funktionen/catalog";

/*
 * Admin: offene Aufgaben für die Zähler in der Seitenleiste (/api/admin/nav-counts) und die
 * Übersicht (/admin). Eine Quelle, damit Zähler und Liste nie auseinanderlaufen. Aufgaben rund um Events
 * stehen nicht im Admin-Bereich, sondern unter Events → "Verwalten" (loadManageAttentionCount, lib/event-manage.ts).
 */

// "closed" heißt "voll" — das Event steht noch an bzw. braucht nach dem Ende einen Abschluss
const NOT_ACTIVE = ["finished", "archived", "cancelled"];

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

export async function loadAdminCounts(): Promise<AdminCounts> {
  const [servers, games, d1, d2, d3, studioClips] = await Promise.all([
    countPendingApplications(),
    prisma.game.count({ where: { status: "PENDING" } }),
    prisma.jobReportVote.count({ where: DISPUTED }),
    prisma.jobReportContributionVote.count({ where: DISPUTED }),
    prisma.coachRating.count({ where: DISPUTED }),
    prisma.studioClip.count({ where: { status: "pending" } }),
  ]);
  return {
    serverApplications: servers,
    gameSuggestions: games,
    jobDisputes: d1 + d2 + d3,
    studioClips,
  };
}

/**
 * Zahl am Reiter "Verwalten" (Events-Seite und Verwaltung): was gerade auf dich wartet —
 * laufende Turniere, beendete Umfragen, offene Anmeldungen, vorbeigegangene Events ohne Abschluss; für Mods zusätzlich
 * Freigaben. Mitglieder zählen nur Events in ihrem Bereich (eigene, eigene Reihen, Squads als Captain).
 */
export async function loadManageAttentionCount(scope: EventScope, now: Date = new Date()): Promise<number> {
  const inScope = eventScopeWhere(scope);
  // Jedes Event zählt einmal, auch wenn es mehreres braucht — wie in der Liste (lib/event-manage.ts)
  const [events, series] = await Promise.all([
    prisma.event.count({ where: { AND: [inScope, { OR: [
      tournamentWhere(now),
      // Läuft die Umfrage noch, ist nichts zu tun
      { status: "umfrage", polls: { none: { endAt: { gt: now } } } },
      overdueWhere(now),
      // Anmeldungen, die auf Bestätigung warten (lib/registration-requests.ts)
      {
        status: { in: ["open", "active", "closed"] }, OR: [{ startAt: { gte: now } }, { endAt: { gte: now } }],
        registrationRequests: { some: { status: "pending" } },
      },
      ...(scope ? [] : [pendingEventWhere]),
    ] }] } }),
    scope ? Promise.resolve(0) : prisma.eventSeries.count({ where: pendingSeriesWhere }),
  ]);
  return events + series;
}

export type InboxTone = "teal" | "red" | "violet";
export type InboxItem = {
  key: string; tone: InboxTone; icon: string; title: string; hint: string; href: string; action: string;
  /** Seit wann es ansteht (Wartezeit) — null, wenn unbekannt oder nicht sinnvoll */
  since: Date | null;
};
export type RunningItem = { key: string; title: string; endsAt: Date; href: string };
export type AdminPulse = { activeMembers: PulseValue; newMembers: PulseValue; participations: PulseValue; coinsAwarded: PulseValue };

const DAY_MS = 24 * 60 * 60 * 1000;
/** Pro Art höchstens so viele Einzel-Einträge, der Rest als Sammelzeile */
const MAX_PER_KIND = 5;
const who = (u: { name: string | null; username: string | null } | null) => u?.username ?? u?.name ?? "Unbekannt";

/**
 * Übersicht: was zu prüfen ist (Bewerbungen, Spiel-Vorschläge, Feedback, Einsprüche, Clips) mit
 * Wartezeit, der Wochen-Puls und was gerade läuft.
 */
export async function loadAdminInbox(now: Date = new Date()) {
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
    counts, applications, games,
    d1, d2, d3, monthly, yearly, dailyPolls,
    activeNow, activePrev, newNow, newPrev, partNow, partPrev, txNow, txPrev,
  ] = await Promise.all([
    loadAdminCounts(),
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

  // ── Prüfen ──
  const review: InboxItem[] = [];
  const more = (shown: number, total: number, label: string, href: string, icon: string) => {
    if (total > shown) review.push({ key: `more-${label}`, tone: "teal", icon, title: `+${total - shown} weitere ${label}`, hint: "", href, action: "Alle", since: null });
  };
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

  return { review, running, pulse: pulseData, counts };
}
