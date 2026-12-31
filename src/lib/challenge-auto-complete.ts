// ============================================
// Automatischer Abschluss von Challenges (einzeln und Runden einer Challenge-Reihe)
// ============================================
// Ausgelöst vom Cron api/cron/challenge-auto-complete, alle 15 Minuten:
//  1. Meldefrist um → die Verwalter bekommen eine Nachricht, ab da läuft die Prüfzeit (AUTO_REVIEW_HOURS)
//  2. Prüfzeit um → offene Meldungen mit Screenshot gelten, ohne Screenshot nicht; dann derselbe Abschluss wie von
//     Hand (api/admin/events/[id]/complete) mit den Angaben aus lib/challenge-auto-plan.ts
//  3. Klappt etwas nicht, hält er an (Event.autoCompleteHold) und meldet den Grund — nie wird geraten
// Verwalter können jederzeit anhalten, fortsetzen oder selbst abschließen.

import { prisma } from "@/lib/prisma";
import { AUTO_REVIEW_HOURS, autoCompleteAt, autoCompletes, busyHold, CHALLENGE_SELECT, holdState, reportDeadline, reviewAnnounced } from "@/lib/challenge";
import { autoCompleteBlocker, autoCompletePlan, sortOpenReports } from "@/lib/challenge-auto-plan";
import { notAwaitingApprovalWhere } from "@/lib/community-events";
import { eventManagerIds } from "@/lib/event-managers";
import { dispatchNotification } from "@/lib/notify-dispatch";
import { formatBerlinDateTime } from "@/lib/time";
import { ApplyMatchResultError } from "@/lib/tournaments/applyMatchResult";
import { applySubmissionValues, parseScreenshotUrls, submissionSubject, submissionValues } from "@/lib/tournaments/matchSubmissions";

/** Abschluss-Route, vom Cron übergeben — die Bibliothek importiert keine Routen */
export type CompleteCall = (eventId: string, body: Record<string, unknown>) => Promise<{ ok: boolean; status: number; error?: string }>;

const OPEN_STATUS = ["open", "active", "closed"];
/** Je Lauf höchstens so viele Abschlüsse — der Rest folgt beim nächsten Lauf */
const MAX_PER_RUN = 10;

const EVENT_SELECT = {
  ...CHALLENGE_SELECT, id: true, title: true, category: true, squadId: true, type: true, statFields: true, statConfigJson: true,
  seriesEventConfigJson: true, pollConfigJson: true, pollsConfigJson: true,
  series: { select: { ...CHALLENGE_SELECT.series.select, seriesStatConfig: true, pollConfigJson: true, pollsConfigJson: true, category: true, squadId: true } },
  registrations: { orderBy: { joinedAt: "asc" }, select: { userId: true, role: true } },
  matches: { orderBy: { position: "asc" }, include: { entries: { select: { userId: true, statsJson: true } } } },
} as const;

async function tellManagers(rule: string, eventId: string, placeholders: Record<string, string>, url: string) {
  const users = await eventManagerIds(eventId);
  if (users.length > 0) await dispatchNotification(rule, { users, placeholders, urlOverride: url, skipDiscordChannel: true });
}

async function holdWithReason(eventId: string, title: string, reason: string) {
  await prisma.event.updateMany({ where: { id: eventId, completionData: null }, data: { autoCompleteHold: reason.slice(0, 300) } });
  await tellManagers("challenge_auto_held", eventId, { "{eventName}": title, "{reason}": reason }, `/events/verwalten/${eventId}`)
    .catch(err => console.error("[auto-complete] Meldung fehlgeschlagen", eventId, err));
}

