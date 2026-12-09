// ============================================
// Teilen-Text für Einträge im Community-Board (client-sicher, kein Prisma)
// ============================================
// Statt nur den Link zu kopieren, geht ein kurzer Steckbrief mit: Art + Autor + Titel, ein Textauszug und
// die wichtigsten Zahlen (Bewertungen, Interessierte, Daumen). Am Handy über das System-Teilen (text + url
// getrennt, damit WhatsApp & Co. den Link nicht doppelt zeigen), am PC als ein Block in der Zwischenablage.
// Getestet in board-share-text.test.ts.

import { ideaCategoryLabel, ideaLifecycleMeta } from "./idea-lifecycle";
import { reportCategoryLabel } from "./report-categories";
import { plainExcerpt } from "./report-text";

export interface BoardShareEntry {
  kind: string;
  title?: string;
  description?: string;
  excerpt?: string;
  category?: string | null;
  game?: string | null;
  author: { username: string | null; name: string | null };
  // Idee
  lifecycle?: string;
  voteCount?: number;
  avgStars?: number;
  votingEndsAt?: string | Date | null;
  supporters?: number;
  // Beitrag / Anleitung
  upvotes?: number;
  event?: { title: string } | null;
  // Event-Vorschlag
  preferredTime?: string | null;
  proposalStatus?: string;
  interested?: number;
}

export interface BoardShareText {
  /** Überschrift fürs System-Teilen */
  title: string;
  /** Steckbrief ohne Link */
  text: string;
}

/** Auszug für den Teilen-Text — kürzer als im Feed, ohne Discord-Emoji-Tokens */
const EXCERPT_MAX = 160;
const DISCORD_EMOJI_RE = /<a?:\w+:\d+>/g;

function excerptOf(e: BoardShareEntry): string {
  const raw = e.excerpt ?? e.description ?? "";
  if (!raw.trim()) return "";
  return plainExcerpt(raw, EXCERPT_MAX).replace(DISCORD_EMOJI_RE, "").replace(/\s{2,}/g, " ").trim();
}

const dayFmt = new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "Europe/Berlin" });
const starFmt = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function heading(e: BoardShareEntry): string {
  const author = e.author.username ?? e.author.name ?? "einem Mitglied";
  const title = e.title?.trim();
  let label: string;
  let icon: string;
  if (e.kind === "idea") { icon = "💡"; label = ideaCategoryLabel(e.category) ?? "Idee"; }
  else if (e.kind === "proposal") { icon = "🎮"; label = "Event-Vorschlag"; }
  else if (e.kind === "guide") { icon = "📘"; label = "Anleitung"; }
  else { icon = "📝"; label = reportCategoryLabel(e.category) ?? "Beitrag"; }
  return title ? `${icon} ${label} von ${author}: „${title}“` : `${icon} ${label} von ${author}`;
}

function facts(e: BoardShareEntry, now: Date): string[] {
  const out: string[] = [];
  if (e.kind === "idea") {
    const parts: string[] = [];
    const votes = e.voteCount ?? 0;
    if (votes > 0) parts.push(`⭐ ${starFmt.format(e.avgStars ?? 0)} aus ${votes} ${votes === 1 ? "Bewertung" : "Bewertungen"}`);
    const ends = e.votingEndsAt ? new Date(e.votingEndsAt) : null;
    if (ends && ends.getTime() > now.getTime()) parts.push(`Bewertung läuft bis ${dayFmt.format(ends)}`);
    if (parts.length) out.push(parts.join(" · "));
    if ((e.supporters ?? 0) > 0) out.push(`🙋 ${e.supporters} Unterstützer`);
    if (e.lifecycle && e.lifecycle !== "OPEN") out.push(`Status: ${ideaLifecycleMeta(e.lifecycle).label}`);
  } else if (e.kind === "proposal") {
    const parts = [e.game ? `🕹️ ${e.game}` : null, e.preferredTime ? `🕒 ${e.preferredTime}` : null].filter(Boolean) as string[];
    if (parts.length) out.push(parts.join(" · "));
    const n = e.interested ?? 0;
    if (n > 0) out.push(`🙋 ${n} ${n === 1 ? "wäre" : "wären"} dabei — bist du auch dabei?`);
    else if (e.proposalStatus !== "SCHEDULED" && e.proposalStatus !== "CLOSED") out.push("🙋 Wer wäre dabei?");
    if (e.proposalStatus === "SCHEDULED") out.push("✅ Event ist schon geplant");
  } else {
    const parts: string[] = [];
    if (e.event?.title) parts.push(`🏆 ${e.event.title}`);
    if ((e.upvotes ?? 0) > 0) parts.push(`👍 ${e.upvotes}`);
    if (parts.length) out.push(parts.join(" · "));
  }
  return out;
}

/** Steckbrief zu einem Board-Eintrag (ohne Link) */
export function boardShareText(e: BoardShareEntry, now: Date = new Date()): BoardShareText {
  const lines = [heading(e)];
  const ex = excerptOf(e);
  if (ex) lines.push(ex);
  lines.push(...facts(e, now));
  return { title: e.title?.trim() || "OMA Community-Board", text: lines.join("\n") };
}

/** Steckbrief + Link als ein Block (Zwischenablage) */
export function boardShareClipboard(e: BoardShareEntry, url: string, now: Date = new Date()): string {
  return `${boardShareText(e, now).text}\n\n👉 ${url}`;
}
