"use client";

import { useRef, useState } from "react";
import { Download, Loader2, Monitor, Smartphone } from "@/components/icons";
import { NEWS_FORMATS, type NewsFormat } from "@/lib/news/types";
import { canRecordVideo, videoExt } from "@/components/share/canvas-video";
import { recordSlideVideo, SLIDE_SECONDS } from "./slide-video";

/**
 * Video-Export von OMA Rewind — komplett im Browser, ohne Server-Rendering und ohne Kosten:
 * Die Folien kommen als PNG von /api/news/<slug>/slide (öffentliche Fassung), werden auf einem
 * Canvas mit Überblendung und leichtem Zoom gezeichnet und zu einer MP4 kodiert (canvas-video.ts).
 * Rund 5 s je Folie; der Tab muss beim Erstellen geöffnet bleiben.
 * Auf Wunsch mit „OMA Chill“ als Musik; ohne lässt sich beim Hochladen welche aus der Musikbibliothek wählen.
 */
export default function NewsVideoExport({ slug, slideCount, slideUrl = (i, f) => `/api/news/${slug}/slide?i=${i}&format=${f}`, fileBase = `oma-rewind-${slug}`, note, formats = ["portrait", "landscape"] }: {
  slug: string;
  slideCount: number;
  /** Bild-URL einer Folie (Standard: Bildroute der Ausgabe) */
  slideUrl?: (index: number, format: NewsFormat) => string;
  /** Dateiname ohne Format und Endung */
  fileBase?: string;
  /** Hinweis zum Inhalt (Standard: öffentliche Fassung von Rewind) */
  note?: string;
  /** Angebotene Formate */
  formats?: ("portrait" | "landscape")[];
}) {
  const [busy, setBusy] = useState<NewsFormat | null>(null);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState(0);
  const [music, setMusic] = useState(true);
  const cancelled = useRef(false);

  async function run(format: NewsFormat) {
    if (busy) return;
    if (!canRecordVideo()) {
      setStatus("Dieser Browser kann keine Videos aufnehmen. Bitte einen aktuellen Chrome oder Edge verwenden.");
      return;
    }
    cancelled.current = false;
    setBusy(format);
    setProgress(0);
    try {
      setStatus("Folien werden geladen, dann wird das Video erstellt – Tab bitte geöffnet lassen …");
      const urls = Array.from({ length: slideCount }, (_, i) => slideUrl(i, format));
      const result = await recordSlideVideo(urls, format, p => setProgress(p), () => cancelled.current, music);
      if (!result) { setStatus("Abgebrochen."); return; }
      const { blob, silent } = result;
      const ext = videoExt(blob);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${fileBase}-${format === "portrait" ? "hochformat" : "querformat"}.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
      setStatus((silent ? "Dein Browser kann dem Video keinen Ton geben. " : "") + (ext === "mp4" ? "Fertig – das Video wurde heruntergeladen." : "Fertig (WebM). Für Instagram ggf. in MP4 umwandeln – oder in Chrome erneut exportieren."));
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
        {slideCount} Folien · ca. {seconds} Sekunden. {note ?? "Öffentliche Fassung: ohne „Dein Monat“, wer Bildkarten abgeschaltet hat, erscheint als „Mitglied“."}
      </p>
      <label className="flex min-h-11 items-center gap-2 text-sm text-fg">
        <input type="checkbox" checked={music} disabled={!!busy} onChange={e => setMusic(e.target.checked)} className="size-4 accent-primary" />
        Mit Musik („OMA Chill“)
      </label>
      <div className="flex flex-wrap gap-2">
        {formats.map(f => (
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
