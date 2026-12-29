import { prisma } from "@/lib/prisma";
import { withLooks } from "@/lib/news/looks";
import type { NewsSlide } from "@/lib/news/types";
import { consentingPeople, loadWirData, loadYearData } from "./story-data";
import { applyEdits, buildWirSlides, buildYearSlides } from "./story-slides";
import { parseEdits, parseStorySlug, storyTitle, type StoryEdits } from "./types";

export interface BuiltStory {
  slug: string;
  title: string;
  published: boolean;
  edits: StoryEdits;
  slides: NewsSlide[];
}

/** Vorlage einer Story ohne Anpassungen (Grundlage des Editors) */
export async function storyTemplate(slug: string): Promise<NewsSlide[] | null> {
  const id = parseStorySlug(slug);
  if (!id) return null;
  return id.type === "wir" ? buildWirSlides(await loadWirData()) : buildYearSlides(await loadYearData(id.year));
}

/** Fertige Story mit Anpassungen. Unveröffentlichte nur mit `preview` (Rechte prüft der Aufrufer). */
export async function getStory(slug: string, opts: { preview?: boolean } = {}): Promise<BuiltStory | null> {
  const id = parseStorySlug(slug);
  if (!id) return null;
  const row = await prisma.communityStory.findUnique({ where: { slug } });
  if (!row?.publishedAt && !opts.preview) return null;
  const [template, { people }] = await Promise.all([storyTemplate(slug), consentingPeople()]);
  const edits = parseEdits(row?.editsJson);
  return { slug, title: storyTitle(id), published: !!row?.publishedAt, edits, slides: await withLooks(applyEdits(template!, edits, people)) };
}

/** Veröffentlichte Stories (Seite /wir) */
export async function publishedStorySlugs(): Promise<string[]> {
  const rows = await prisma.communityStory.findMany({ where: { publishedAt: { not: null } }, select: { slug: true }, orderBy: { slug: "desc" } });
  return rows.map(r => r.slug).filter(s => parseStorySlug(s));
}
