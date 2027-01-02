"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";
import { buttonClasses } from "@/components/ui/button-styles";
import type { ButtonVariant } from "@/components/ui/Button";
import { Download, Clapperboard, Loader2, Share } from "@/components/icons";
import { NEWS_FORMATS, type NewsFormat } from "@/lib/news/types";
import type { ShareKind } from "@/lib/share-card/kinds";
import { canRecordVideo, videoExt } from "@/components/share/canvas-video";
import { recordSlideVideo, SLIDE_SECONDS } from "./slide-video";

function track(kind: ShareKind, targetId: string, action: "share" | "download") {
  void fetch("/api/share/track", {
    method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
    body: JSON.stringify({ kind, targetId, action }),
  }).catch(() => {});
}

/**
 * „Als Video teilen“ für Mitglieder (OMA Rewind und Dein Replay): Das Video entsteht im Browser aus den
 * Folienbildern (slide-video.ts) und geht danach ans Teilen-Menü (Reels, TikTok, WhatsApp-Status) oder
 * wird gespeichert. Teilen ist ein eigener Klick, weil Safari navigator.share nur direkt nach einem
 * Klick erlaubt — das Erstellen dauert dafür zu lange.
 */
export default function NewsVideoShare({
  kind, id, slideUrls, fileName, text, label = "Als Video teilen", variant = "secondary", className = "", onOpenChange,
}: {
  kind: ShareKind;
  id: string;
  /** Bild-URLs aller Folien im gewünschten Format */
  slideUrls: (format: NewsFormat) => string[];
  /** Dateiname ohne Endung */
  fileName: string;
  text: string;
  label?: string;
  variant?: ButtonVariant;
  className?: string;
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpenState] = useState(false);
  const [format, setFormat] = useState<NewsFormat>("portrait");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [video, setVideo] = useState<{ file: File; url: string; format: NewsFormat; silent: boolean } | null>(null);
  const [music, setMusic] = useState(true);
  const cancelled = useRef(false);

  const reset = () => {
    cancelled.current = true;
    setBusy(false);
    setProgress(0);
    setError("");
    setVideo(v => { if (v) URL.revokeObjectURL(v.url); return null; });
  };
  const setOpen = (v: boolean) => {
    if (!v) reset();
    setOpenState(v);
    onOpenChange?.(v);
  };
  useEffect(() => () => { cancelled.current = true; }, []);

  const count = slideUrls("portrait").length;
  const seconds = count * SLIDE_SECONDS;

  async function create() {
    if (busy) return;
    if (!canRecordVideo()) { setError("Dieser Browser kann keine Videos erstellen. Nimm einen aktuellen Chrome oder Safari."); return; }
    setVideo(v => { if (v) URL.revokeObjectURL(v.url); return null; });
    cancelled.current = false;
    setError("");
    setProgress(0);
    setBusy(true);
    try {
      const result = await recordSlideVideo(slideUrls(format), format, setProgress, () => cancelled.current, music);
      if (!result) return;
      const { blob, silent } = result;
      const file = new File([blob], `${fileName}-${format === "portrait" ? "hochformat" : "querformat"}.${videoExt(blob)}`, { type: blob.type });
      setVideo({ file, url: URL.createObjectURL(blob), format, silent });
    } catch (err) {
      console.error("[news] Video teilen", err);
      setError("Das Video konnte nicht erstellt werden. Versuch es in einem aktuellen Chrome oder Safari noch einmal.");
    } finally {
      setBusy(false);
    }
  }

  const canShare = !!video && typeof navigator !== "undefined" && typeof navigator.canShare === "function" && navigator.canShare({ files: [video.file] });

  async function share() {
    if (!video) return;
    try {
      await navigator.share({ files: [video.file], text });
      track(kind, id, "share");
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") toast.error("Teilen hat nicht geklappt – speichere das Video und lade es selbst hoch.");
    }
  }

  function download() {
    if (!video) return;
    const a = document.createElement("a");
    a.href = video.url;
    a.download = video.file.name;
    a.click();
    track(kind, id, "download");
  }

  const webm = !!video && !video.file.type.includes("mp4");

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonClasses(variant, "md", className)}>
        <Clapperboard className="size-4 shrink-0" /> <span>{label}</span>
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Als Video teilen" size="md">
        <div className="flex flex-col gap-4">
          <div role="radiogroup" aria-label="Format" className="flex gap-1 self-center rounded-full border border-line bg-surface-2 p-1">
            {(["portrait", "landscape"] as const).map(f => (
              <button key={f} type="button" role="radio" aria-checked={format === f} disabled={busy}
                onClick={() => { if (f !== format) { setVideo(v => { if (v) URL.revokeObjectURL(v.url); return null; }); setFormat(f); } }}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors disabled:opacity-50 ${format === f ? "bg-primary text-white" : "text-muted hover:text-fg"}`}>
                {f === "portrait" ? "Reel & Story" : "YouTube & Stream"}
                <span className="ml-1 text-xs opacity-70">{f === "portrait" ? "9:16" : "16:9"}</span>
              </button>
            ))}
          </div>

          {video ? (
            <video src={video.url} controls playsInline muted loop autoPlay
              className="mx-auto w-full max-w-[17rem] rounded-2xl border border-line bg-black"
              style={{ aspectRatio: `${NEWS_FORMATS[video.format].width} / ${NEWS_FORMATS[video.format].height}` }} />
          ) : (
            <p className="text-center text-sm text-muted">
              {count} Folien · ca. {seconds} Sekunden
            </p>
          )}

          {!video && (
            <label className="flex min-h-11 items-center justify-center gap-2 text-sm text-fg">
              <input type="checkbox" checked={music} disabled={busy} onChange={e => setMusic(e.target.checked)} className="size-4 accent-primary" />
              Mit Musik („OMA Chill“)
            </label>
          )}

          {busy && (
            <div className="space-y-2">
              <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label="Video wird erstellt"
                aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full bg-primary transition-[width]" style={{ width: `${progress * 100}%` }} />
              </div>
              <p className="text-center text-xs text-muted" aria-live="polite">
                {progress === 0 ? "Folien werden geladen …" : "Video wird erstellt – lass diese Seite bitte offen."}
              </p>
            </div>
          )}

          <div className="flex flex-col gap-2">
            {!video && (
              <button type="button" onClick={busy ? () => { cancelled.current = true; } : create}
                className={buttonClasses(busy ? "secondary" : "primary", "md", "w-full justify-center")}>
                {busy ? <><Loader2 className="size-4 animate-spin" /> Abbrechen</> : <><Clapperboard className="size-4" /> Video erstellen</>}
              </button>
            )}
            {video && canShare && (
              <button type="button" onClick={share} className={buttonClasses("primary", "md", "w-full justify-center")}>
                <Share className="size-4" /> Video teilen …
              </button>
            )}
            {video && (
              <button type="button" onClick={download} className={buttonClasses(canShare ? "secondary" : "primary", "md", "w-full justify-center")}>
                <Download className="size-4" /> Video speichern
              </button>
            )}
          </div>

          {error && <p className="text-center text-sm text-red-400" aria-live="polite">{error}</p>}
          {video?.silent && <p className="text-center text-xs text-subtle">Dein Browser kann dem Video keinen Ton geben. Die Musik fügst du beim Hochladen hinzu oder nimmst einen aktuellen Chrome.</p>}
          {webm && (
            <p className="text-center text-xs text-subtle">
              Dein Browser hat ein WebM-Video erstellt. Instagram nimmt das nicht an – in einem aktuellen Chrome oder Safari entsteht MP4.
            </p>
          )}
        </div>
      </Modal>
    </>
  );
}
