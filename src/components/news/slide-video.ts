import { canRecordSound, recordCanvas } from "@/components/share/canvas-video";
import { renderTrack, TRACKS } from "@/lib/music/tracks";
import { NEWS_FORMATS, type NewsFormat } from "@/lib/news/types";

/**
 * Folien-Video im Browser — ohne Server-Rendering und ohne Kosten: Folien-PNGs werden auf einem Canvas
 * mit Überblendung und leichtem Zoom gezeichnet, canvas-video.ts macht daraus eine MP4
 * (5 s je Folie). Der Tab muss dabei geöffnet bleiben. Auf Wunsch mit „OMA Chill“ als Musik.
 * Genutzt von NewsVideoExport (Admin) und NewsVideoShare („Als Video teilen“).
 */

/** Anzeigedauer je Folie im Video und Länge der Überblendung. */
export const SLIDE_SECONDS = 5;
const FADE_SECONDS = 0.6;

/** Lädt die Folienbilder und erstellt das Video. null = abgebrochen. `silent`: Musik war gewünscht, der Browser kann aber keine Tonspur. */
export async function recordSlideVideo(
  urls: string[], format: NewsFormat, onProgress: (p: number) => void, isCancelled: () => boolean, music: boolean,
): Promise<{ blob: Blob; silent: boolean } | null> {
  const withSound = music && await canRecordSound();
  const [images, sound] = await Promise.all([
    Promise.all(urls.map(loadImage)),
    withSound ? renderTrack(TRACKS.chill, urls.length * SLIDE_SECONDS) : undefined,
  ]);
  if (isCancelled()) return null;
  const blob = await record(images, format, onProgress, isCancelled, sound);
  return blob && { blob, silent: music && !withSound };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Folie nicht ladbar: ${src}`));
    img.src = src;
  });
}

async function record(
  images: HTMLImageElement[], format: NewsFormat, onProgress: (p: number) => void, isCancelled: () => boolean, sound?: AudioBuffer,
): Promise<Blob | null> {
  const { width, height } = NEWS_FORMATS[format];
  const total = images.length * SLIDE_SECONDS;
  // Folie mit leichtem Zoom (Ken Burns) zeichnen
  const draw = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, local: number, alpha: number) => {
    const zoom = 1 + 0.035 * Math.min(1, local / SLIDE_SECONDS);
    const w = width * zoom;
    const h = height * zoom;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
    ctx.globalAlpha = 1;
  };
  const frame = (ctx: CanvasRenderingContext2D, t: number) => {
    const i = Math.min(images.length - 1, Math.floor(t / SLIDE_SECONDS));
    const local = t - i * SLIDE_SECONDS;
    ctx.fillStyle = "#06080f";
    ctx.fillRect(0, 0, width, height);
    draw(ctx, images[i], local, 1);
    // Überblendung in die nächste Folie
    const next = images[i + 1];
    if (next && local > SLIDE_SECONDS - FADE_SECONDS) draw(ctx, next, 0, (local - (SLIDE_SECONDS - FADE_SECONDS)) / FADE_SECONDS);
    // Fortschritt unten
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.fillRect(0, height - 6, width, 6);
    ctx.fillStyle = "#2dd4bf";
    ctx.fillRect(0, height - 6, width * Math.min(1, t / total), 6);
  };

  return recordCanvas({ width, height, seconds: total, frame, sound }, onProgress, isCancelled);
}
