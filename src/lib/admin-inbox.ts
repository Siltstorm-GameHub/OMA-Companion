import { prisma } from "./prisma";
import { countPendingApplications } from "./gameservers";
import { APPROVAL_PENDING, pendingApprovalEventWhere } from "./community-events";
import type { AdminCounts } from "./admin-nav";
import { eventScopeWhere, type EventScope } from "./roles";
import { coinsAwarded, pulse, type PulseValue } from "./admin-overview";
import { getReadyServerCandidates } from "./games/server-candidates-server";
import { ROUND_ENDING_MS } from "./event-manage";
import { featureTitle } from "./funktionen/catalog";
import { FEEDBACK_TODO_WHERE } from "./funktionen/feedback";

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

/** canServers: Server-Aufgaben nur für Serverwarte und Admins (lib/extra-rights.ts) */
export async function loadAdminCounts(canServers: boolean): Promise<AdminCounts> {
  const [servers, games, gameTips, studioClips] = await Promise.all([
    canServers ? countPendingApplications() : 0,
    prisma.game.count({ where: { status: "PENDING" } }),
    prisma.gameTip.count({ where: { status: "pending" } }),
    prisma.studioClip.count({ where: { status: "pending" } }),
  ]);
  return {
    serverApplications: servers,
    gameSuggestions: games,
    gameTips,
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
/** href null = nur zur Ansicht (die Seite dahinter darf diese Rolle nicht öffnen) */
export type RunningItem = { key: string; title: string; endsAt: Date; href: string | null };
export type AdminPulse = { activeMembers: PulseValue; newMembers: PulseValue; participations: PulseValue; coinsAwarded: PulseValue };

const DAY_MS = 24 * 60 * 60 * 1000;
/** Pro Art höchstens so viele Einzel-Einträge, der Rest als Sammelzeile */
const MAX_PER_KIND = 5;
const who = (u: { name: string | null; username: string | null } | null) => u?.username ?? u?.name ?? "Unbekannt";

/**
 * Übersicht: was zu prüfen ist (Bewerbungen, Spiel-Vorschläge, Empfehlungen, Feedback, Clips) mit
 * Wartezeit, der Wochen-Puls und was gerade läuft.
 */
export async function loadAdminInbox(now: Date, isAdmin: boolean, canServers: boolean) {
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const twoWeeksAgo = new Date(now.getTime() - 14 * DAY_MS);
  // Server-Kandidaten mit genug Zusagen — parallel zu den übrigen Abfragen
  const readyServersP = !canServers ? Promise.resolve([]) : getReadyServerCandidates().catch(err => { console.error("[admin] Server-Kandidaten", err); return []; });
  // Feedback von /funktionen, das auf das Team wartet (neue Meldungen und neue Antworten von Mitgliedern)
  const feedbackWhere = FEEDBACK_TODO_WHERE;
  const feedbackP = Promise.all([
    prisma.featureFeedback.findMany({
      where: feedbackWhere, orderBy: { createdAt: "asc" }, take: MAX_PER_KIND,
      select: { id: true, kind: true, body: true, feature: true, createdAt: true, openReplyAt: true, author: { select: { name: true, username: true } }, _count: { select: { votes: true } } },
    }),
    prisma.featureFeedback.count({ where: feedbackWhere }),
  ]).catch(err => { console.error("[admin] Feedback", err); return [[], 0] as const; });

  const [
    counts, applications, games, tips,
    monthly, yearly, dailyPolls,
    activeNow, activePrev, newNow, newPrev, partNow, partPrev, txNow, txPrev,
  ] = await Promise.all([
    loadAdminCounts(canServers),
    prisma.serverApplication.findMany({
      where: { status: "pending" }, orderBy: { appliedAt: "asc" }, take: canServers ? MAX_PER_KIND : 0,
      select: { id: true, appliedAt: true, server: { select: { id: true, name: true } }, user: { select: { name: true, username: true } } },
    }),
    prisma.game.findMany({
      where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, take: MAX_PER_KIND,
      select: { id: true, slug: true, name: true, createdAt: true, addedBy: { select: { name: true, username: true } } },
    }),
    prisma.gameTip.findMany({
      where: { status: "pending" }, orderBy: { createdAt: "asc" }, take: MAX_PER_KIND,
      select: { id: true, note: true, createdAt: true, game: { select: { name: true } }, by: { select: { name: true, username: true } } },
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

  // ── Prüfen ──
  const review: InboxItem[] = [];
  const more = (shown: number, total: number, label: string, href: string, icon: string) => {
    if (total > shown) review.push({ key: `more-${label}`, tone: "teal", icon, title: `+${total - shown} weitere ${label}`, hint: "", href, action: "Alle", since: null });
  };
  for (const a of applications) review.push({
    key: `sa-${a.id}`, tone: "teal", icon: "Server", href: `/servers/${a.server.id}/bewerbungen`, since: a.appliedAt, action: "Prüfen",
    title: `Gameserver-Bewerbung: ${a.server.name}`, hint: `von ${who(a.user)}`,
  });
  more(applications.length, counts.serverApplications, "Bewerbungen", "/servers", "Server");
  const readyServers = await readyServersP;
  for (const c of readyServers.slice(0, MAX_PER_KIND)) review.push({
    key: `sc-${c.id}`, tone: "violet", icon: "Server", href: "/servers#kandidaten", since: null, action: "Ansehen",
    title: `Server-Kandidat bereit: ${c.name}`,
    hint: `${plural(c.regular + c.casual, "Zusage", "Zusagen")}, davon ${c.regular} regelmäßig · Server einrichten oder als nicht tauglich markieren`,
  });
  more(Math.min(readyServers.length, MAX_PER_KIND), readyServers.length, "Server-Kandidaten", "/servers#kandidaten", "Server");
  for (const g of games) review.push({
    key: `g-${g.id}`, tone: "teal", icon: "Gamepad2", href: `/spiele/${g.slug}/bearbeiten`, since: g.createdAt, action: "Prüfen",
    title: `Spiel vorgeschlagen: ${g.name}`, hint: g.addedBy ? `von ${who(g.addedBy)}` : "für die Spieleliste freischalten",
  });
  more(games.length, counts.gameSuggestions, "Vorschläge", "/spiele/verwalten", "Gamepad2");
  for (const t of tips) review.push({
    key: `tip-${t.id}`, tone: "teal", icon: "Flame", href: "/spiele/verwalten?ansicht=gameswipe", since: t.createdAt, action: "Prüfen",
    title: `Für den Drop empfohlen: ${t.game.name}`, hint: `von ${who(t.by)}${t.note ? ` · „${t.note}“` : ""}`,
  });
  more(tips.length, counts.gameTips, "Empfehlungen", "/spiele/verwalten?ansicht=gameswipe", "Flame");
  const [feedback, feedbackCount] = await feedbackP;
  const FEEDBACK_LABEL: Record<string, string> = { problem: "Problem", question: "Frage", wish: "Wunsch", praise: "Lob" };
  for (const f of feedback) review.push({
    key: `fb-${f.id}`, tone: f.kind === "problem" ? "red" : "teal", icon: "Flag", href: `/funktionen/${f.feature}#feedback-${f.id}`,
    since: f.openReplyAt ?? f.createdAt, action: f.openReplyAt || f.kind === "question" ? "Antworten" : "Ansehen",
    title: `${f.openReplyAt ? "Neue Antwort zu " : ""}${FEEDBACK_LABEL[f.kind] ?? "Feedback"} #${f.id}: ${f.body.length > 70 ? `${f.body.slice(0, 70)}…` : f.body}`,
    hint: `${featureTitle(f.feature)} · von ${who(f.author)}${f._count.votes > 0 ? ` · ${f._count.votes}× „Ich auch“` : ""}`,
  });
  more(feedback.length, feedbackCount, "Feedback", "/admin/feedback", "Flag");
  if (counts.studioClips > 0) {
    const oldestClip = await prisma.studioClip.findFirst({ where: { status: "pending" }, orderBy: { createdAt: "asc" }, select: { createdAt: true } });
    review.push({
      key: "studio-clips", tone: "teal", icon: "Clapperboard", href: "/admin/clips", since: oldestClip?.createdAt ?? null, action: "Prüfen",
      title: plural(counts.studioClips, "Clip aus der App", "Clips aus der App"), hint: "Für Galerie und Clip des Monats freigeben",
    });
  }

  const running: RunningItem[] = [
    ...monthly.map((c) => ({ key: `m-${c.id}`, title: `Clip des Monats · ${c.month}/${c.year}`, endsAt: c.votingEndsAt, href: "/admin/clips/abstimmungen" })),
    ...yearly.map((c) => ({ key: `y-${c.id}`, title: `Clip des Jahres · ${c.year}`, endsAt: c.votingEndsAt, href: "/admin/clips/abstimmungen" })),
    ...dailyPolls.map((p) => ({ key: `d-${p.id}`, title: `Umfrage: ${p.title}`, endsAt: p.endDate, href: isAdmin ? "/admin/daily-message" : null })),
  ].sort((a, b) => a.endsAt.getTime() - b.endsAt.getTime());

  const pulseData: AdminPulse = {
    activeMembers: pulse(activeNow, activePrev),
    newMembers: pulse(newNow, newPrev),
    participations: pulse(partNow, partPrev),
    coinsAwarded: pulse(coinsAwarded(txNow), coinsAwarded(txPrev)),
  };

  // Alles, was wartet, auch was in der Liste nur als „+3 weitere“ steht
  const openCount = Object.values(counts).reduce((s, n) => s + n, 0) + feedbackCount + readyServers.length;

  return { review, running, pulse: pulseData, openCount };
}
