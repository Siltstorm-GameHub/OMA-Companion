/**
 * Anmelde-Anfragen bei Events mit Bestätigung/Nachweis (Model EventRegistrationRequest, Einstellung:
 * lib/registration-gate.ts) — nur serverseitig:
 *  - Mitglied: Anfrage stellen, ergänzen, zurückziehen (submitRequest, withdrawRequest)
 *  - Verwalter: bestätigen, ablehnen, neuen Screenshot anfordern (decideRequests)
 *  - Umwege, die sonst direkt anmelden würden (Discord, Spielwahl, Warteliste): createBareRequest
 *  - Bestätigung abschalten, solange noch Anfragen offen sind (openRequestsLosingGate, settleRequests)
 *
 * Status: pending (wartet auf Prüfung) → approved | rejected; needs_proof = das Mitglied muss noch etwas
 * liefern (Screenshot, Name, Rang). Offene Anfragen belegen keinen Platz. Bestätigte werden angemeldet —
 * ist das Event voll, kommen sie auf die normale Warteliste und rücken von selbst nach.
 */

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isApprovedFor, playerRegistrationBlock, registerForEvent, REGISTRATION_SELECT } from "@/lib/event-registration";
import { joinWaitlist } from "@/lib/event-waitlist";
import { eventManagerIds } from "@/lib/event-managers";
import { dispatchNotification, fillPlaceholders, getNotificationRule } from "@/lib/notify-dispatch";
import { isDrawFormat } from "@/lib/tournaments/draw-plan";
import { carryToLaterRounds } from "@/lib/series-carry";
import { joinRunningRound } from "@/lib/tournaments/late-join";
import { parseScreenshotUrls } from "@/lib/tournaments/matchSubmissions";
import { GATE_SELECT } from "@/lib/registration-gate-select";
import {
  effectiveGate, isRegistrationProofUrl, MAX_GATE_FIELD, MAX_GATE_SCREENSHOTS, missingLabel, missingParts,
  type GateEvent, type RegistrationGate, type RequestData,
} from "@/lib/registration-gate";

export const OPEN_REQUEST_STATUSES = ["pending", "needs_proof"];
export const MAX_REVIEW_NOTE = 300;

type Fail = { ok: false; status: number; error: string };
const fail = (status: number, error: string): Fail => ({ ok: false, status, error });

const cleanField = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, MAX_GATE_FIELD) : null);

/** Regeln der Anmeldung ohne die Bestätigung selbst: null = Anfrage möglich (auch wenn das Event voll ist). */
async function requestBlock(userId: string, eventId: string, now: Date, ignoreDeadline: boolean) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { ...REGISTRATION_SELECT, gameVote: { select: { status: true } }, _count: { select: { matches: true } } },
  });
  if (!event) return { event: null, block: { status: 404, error: "Event nicht gefunden" } };
  const drawn = isDrawFormat(event.format) && event._count.matches > 0;
  const block = await playerRegistrationBlock(
    { ...event, drawn, maxPlayers: null, ...(ignoreDeadline && { registrationClosesAt: null }) }, userId, 0, now,
  );
  return { event, block };
}

export type OwnRequest = {
  status: string; screenshotUrls: string[]; ingameName: string | null; rank: string | null; reviewNote: string | null; createdAt: Date;
};

/** Bedingung und eigener Stand für das Anmelde-Fenster. gate null = keine Bestätigung nötig. */
export async function loadOwnRequest(userId: string, eventId: string): Promise<{
  title: string; gate: RegistrationGate | null; request: OwnRequest | null; approved: boolean; gameOpen: boolean;
} | null> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      title: true, seriesId: true, hidden: true, ...GATE_SELECT,
      gameVote: { select: { status: true } },
      registrationRequests: { where: { userId } },
    },
  });
  if (!event || event.hidden) return null;
  const gate = effectiveGate(event);
  const r = event.registrationRequests[0];
  return {
    title: event.title, gate,
    request: r ? { status: r.status, screenshotUrls: parseScreenshotUrls(r.screenshotUrls), ingameName: r.ingameName, rank: r.rank, reviewNote: r.reviewNote, createdAt: r.createdAt } : null,
    approved: !!gate && await isApprovedFor(prisma, userId, eventId, event.seriesId, gate),
    gameOpen: !!event.gameVote && event.gameVote.status !== "closed",
  };
}

