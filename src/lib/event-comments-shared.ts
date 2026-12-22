// Event-Absprachen — reine Regeln und Typen (client- und serverseitig nutzbar).
// Server-Logik (DB, Rechte, Benachrichtigungen, Discord): src/lib/event-comments.ts

const MENTION_RE = /\[@([^\]\n]{1,60})\]\(user:([A-Za-z0-9_-]{10,40})\)/g;

/** Sichtbare Länge (Erwähnungen zählen als "@Name", nicht als ganzes Token). */
export const COMMENT_MAX_LENGTH = 500;

/** Feste Reaktionen — erspart "ok"-Antworten. */
export const REACTION_EMOJIS = ["👍", "✅", "😂", "❤️", "🔥"] as const;
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];

export const LATE_OPTIONS = [5, 15, 30] as const;

export type CommentStatus = "late" | "absent" | "ready";
export const COMMENT_STATUSES: CommentStatus[] = ["late", "absent", "ready"];

/** Mindestabstand zwischen zwei Nachrichten desselben Users im selben Event. */
export const COMMENT_RATE_LIMIT_MS = 5_000;
/** Höchstens eine gebündelte Benachrichtigung pro User und Event in diesem Zeitraum. */
export const NOTIFY_BUNDLE_MS = 30 * 60_000;
/** So lange nach Eventende darf noch geschrieben werden, danach nur noch lesen. */
export const COMMENT_LOCK_AFTER_END_MS = 48 * 60 * 60_000;

export const POLL_QUESTION_MAX = 200;
export const POLL_OPTION_MAX = 80;
export const POLL_OPTIONS_MIN = 2;
export const POLL_OPTIONS_MAX = 6;

export type CommentPollDTO = {
  question: string;
  multiple: boolean;
  endsAt: string | null;
  closed: boolean;
  /** Personen, die abgestimmt haben (bei Mehrfachauswahl weniger als Stimmen) */
  voterCount: number;
  options: { id: string; label: string; mine: boolean; voters: string[] }[];
  canVote: boolean;
  canClose: boolean;
};

export type PollInput = { question: string; options: string[]; multiple: boolean; endsAt: Date | null };

/** Prüft und bereinigt eine neue Umfrage; leere Antwortfelder werden ignoriert. */
export function parsePollInput(raw: unknown, now: Date = new Date()): { poll: PollInput } | { error: string } {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const clean = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
  const question = clean(r.question);
  if (!question) return { error: "Die Frage fehlt" };
  if (question.length > POLL_QUESTION_MAX) return { error: `Die Frage darf höchstens ${POLL_QUESTION_MAX} Zeichen haben` };
  const options = (Array.isArray(r.options) ? r.options : []).map(clean).filter(Boolean);
  if (options.length < POLL_OPTIONS_MIN) return { error: `Mindestens ${POLL_OPTIONS_MIN} Antworten` };
  if (options.length > POLL_OPTIONS_MAX) return { error: `Höchstens ${POLL_OPTIONS_MAX} Antworten` };
  if (options.some(o => o.length > POLL_OPTION_MAX)) return { error: `Antworten dürfen höchstens ${POLL_OPTION_MAX} Zeichen haben` };
  if (new Set(options.map(o => o.toLowerCase())).size !== options.length) return { error: "Jede Antwort darf nur einmal vorkommen" };
  let endsAt: Date | null = null;
  if (r.endsAt != null && r.endsAt !== "") {
    endsAt = new Date(typeof r.endsAt === "string" ? r.endsAt : NaN);
    if (Number.isNaN(endsAt.getTime())) return { error: "Ungültiges Ende" };
    if (endsAt <= now) return { error: "Das Ende muss in der Zukunft liegen" };
  }
  return { poll: { question, options, multiple: r.multiple === true, endsAt } };
}

export function isPollClosed(poll: { closedAt: Date | null; endsAt: Date | null }, now: Date = new Date()): boolean {
  return !!poll.closedAt || (!!poll.endsAt && poll.endsAt <= now);
}

/** Auswahl nach dem Antippen einer Antwort: nochmal antippen nimmt die Stimme zurück. */
export function togglePollChoice(selected: string[], optionId: string, multiple: boolean): string[] {
  if (selected.includes(optionId)) return selected.filter(id => id !== optionId);
  return multiple ? [...selected, optionId] : [optionId];
}

