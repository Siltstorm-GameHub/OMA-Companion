// Lädt die Vorschläge fürs Büro (lib/office-tips.ts). Nur Server.

import { prisma } from "./prisma";
import { postDisplayTitle } from "./post-display";
import { DONE_EVENT_STATUSES, isAwaitingApproval, isRejected } from "./community-events";
import { dayDistance, monthEnd, rankTips, type OfficeTip } from "./office-tips";

const DAY = 86_400_000;
const LOOKBACK_DAYS = 14;
const LOOKAHEAD_DAYS = 14;
const DRAFT_AFTER_DAYS = 3;
/** So lange nach einem Beitrag zum Event wird keine weitere Werbung vorgeschlagen */
const PROMO_PAUSE_DAYS = 3;
const FEW_REGISTRATIONS = 5;
/** Allgemeine Anregungen je Art */
const IDEAS_MAX = 3;

/** Schlüssel, unter dem Ausgeblendetes gespeichert wird — die übrigen stammen aus der Zeit der Community-Jobs. */
const DISMISS_KEY = "content_creator";

const VISIBLE_POST = { hiddenByAdminAt: null, isDraft: false } as const;

export async function dismissTip(userId: string, itemKey: string): Promise<void> {
  await prisma.jobRecommendationDismissal.upsert({
    where: { userId_jobKey_itemKey: { userId, jobKey: DISMISS_KEY, itemKey } },
    create: { userId, jobKey: DISMISS_KEY, itemKey },
    update: {},
  });
}

export async function getOfficeTips(userId: string, now = new Date()): Promise<OfficeTip[]> {
  const [drafts, upcoming, finished, requests, help, month, dismissals] = await Promise.all([
    draftTips(userId, now), upcomingEventTips(userId, now), finishedEventTips(userId, now),
    requestTips(userId, now), helpTips(userId, now), monthTips(userId, now),
    prisma.jobRecommendationDismissal.findMany({ where: { userId }, select: { itemKey: true } }),
  ]);
  return rankTips([...help, ...drafts, ...upcoming, ...finished, ...requests, ...month], new Set(dismissals.map(d => d.itemKey)));
}

/** Eigene Entwürfe, die liegen geblieben sind */
async function draftTips(userId: string, now: Date): Promise<OfficeTip[]> {
  const drafts = await prisma.jobReport.findMany({
    where: { authorId: userId, isDraft: true, scheduledAt: null, updatedAt: { lt: new Date(now.getTime() - DRAFT_AFTER_DAYS * DAY) } },
    orderBy: { updatedAt: "desc" }, take: 2,
    select: { id: true, title: true, bodyMarkdown: true, updatedAt: true, _count: { select: { media: true } } },
  });
  return drafts.map(d => ({
    key: `draft-${d.id}`, group: "you", icon: "draft",
    title: postDisplayTitle({ title: d.title, bodyMarkdown: d.bodyMarkdown, mediaCount: d._count.media }),
    reason: "Dein Entwurf ist noch nicht veröffentlicht", when: dayDistance(d.updatedAt, now).label,
    action: { label: "Weiterschreiben", href: `/community-board/buero?entwurf=${d.id}` },
  }));
}

/** Kommende Events: eigene zuerst (mit Blick auf die Anmeldungen), sonst Events, zu denen es noch nichts gibt */
async function upcomingEventTips(userId: string, now: Date): Promise<OfficeTip[]> {
  const events = await prisma.event.findMany({
    where: {
      hidden: false, status: { notIn: DONE_EVENT_STATUSES },
      startAt: { gte: now, lte: new Date(now.getTime() + LOOKAHEAD_DAYS * DAY) },
    },
    orderBy: { startAt: "asc" }, take: 40,
    select: {
      id: true, title: true, startAt: true, createdById: true, approvalStatus: true, series: { select: { approvalStatus: true } },
      _count: { select: { registrations: true } },
      registrations: { where: { userId }, select: { id: true } },
      jobReports: { where: VISIBLE_POST, orderBy: { publishedAt: "desc" }, take: 1, select: { publishedAt: true } },
    },
  });

  const mine: OfficeTip[] = [];
  const joined: OfficeTip[] = [];
  const others: OfficeTip[] = [];
  for (const e of events) {
    if (isAwaitingApproval(e) || isRejected(e)) continue;
    const { days, label } = dayDistance(e.startAt, now);
    const lastPost = e.jobReports[0]?.publishedAt;
    if (lastPost && now.getTime() - lastPost.getTime() < PROMO_PAUSE_DAYS * DAY) continue;
    const n = e._count.registrations;
    const few = n < FEW_REGISTRATIONS && days <= 3;
    const template = days === 0 ? "today" : few ? "lastspots" : lastPost ? "reminder" : "announce";
    const signups = n === 0 ? "Noch keine Anmeldungen" : `${n} ${n === 1 ? "Anmeldung" : "Anmeldungen"}`;
    const base = {
      key: `event-promo-${e.id}`, icon: "promo" as const, title: e.title, when: label, urgent: days <= 1, eventId: e.id,
      action: { label: "Bewerben", compose: { kind: "post" as const, eventId: e.id, prefill: { template } } },
    };
    if (e.createdById === userId) {
      mine.push({ ...base, group: "you", reason: `Dein Event · ${signups}, ${lastPost ? "eine Erinnerung" : "eine Ankündigung"} hilft` });
    } else if (!lastPost) {
      const isJoined = e.registrations.length > 0;
      (isJoined ? joined : others).push({ ...base, group: "idea", reason: isJoined ? "Du bist dabei · noch hat niemand darauf hingewiesen" : "Noch hat niemand darauf hingewiesen" });
    }
  }
  return [...mine, ...[...joined, ...others].slice(0, IDEAS_MAX)];
}

