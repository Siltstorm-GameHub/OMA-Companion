/**
 * Community-News „OMA Rewind“ (Monat, öffentlich) und „Dein Replay“ (Woche, persönlich) — gemeinsame Typen für Server (Daten, Bildroute) und Client (Story, Overlay, Video-Export).
 * Kein Server-Code hier.
 *
 * Eine Folie ist formatunabhängig: Dieselben Daten werden im Hochformat (Story, Reel) und im
 * Querformat (Stream-Overlay, YouTube) gesetzt, siehe components/news/NewsSlideCanvas.tsx.
 */

import type { DrawnLook } from "@/lib/stories/looks";

export type NewsSlideKind =
  | "cover" | "numbers" | "winners" | "trophy" | "ranking" | "clip" | "record" | "spotlight"
  | "report" | "poll" | "game" | "outlook" | "personal" | "outro"
  | "app" | "milestone" | "todo";

/** Marke einer Folie: Monatsausgabe "OMA Rewind", persönliche Wochen-Story "Dein Replay" oder OMA Stories (Community nach außen). */
export type NewsSeries = "rewind" | "replay" | "community";

/** Markenauftritt (Produktfarbe wie OMA_PRODUCTS in components/OmaWordmark.tsx). */
export const NEWS_BRAND = {
  rewind: { name: "OMA Rewind", short: "REWIND", color: "#fb923c", signOff: "Bis zum nächsten Rewind – am 1. um 18 Uhr." },
  replay: { name: "Dein Replay", short: "REPLAY", color: "#fb923c", signOff: "Dein nächstes Replay kommt am Montag." },
  community: { name: "Old Masters Allies", short: "ALLIES", color: "#2dd4bf", signOff: "Wir sehen uns im Discord." },
} as const;

export interface NewsPerson {
  id: string;
  name: string;
  image: string | null;
  /** Hat Bildkarten/öffentliche News abgeschaltet (User.shareCardHidden) — öffentlich als "Mitglied". */
  hidden?: boolean;
  /** Kleine Zeile unter dem Namen, z. B. "+42 Rang-Punkte". */
  note?: string;
  /** Profildesign aus dem Kosmetik-Shop (Rahmen, Aura, Namensfarbe, Titel) — fehlt bei anonymisierten Personen. */
  look?: NewsLook;
  /** Platz in einer Rangliste (Standard: Reihenfolge) */
  place?: number;
  /** Hervorheben (z. B. "Du" in der Rangliste) */
  me?: boolean;
}

/** Ausgerüstete Kosmetik-IDs einer Person (lib/cosmetics/catalog.ts). */
export interface NewsLook {
  frame?: string;
  aura?: string;
  nameColor?: string;
  title?: string;
}

export interface NewsStat {
  value: number;
  label: string;
  /** Veränderung zum Vorzeitraum (null = kein Vergleich). */
  delta?: number | null;
}

export interface NewsItem {
  title: string;
  subtitle?: string;
  image?: string | null;
  badge?: string;
  href?: string;
  people?: NewsPerson[];
}

export interface NewsSlide {
  /** Stabiler Schlüssel (Ausblenden durch Admins, Bildroute), z. B. "winners", "game-free". */
  key: string;
  kind: NewsSlideKind;
  /** Kleine Zeile oben, z. B. "TURNIER-SIEGER". */
  kicker: string;
  /** Große Schlagzeile. */
  title: string;
  /** Ein bis zwei Sätze darunter. */
  text?: string;
  accent: string;
  /** Hintergrund- bzw. Titelbild (Spiel-Cover, Clip-Vorschau). */
  image?: string | null;
  /** Große Zahl (wird in der Story hochgezählt). */
  value?: number;
  stats?: NewsStat[];
  people?: NewsPerson[];
  /** Gesichter-Leiste unter der Überschrift (z. B. die Aktiven des Monats) — zählt nicht als "kommt vor" */
  faces?: NewsPerson[];
  items?: NewsItem[];
  cta?: { label: string; href: string };
  /** Nachrichtenwert: bestimmt Reihenfolge und ob die Folie bei Platzmangel rausfällt. */
  score: number;
  /** Nur für Mitglieder (persönliche Folien) — fehlt in der öffentlichen Fassung. */
  memberOnly?: boolean;
  /** OMA Stories: eigener Look (lib/stories/looks.ts) — fehlt beim klassischen Design */
  look?: DrawnLook;
  /** OMA Stories: `image` wurde für diese Folie hochgeladen und gehört groß ins Bild */
  ownImage?: boolean;
  /** Marke in der Kopfzeile (Standard: rewind) */
  series?: NewsSeries;
}

export type GameNewsKind = "free" | "update" | "subscription" | "upcoming" | "trend" | "sale";

/** Eine Games-Meldung, eingefroren beim Erscheinen der Ausgabe (NewsIssue.gamesJson). */
export interface GameNewsItem {
  kind: GameNewsKind;
  /** Spielname */
  name: string;
  /** Schlagzeile (bei Updates: Titel der Steam-Meldung) */
  title: string;
  subtitle?: string;
  image: string | null;
  url: string | null;
  /** Quelle für die Angabe auf der Folie, z. B. "Steam", "Epic Games Store" */
  source: string;
  /** Spielt die Community das Spiel (Events der letzten 90 Tage)? */
  community: boolean;
  /** Wie viele Mitglieder es in GameSwipe als "Am Start" oder "Würde ich holen" markiert haben */
  interest?: number;
  /** Gratis-Spiele: Ende der Aktion (ISO) — abgelaufene werden beim Anzeigen ausgeblendet */
  freeUntil?: string | null;
}

/** Ausgabe für Seiten und Overlay: Folien + Kopfdaten. */
export interface NewsIssueData {
  slug: string;
  year: number;
  month: number;
  label: string;
  /** Fortlaufende Nummer: "Rewind #3" */
  number: number;
  publishedAt: string;
  slides: NewsSlide[];
}

export type NewsFormat = "portrait" | "landscape" | "post";

export const NEWS_FORMATS: Record<NewsFormat, { width: number; height: number; label: string }> = {
  portrait:  { width: 1080, height: 1920, label: "Hochformat 9:16 (Reel, Story)" },
  landscape: { width: 1920, height: 1080, label: "Querformat 16:9 (Stream, YouTube)" },
  post:      { width: 1080, height: 1350, label: "Beitrag 4:5 (Instagram-Karussell)" },
};

export const NEWS_MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

/** Belohnung fürs Ansehen der Monatsausgabe bis zum Ende (einmal je Ausgabe). */
export const NEWS_WATCH_COINS = 10;

/** "2026-11" ↔ { year, month } */
export function newsSlug(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function parseNewsSlug(slug: string): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(slug);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  return month >= 1 && month <= 12 && year >= 2020 ? { year, month } : null;
}

export function newsLabel(year: number, month: number): string {
  return `${NEWS_MONTHS[month - 1]} ${year}`;
}