/** Anfrage stellen oder ergänzen. Neue Anfragen nur bis zum Anmeldeschluss, offene lassen sich danach noch ergänzen. */
export async function submitRequest(
  userId: string, eventId: string, input: { screenshotUrls?: unknown; ingameName?: unknown; rank?: unknown }, now = new Date(),
): Promise<Fail | { ok: true; status: "pending" | "needs_proof" }> {
  const existing = await prisma.eventRegistrationRequest.findUnique({ where: { eventId_userId: { eventId, userId } } });
  if (existing?.status === "rejected") return fail(403, "Deine Anfrage wurde abgelehnt. Melde dich beim Veranstalter, wenn das ein Irrtum ist.");
  const { event, block } = await requestBlock(userId, eventId, now, !!existing);
  if (block || !event) return fail(block?.status ?? 404, block?.error ?? "Event nicht gefunden");
  const gate = effectiveGate(event);
  if (!gate || existing?.status === "approved" || await isApprovedFor(prisma, userId, eventId, event.seriesId, gate)) {
    return fail(409, "Du brauchst hier keine Bestätigung mehr. Melde dich direkt an.");
  }
  const reg = await prisma.eventRegistration.findUnique({ where: { userId_eventId: { userId, eventId } }, select: { role: true } });
  if (reg && reg.role !== "spectator") return fail(409, "Du bist schon als Spieler dabei");

  const data: RequestData = {
    screenshotUrls: Array.isArray(input.screenshotUrls) ? [...new Set(input.screenshotUrls.filter(isRegistrationProofUrl))].slice(0, MAX_GATE_SCREENSHOTS) : [],
    ingameName: gate.askName ? cleanField(input.ingameName) : null,
    rank: gate.askRank ? cleanField(input.rank) : null,
  };
  const missing = missingParts(gate, data);
  // Läuft die Spielwahl noch, kann niemand etwas zum Spiel nachweisen — das wird danach nachgereicht
  const gameOpen = !!event.gameVote && event.gameVote.status !== "closed";
  if (missing.length && !gameOpen) return fail(400, `Es fehlt noch: ${missingLabel(missing)}.`);
  const status = missing.length ? "needs_proof" as const : "pending" as const;

  const values = { status, screenshotUrls: JSON.stringify(data.screenshotUrls), ingameName: data.ingameName, rank: data.rank };
  if (existing) {
    // Nur offene Anfragen ändern — wurde inzwischen entschieden, gilt die Entscheidung
    const res = await prisma.eventRegistrationRequest.updateMany({
      where: { id: existing.id, status: { in: OPEN_REQUEST_STATUSES } },
      data: { ...values, ...(status === "pending" && { reviewNote: null }) },
    });
    if (res.count === 0) return fail(409, "Über deine Anfrage wurde gerade entschieden. Lade die Seite neu.");
  } else {
    // upsert: ein Doppelklick legt keine zweite Anfrage an
    await prisma.eventRegistrationRequest.upsert({
      where: { eventId_userId: { eventId, userId } }, create: { eventId, userId, ...values }, update: {},
    });
  }
  if (status === "pending" && existing?.status !== "pending") await notifyManagersOfRequests(eventId, userId).catch(() => {});
  return { ok: true, status };
}

/** Offene Anfrage zurückziehen. Die Bilder räumt der tägliche Lauf weg (verwaiste Uploads). */
export async function withdrawRequest(userId: string, eventId: string): Promise<boolean> {
  const r = await prisma.eventRegistrationRequest.deleteMany({ where: { eventId, userId, status: { in: OPEN_REQUEST_STATUSES } } });
  return r.count > 0;
}