/** Prüfzeit beginnt: genau einmal je Frist benachrichtigen (atomar beansprucht). */
async function announceReview(ev: { id: string; title: string; autoCompleteNoticeAt: Date | null }, now: Date): Promise<boolean> {
  const claimed = await prisma.event.updateMany({
    where: { id: ev.id, autoCompleteNoticeAt: ev.autoCompleteNoticeAt }, data: { autoCompleteNoticeAt: now },
  });
  if (claimed.count === 0) return false;
  const open = await prisma.matchResultSubmission.count({ where: { eventId: ev.id, status: "pending" } });
  const at = new Date(now.getTime() + AUTO_REVIEW_HOURS * 60 * 60 * 1000);
  await tellManagers("challenge_review_started", ev.id, {
    "{eventName}": ev.title,
    "{closesAt}": formatBerlinDateTime(at, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
    "{pendingText}": open === 0 ? "Es ist keine Meldung offen." : open === 1 ? "1 Meldung ist noch ungeprüft." : `${open} Meldungen sind noch ungeprüft.`,
  }, open > 0 ? `/events/verwalten/${ev.id}/results` : `/events/verwalten/${ev.id}`)
    .catch(err => console.error("[auto-complete] Meldung fehlgeschlagen", ev.id, err));
  return true;
}

/** Offene Meldungen abschließend übernehmen oder ablehnen. Wirft ApplyMatchResultError, wenn eine nicht passt. */
async function settleReports(eventId: string) {
  const rows = await prisma.matchResultSubmission.findMany({
    where: { eventId, status: { in: ["pending", "processing"] } }, include: { user: { select: { username: true, name: true } } },
  });
  const { apply, superseded, withoutProof } = sortOpenReports(rows.map(r => ({ ...r, hasProof: parseScreenshotUrls(r.screenshotUrls).length > 0 })));
  const reviewedAt = new Date();
  for (const r of apply) {
    try {
      await applySubmissionValues(eventId, r.id, submissionSubject(r), r.matchId, submissionValues(r), false, { id: null, label: "Automatischer Abschluss" });
    } catch (err) {
      if (err instanceof ApplyMatchResultError) {
        throw new ApplyMatchResultError(`Meldung von ${r.user.username ?? r.user.name ?? "einem Spieler"}: ${err.message}`, err.status);
      }
      throw err;
    }
    await prisma.matchResultSubmission.update({
      where: { id: r.id }, data: { status: "approved", reviewedById: null, reviewedAt, reviewNote: "Nach der Prüfzeit automatisch übernommen" },
    });
  }
  const reject = (ids: string[], reviewNote: string) => ids.length === 0 ? null
    : prisma.matchResultSubmission.updateMany({ where: { id: { in: ids } }, data: { status: "rejected", applied: false, reviewedById: null, reviewedAt, reviewNote } });
  await reject(superseded.map(r => r.id), "Eine andere Meldung für diesen Spieler zählt");
  await reject(withoutProof.map(r => r.id), "Ohne Screenshot zählt das Ergebnis bei dieser Challenge nicht");
}

async function completeOne(eventId: string, title: string, complete: CompleteCall, now: Date): Promise<"done" | "held" | "retry"> {
  // Beanspruchen: zwei Läufe gleichzeitig schließen nie dasselbe Event ab. Bricht der Lauf ab, bleibt die Marke
  // stehen und der nächste Lauf meldet es (holdState → "stale").
  const claimed = await prisma.event.updateMany({
    where: { id: eventId, autoCompleteHold: null, completionData: null, status: { in: OPEN_STATUS } }, data: { autoCompleteHold: busyHold(now) },
  });
  if (claimed.count === 0) return "retry";
  const free = () => prisma.event.update({ where: { id: eventId }, data: { autoCompleteHold: null } });
  const load = () => prisma.event.findUniqueOrThrow({ where: { id: eventId }, select: EVENT_SELECT });
  try {
    // Erst prüfen, ob es überhaupt ohne Menschen geht — sonst bleiben die Meldungen unangetastet
    const blocker = autoCompleteBlocker(await load());
    if (blocker) { await holdWithReason(eventId, title, blocker); return "held"; }
    await settleReports(eventId);
    const plan = autoCompletePlan(await load());
    if (plan.kind === "hold") { await holdWithReason(eventId, title, plan.reason); return "held"; }
    const res = await complete(eventId, plan.body);
    if (res.ok) { await free(); return "done"; }
    // 409: ein Verwalter schließt gerade selbst ab — beim nächsten Lauf neu schauen
    if (res.status === 409) { await free(); return "retry"; }
    await holdWithReason(eventId, title, res.error ?? "Der Abschluss ist fehlgeschlagen");
    return "held";
  } catch (err) {
    // Schon abgeschlossen und erst danach gescheitert (z. B. Discord): kein Grund anzuhalten
    const ev = await prisma.event.findUnique({ where: { id: eventId }, select: { completionData: true } });
    if (ev?.completionData) { console.error("[auto-complete] Fehler nach dem Abschluss", eventId, err); await free(); return "done"; }
    if (!(err instanceof ApplyMatchResultError)) console.error("[auto-complete]", eventId, err);
    await holdWithReason(eventId, title, err instanceof ApplyMatchResultError ? err.message : "Unerwarteter Fehler beim Abschließen");
    return "held";
  }
}

/** Alle fälligen Challenges bearbeiten. Ein Fehler bei einer hält die übrigen nicht auf. */
export async function runAutoCompletions(complete: CompleteCall, now: Date = new Date()) {
  const result = { announced: 0, done: [] as string[], held: [] as string[], failed: [] as string[] };
  const candidates = await prisma.event.findMany({
    where: {
      status: { in: OPEN_STATUS }, completionData: null, endAt: { lte: now },
      AND: [
        notAwaitingApprovalWhere,
        { OR: [{ autoComplete: true }, { autoComplete: null, series: { scheduleMode: "runden" } }] },
        { OR: [{ seriesId: null }, { series: { status: "active" } }] },
      ],
    },
    orderBy: { endAt: "asc" },
    select: { ...CHALLENGE_SELECT, id: true, title: true },
  });
  let attempts = 0;
  for (const ev of candidates) {
    try {
      if (!autoCompletes(ev)) continue;
      const deadline = reportDeadline(ev);
      if (!deadline || deadline > now) continue;
      const hold = holdState(ev.autoCompleteHold, now);
      if (hold.kind === "stale") {
        await holdWithReason(ev.id, ev.title, hold.text);
        result.held.push(ev.id);
        continue;
      }
      if (hold.kind !== "none") continue;
      if (!reviewAnnounced(ev)) {
        if (await announceReview(ev, now)) result.announced++;
        continue;
      }
      if (autoCompleteAt(ev)! > now || attempts >= MAX_PER_RUN) continue;
      attempts++;
      const r = await completeOne(ev.id, ev.title, complete, now);
      if (r !== "retry") result[r].push(ev.id);
    } catch (err) {
      console.error("[auto-complete]", ev.id, err);
      result.failed.push(ev.id);
    }
  }
  return result;
}
