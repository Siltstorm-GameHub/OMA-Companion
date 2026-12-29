import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import NewsSlideCanvas from "@/components/news/NewsSlideCanvas";
import { loadLogoDataUri } from "@/lib/og";
import { loadAvatar, loadImage } from "@/lib/share-card/assets";
import { LOOK_FONTS, LOOK_TEXT_FONT, type DrawnLook } from "@/lib/stories/looks";
import { NEWS_FORMATS, type NewsFormat, type NewsPerson, type NewsSlide } from "./types";
export { pickSlide, slideFormat } from "./slide-pick";

/**
 * Eine Folie als PNG (Satori) — gemeinsam für /api/news/<slug>/slide (OMA Rewind) und
 * /api/news/replay/slide (Dein Replay). Grundlage von Video-Export und „Als Video teilen“.
 */

/** Satori lädt nichts selbst nach: alle Bilder als data-URI (fehlgeschlagene fallen weg). */
async function inlineImages(slide: NewsSlide): Promise<NewsSlide> {
  const avatars = (ps: NewsPerson[]) => Promise.all(ps.map(async p => ({ ...p, image: await loadAvatar(p.image) })));
  const [image, people, items, faces] = await Promise.all([
    loadImage(slide.image ?? null),
    avatars(slide.people ?? []),
    Promise.all((slide.items ?? []).map(async it => ({
      ...it,
      image: await loadImage(it.image ?? null, 200_000),
      people: it.people ? await avatars(it.people) : undefined,
    }))),
    avatars(slide.faces ?? []),
  ]);
  return { ...slide, image, people: slide.people ? people : undefined, items: slide.items ? items : undefined, faces: slide.faces ? faces : undefined };
}

/** Schriften eines Looks der OMA Stories (Satori braucht TTF) */
async function lookFonts(look: DrawnLook) {
  return Promise.all([LOOK_FONTS[look], LOOK_TEXT_FONT].map(async f => ({
    name: f.name, data: await readFile(join(process.cwd(), "public", "fonts", "stories", f.file)), weight: 400 as const, style: "normal" as const,
  })));
}

export async function renderSlideImage(
  picked: { slide: NewsSlide; index: number; total: number }, format: NewsFormat, cacheControl: string,
): Promise<ImageResponse> {
  const look = picked.slide.look;
  const [slide, logo, fonts] = await Promise.all([inlineImages(picked.slide), loadLogoDataUri(), look ? lookFonts(look) : undefined]);
  const size = NEWS_FORMATS[format];
  return new ImageResponse(
    <NewsSlideCanvas slide={slide} format={format} logo={logo} showCta position={{ index: picked.index, total: picked.total }} />,
    { width: size.width, height: size.height, headers: { "Cache-Control": cacheControl }, ...(fonts ? { fonts } : {}) },
  );
}