/**
 * Anfrage ohne Angaben — für Wege, die sonst direkt anmelden würden (Discord "Interessiert", Spielwahl,
 * alte Warteliste). Fehlt etwas, bekommt das Mitglied Bescheid (hint sagt, warum), außer notify ist aus.
 */
export async function createBareRequest(userId: string, eventId: string, hint: string, opts: { notify?: boolean; ignoreDeadline?: boolean } = {}): Promise<boolean> {
  const { event, block } = await requestBlock(userId, eventId, new Date(), opts.ignoreDeadline === true);
  const gate = event && !block ? effectiveGate(event) : null;
  if (!event || !gate) return false;
  const existing = await prisma.eventRegistrationRequest.findUnique({ where: { eventId_userId: { eventId, userId } }, select: { id: true } });
  if (existing) return true;
  const missing = missingParts(gate, { screenshotUrls: [], ingameName: null, rank: null });
  const status = missing.length ? "needs_proof" : "pending";
  await prisma.eventRegistrationRequest.upsert({
    where: { eventId_userId: { eventId, userId } }, create: { eventId, userId, status }, update: {},
  });
  if (status === "pending") await notifyManagersOfRequests(eventId, userId).catch(() => {});
  if (opts.notify !== false && missing.length) {
    await dispatchNotification("registration_incomplete", {
      users: [userId],
      placeholders: { "{eventName}": event.title, "{line}": `${hint} Es fehlt noch: ${missingLabel(missing)}.` },
      urlOverride: `/tournament/${eventId}`, skipDiscordChannel: true,
    }).catch(() => {});
  }
  return true;
}

/** Spiel steht fest: Wer während der Spielwahl angefragt hat, reicht jetzt seine Angaben nach. */
export async function notifyIncompleteAfterVote(eventId: string, eventTitle: string, gameName: string): Promise<void> {
  const rows = await prisma.eventRegistrationRequest.findMany({
    where: { eventId, status: "needs_proof", reviewedAt: null }, select: { userId: true, screenshotUrls: true, ingameName: true, rank: true },
  });
  if (rows.length === 0) return;
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: GATE_SELECT });
  const gate = event && effectiveGate(event);
  if (!gate) return;
  await dispatchNotification("registration_incomplete", {
    users: rows.map(r => r.userId),
    placeholders: {
      "{eventName}": eventTitle,
      "{line}": `Gespielt wird ${gameName}. Für deine Anmeldung fehlt noch: ${missingLabel(missingParts(gate, { screenshotUrls: [], ingameName: null, rank: null }))}.`,
    },
    urlOverride: `/tournament/${eventId}`, skipDiscordChannel: true,
  });
}

// ── Verwalter ───────────────────────────────────────────────────────────────────

const openText = (n: number) => (n === 1 ? "1 Anmeldung wartet auf deine Bestätigung." : `${n} Anmeldungen warten auf deine Bestätigung.`);

/** Neue Anfrage an die Verwalter — gesammelt: ungelesene Meldungen bekommen nur die neue Anzahl. */
async function notifyManagersOfRequests(eventId: string, applicantId: string): Promise<void> {
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { title: true } });
  const managers = await eventManagerIds(eventId, applicantId);
  if (!event || managers.length === 0) return;
  const pending = await prisma.eventRegistrationRequest.count({ where: { eventId, status: "pending" } });
  const rule = await getNotificationRule("registration_requests_open");
  if (!pending || !rule) return;
  const url = `/events/verwalten/${eventId}?tab=participants`;
  const placeholders = { "{eventName}": event.title, "{pendingText}": openText(pending) };
  const title = fillPlaceholders(rule.titleTemplate, placeholders);
  const unread = await prisma.inAppNotification.findMany({ where: { userId: { in: managers }, url, read: false, title }, select: { id: true, userId: true } });
  if (unread.length) {
    await prisma.inAppNotification.updateMany({ where: { id: { in: unread.map(u => u.id) } }, data: { body: fillPlaceholders(rule.bodyTemplate, placeholders) } });
  }
  const users = managers.filter(id => !unread.some(u => u.userId === id));
  if (users.length) await dispatchNotification("registration_requests_open", { users, placeholders, urlOverride: url, skipDiscordChannel: true });
}

