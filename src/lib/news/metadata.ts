import type { Metadata } from "next";
import { getIssue, issueNumber } from "./service";
import { newsLabel, parseNewsSlug } from "./types";

/**
 * Titel und Link-Vorschau einer Rewind-Ausgabe: Wer /rewind/2026-11 in Discord oder WhatsApp postet,
 * sieht das Cover im Querformat (Folienbild der öffentlichen Fassung).
 */
export async function rewindMetadata(slug: string): Promise<Metadata> {
  const p = parseNewsSlug(slug);
  if (!p) return { title: "OMA Rewind" };
  const issue = await getIssue(p.year, p.month).catch(() => null);
  if (!issue) return { title: "OMA Rewind" };
  const title = `OMA Rewind #${await issueNumber(issue)} · ${newsLabel(p.year, p.month)}`;
  const description = `Der ${newsLabel(p.year, p.month)} der Old Masters Ally: Sieger, Pokale, Clips, Neues in der App und aus der Gaming-Welt.`;
  const image = { url: `/api/news/${slug}/slide?i=0&format=landscape`, width: 1920, height: 1080, alt: title };
  return {
    title, description,
    openGraph: { title, description, type: "article", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}
