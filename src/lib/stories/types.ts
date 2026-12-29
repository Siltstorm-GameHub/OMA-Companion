/**
 * OMA Stories: Geschichten über die ganze Community für Außenstehende — Folien wie bei OMA Rewind
 * (components/news/NewsSlideCanvas.tsx), aber mit eigener Marke und nur mit Personen, die zugestimmt haben
 * (User.officialMediaConsentAt). Client-sicher, ohne Prisma. Texte: story-slides.ts, Daten: story-data.ts.
 */

import { isStoryImageUrl, isStoryLook, type StoryLook } from "./looks";

/** Ab diesem Jahr gibt es "Unser Jahr" */
export const FIRST_STORY_YEAR = 2026;

export type StoryId = { type: "wir" } | { type: "year"; year: number };

export function parseStorySlug(slug: string): StoryId | null {
  if (slug === "wir") return { type: "wir" };
  const m = /^jahr-(\d{4})$/.exec(slug);
  const year = m ? Number(m[1]) : 0;
  return year >= FIRST_STORY_YEAR && year < 2100 ? { type: "year", year } : null;
}

export function storyTitle(id: StoryId): string {
  return id.type === "wir" ? "Wer wir sind" : `Unser Jahr ${id.year}`;
}

/** Alle Stories, die es gerade gibt: Vorstellung, dann die Jahre (neuestes zuerst). */
export function storySlugs(currentYear: number): string[] {
  const years: string[] = [];
  for (let y = currentYear; y >= FIRST_STORY_YEAR; y--) years.push(`jahr-${y}`);
  return ["wir", ...years];
}

/** Anpassungen einer Folie durch Admins — leer = Text aus der Vorlage */
export interface SlideEdit {
  title?: string;
  text?: string;
  hidden?: boolean;
  /** Korrigierte Zahlen, Schlüssel = Beschriftung der Kachel */
  stats?: Record<string, number>;
  /** Ausgewählte Mitglieder (nur bei Folien mit pickPeople) */
  people?: string[];
  /** Eigener Look dieser Folie (Standard: Look der Story) */
  look?: StoryLook;
  /** Hochgeladenes Bild (nur bei Folien, für die canHaveImage gilt) */
  image?: string;
}
export type StoryEdits = Record<string, SlideEdit>;

/** Eintrag in StoryEdits für die ganze Story (Look) — kein Folien-Schlüssel */
export const STORY_WIDE = "story";

/** Alle hochgeladenen Bilder einer Story (zum Aufräumen beim Speichern) */
export function storyImages(edits: StoryEdits): string[] {
  return Object.values(edits).map(e => e.image).filter((x): x is string => !!x);
}

export const STORY_TITLE_MAX = 80;
export const STORY_TEXT_MAX = 170;
export const STORY_PEOPLE_MAX = 4;

const cleanLine = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Prüft und kürzt Eingaben; Unbekanntes und Leeres fällt weg. */
export function sanitizeEdits(raw: unknown): StoryEdits {
  const out: StoryEdits = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>).slice(0, 30)) {
    if (!/^[a-z][a-z0-9-]{0,30}$/.test(key) || !value || typeof value !== "object") continue;
    const v = value as Record<string, unknown>;
    const edit: SlideEdit = {};
    const title = cleanLine(v.title, STORY_TITLE_MAX);
    const text = cleanLine(v.text, STORY_TEXT_MAX);
    if (title) edit.title = title;
    if (text) edit.text = text;
    if (v.hidden === true) edit.hidden = true;
    if (isStoryLook(v.look)) edit.look = v.look;
    if (isStoryImageUrl(v.image)) edit.image = v.image;
    if (v.stats && typeof v.stats === "object" && !Array.isArray(v.stats)) {
      const stats = Object.entries(v.stats as Record<string, unknown>)
        .filter((e): e is [string, number] => e[0].length <= 60 && typeof e[1] === "number" && Number.isFinite(e[1]) && e[1] >= 0 && e[1] < 1e8)
        .slice(0, 6).map(([k, n]) => [k, Math.round(n)] as const);
      if (stats.length > 0) edit.stats = Object.fromEntries(stats);
    }
    if (Array.isArray(v.people)) {
      const people = [...new Set(v.people.filter((x): x is string => typeof x === "string" && /^[\w-]{5,64}$/.test(x)))].slice(0, STORY_PEOPLE_MAX);
      if (people.length > 0) edit.people = people;
    }
    if (Object.keys(edit).length > 0) out[key] = edit;
  }
  return out;
}

export function parseEdits(json: string | null | undefined): StoryEdits {
  if (!json) return {};
  try { return sanitizeEdits(JSON.parse(json)); } catch { return {}; }
}
