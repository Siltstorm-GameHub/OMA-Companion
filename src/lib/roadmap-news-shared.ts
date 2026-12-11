/**
 * Neuigkeiten auf der Roadmap — gemeinsame Konstanten/Typen für Server und Client (ohne prisma-Import).
 * Kleine Meldungen des Teams: Bugfix, Update oder Info. Ein, zwei Sätze (summary), optional Details
 * (Markdown) und Screenshots, optional einem Roadmap-Punkt zugeordnet.
 */

export const ROADMAP_NEWS_KINDS = [
  { id: "fix", label: "Bugfix", plural: "Bugfixes" },
  { id: "update", label: "Update", plural: "Updates" },
  { id: "info", label: "Info", plural: "Infos" },
] as const;

export type RoadmapNewsKind = (typeof ROADMAP_NEWS_KINDS)[number]["id"];

export function isRoadmapNewsKind(v: unknown): v is RoadmapNewsKind {
  return ROADMAP_NEWS_KINDS.some((k) => k.id === v);
}

export function roadmapNewsKindLabel(kind: string): string {
  return ROADMAP_NEWS_KINDS.find((k) => k.id === kind)?.label ?? "Info";
}

export const ROADMAP_NEWS_SUMMARY_MAX = 400;
export const ROADMAP_NEWS_BODY_MAX = 6000;
export const ROADMAP_NEWS_MAX_IMAGES = 6;

export interface RoadmapNewsDTO {
  id: string;
  kind: RoadmapNewsKind;
  summary: string;
  bodyMarkdown: string | null;
  imageUrls: string[];
  item: { id: string; title: string } | null;
  author: string;
  createdAt: string;
}

/** Monatsüberschrift für den Verlauf: "Dezember 2026" (Berlin) */
export function newsMonthKey(iso: string): string {
  return new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric", timeZone: "Europe/Berlin" }).format(new Date(iso));
}
