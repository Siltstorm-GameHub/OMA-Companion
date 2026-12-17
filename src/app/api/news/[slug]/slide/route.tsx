import { ImageResponse } from "next/og";
import NewsSlideCanvas from "@/components/news/NewsSlideCanvas";
import { loadLogoDataUri } from "@/lib/og";
import { loadAvatar, loadImage } from "@/lib/share-card/assets";
import { buildIssue, getIssue } from "@/lib/news/service";
import { NEWS_FORMATS, parseNewsSlug, type NewsSlide } from "@/lib/news/types";

export const runtime = "nodejs";

/**
 * Eine Folie der Monatsausgabe als PNG: /api/news/<slug>/slide?i=<nr>&format=portrait|landscape
 * Öffentliche Fassung (wie Stream-Overlay und Gäste). Grundlage des Video-Exports im Browser
 * (components/news/NewsVideoExport.tsx) — dieselbe Komponente wie die Story, gerendert von Satori.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const url = new URL(req.url);
  const format = url.searchParams.get("format") === "landscape" ? "landscape" : "portrait";
  const parsed = parseNewsSlug((await params).slug);
  const issue = parsed ? await getIssue(parsed.year, parsed.month) : null;
  if (!issue) return new Response("Ausgabe nicht gefunden", { status: 404 });

  const data = await buildIssue(issue, null, { audience: "public" });
  const index = Math.max(0, Math.min(data.slides.length - 1, Number(url.searchParams.get("i") ?? 0) || 0));
  const [slide, logo] = await Promise.all([inlineImages(data.slides[index]), loadLogoDataUri()]);
  const size = NEWS_FORMATS[format];

  return new ImageResponse(
    <NewsSlideCanvas slide={slide} format={format} logo={logo} showCta position={{ index, total: data.slides.length }} />,
    { width: size.width, height: size.height, headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
  );
}

/** Satori lädt nichts selbst nach: alle Bilder als data-URI (fehlgeschlagene fallen weg). */
async function inlineImages(slide: NewsSlide): Promise<NewsSlide> {
  const [image, people, items] = await Promise.all([
    loadImage(slide.image ?? null),
    Promise.all((slide.people ?? []).map(async p => ({ ...p, image: await loadAvatar(p.image) }))),
    Promise.all((slide.items ?? []).map(async it => ({
      ...it,
      image: await loadImage(it.image ?? null, 200_000),
      people: it.people ? await Promise.all(it.people.map(async p => ({ ...p, image: await loadAvatar(p.image) }))) : undefined,
    }))),
  ]);
  return { ...slide, image, people: slide.people ? people : undefined, items: slide.items ? items : undefined };
}
