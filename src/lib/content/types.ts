/**
 * Social-Media-Redaktion (Admin → Social Media): Typen und Prüfung der Folien. Client-sicher.
 * Eine Folie besteht aus einem Aufbau (layout) der Serie und dessen Textfeldern; welche es gibt, steht in series.ts.
 */
import { SERIES, type SeriesId } from "./series";
import { ownLook, withLook } from "./styles";

export type SlideText = Record<string, string>;

export interface ContentSlide {
  key: string;
  layout: string;
  f: SlideText;
  /** Wiederholte Einträge (Nachrichten, Spiele, Schritte …); ein Bild steht unter `image` */
  rows?: SlideText[];
  image?: string;
  /** Gewählte Stilrichtung und Farbe (styles.ts), auf allen Folien gleich. Fehlt = Design der Serie */
  look?: string;
  tone?: string;
}

export const SLIDES_MAX = 10;
export const CAPTION_MAX = 2200;
export const TITLE_MAX = 80;
export const HASHTAGS_MAX = 300;
export const HANDLE_KEY = "content_settings";

export const CHANNELS = [
  { id: "instagram", label: "Instagram", href: "https://www.instagram.com/" }, { id: "tiktok", label: "TikTok", href: "https://www.tiktok.com/upload" }, { id: "youtube", label: "YouTube", href: "https://studio.youtube.com/" },
] as const;
export type ChannelId = (typeof CHANNELS)[number]["id"];
const CHANNEL_IDS: ChannelId[] = CHANNELS.map(c => c.id);
/** Nur bekannte Kanäle, in fester Reihenfolge, ohne Doppelte */
export const cleanChannels = (v: unknown): ChannelId[] => (Array.isArray(v) ? CHANNEL_IDS.filter(c => v.includes(c)) : []);
export const channelLabels = (ids: ChannelId[]) => CHANNELS.filter(c => ids.includes(c.id)).map(c => c.label).join(", ");

/** channels: wo ihr üblicherweise postet, Vorauswahl für neue Beiträge */
export interface ContentSettings { handle: string; link: string; channels: ChannelId[] }
export const DEFAULT_SETTINGS: ContentSettings = { handle: "oldmastersallies", link: "oma-app.de/wir", channels: CHANNEL_IDS };

/** Die Bildroute lädt Bilder selbst — darum nur aus unserem Speicher, von den Spieleshops oder aus public/. */
const IMAGE_HOSTS = [/\.public\.blob\.vercel-storage\.com$/, /\.steamstatic\.com$/, /\.epicgames\.com$/, /^images\.igdb\.com$/];
export function isContentImage(v: unknown): v is string {
  if (typeof v !== "string" || v.length > 600) return false;
  if (/^\/(event-covers|game-covers)\/[\w. -]+$/.test(v)) return true;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !u.port && !u.username && IMAGE_HOSTS.some(h => h.test(u.hostname));
  } catch { return false; }
}

export function isSeriesId(v: unknown): v is SeriesId {
  return SERIES.some(s => s.id === v);
}
export const seriesById = (id: string) => SERIES.find(s => s.id === id);

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r/g, "").slice(0, max) : "");

/** Folien aus dem Editor prüfen: nur bekannte Aufbauten und Felder, Längen begrenzt, Schlüssel eindeutig. */
export function sanitizeSlides(series: SeriesId, raw: unknown): ContentSlide[] {
  if (!Array.isArray(raw)) return [];
  const def = seriesById(series)!;
  const used = new Set<string>();
  const out: ContentSlide[] = [];
  for (const r of raw.slice(0, SLIDES_MAX)) {
    if (!r || typeof r !== "object") continue;
    const s = r as Record<string, unknown>;
    const layout = def.layouts.find(l => l.id === s.layout);
    if (!layout) continue;
    let key = typeof s.key === "string" && /^[a-z0-9-]{1,40}$/.test(s.key) ? s.key : `f${out.length + 1}`;
    while (used.has(key)) key += "x";
    used.add(key);
    const f = (s.f && typeof s.f === "object" ? s.f : {}) as Record<string, unknown>;
    const slide: ContentSlide = { key, layout: layout.id, f: Object.fromEntries(layout.fields.map(x => [x.key, clean(f[x.key], x.max)])) };
    if (layout.rows) {
      const { fields, max, image } = layout.rows;
      slide.rows = (Array.isArray(s.rows) ? s.rows : []).slice(0, max).filter(x => x && typeof x === "object").map((x: Record<string, unknown>) => ({
        ...Object.fromEntries(fields.map(y => [y.key, clean(x[y.key], y.max)])),
        ...(image && isContentImage(x.image) ? { image: x.image } : {}),
      }));
    }
    if (layout.image && isContentImage(s.image)) slide.image = s.image;
    out.push(slide);
  }
  const look = ownLook(raw.filter(r => r && typeof r === "object"));
  return look ? withLook(out, look) : out;
}

export function parseSlides(series: string, json: string | null | undefined): ContentSlide[] {
  if (!isSeriesId(series)) return [];
  try { return sanitizeSlides(series, JSON.parse(json ?? "[]")); } catch { return []; }
}

/** Alle Bilder eines Beitrags (zum Aufräumen des Speichers) */
export function slideImages(slides: ContentSlide[]): string[] {
  return slides.flatMap(s => [s.image, ...(s.rows ?? []).map(r => r.image)]).filter((u): u is string => !!u);
}

/** Aller Text der Folien, um Namen darin zu finden */
export function slideText(slides: ContentSlide[]): string {
  return slides.flatMap(s => [...Object.values(s.f), ...(s.rows ?? []).flatMap(r => Object.entries(r).filter(([k]) => k !== "image").map(([, v]) => v))]).join("\n");
}
