import { groupWallpaperMotifs, optimizedImageUrl, studioFormat } from "@/lib/hub-downloads";
import { EVENT_COVER_PRESETS } from "@/lib/event-cover-presets";

/**
 * Kamera-Hintergründe für OMA Hub Studio: Hintergrundbilder aus OMA Hub → Downloads und Event-Cover
 * (Vorlagen + eigene Bilder von Reihen/Events). Die App zeigt `thumb` in der Auswahl und lädt `image`
 * (absolute URLs, Bilder über den Next-Bildoptimierer verkleinert – 4K-Originale wären unnötig groß).
 */
export type StudioBackground = { id: string; title: string; kind: "wallpaper" | "cover"; image: string; thumb: string };

type WallpaperRow = { id: string; title: string; fileUrl: string; imageWidth: number | null; imageHeight: number | null; variantOfId: string | null };
type CoverRow = { id: string; title: string; coverImageUrl: string | null };

const isHttps = (u: string | null | undefined): u is string => {
  if (!u) return false;
  try { return new URL(u).protocol === "https:"; } catch { return false; }
};

export function studioBackgrounds({ origin, wallpapers, series, events }: {
  origin: string;
  wallpapers: WallpaperRow[];
  series: CoverRow[];
  events: CoverRow[];
}): { wallpapers: StudioBackground[]; covers: StudioBackground[] } {
  const abs = (path: string) => `${origin}${path}`;
  const optimized = (url: string, w: 640 | 1920) => abs(optimizedImageUrl(url, w));

  const walls = groupWallpaperMotifs(wallpapers)
    // Hochformat (Handy) passt nicht hinter eine Kamera
    .map(({ main, formats }) => ({ main, f: studioFormat(formats) }))
    .filter(({ f }) => !(f.imageWidth && f.imageHeight && f.imageHeight > f.imageWidth))
    .map(({ main, f }) => ({ id: `wall:${main.id}`, title: main.title, kind: "wallpaper" as const, image: optimized(f.fileUrl, 1920), thumb: optimized(f.fileUrl, 640) }));

  const seen = new Set<string>();
  const covers: StudioBackground[] = [];
  const add = (b: StudioBackground, key: string) => { if (!seen.has(key)) { seen.add(key); covers.push(b); } };
  for (const p of EVENT_COVER_PRESETS) {
    // SVGs kann der Bildoptimierer nicht verkleinern – direkt laden
    const svg = p.url.endsWith(".svg");
    add({ id: `preset:${p.id}`, title: p.label, kind: "cover", image: svg ? abs(p.url) : optimized(p.url, 1920), thumb: svg ? abs(p.url) : optimized(p.url, 640) }, p.url);
  }
  for (const [prefix, rows] of [["series", series], ["event", events]] as const) {
    for (const r of rows) {
      if (!isHttps(r.coverImageUrl)) continue;
      add({ id: `${prefix}:${r.id}`, title: r.title, kind: "cover", image: optimized(r.coverImageUrl, 1920), thumb: optimized(r.coverImageUrl, 640) }, r.coverImageUrl);
    }
  }
  return { wallpapers: walls, covers };
}
