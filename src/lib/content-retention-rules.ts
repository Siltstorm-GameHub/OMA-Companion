// Löschfristen für Community-Inhalte (Aufräum-Job /api/cron/content-cleanup, Umsetzung in
// lib/content-retention.ts). Reine Regeln ohne Datenbank, damit sie testbar bleiben.
//
//  - Board-Beiträge (Berichte, Bilder, Clips) samt Kommentaren: BOARD_RETENTION_DAYS nach Veröffentlichung
//  - Event-Kommentare: EVENT_COMMENT_RETENTION_DAYS nach Abschluss des Events
//  - eigene Event-/Reihen-Titelbilder und Event-Clips: EVENT_MEDIA_RETENTION_DAYS nach Event-Ende —
//    nicht, solange die Reihe noch aktiv ist (Titelbilder) bzw. der Clip Clip des Monats/Jahres wurde
//
// Nie angefasst: Dateien unter hub-downloads/ (Downloads löscht nur der Admin selbst).

export const BOARD_RETENTION_DAYS = 60;
export const EVENT_COMMENT_RETENTION_DAYS = 7;
export const EVENT_MEDIA_RETENTION_DAYS = 60;

const DAY = 24 * 60 * 60 * 1000;

/** Blob-Ordner, die der Aufräum-Job unter keinen Umständen löscht. */
const PROTECTED_BLOB_PREFIXES = ["hub-downloads/"];

export interface EventTimes {
  status: string;
  startAt: Date;
  endAt: Date | null;
  completedAt: Date | null;
}

/** Spätester bekannter Zeitpunkt, an dem das Event vorbei war (Abschluss oder geplantes Ende). */
export function eventOverAt(ev: EventTimes): Date {
  const end = (ev.endAt ?? ev.startAt).getTime();
  return new Date(Math.max(end, ev.completedAt?.getTime() ?? 0));
}

/**
 * Event-Kommentare: 7 Tage nach dem Abschluss. Abgesagte Events zählen ab ihrem Termin als
 * abgeschlossen. Nie abgeschlossene Events räumen wir spätestens nach der Medien-Frist auf,
 * sonst blieben deren Kommentare für immer liegen.
 */
export function isEventCommentExpired(ev: EventTimes, now: number): boolean {
  if (ev.completedAt) return now - ev.completedAt.getTime() > EVENT_COMMENT_RETENTION_DAYS * DAY;
  if (ev.status === "cancelled") return now - eventOverAt(ev).getTime() > EVENT_COMMENT_RETENTION_DAYS * DAY;
  return now - eventOverAt(ev).getTime() > EVENT_MEDIA_RETENTION_DAYS * DAY;
}

/** Titelbild/Clip eines Events: 60 Tage nach Event-Ende, nie solange die Reihe des Events noch aktiv ist. */
export function isEventMediaExpired(ev: EventTimes, seriesActive: boolean, now: number): boolean {
  if (seriesActive) return false;
  return now - eventOverAt(ev).getTime() > EVENT_MEDIA_RETENTION_DAYS * DAY;
}

/** Reihen-Titelbild: 60 Tage nach dem Archivieren der Reihe. */
export function isSeriesCoverExpired(series: { status: string; archivedAt: Date | null }, now: number): boolean {
  return series.status !== "active" && !!series.archivedAt && now - series.archivedAt.getTime() > EVENT_MEDIA_RETENTION_DAYS * DAY;
}

/** Datei in unserem Vercel-Blob-Store (optional nur in einem Ordner) — und nicht in einem geschützten Ordner. */
export function isDeletableBlobUrl(url: string | null | undefined, prefix?: string): url is string {
  if (!url) return false;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || !u.hostname.endsWith(".blob.vercel-storage.com")) return false;
    const path = u.pathname.replace(/^\//, "");
    if (PROTECTED_BLOB_PREFIXES.some((p) => path.startsWith(p))) return false;
    return !prefix || path.startsWith(prefix);
  } catch {
    return false;
  }
}