const REMIND_WINDOW_MS = 48 * 60 * 60 * 1000;

/** Täglicher Lauf: Verwalter an offene Anfragen erinnern, wenn Start, Anmeldeschluss oder Ende (Zeitraum) naht. */
export async function remindOpenRequests(now = new Date()): Promise<number> {
  const soon = { gt: now, lte: new Date(now.getTime() + REMIND_WINDOW_MS) };
  const events = await prisma.event.findMany({
    where: {
      hidden: false, status: { in: ["open", "closed", "upcoming", "active"] },
      registrationRequests: { some: { status: "pending" } },
      OR: [{ startAt: soon }, { registrationClosesAt: soon }, { endAt: soon }],
    },
    select: { id: true, title: true, _count: { select: { registrationRequests: { where: { status: "pending" } } } } },
  });
  for (const ev of events) {
    const users = await eventManagerIds(ev.id);
    if (users.length === 0) continue;
    await dispatchNotification("registration_requests_reminder", {
      users, placeholders: { "{eventName}": ev.title, "{pendingText}": openText(ev._count.registrationRequests) },
      urlOverride: `/events/verwalten/${ev.id}?tab=participants`, skipDiscordChannel: true,
    }).catch(() => {});
  }
  return events.length;
}

export type RequestAction = "approve" | "reject" | "needs_proof";
export type DecideResult = { done: string[]; waitlisted: string[]; failed: { userId: string; error: string }[] };

/** Anfragen entscheiden. reject und needs_proof schicken den Grund mit; Abgelehnte lassen sich später noch bestätigen. */
export async function decideRequests(
  eventId: string, userIds: string[], action: RequestAction, note: string | null, reviewerId: string,
): Promise<DecideResult> {
  const out: DecideResult = { done: [], waitlisted: [], failed: [] };
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { title: true, seriesId: true, ...GATE_SELECT } });
  if (!event) return out;
  const reviewNote = note?.trim().slice(0, MAX_REVIEW_NOTE) || null;
  const from = action === "reject" ? OPEN_REQUEST_STATUSES : [...OPEN_REQUEST_STATUSES, "rejected"];

  // Nur Bestätigung ohne Screenshot und Angaben: nachzufordern gibt es nichts, die Anfrage hinge sonst fest
  const gate = effectiveGate(event);
  if (action === "needs_proof" && !(gate && (gate.proof || gate.askName || gate.askRank))) {
    return { ...out, failed: userIds.map(userId => ({ userId, error: "Dieses Event verlangt keine Angaben, die nachgereicht werden könnten" })) };
  }

  for (const userId of userIds) {
    if (action === "approve") {
      const r = await approveOne(eventId, event.title, userId, reviewerId, !!effectiveGate(event)?.proof);
      if (!r.ok) { out.failed.push({ userId, error: r.error }); continue; }
      (r.waitlisted ? out.waitlisted : out.done).push(userId);
      if (event.seriesId && effectiveGate(event)?.scope === "season") await approveSeasonSiblings(event.seriesId, eventId, userId, reviewerId);
      continue;
    }
    const res = await prisma.eventRegistrationRequest.updateMany({
      where: { eventId, userId, status: { in: from } },
      data: { status: action === "reject" ? "rejected" : "needs_proof", reviewNote, reviewedById: reviewerId, reviewedAt: new Date() },
    });
    if (res.count === 0) { out.failed.push({ userId, error: "Die Anfrage ist nicht mehr offen" }); continue; }
    out.done.push(userId);
    await dispatchNotification(action === "reject" ? "registration_rejected" : "registration_proof_needed", {
      users: [userId],
      placeholders: {
        "{eventName}": event.title,
        "{reason}": reviewNote ?? (action === "reject" ? "Der Veranstalter hat keinen Grund angegeben." : (gate?.proof ? "Der Screenshot reicht so nicht aus. Bitte schick einen neuen." : "Bitte prüf deine Angaben noch einmal.")),
      },
      urlOverride: `/tournament/${eventId}`, skipDiscordChannel: true,
    }).catch(() => {});
  }
  return out;
}