/** Beendete Events ohne Beitrag: solche, bei denen man angemeldet war oder die man organisiert hat, sind persönlich */
async function finishedEventTips(userId: string, now: Date): Promise<OfficeTip[]> {
  const events = await prisma.event.findMany({
    where: {
      hidden: false, status: "finished", startAt: { gte: new Date(now.getTime() - LOOKBACK_DAYS * DAY), lte: now },
      jobReports: { none: VISIBLE_POST },
    },
    orderBy: { startAt: "desc" }, take: 40,
    select: {
      id: true, title: true, startAt: true, createdById: true, _count: { select: { registrations: true } },
      registrations: { where: { userId }, select: { id: true } },
    },
  });
  const personal: OfficeTip[] = [];
  const others: { tip: OfficeTip; size: number }[] = [];
  for (const e of events) {
    const own = e.createdById === userId;
    const base = {
      key: `event-post-${e.id}`, icon: "photo" as const, title: e.title, when: dayDistance(e.startAt, now).label, eventId: e.id,
      action: { label: "Beitrag schreiben", compose: { kind: "post" as const, eventId: e.id } },
    };
    if (own || e.registrations.length > 0) {
      personal.push({ ...base, group: "you", reason: `${own ? "Dein Event" : "Du warst angemeldet"} · noch keine Bilder, Clips oder Berichte` });
    } else {
      const n = e._count.registrations;
      others.push({ size: n, tip: { ...base, group: "idea", reason: n > 0 ? `Noch kein Beitrag · ${n} ${n === 1 ? "Anmeldung" : "Anmeldungen"}` : "Noch kein Beitrag" } });
    }
  }
  // Große Events zuerst — dort freuen sich die meisten über einen Beitrag
  return [...personal.slice(0, IDEAS_MAX), ...others.sort((a, b) => b.size - a.size).slice(0, IDEAS_MAX).map(o => o.tip)];
}

/** Bitten anderer: offene Bildwünsche und Trainings, die beworben werden sollen */
async function requestTips(userId: string, now: Date): Promise<OfficeTip[]> {
  const [photos, promos] = await Promise.all([
    prisma.photoRequest.findMany({
      where: { status: "OPEN", requesterId: { not: userId } }, orderBy: { createdAt: "desc" }, take: 10,
      select: { id: true, description: true, eventId: true, createdAt: true, requester: { select: { username: true, name: true } } },
    }),
    prisma.promotionRequest.findMany({
      where: { status: "OPEN", requesterId: { not: userId } }, orderBy: { createdAt: "asc" }, take: 5,
      select: { id: true, trainingSessionId: true, requester: { select: { username: true, name: true } } },
    }),
  ]);
  const eventIds = photos.map(p => p.eventId).filter((x): x is string => !!x);
  const [joined, sessions] = await Promise.all([
    eventIds.length > 0 ? prisma.eventRegistration.findMany({ where: { userId, eventId: { in: eventIds } }, select: { eventId: true } }) : [],
    promos.length > 0 ? prisma.coachTrainingSession.findMany({
      where: { id: { in: promos.map(p => p.trainingSessionId) }, startAt: { gt: now } }, select: { id: true, title: true, startAt: true },
    }) : [],
  ]);
  const wasThere = new Set(joined.map(j => j.eventId));
  const sessionById = new Map(sessions.map(s => [s.id, s]));
  const nameOf = (u: { username: string | null; name: string | null }) => u.username ?? u.name ?? "Jemand";

  const tips: OfficeTip[] = [];
  for (const p of promos) {
    const s = sessionById.get(p.trainingSessionId);
    if (!s) continue;
    const { days, label } = dayDistance(s.startAt, now);
    tips.push({
      key: `promo-request-${p.id}`, group: "request", icon: "promo", title: s.title, when: label, urgent: days <= 1,
      reason: `${nameOf(p.requester)} bittet um Werbung für dieses Training`,
      action: { label: "Bewerben", compose: { kind: "post", prefill: { trainingSessionId: s.id, template: "training" } } },
    });
  }
  for (const p of photos) {
    const there = !!p.eventId && wasThere.has(p.eventId);
    tips.push({
      key: `photo-request-${p.id}`, group: there ? "you" : "request", icon: "photo", title: p.description,
      reason: `${nameOf(p.requester)} sucht dieses Bild${there ? " · du warst angemeldet" : ""}`, when: dayDistance(p.createdAt, now).label,
      action: { label: "Bild teilen", compose: { kind: "post", eventId: p.eventId ?? undefined, tool: "photo", prefill: { photoRequestId: p.id, title: p.description } } },
    });
  }
  return tips;
}

