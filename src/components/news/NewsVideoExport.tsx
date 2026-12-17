"use client";

import { useRef, useState } from "react";
import { Download, Loader2, Monitor, Smartphone } from "@/components/icons";
import { NEWS_FORMATS, type NewsFormat } from "@/lib/news/types";

/** Anzeigedauer je Folie im Video und Länge der Überblendung. */
const SLIDE_SECONDS = 5;
const FADE_SECONDS = 0.6;
const FPS = 30;

/** Bevorzugt MP4 (Instagram, TikTok, YouTube); ältere Browser können nur WebM. */
const MIME_TYPES = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm"];

/**
 * Video-Export von OMA Rewind — komplett im Browser, ohne Server-Rendering und ohne Kosten:
 * Die Folien kommen als PNG von /api/news/<slug>/slide (öffentliche Fassung), werden auf einem
 * Canvas mit Überblendung und leichtem Zoom abgespielt und per MediaRecorder aufgenommen.
 * Die Aufnahme läuft in Echtzeit (rund 5 s je Folie) — der Tab muss dabei geöffnet bleiben.
 * Das Video ist stumm; Musik kommt beim Hochladen aus der Musikbibliothek von Instagram/TikTok/YouTube.
 */
export default function NewsVideoExport({ slug, slideCount, slideUrl = (i, f) => `/api/news/${slug}/slide?i=${i}&format=${f}` }: {
  slug: string;
  slideCount: number;
  /** Bild-URL einer Folie (Standard: Bildroute der Ausgabe) */
  slideUrl?: (index: number, format: NewsFormat) => string;
}) {
  const [busy, setBusy] = useState<NewsFormat | null>(null);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState(0);
  const cancelled = useRef(false);

  async function run(format: NewsFormat) {
    if (busy) return;
    if (!("MediaRecorder" in window) || !HTMLCanvasElement.prototype.captureStream) {
      setStatus("Dieser Browser kann keine Videos aufnehmen. Bitte einen aktuellen Chrome oder Edge verwenden.");
      return;
    }
    cancelled.current = false;
    setBusy(format);
    setProgress(0);
    try {
      setStatus("Folien werden geladen …");
      const images = await Promise.all(Array.from({ length: slideCount }, (_, i) => loadImage(slideUrl(i, format))));
      setStatus("Video wird aufgenommen – Tab bitte geöffnet lassen …");
      const blob = await record(images, format, p => setProgress(p), () => cancelled.current);
      if (!blob) { setStatus("Abgebrochen."); return; }
      const ext = blob.type.includes("mp4") ? "mp4" : "webm";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `oma-rewind-${slug}-${format === "portrait" ? "hochformat" : "querformat"}.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
      setStatus(ext === "mp4" ? "Fertig – das Video wurde heruntergeladen." : "Fertig (WebM). Für Instagram ggf. in MP4 umwandeln – oder in Chrome erneut exportieren.");
    } catch (err) {
      console.error("[news] Video-Export", err);
      setStatus("Export fehlgeschlagen. Bitte in einem aktuellen Chrome oder Edge erneut versuchen.");
    } finally {
      setBusy(null);
    }
  }

  const seconds = slideCount * SLIDE_SECONDS;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        {slideCount} Folien · ca. {seconds} Sekunden · ohne Ton (Musik beim Hochladen hinzufügen). Öffentliche Fassung: ohne „Dein Monat“,
        wer Bildkarten abgeschaltet hat, erscheint als „Mitglied“.
      </p>
      <div className="flex flex-wrap gap-2">
        {(["portrait", "landscape"] as const).map(f => (
          <button key={f} type="button" disabled={!!busy} onClick={() => run(f)}
            className="inline-flex items-center gap-2 rounded-control border border-line bg-surface-2 px-3 py-2 text-sm font-semibold text-fg hover:border-primary/50 disabled:opacity-50">
            {busy === f ? <Loader2 className="size-4 animate-spin" /> : f === "portrait" ? <Smartphone className="size-4" /> : <Monitor className="size-4" />}
            {NEWS_FORMATS[f].label}
            <Download className="size-4 text-muted" />
          </button>
        ))}
        {busy && (
          <button type="button" onClick={() => { cancelled.current = true; }} className="rounded-control px-3 py-2 text-sm text-muted hover:text-fg">Abbrechen</button>
        )}
      </div>
      {busy && (
        <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-primary transition-[width]" style={{ width: `${progress * 100}%` }} />
        </div>
      )}
      {status && <p className="text-sm text-fg" aria-live="polite">{status}</p>}
    </div>
  );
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
  images: HTMLImageElement[], format: NewsFormat, onProgress: (p: number) => void, isCancelled: () => boolean,
): Promise<Blob | null> {
  const { width, height } = NEWS_FORMATS[format];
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

  const total = images.length * SLIDE_SECONDS;
  // Folie mit leichtem Zoom (Ken Burns) zeichnen
  const draw = (img: HTMLImageElement, local: number, alpha: number) => {
    const zoom = 1 + 0.035 * Math.min(1, local / SLIDE_SECONDS);
    const w = width * zoom;
    const h = height * zoom;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
    ctx.globalAlpha = 1;
  };
  const frame = (t: number) => {
    const i = Math.min(images.length - 1, Math.floor(t / SLIDE_SECONDS));
    const local = t - i * SLIDE_SECONDS;
    ctx.fillStyle = "#06080f";
    ctx.fillRect(0, 0, width, height);
    draw(images[i], local, 1);
    // Überblendung in die nächste Folie
    const next = images[i + 1];
    if (next && local > SLIDE_SECONDS - FADE_SECONDS) draw(next, 0, (local - (SLIDE_SECONDS - FADE_SECONDS)) / FADE_SECONDS);
    // Fortschritt unten
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.fillRect(0, height - 6, width, 6);
    ctx.fillStyle = "#2dd4bf";
    ctx.fillRect(0, height - 6, width * Math.min(1, t / total), 6);
  };

  frame(0);
  recorder.start(1000);
  const start = performance.now();
  await new Promise<void>(resolve => {
    const tick = () => {
      const t = (performance.now() - start) / 1000;
      if (isCancelled() || t >= total) { resolve(); return; }
      frame(t);
      onProgress(t / total);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  frame(total - 0.001);
  recorder.stop();
  await stopped;
  stream.getTracks().forEach(tr => tr.stop());
  onProgress(1);
  if (isCancelled()) return null;
  return new Blob(chunks, { type: mimeType.split(";")[0] || "video/webm" });
}
