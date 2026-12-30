import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { CONTENT_SIZES, type ContentFormat } from "@/components/content/kit";
import SeriesCanvas, { slideFonts } from "@/components/content/SeriesCanvas";
import { loadLogoDataUri } from "@/lib/og";
import { loadImage } from "@/lib/share-card/assets";
import type { SeriesId } from "./series";
import type { ContentSettings, ContentSlide } from "./types";

/** Eine Folie als PNG (Satori). Bilder werden vorab geladen, fehlgeschlagene fallen weg. */
export async function renderContentSlide({ series, slides, index, format, episode, settings }: {
  series: SeriesId; slides: ContentSlide[]; index: number; format: ContentFormat; episode: number | null; settings: ContentSettings;
}): Promise<ImageResponse> {
  const raw = slides[index];
  const [image, rows, logo, fonts] = await Promise.all([
    loadImage(raw.image ?? null),
    Promise.all((raw.rows ?? []).map(async r => { const { image: src, ...rest } = r; const img = src ? await loadImage(src) : null; return img ? { ...rest, image: img } : rest; })),
    loadLogoDataUri(),
    Promise.all(slideFonts(series, raw).map(async f => ({ name: f.name, data: await readFile(join(process.cwd(), "public", "fonts", "stories", f.file)), weight: 400 as const, style: "normal" as const }))),
  ]);
  const slide: ContentSlide = { ...raw, image: image ?? undefined, ...(raw.rows ? { rows } : {}) };
  return new ImageResponse(
    <SeriesCanvas series={series} slide={slide} format={format} logo={logo} episode={episode} position={{ index, total: slides.length }} handle={settings.handle} link={settings.link} />,
    { ...CONTENT_SIZES[format], fonts, headers: { "Cache-Control": "private, no-store" } },
  );
}