/** Rund ums Helfen — nur, wenn es wirklich etwas zu tun gibt; niemand wird aufgefordert, Trainings anzubieten */
async function helpTips(userId: string, now: Date): Promise<OfficeTip[]> {
  const [open, unmarked, empty] = await Promise.all([
    prisma.coachHelpRequest.findMany({
      where: { coachId: userId, status: "OPEN" }, orderBy: { createdAt: "asc" }, take: 3,
      select: { id: true, createdAt: true, requester: { select: { username: true, name: true } } },
    }),
    prisma.coachTrainingSession.findMany({
      where: { coachId: userId, startAt: { lt: now, gte: new Date(now.getTime() - LOOKBACK_DAYS * DAY) }, signups: { some: { attended: null } } },
      orderBy: { startAt: "desc" }, take: 2, select: { id: true, title: true, startAt: true },
    }),
    prisma.coachTrainingSession.findMany({
      where: { coachId: userId, startAt: { gte: now, lte: new Date(now.getTime() + 2 * DAY) }, signups: { none: {} } },
      orderBy: { startAt: "asc" }, take: 2, select: { id: true, title: true, startAt: true },
    }),
  ]);
  const href = "/community-board/buero/helfen";
  return [
    ...open.map((r): OfficeTip => ({
      key: `help-${r.id}`, group: "you", icon: "help", urgent: true, when: dayDistance(r.createdAt, now).label,
      title: `${r.requester.username ?? r.requester.name ?? "Jemand"} bittet dich um Hilfe`, reason: "Wartet auf deine Antwort", action: { label: "Antworten", href },
    })),
    ...unmarked.map((s): OfficeTip => ({
      key: `training-attendance-${s.id}`, group: "you", icon: "help", title: s.title, reason: "Trag ein, wer bei deinem Training dabei war",
      when: dayDistance(s.startAt, now).label, action: { label: "Eintragen", href },
    })),
    ...empty.map((s): OfficeTip => ({
      key: `training-empty-${s.id}`, group: "you", icon: "help", title: s.title, reason: "Für dein Training ist noch niemand angemeldet",
      when: dayDistance(s.startAt, now).label, urgent: true,
      action: { label: "Bewerben", compose: { kind: "post", prefill: { trainingSessionId: s.id, template: "training" } } },
    })),
  ];
}

/** Monatsende: Rückblick und Collage, solange beides noch niemand gemacht hat bzw. man selbst nicht */
async function monthTips(userId: string, now: Date): Promise<OfficeTip[]> {
  const { key, soon } = monthEnd(now);
  if (!soon) return [];
  const collages = await prisma.jobMediaAsset.count({
    where: { authorId: userId, type: "COLLAGE", createdAt: { gte: new Date(now.getTime() - 10 * DAY) } },
  });
  const tips: OfficeTip[] = [{
    key: `recap-month-${key}`, group: "idea", icon: "recap", title: "Monatsrückblick", reason: "Der Monat endet bald, die Vorlage füllt sich von selbst",
    action: { label: "Erstellen", compose: { kind: "post", prefill: { recap: "month" } } },
  }];
  if (collages === 0) tips.push({
    key: `collage-month-${key}`, group: "idea", icon: "photo", title: "Bilder des Monats", reason: "Eine Collage aus den beliebtesten Bildern der Community",
    action: { label: "Erstellen", compose: { kind: "post", tool: "photo", prefill: { collage: true } } },
  });
  return tips;
}