export type CommentReactionDTO = { emoji: string; count: number; mine: boolean; users: string[] };

export type EventCommentDTO = {
  id: string;
  user: { id: string; name: string; image: string | null };
  content: string;
  kind: "text" | "status" | "poll";
  poll: CommentPollDTO | null;
  status: CommentStatus | null;
  lateMin: number | null;
  pinned: boolean;
  /** Angepinnt und nach Discord gespiegelt */
  mirrored: boolean;
  edited: boolean;
  createdAt: string;
  reactions: CommentReactionDTO[];
  canEdit: boolean;
  canDelete: boolean;
};

export type EventCommentsResponse = {
  comments: EventCommentDTO[];
  locked: boolean;
  canWrite: boolean;
  canPin: boolean;
  /** Darf Umfragen starten (nur Event-Verwalter) */
  canStartPoll: boolean;
  /** Darf Status-Meldungen abgeben (nur Angemeldete: Spieler oder Zuschauer) */
  canSetStatus: boolean;
  myStatus: { status: CommentStatus; lateMin: number | null } | null;
  /** Events mit Check-in: ab wann „Bin bereit“ geht (ISO, 30 Min. vor Start). null = keine Sperre. */
  readyOpensAt: string | null;
  /** Nur für Event-Verwalter, bis zum Ende der Spielphase: Rückmeldungen der angemeldeten Spieler */
  summary: AttendanceSummary | null;
};

export type AttendanceSummary = {
  ready: string[];
  late: { name: string; lateMin: number | null }[];
  absent: string[];
  none: string[];
};

/**
 * Rückmeldungen der Spieler: der letzte Status zählt; ohne Status gilt ein Check-in als "bereit".
 * Namen alphabetisch, damit die Liste ruhig bleibt.
 */
export function buildAttendanceSummary(
  players: { name: string; checkedIn: boolean; status: { status: CommentStatus; lateMin: number | null } | null }[],
): AttendanceSummary {
  const out: AttendanceSummary = { ready: [], late: [], absent: [], none: [] };
  const sorted = [...players].sort((a, b) => a.name.localeCompare(b.name, "de"));
  for (const p of sorted) {
    const st = p.status?.status ?? (p.checkedIn ? "ready" : null);
    if (st === "ready") out.ready.push(p.name);
    else if (st === "late") out.late.push({ name: p.name, lateMin: p.status?.lateMin ?? null });
    else if (st === "absent") out.absent.push(p.name);
    else out.none.push(p.name);
  }
  return out;
}

/** Eintrag im Schnellzugriff (Panel): Absprachen eines "meiner" Events. */
export type EventThreadDTO = {
  eventId: string;
  title: string;
  seriesName: string | null;
  startAt: string;
  /** voting = Event-Status "umfrage" (Spielphase vorbei, Abstimmung läuft) */
  phase: "upcoming" | "live" | "voting" | "finished";
  total: number;
  unread: number;
  last: { author: string; text: string; createdAt: string } | null;
  pinned: string | null;
  registered: boolean;
  isPlayer: boolean;
  myStatus: { status: CommentStatus; lateMin: number | null } | null;
  /** Events mit Check-in: ab wann „Bin bereit“ geht (ISO, 30 Min. vor Start). null = keine Sperre. */
  readyOpensAt: string | null;
};

/** Ist „Bin bereit“ noch gesperrt (Check-in-Fenster noch nicht offen)? */
export function readyLocked(readyOpensAt: string | null, now: Date = new Date()): boolean {
  return !!readyOpensAt && now < new Date(readyOpensAt);
}

/**
 * Status-Meldungen ("komme später", "kann nicht", "bin bereit") gibt es nur vor und während der
 * Spielphase — in der Abstimmung und danach ergeben sie keinen Sinn mehr.
 */
export function statusMessagesAllowed(eventStatus: string): boolean {
  return eventStatus !== "umfrage" && eventStatus !== "finished";
}

/** Phase eines Events für die Absprachen-Übersicht. */
export function threadPhase(ev: { status: string; startAt: Date }, now: Date = new Date()): EventThreadDTO["phase"] {
  if (ev.status === "finished") return "finished";
  if (ev.status === "umfrage") return "voting";
  if (ev.status === "active" || ev.startAt <= now) return "live";
  return "upcoming";
}

