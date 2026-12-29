/**
 * Teilbare Bildkarten — gemeinsame Definitionen für Server (Bildroute) und Client (Teilen-Knopf).
 * Kein Server-Code hier: wird vom Teilen-Knopf im Browser importiert.
 *
 * Ablauf: Der Knopf lädt das Bild von /api/share/<kind>/<id>?format=story|post|short und reicht es per
 * Web Share API als Datei weiter (Handy → Instagram, WhatsApp, Discord …), am PC als Download.
 * Auf jeder Karte steht ein QR-Code + Kurzlink zur passenden Seite (mit ?ref=share zum Messen).
 */

export const SHARE_KINDS = ["event", "result", "wanderpokal", "series", "year", "week", "profile", "rewind", "replay"] as const;
export type ShareKind = (typeof SHARE_KINDS)[number];

export function isShareKind(v: string): v is ShareKind {
  return (SHARE_KINDS as readonly string[]).includes(v);
}

export type ShareFormat = "story" | "post" | "short";

/**
 * Story 9:16, Beitrag 4:5. safeTop/safeBottom: Bereiche, die Instagram in Storys mit eigenen
 * Bedienelementen (Profilzeile, Antwortfeld) überdeckt — dort steht nichts Wichtiges.
 * Short ist 9:16 für TikTok, YouTube Shorts und Reels: Rechts liegen Knöpfe, unten Name und Beschreibung.
 * Darin sitzt das Layout des Beitrags, leicht verkleinert (siehe cardLayout).
 */
export const SHARE_FORMATS: Record<ShareFormat, { width: number; height: number; safeTop: number; safeBottom: number }> = {
  story: { width: 1080, height: 1920, safeTop: 250, safeBottom: 250 },
  post:  { width: 1080, height: 1350, safeTop: 72,  safeBottom: 64 },
  short: { width: 1080, height: 1920, safeTop: 270, safeBottom: 420 },
};

/** Wo Kopf, Inhalt und Fuß auf dem Bild liegen: in welchem Layout, wie groß und wie weit verschoben. */
export interface CardLayout { format: "story" | "post"; scale: number; x: number; y: number }
export function cardLayout(format: ShareFormat): CardLayout {
  if (format !== "short") return { format, scale: 1, x: 0, y: 0 };
  // Inhalt (im Layout 80 bis 1000) auf 60 bis 940: rechts bleiben 140 Pixel für die Knöpfe
  const scale = 880 / 920;
  return { format: "post", scale, x: 60 - 80 * scale, y: SHARE_FORMATS.short.safeTop - SHARE_FORMATS.post.safeTop * scale };
}

export function parseShareFormat(v: string | null): ShareFormat {
  return v === "post" || v === "short" ? v : "story";
}

/** Ein Bild zur Auswahl im Teilen-Dialog (Antwort von /api/share/<kind>/<id>/pages) */
export interface SharePage {
  label:  string;
  params: Record<string, string>;
  /** Gehört nach dem Abschluss zu den wichtigen Folien (siehe share-picks.ts) */
  on:     boolean;
  /** Zahlen der Kacheln in Reihenfolge, zum Hochzählen im Reel */
  values?: string[];
}
export interface SharePagesResponse {
  pages: SharePage[];
  /** „Mein Reel“: eigene Folien und ob es den eigenen Weg als Animation gibt; null = nicht mitgespielt */
  mine:  { pages: SharePage[]; race: boolean; caption: string } | null;
  /** Fertiger Beitragstext ohne Link und Hashtags */
  caption: string;
  tags:  string;
  /** Animierter Verlauf fürs Reel verfügbar; ersetzt dort die Folie p=verlauf */
  race:  boolean;
}

/** copy = Link kopiert, text = Beitragstext kopiert */
export const SHARE_ACTIONS = ["share", "download", "copy", "text", "visit"] as const;
export type ShareAction = (typeof SHARE_ACTIONS)[number];

/** Was geteilt wurde: Bilder, Reel oder "Mein Reel" (Dialoge mit Folienauswahl) */
export const SHARE_VARIANTS = ["bilder", "reel", "mein"] as const;
export type ShareVariant = (typeof SHARE_VARIANTS)[number];

/** Wohin geteilt wird (Format, Text und Hinweise: share-targets.ts) */
export const SHARE_TARGETS = ["instagram", "tiktok", "shorts", "whatsapp", "discord"] as const;
export type ShareTarget = (typeof SHARE_TARGETS)[number];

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
