/**
 * Feedback auf /funktionen: Probleme, Wünsche, Fragen, Lob — öffentlich, mit "Ich auch"/"Will ich auch".
 * Keine Belohnungen. Benachrichtigt wird, wenn das Team antwortet oder einen neuen Status setzt
 * (Regel "feature_feedback") — an Verfasser und alle, die "Ich auch" geklickt haben.
 * Antworten von Mitgliedern landen über `openReplyAt` im Team-Postfach, bis das Team reagiert.
 */

import { prisma } from "../prisma";
import { hasMinRole } from "../roles";
import { dispatchNotification } from "../notify-dispatch";
import { featureTitle, isFeedbackTarget } from "./catalog";
import { CHANGELOG } from "./changelog";
import {
  deviceFromUserAgent,
  FEEDBACK_BODY_MAX,
  FEEDBACK_DAILY_LIMIT,
  FEEDBACK_MAX_IMAGES,
  FEEDBACK_NOTE_MAX,
  FEEDBACK_REPLY_MAX,
  feedbackStatusLabel,
  feedbackWords,
  isFeedbackClosed,
  isFeedbackKind,
  isFeedbackStatus,
  resolvedStatusFor,
  similarityScore,
  statusChangeNotifies,
  statusNotice,
  type FeedbackDTO,
  type FeedbackKind,
} from "./feedback-shared";

const BLOB_IMAGE_HOST = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i;

type Viewer = { id: string; role: string } | null;
type Result<T = object> = ({ ok: true } & T) | { error: string; status?: number };

const userName = (u: { username: string | null; name: string | null }) => u.username ?? u.name ?? "Mitglied";

const INCLUDE = {
  author: { select: { username: true, name: true } },
  votes: { select: { userId: true } },
  replies: { orderBy: { createdAt: "asc" as const }, include: { author: { select: { username: true, name: true } } } },
};

type Row = Awaited<ReturnType<typeof loadRows>>[number];

function loadRows(where: Parameters<typeof prisma.featureFeedback.findMany>[0]) {
  return prisma.featureFeedback.findMany({ ...where, include: INCLUDE });
}

function toDTO(r: Row, viewer: Viewer): FeedbackDTO {
  const isTeam = !!viewer && hasMinRole(viewer.role, "moderator");
  const ctx = (r.context ?? null) as { path?: string; device?: string } | null;
  return {
    id: r.id,
    feature: r.feature,
    kind: isFeedbackKind(r.kind) ? r.kind : "question",
    body: r.body,
    imageUrls: r.imageUrls,
    status: r.status,
    statusAt: r.statusAt?.toISOString() ?? null,
    statusNote: r.statusNote,
    author: userName(r.author),
    authorId: r.authorId,
    createdAt: r.createdAt.toISOString(),
    votes: r.votes.length,
    voted: !!viewer && r.votes.some((v) => v.userId === viewer.id),
    mine: viewer?.id === r.authorId,
    hidden: !!r.hiddenAt,
    newReply: isTeam && !!r.openReplyAt,
    replies: r.replies
      .filter((x) => !x.hiddenAt || isTeam)
      .map((x) => ({
        id: x.id, body: x.body, isTeam: x.isTeam, author: userName(x.author),
        createdAt: x.createdAt.toISOString(), mine: viewer?.id === x.authorId,
      })),
    context: isTeam ? ctx : null,
  };
}

/** Sichtbar: nicht ausgeblendet — außer für das Team und die eigenen */
function visibleWhere(viewer: Viewer) {
  if (viewer && hasMinRole(viewer.role, "moderator")) return {};
  return viewer ? { OR: [{ hiddenAt: null }, { authorId: viewer.id }] } : { hiddenAt: null };
}

/** Feedback einer Funktion (offenes und meistgeklicktes zuerst, Erledigtes danach) */
export async function listFeedback(feature: string, viewer: Viewer): Promise<FeedbackDTO[]> {
  const rows = await loadRows({ where: { feature, ...visibleWhere(viewer) }, orderBy: { createdAt: "desc" }, take: 300 });
  return sortFeedback(rows.map((r) => toDTO(r, viewer)));
}