/** Ziel-URL der Absprachen (auch Benachrichtigungs-Link — darüber werden sie als gelesen erkannt). */
export function eventCommentsUrl(eventId: string): string {
  return `/tournament/${eventId}#absprachen`;
}

/** Event-ID aus einem Absprachen-Link (Benachrichtigung) — null, wenn es keiner ist. */
export function eventIdFromCommentsUrl(url: string | null | undefined): string | null {
  const m = url?.match(/^\/tournament\/([^/#?]+)#absprachen$/);
  return m ? m[1] : null;
}

/** Text mit Erwähnungen als "@Name" — für Längenprüfung, Benachrichtigungen und Discord. */
export function plainCommentText(content: string): string {
  return content.replace(MENTION_RE, (_, name: string) => `@${name}`);
}

export type CommentSegment =
  | { type: "text"; text: string }
  | { type: "mention"; name: string; userId: string }
  | { type: "link"; href: string };

const LINK_RE = /https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"]/g;

/** Zerlegt einen Kommentar in Text, Erwähnungen und Links (für die Anzeige, ohne Markdown/HTML). */
export function parseCommentSegments(content: string): CommentSegment[] {
  const out: CommentSegment[] = [];
  const pushText = (text: string) => {
    let last = 0;
    for (const m of text.matchAll(LINK_RE)) {
      if (m.index! > last) out.push({ type: "text", text: text.slice(last, m.index) });
      out.push({ type: "link", href: m[0] });
      last = m.index! + m[0].length;
    }
    if (last < text.length) out.push({ type: "text", text: text.slice(last) });
  };
  let last = 0;
  for (const m of content.matchAll(MENTION_RE)) {
    if (m.index! > last) pushText(content.slice(last, m.index));
    out.push({ type: "mention", name: m[1], userId: m[2] });
    last = m.index! + m[0].length;
  }
  if (last < content.length) pushText(content.slice(last));
  return out;
}

/** Bereinigt Eingaben: Zeilenumbrüche normalisieren, max. 2 Leerzeilen, trimmen. */
export function normalizeCommentInput(raw: string): string {
  return raw.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function sanitizeLateMin(value: unknown): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n <= 0) return 15;
  return Math.min(n, 240);
}

/** Text der automatisch erzeugten Status-Nachricht. */
export function statusMessage(status: CommentStatus, lateMin?: number | null): string {
  switch (status) {
    case "late":   return `⏰ Komme etwa ${lateMin ?? 15} Minuten später`;
    case "absent": return "❌ Kann doch nicht dabei sein";
    case "ready":  return "✅ Bin bereit";
  }
}

/** Kurzlabel für die Teilnehmerliste. */
export function statusBadge(status: CommentStatus, lateMin?: number | null): { label: string; className: string } {
  switch (status) {
    case "late":   return { label: `⏰ +${lateMin ?? 15} min`, className: "text-amber-300 bg-amber-500/10" };
    case "absent": return { label: "❌ kommt nicht", className: "text-rose-300 bg-rose-500/10" };
    case "ready":  return { label: "✓ bereit", className: "text-emerald-300 bg-emerald-500/10" };
  }
}

/** Ab wann ist der Verlauf schreibgeschützt? null = (noch) offen. */
export function commentLockAt(ev: { status: string; endedAt: Date }): Date | null {
  if (ev.status !== "finished") return null;
  return new Date(ev.endedAt.getTime() + COMMENT_LOCK_AFTER_END_MS);
}

/** Wer in diesem Zeitraum gelesen hat, hat die Absprachen gerade offen — kein Push nötig. */
export const ACTIVE_READER_MS = 2 * 60_000;

/**
 * Soll ein Empfänger jetzt eine gebündelte Benachrichtigung bekommen?
 * Nein, wenn er die Absprachen gerade offen hat oder in den letzten 30 min schon eine bekam.
 */
export function shouldNotifyBundled(
  read: { lastReadAt: Date | null; lastNotifiedAt: Date | null } | null,
  now: Date = new Date(),
): boolean {
  if (read?.lastReadAt && now.getTime() - read.lastReadAt.getTime() < ACTIVE_READER_MS) return false;
  if (!read?.lastNotifiedAt) return true;
  return now.getTime() - read.lastNotifiedAt.getTime() >= NOTIFY_BUNDLE_MS;
}
