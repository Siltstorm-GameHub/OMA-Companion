/**
 * Teilbare Bildkarten — gemeinsame Definitionen für Server (Bildroute) und Client (Teilen-Knopf).
 * Kein Server-Code hier: wird vom Teilen-Knopf im Browser importiert.
 *
 * Ablauf: Der Knopf lädt das Bild von /api/share/<kind>/<id>?format=story|post und reicht es per
 * Web Share API als Datei weiter (Handy → Instagram, WhatsApp, Discord …), am PC als Download.
 * Auf jeder Karte steht ein QR-Code + Kurzlink zur passenden Seite (mit ?ref=share zum Messen).
 */

export const SHARE_KINDS = ["event", "result", "wanderpokal", "series", "year", "week", "profile", "rewind", "replay"] as const;
export type ShareKind = (typeof SHARE_KINDS)[number];

export function isShareKind(v: string): v is ShareKind {
  return (SHARE_KINDS as readonly string[]).includes(v);
}

export type ShareFormat = "story" | "post";

/**
 * Story 9:16, Beitrag 4:5. safeTop/safeBottom: Bereiche, die Instagram in Storys mit eigenen
 * Bedienelementen (Profilzeile, Antwortfeld) überdeckt — dort steht nichts Wichtiges.
 */
export const SHARE_FORMATS: Record<ShareFormat, { width: number; height: number; safeTop: number; safeBottom: number; label: string }> = {
  story: { width: 1080, height: 1920, safeTop: 250, safeBottom: 250, label: "Story" },
  post:  { width: 1080, height: 1350, safeTop: 72,  safeBottom: 64,  label: "Beitrag" },
};

/** Ein Bild zur Auswahl im Teilen-Dialog (Antwort von /api/share/<kind>/<id>/pages) */
export interface SharePage {
  label:  string;
  params: Record<string, string>;
  /** Beim Öffnen schon ausgewählt */
  on:     boolean;
}
export interface SharePagesResponse {
  pages: SharePage[];
  /** Animierter Verlauf fürs Reel verfügbar (nur Reihen); ersetzt dort die Folie p=verlauf */
  race:  boolean;
}

export const SHARE_ACTIONS = ["share", "download", "copy", "visit"] as const;
export type ShareAction = (typeof SHARE_ACTIONS)[number];

/** Seite, auf die QR-Code und Kurzlink einer Karte führen (ohne Basis-URL). */
export function shareTargetPath(kind: ShareKind, id: string): string {
  switch (kind) {
    case "event":
    case "result":      return `/tournament/${id}`;
    case "series":      return `/events/series/${id}`;
    case "wanderpokal": return "/leaderboard#pokalvitrine";
    case "year":        return "/dashboard";
    case "week":        return "/events";
    case "profile":     return `/profile/${id}`;
    case "rewind":      return `/rewind/${id}/story`;
    case "replay":      return "/rewind"; // persönlich — Fremde landen bei der öffentlichen Monatsausgabe
  }
}

/** Link mit Herkunftsmarke: ?ref=share&k=<kind> — ShareVisitTracker zählt den Besuch. */
export function withShareRef(path: string, kind: ShareKind): string {
  const [base, hash] = path.split("#");
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}ref=share&k=${kind}${hash ? `#${hash}` : ""}`;
}

export function shareImageUrl(kind: ShareKind, id: string, format: ShareFormat, params: Record<string, string> = {}): string {
  const q = new URLSearchParams({ format, ...params });
  return `/api/share/${kind}/${encodeURIComponent(id)}?${q.toString()}`;
}