/** Eine Anfrage bestätigen: anmelden, bei vollem Event auf die Warteliste. Geht beides nicht, bleibt sie offen. */
async function approveOne(eventId: string, title: string, userId: string, reviewerId: string, proof: boolean): Promise<{ ok: true; waitlisted: boolean } | { ok: false; error: string }> {
  const before = await prisma.eventRegistrationRequest.findUnique({ where: { eventId_userId: { eventId, userId } } });
  if (!before || before.status === "approved") return { ok: false, error: "Die Anfrage ist nicht mehr offen" };
  // Erst beanspruchen, dann anmelden — zwei Verwalter gleichzeitig bestätigen nicht doppelt
  const claimed = await prisma.eventRegistrationRequest.updateMany({
    where: { id: before.id, status: before.status },
    data: { status: "approved", hasProof: proof || before.hasProof, reviewNote: null, reviewedById: reviewerId, reviewedAt: new Date() },
  });
  if (claimed.count === 0) return { ok: false, error: "Die Anfrage wurde gerade geändert" };

  let waitlisted = false;
  try {
    const reg = await registerForEvent(userId, eventId, "player", new Date(), { managerApproved: true });
    if (reg.result === "blocked") {
      if (reg.block.reason !== "full") {
        await restore(before);
        return { ok: false, error: reg.block.error };
      }
      await joinWaitlist(userId, eventId);
      waitlisted = true;
    } else {
      await joinRunningRound(eventId, userId);
      await carryToLaterRounds(eventId, [userId]);
    }
  } catch (err) {
    await restore(before).catch(() => {});
    console.error("[registration-requests] Bestätigen fehlgeschlagen", eventId, userId, err);
    return { ok: false, error: "Das Anmelden hat nicht geklappt" };
  }
  await dispatchNotification(waitlisted ? "registration_approved_waitlist" : "registration_approved", {
    users: [userId], placeholders: { "{eventName}": title }, urlOverride: `/tournament/${eventId}`, skipDiscordChannel: true,
  }).catch(() => {});
  return { ok: true, waitlisted };
}

function restore(r: { id: string; status: string; hasProof: boolean; reviewNote: string | null; reviewedById: string | null; reviewedAt: Date | null }) {
  return prisma.eventRegistrationRequest.update({
    where: { id: r.id },
    data: { status: r.status, hasProof: r.hasProof, reviewNote: r.reviewNote, reviewedById: r.reviewedById, reviewedAt: r.reviewedAt },
  });
}

/** Einmal pro Saison bestätigt: offene Anfragen derselben Person für andere Termine der Reihe gehen gleich mit durch. */
async function approveSeasonSiblings(seriesId: string, eventId: string, userId: string, reviewerId: string): Promise<void> {
  const others = await prisma.eventRegistrationRequest.findMany({
    where: { userId, status: { in: OPEN_REQUEST_STATUSES }, eventId: { not: eventId }, event: { seriesId, status: { notIn: ["finished", "archived", "cancelled"] } } },
    select: { eventId: true, event: { select: { title: true, ...GATE_SELECT } } },
  });
  for (const o of others) {
    const gate = effectiveGate(o.event);
    if (gate?.scope === "season") await approveOne(o.eventId, o.event.title, userId, reviewerId, gate.proof);
  }
}

