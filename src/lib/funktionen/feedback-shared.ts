/**
 * Feedback auf /funktionen — Arten, Status, Grenzen und DTOs. Ohne Imports, auch für Client-Komponenten.
 */

export const FEEDBACK_KINDS = [
  { key: "problem", label: "Problem", verb: "Problem melden", vote: "Ich auch", hint: "Was ist passiert? Was hast du erwartet?" },
  { key: "wish", label: "Wunsch", verb: "Wunsch äußern", vote: "Will ich auch", hint: "Was wünschst du dir — und wofür?" },
  { key: "question", label: "Frage", verb: "Frage stellen", vote: null, hint: "Was möchtest du wissen?" },
  { key: "praise", label: "Lob", verb: "Lob dalassen", vote: null, hint: "Was gefällt dir?" },
] as const;

export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]["key"];

export function isFeedbackKind(v: unknown): v is FeedbackKind {
  return FEEDBACK_KINDS.some((k) => k.key === v);
}

export function feedbackKindDef(kind: FeedbackKind) {
  return FEEDBACK_KINDS.find((k) => k.key === kind)!;
}

/** Status je Art (erster = Ausgangsstatus) */
export const FEEDBACK_STATUSES: Record<FeedbackKind, readonly { key: string; label: string; closed?: boolean }[]> = {
  problem: [
    { key: "open", label: "Offen" },
    { key: "confirmed", label: "Bestätigt" },
    { key: "fixed", label: "Behoben", closed: true },
  ],
  wish: [
    { key: "open", label: "Offen" },
    { key: "planned", label: "Geplant" },
    { key: "done", label: "Umgesetzt", closed: true },
    { key: "declined", label: "Abgelehnt", closed: true },
  ],
  question: [
    { key: "open", label: "Offen" },
    { key: "answered", label: "Beantwortet", closed: true },
  ],
  praise: [{ key: "open", label: "Danke!" }],
};

export function isFeedbackStatus(kind: FeedbackKind, status: unknown): boolean {
  return FEEDBACK_STATUSES[kind].some((s) => s.key === status);
}

export function feedbackStatusLabel(kind: FeedbackKind, status: string): string {
  return FEEDBACK_STATUSES[kind].find((s) => s.key === status)?.label ?? status;
}

export function isFeedbackClosed(kind: FeedbackKind, status: string): boolean {
  return !!FEEDBACK_STATUSES[kind].find((s) => s.key === status)?.closed;
}

/** Bekommen die Beteiligten Bescheid? Bei jedem neuen Status — nur nicht, wenn etwas zurück auf „Offen“ geht. */
export function statusChangeNotifies(from: string, to: string): boolean {
  return to !== from && to !== "open";
}

const STATUS_ICON: Record<string, string> = { confirmed: "🔎", planned: "🗓️", declined: "🗒️" };

/**
 * Meldung zu einem neuen Status. Die Notiz ist der Text, wenn sie zu diesem Schritt gehört: gerade
 * geändert oder vor dem ersten Status gespeichert. Eine alte Notiz (z. B. von „Geplant“) wird nicht nochmal verschickt.
 */
export function statusNotice(
  id: number, kind: FeedbackKind,
  before: { status: string; note: string | null }, after: { status: string; note: string | null },
): { title: string; text: string } {
  const label = feedbackStatusLabel(kind, after.status);
  const noteIsFresh = !!after.note && (after.note !== before.note || before.status === "open");
  const fallback = after.status === "confirmed" ? `Das Team hat das Problem #${id} bestätigt und kümmert sich darum.`
    : after.status === "planned" ? `Das Team hat den Wunsch #${id} eingeplant.`
    : `Meldung #${id} ist jetzt „${label}“.`;
  return { title: `${STATUS_ICON[after.status] ?? "✅"} ${label}`, text: noteIsFresh ? after.note! : fallback };
}

/** Status, den eine Erwähnung im Änderungsprotokoll (fixes: [42]) setzt */
export function resolvedStatusFor(kind: FeedbackKind): string | null {
  return kind === "problem" ? "fixed" : kind === "wish" ? "done" : kind === "question" ? "answered" : null;
}

export const FEEDBACK_BODY_MAX = 2000;
export const FEEDBACK_REPLY_MAX = 1500;
export const FEEDBACK_NOTE_MAX = 500;
export const FEEDBACK_MAX_IMAGES = 4;
/** Neue Meldungen pro User und Tag (gegen Spam) */
export const FEEDBACK_DAILY_LIMIT = 10;

export interface FeedbackReplyDTO {
  id: string;
  body: string;
  isTeam: boolean;
  author: string;
  createdAt: string;
  mine: boolean;
}

export interface FeedbackDTO {
  id: number;
  feature: string;
  kind: FeedbackKind;
  body: string;
  imageUrls: string[];
  status: string;
  statusAt: string | null;
  statusNote: string | null;
  author: string;
  authorId: string;
  createdAt: string;
  votes: number;
  voted: boolean;
  mine: boolean;
  hidden: boolean;
  /** Nur fürs Team: ein Mitglied hat geantwortet und das Team noch nicht reagiert */
  newReply: boolean;
  replies: FeedbackReplyDTO[];
  /** Nur fürs Team: Seite/Gerät aus dem Feedback-Knopf */
  context: { path?: string; device?: string } | null;
}

/** Kurze Gerätebeschreibung aus dem User-Agent (für den Kontext, ohne Fingerprinting) */
export function deviceFromUserAgent(ua: string): string {
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows"
    : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Unbekannt";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox"
    : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const mobile = /Mobi|iPhone|Android/.test(ua) ? " (Handy)" : "";
  return `${browser} auf ${os}${mobile}`;
}

/** Ähnliche Meldungen finden: einfache Wortüberschneidung (ab 4 Buchstaben), ohne Datenbank-Volltext */
export function feedbackWords(text: string): Set<string> {
  return new Set(
    text.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9ß]+/).filter((w) => w.length >= 4),
  );
}

export function similarityScore(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return shared / Math.min(a.size, b.size);
}