export function sortFeedback(list: FeedbackDTO[]): FeedbackDTO[] {
  return [...list].sort((a, b) => {
    const ca = isFeedbackClosed(a.kind, a.status) ? 1 : 0;
    const cb = isFeedbackClosed(b.kind, b.status) ? 1 : 0;
    if (ca !== cb) return ca - cb;
    if (a.votes !== b.votes) return b.votes - a.votes;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

/** Zahlen je Funktion für die Übersicht: offene Probleme und offene Wünsche */
export async function feedbackCounts(): Promise<Record<string, { problems: number; wishes: number }>> {
  const rows = await prisma.featureFeedback.groupBy({
    by: ["feature", "kind"],
    where: { hiddenAt: null, OR: [{ kind: "problem", status: { in: ["open", "confirmed"] } }, { kind: "wish", status: { in: ["open", "planned"] } }] },
    _count: { _all: true },
  });
  const out: Record<string, { problems: number; wishes: number }> = {};
  for (const r of rows) {
    const c = (out[r.feature] ??= { problems: 0, wishes: 0 });
    if (r.kind === "problem") c.problems += r._count._all; else c.wishes += r._count._all;
  }
  return out;
}

/** Ähnliche offene Meldungen derselben Funktion — vor dem Absenden angezeigt, damit man "Ich auch" klickt */
export async function findSimilarFeedback(feature: string, kind: FeedbackKind, text: string, viewer: Viewer): Promise<FeedbackDTO[]> {
  const words = feedbackWords(text);
  if (words.size === 0) return [];
  const rows = await loadRows({
    where: { feature, kind, hiddenAt: null, status: { notIn: ["fixed", "done", "declined", "answered"] } },
    orderBy: { createdAt: "desc" }, take: 200,
  });
  return rows
    .map((r) => ({ r, s: similarityScore(words, feedbackWords(r.body)) }))
    .filter((x) => x.s >= 0.34)
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)
    .map((x) => toDTO(x.r, viewer));
}

export async function createFeedback(
  viewer: { id: string; role: string },
  data: Record<string, unknown>,
  userAgent: string,
): Promise<Result<{ feedback: FeedbackDTO }>> {
  const feature = String(data.feature ?? "");
  if (!isFeedbackTarget(feature)) return { error: "Unbekannte Funktion" };
  if (!isFeedbackKind(data.kind)) return { error: "Ungültige Art" };
  const body = String(data.body ?? "").trim().slice(0, FEEDBACK_BODY_MAX);
  if (body.length < 5) return { error: "Bitte beschreib es in ein paar Worten." };
  const imageUrls = Array.isArray(data.imageUrls)
    ? data.imageUrls.filter((u): u is string => typeof u === "string" && BLOB_IMAGE_HOST.test(u)).slice(0, FEEDBACK_MAX_IMAGES)
    : [];
  const path = typeof data.path === "string" && data.path.startsWith("/") ? data.path.slice(0, 200) : undefined;

  const since = new Date(Date.now() - 86_400_000);
  const today = await prisma.featureFeedback.count({ where: { authorId: viewer.id, createdAt: { gte: since } } });
  if (today >= FEEDBACK_DAILY_LIMIT && !hasMinRole(viewer.role, "moderator")) {
    return { error: "Du hast heute schon viel Feedback gegeben — danke! Morgen geht's weiter.", status: 429 };
  }

  const row = await prisma.featureFeedback.create({
    data: {
      feature, kind: data.kind, body, imageUrls, authorId: viewer.id,
      context: { ...(path ? { path } : {}), device: deviceFromUserAgent(userAgent) },
    },
    include: INCLUDE,
  });
  return { ok: true, feedback: toDTO(row, viewer) };
}

/** "Ich auch" / "Will ich auch" umschalten (nur Probleme und Wünsche, nicht beim eigenen) */
export async function toggleFeedbackVote(viewer: { id: string }, id: number): Promise<Result<{ voted: boolean; votes: number }>> {
  const fb = await prisma.featureFeedback.findUnique({ where: { id }, select: { kind: true, authorId: true, hiddenAt: true } });
  if (!fb || fb.hiddenAt) return { error: "Nicht gefunden", status: 404 };
  if (fb.kind !== "problem" && fb.kind !== "wish") return { error: "Hier gibt es kein „Ich auch“" };
  if (fb.authorId === viewer.id) return { error: "Das ist deine eigene Meldung" };
  const key = { feedbackId_userId: { feedbackId: id, userId: viewer.id } };
  const existing = await prisma.featureFeedbackVote.findUnique({ where: key });
  if (existing) await prisma.featureFeedbackVote.delete({ where: key });
  else await prisma.featureFeedbackVote.create({ data: { feedbackId: id, userId: viewer.id } }).catch(() => null);
  const votes = await prisma.featureFeedbackVote.count({ where: { feedbackId: id } });
  return { ok: true, voted: !existing, votes };
}

async function notifyFollowers(id: number, exclude: string | null, title: string, text: string) {
  const fb = await prisma.featureFeedback.findUnique({
    where: { id }, select: { authorId: true, feature: true, votes: { select: { userId: true } } },
  });
  if (!fb) return;
  const users = [...new Set([fb.authorId, ...fb.votes.map((v) => v.userId)])].filter((u) => u !== exclude);
  if (users.length === 0) return;
  await dispatchNotification("feature_feedback", {
    users,
    placeholders: { "{title}": title, "{text}": text, "{url}": `/funktionen/${fb.feature}#feedback-${id}` },
  }).catch((err) => console.error("[feature_feedback] Benachrichtigung fehlgeschlagen", err));
}

/** Antwort schreiben. Team-Antworten benachrichtigen; eine Team-Antwort auf eine offene Frage beantwortet sie. */
export async function replyToFeedback(viewer: { id: string; role: string }, id: number, data: Record<string, unknown>): Promise<Result> {
  const body = String(data.body ?? "").trim().slice(0, FEEDBACK_REPLY_MAX);
  if (body.length < 2) return { error: "Antwort fehlt" };
  const fb = await prisma.featureFeedback.findUnique({ where: { id }, select: { kind: true, status: true, hiddenAt: true, feature: true } });
  if (!fb || fb.hiddenAt) return { error: "Nicht gefunden", status: 404 };
  const isTeam = hasMinRole(viewer.role, "moderator");
  await prisma.featureFeedbackReply.create({ data: { feedbackId: id, authorId: viewer.id, body, isTeam } });
  if (isTeam) {
    if (fb.kind === "question" && fb.status === "open") {
      await prisma.featureFeedback.update({ where: { id }, data: { status: "answered", statusAt: new Date() } });
    }
    await prisma.featureFeedback.update({ where: { id }, data: { openReplyAt: null } });
    await notifyFollowers(id, viewer.id, `💬 Antwort vom Team · ${featureTitle(fb.feature)}`, body.slice(0, 180));
  } else {
    await prisma.featureFeedback.update({ where: { id }, data: { openReplyAt: new Date() } });
  }
  return { ok: true };
}

/** Team: Status setzen (mit optionaler Begründung), ausblenden, verschieben oder neue Antworten als gesehen markieren */
export async function moderateFeedback(viewer: { id: string; role: string }, id: number, data: Record<string, unknown>): Promise<Result> {
  if (!hasMinRole(viewer.role, "moderator")) return { error: "Nur für das Team", status: 403 };
  const fb = await prisma.featureFeedback.findUnique({ where: { id }, select: { kind: true, status: true, statusNote: true, feature: true } });
  if (!fb || !isFeedbackKind(fb.kind)) return { error: "Nicht gefunden", status: 404 };
  const update: { status?: string; statusAt?: Date; statusNote?: string | null; hiddenAt?: Date | null; openReplyAt?: null; feature?: string } = {};
  if (data.status !== undefined) {
    if (!isFeedbackStatus(fb.kind, data.status)) return { error: "Ungültiger Status" };
    update.status = String(data.status);
    update.statusAt = new Date();
    update.openReplyAt = null;
  }
  if (data.replySeen === true) update.openReplyAt = null;
  if (data.statusNote !== undefined) update.statusNote = String(data.statusNote ?? "").trim().slice(0, FEEDBACK_NOTE_MAX) || null;
  if (data.hidden !== undefined) update.hiddenAt = data.hidden ? new Date() : null;
  if (data.feature !== undefined) {
    if (!isFeedbackTarget(String(data.feature))) return { error: "Unbekannte Funktion" };
    update.feature = String(data.feature);
  }
  await prisma.featureFeedback.update({ where: { id }, data: update });

  if (update.status && statusChangeNotifies(fb.status, update.status)) {
    const note = update.statusNote !== undefined ? update.statusNote : fb.statusNote;
    const notice = statusNotice(id, fb.kind, { status: fb.status, note: fb.statusNote }, { status: update.status, note });
    await notifyFollowers(id, viewer.id, `${notice.title}: ${featureTitle(update.feature ?? fb.feature)}`, notice.text);
  }
  return { ok: true };
}

/** Eigene Meldung oder Antwort löschen (Team: jede Antwort) */
export async function deleteFeedback(viewer: { id: string; role: string }, id: number): Promise<Result> {
  const fb = await prisma.featureFeedback.findUnique({ where: { id }, select: { authorId: true } });
  if (!fb) return { error: "Nicht gefunden", status: 404 };
  if (fb.authorId !== viewer.id && !hasMinRole(viewer.role, "admin")) return { error: "Nicht erlaubt", status: 403 };
  await prisma.featureFeedback.delete({ where: { id } });
  return { ok: true };
}

export async function deleteFeedbackReply(viewer: { id: string; role: string }, replyId: string): Promise<Result> {
  const r = await prisma.featureFeedbackReply.findUnique({ where: { id: replyId }, select: { authorId: true, feedbackId: true } });
  if (!r) return { error: "Nicht gefunden", status: 404 };
  if (r.authorId !== viewer.id && !hasMinRole(viewer.role, "moderator")) return { error: "Nicht erlaubt", status: 403 };
  await prisma.featureFeedbackReply.delete({ where: { id: replyId } });
  // Steht danach keine Mitglieder-Antwort mehr am Ende, hat das Team hier nichts mehr zu tun
  const last = await prisma.featureFeedbackReply.findFirst({ where: { feedbackId: r.feedbackId }, orderBy: { createdAt: "desc" }, select: { isTeam: true } });
  if (!last || last.isTeam) await prisma.featureFeedback.updateMany({ where: { id: r.feedbackId }, data: { openReplyAt: null } });
  return { ok: true };
}

/** Wartet auf das Team: neue Probleme, Wünsche und Fragen — und alles mit neuer Antwort eines Mitglieds */
export const FEEDBACK_TODO_WHERE = {
  hiddenAt: null,
  OR: [{ status: "open", kind: { in: ["problem", "wish", "question"] } }, { openReplyAt: { not: null } }],
};

/** Team-Postfach: alles Offene (auch Erledigtes mit neuer Antwort); neue Antworten oben, sonst neueste zuerst */
export async function listFeedbackInbox(viewer: { id: string; role: string }, filter: "open" | "all" = "open"): Promise<FeedbackDTO[]> {
  const rows = await loadRows({
    where: filter === "open" ? { OR: [{ status: { in: ["open", "confirmed", "planned"] } }, { openReplyAt: { not: null } }] } : {},
    orderBy: [{ openReplyAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }], take: 300,
  });
  return rows.map((r) => toDTO(r, viewer));
}

export async function openFeedbackCount(): Promise<number> {
  return prisma.featureFeedback.count({ where: FEEDBACK_TODO_WHERE });
}

/**
 * Abgleich mit dem Änderungsprotokoll: Meldungen, die ein Eintrag unter `fixes` nennt, werden erledigt
 * (Problem → behoben, Wunsch → umgesetzt, Frage → beantwortet) und die Beteiligten benachrichtigt.
 * Läuft beim Aufruf von /funktionen; idempotent — schon erledigte Meldungen bleiben unberührt.
 */
let lastSync = 0;
export async function syncChangelogFixes(): Promise<void> {
  if (Date.now() - lastSync < 5 * 60_000) return;
  lastSync = Date.now();
  const mentions = new Map<number, string>();
  for (const e of CHANGELOG) for (const n of e.fixes ?? []) if (!mentions.has(n)) mentions.set(n, e.text);
  if (mentions.size === 0) return;
  const rows = await prisma.featureFeedback.findMany({
    where: { id: { in: [...mentions.keys()] }, status: { notIn: ["fixed", "done", "declined", "answered"] } },
    select: { id: true, kind: true, feature: true },
  });
  for (const r of rows) {
    if (!isFeedbackKind(r.kind)) continue;
    const status = resolvedStatusFor(r.kind);
    if (!status) continue;
    const { count } = await prisma.featureFeedback.updateMany({
      where: { id: r.id, status: { notIn: ["fixed", "done", "declined", "answered"] } },
      data: { status, statusAt: new Date() },
    });
    if (count === 1) {
      await notifyFollowers(r.id, null, `✅ ${feedbackStatusLabel(r.kind, status)}: ${featureTitle(r.feature)}`, mentions.get(r.id)!.slice(0, 180));
    }
  }
}
