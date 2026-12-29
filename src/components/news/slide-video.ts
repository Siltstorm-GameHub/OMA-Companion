import { NEWS_FORMATS, type NewsFormat } from "@/lib/news/types";

/**
 * Folien-Video im Browser — ohne Server-Rendering und ohne Kosten: Folien-PNGs werden auf einem Canvas
 * mit Überblendung und leichtem Zoom abgespielt und per MediaRecorder aufgenommen. Läuft in Echtzeit
 * (rund 5 s je Folie), der Tab muss dabei geöffnet bleiben. Stumm — Musik kommt beim Hochladen dazu.
 * Genutzt von NewsVideoExport (Admin) und NewsVideoShare („Als Video teilen“).
 */

/** Anzeigedauer je Folie im Video und Länge der Überblendung. */
export const SLIDE_SECONDS = 5;
const FADE_SECONDS = 0.6;
const FPS = 30;

/** Bevorzugt MP4 (Instagram, TikTok, YouTube); ältere Browser können nur WebM. */
const MIME_TYPES = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm"];

export function canRecordVideo(): boolean {
  return typeof window !== "undefined" && "MediaRecorder" in window && !!HTMLCanvasElement.prototype.captureStream;
}

/** Lädt die Folienbilder und nimmt das Video auf. null = abgebrochen. */
export async function recordSlideVideo(
  urls: string[], format: NewsFormat, onProgress: (p: number) => void, isCancelled: () => boolean,
): Promise<Blob | null> {
  const images = await Promise.all(urls.map(loadImage));
  if (isCancelled()) return null;
  return record(images, format, onProgress, isCancelled);
}

export const videoExt = (blob: Blob) => (blob.type.includes("mp4") ? "mp4" : "webm");

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Folie nicht ladbar: ${src}`));
    img.src = src;
  });
}

async function record(
  images: HTMLImageElement[], format: NewsFormat, onProgress: (p: number) => void, isCancelled: () => boolean,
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

  return recordCanvas({ width, height, seconds: total, frame }, onProgress, isCancelled);
}

/** Nimmt eine Canvas-Animation in Echtzeit auf (auch für die Reels im Teilen-Dialog). null = abgebrochen. */
export async function recordCanvas(
  { width, height, seconds: total, frame }: { width: number; height: number; seconds: number; frame: (ctx: CanvasRenderingContext2D, t: number) => void },
  onProgress: (p: number) => void, isCancelled: () => boolean,
): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Kein Canvas");

  const mimeType = MIME_TYPES.find(t => MediaRecorder.isTypeSupported(t)) ?? "";
  const stream = canvas.captureStream(FPS);
  const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };
  const stopped = new Promise<void>(resolve => { recorder.onstop = () => resolve(); });

  frame(ctx, 0);
  recorder.start(1000);
  const start = performance.now();
  await new Promise<void>(resolve => {
    const tick = () => {
      const t = (performance.now() - start) / 1000;
      if (isCancelled() || t >= total) { resolve(); return; }
      frame(ctx, t);
      onProgress(t / total);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  frame(ctx, total - 0.001);
  recorder.stop();
  await stopped;
  stream.getTracks().forEach(tr => tr.stop());
  onProgress(1);
  if (isCancelled()) return null;
  return new Blob(chunks, { type: mimeType.split(";")[0] || "video/webm" });
}