/** Verwalter trägt Spieler selbst ein: sie gelten als bestätigt (auch für die Saison), offene Anfragen sind erledigt. */
export async function markApprovedByManager(eventId: string, userIds: string[], reviewerId: string | null, db: Prisma.TransactionClient = prisma): Promise<void> {
  if (userIds.length === 0) return;
  const event = await db.event.findUnique({ where: { id: eventId }, select: GATE_SELECT });
  const data = { status: "approved", hasProof: true, reviewNote: null, reviewedById: reviewerId, reviewedAt: new Date() };
  if (!event || !effectiveGate(event)) {
    await db.eventRegistrationRequest.updateMany({ where: { eventId, userId: { in: userIds }, status: { not: "approved" } }, data });
    return;
  }
  for (const userId of userIds) {
    await db.eventRegistrationRequest.upsert({ where: { eventId_userId: { eventId, userId } }, create: { eventId, userId, ...data }, update: data });
  }
}

/** Verwalter entfernt einen Spieler: die Bestätigung für diesen Termin ist weg, er müsste neu anfragen. */
export async function revokeApproval(eventId: string, userId: string): Promise<void> {
  await prisma.eventRegistrationRequest.deleteMany({ where: { eventId, userId, status: "approved" } });
}

// ── Bestätigung abschalten ──────────────────────────────────────────────────────

/** series: Teil-Änderung an der Reihe, null = der Termin gehört danach zu keiner Reihe mehr */
type GatePatch = Partial<Omit<GateEvent, "series">> & { series?: Partial<NonNullable<GateEvent["series"]>> | null };

/**
 * Offene Anfragen, die durch eine Änderung ihre Grundlage verlieren (Bestätigung aus, Typ gewechselt …).
 * Der Verwalter entscheidet vorher, ob sie angenommen oder abgelehnt werden.
 */
export async function openRequestsLosingGate(where: Prisma.EventWhereInput, patch: GatePatch): Promise<{ count: number; eventIds: string[] }> {
  const events = await prisma.event.findMany({
    where: { AND: [where, { status: { notIn: ["finished", "archived", "cancelled"] }, registrationRequests: { some: { status: { in: OPEN_REQUEST_STATUSES } } } }] },
    select: { id: true, ...GATE_SELECT, _count: { select: { registrationRequests: { where: { status: { in: OPEN_REQUEST_STATUSES } } } } } },
  });
  const losing = events.filter(e => effectiveGate(e) && !effectiveGate({
    ...e, ...patch, series: patch.series === null ? null : e.series || patch.series ? { ...e.series, ...patch.series } : null,
  }));
  return { count: losing.reduce((n, e) => n + e._count.registrationRequests, 0), eventIds: losing.map(e => e.id) };
}

export type SettleDecision = "accept" | "reject";
/** 409-Antwort, wenn die Entscheidung über offene Anfragen noch fehlt — die Oberfläche fragt dann nach. */
export const settleQuestion = (count: number) => ({
  error: `${count === 1 ? "1 Anfrage ist" : `${count} Anfragen sind`} noch offen. Entscheide zuerst, ob sie angenommen oder abgelehnt werden.`,
  openRequests: count,
});
export const isSettleDecision = (v: unknown): v is SettleDecision => v === "accept" || v === "reject";

/** Nach dem Abschalten: alle offenen Anfragen annehmen oder ablehnen. Was sich nicht anmelden lässt, wird abgelehnt. */
export async function settleRequests(eventIds: string[], decision: SettleDecision, reviewerId: string): Promise<void> {
  for (const eventId of eventIds) {
    const open = await prisma.eventRegistrationRequest.findMany({
      where: { eventId, status: { in: OPEN_REQUEST_STATUSES } }, orderBy: { createdAt: "asc" }, select: { userId: true },
    });
    let rest = open.map(r => r.userId);
    if (decision === "accept") rest = (await decideRequests(eventId, rest, "approve", null, reviewerId)).failed.map(f => f.userId);
    if (rest.length) await decideRequests(eventId, rest, "reject", "Der Veranstalter hat die offenen Anfragen geschlossen.", reviewerId);
  }
}
