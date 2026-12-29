"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Clapperboard, Download, Loader2, Share } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button-styles";
import { canRecordVideo, recordCanvas, videoExt } from "@/components/news/slide-video";
import { SHARE_FORMATS, type ShareAction, type ShareFormat } from "@/lib/share-card/kinds";
import { reelAt, reelSeconds, reelSegments, type ReelPart, type ReelSegment } from "@/lib/share-card/reel";
import { raceSeconds, type RaceData } from "@/lib/share-card/series-race";
import { drawRace, loadRaceImages, type RaceImages } from "./race-canvas";

/** Ein Teil des Reels. preview: Bildadresse, undefined = lädt noch, null = konnte nicht erstellt werden. */
export interface ReelItem { id: string; part: ReelPart; preview?: string | null }

type Race = { data: RaceData; images: RaceImages };
type Scene = { key: string; ids: string[]; images: (HTMLImageElement | null)[]; segments: ReelSegment[]; race: Race | null };

const loadImage = (src: string) => new Promise<HTMLImageElement | null>(resolve => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});

function drawReel(ctx: CanvasRenderingContext2D, scene: Scene, format: ShareFormat, t: number, family: string) {
  const { width, height } = SHARE_FORMATS[format];
  const { index, local, next, mix } = reelAt(scene.segments, t);
  const draw = (i: number, at: number, alpha: number) => {
    const img = scene.images[i];
    if (!img) { if (scene.race) drawRace(ctx, scene.race.data, scene.race.images, format, at, family); return; }
    // Leichter Zoom, damit stehende Folien nicht wie eingefroren wirken
    const zoom = 1 + 0.03 * (at / scene.segments[i].seconds);
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (width - width * zoom) / 2, (height - height * zoom) / 2, width * zoom, height * zoom);
    ctx.globalAlpha = 1;
  };
  if (next === null) { draw(index, local, 1); return; }
  // Das Rennen deckt immer voll, liegt beim Überblenden also unten
  if (scene.images[next]) { draw(index, local, 1); draw(next, 0, mix); }
  else { draw(next, 0, 1); draw(index, local, 1 - mix); }
}

/**
 * „Als Reel“ im Teilen-Dialog: die ausgewählten Folien und bei Reihen der animierte Verlauf in einem Video.
 * Die Vorschau läuft live auf einem Canvas, das Video entsteht im Browser. Teilen ist ein eigener Klick,
 * weil Safari navigator.share nur direkt danach erlaubt.
 */
export default function ReelPanel({ targetId, format, text, items, jump, onTrack, onBusy }: {
  targetId: string; format: ShareFormat; text: string;
  items: ReelItem[];
  /** Vorschau an diesen Teil springen lassen; n zählt hoch, damit derselbe Teil erneut geht */
  jump: { id: string; n: number } | null;
  onTrack: (action: ShareAction) => void;
  /** Während der Aufnahme dürfen Format und Auswahl nicht wechseln */
  onBusy: (busy: boolean) => void;
}) {
  const [race, setRace] = useState<Race | null>(null);
  const [raceFailed, setRaceFailed] = useState(false);
  const [loaded, setScene] = useState<Scene | null>(null);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [video, setVideo] = useState<{ file: File; url: string; key: string } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cancelled = useRef(false);
  const urlRef = useRef<string | null>(null);
  const size = SHARE_FORMATS[format];
  const busy = progress !== null;

  const wantsRace = items.some(i => i.part === "race");
  const pending = items.some(i => (i.part === "race" ? !race && !raceFailed : i.preview === undefined));
  const usable = items.filter(i => (i.part === "race" ? !!race : !!i.preview));
  const key = pending ? "" : JSON.stringify([format, usable.map(i => [i.id, i.part, i.preview ?? ""])]);
  const scene = loaded && loaded.key === key ? loaded : null;
  const ready = video && video.key === key ? video : null;
  const missing = !pending && usable.length < items.length;

  useEffect(() => {
    cancelled.current = false;
    return () => { cancelled.current = true; if (urlRef.current) URL.revokeObjectURL(urlRef.current); };
  }, []);

  useEffect(() => {
    if (!wantsRace || race) return;
    let off = false;
    fetch(`/api/share/series/${encodeURIComponent(targetId)}/race`)
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<RaceData>; })
      .then(async data => { const images = await loadRaceImages(data); if (!off) setRace({ data, images }); })
      .catch(() => { if (!off) setRaceFailed(true); });
    return () => { off = true; };
  }, [wantsRace, race, targetId]);

  // Bilder der Folien laden und den Ablauf festlegen
  useEffect(() => {
    if (!key) return;
    let off = false;
    const [, list] = JSON.parse(key) as [string, [string, ReelPart, string][]];
    if (list.length === 0) return;
    void Promise.all(list.map(([, part, src]) => (part === "race" ? null : loadImage(src)))).then(images => {
      if (off) return;
      const keep = list.map((_, i) => i).filter(i => list[i][1] === "race" || images[i]);
      if (keep.length === 0) return;
      setScene({
        key, race, ids: keep.map(i => list[i][0]), images: keep.map(i => images[i]),
        segments: reelSegments(keep.map(i => list[i][1]), race ? raceSeconds(race.data.steps.length) : 0),
      });
    });
    return () => { off = true; };
  }, [key, race]);

  // Vorschau in Dauerschleife; wer weniger Bewegung möchte, sieht ein stehendes Bild
  useEffect(() => {
    if (!scene || busy) return;
    const target = jump ? scene.segments[scene.ids.indexOf(jump.id)] : undefined;
    if (ready) { if (target && videoRef.current) videoRef.current.currentTime = target.start; return; }
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const family = getComputedStyle(document.body).fontFamily;
    const total = reelSeconds(scene.segments);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const seg = target ?? scene.segments[0];
      // Beim Verlauf den letzten Stand zeigen, sonst die Folie
      drawReel(ctx, scene, format, seg.part === "race" ? seg.start + seg.seconds - 1 : seg.start, family);
      return;
    }
    let id = 0;
    const start = performance.now() - (target?.start ?? 0) * 1000;
    const tick = () => { drawReel(ctx, scene, format, ((performance.now() - start) / 1000) % total, family); id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [scene, format, busy, ready, jump]);

  async function create() {
    if (!scene || busy) return;
    if (!canRecordVideo()) { setError("Dieser Browser kann keine Videos erstellen. Nimm einen aktuellen Chrome oder Safari."); return; }
    cancelled.current = false;
    setError(""); setProgress(0); onBusy(true);
    try {
      const family = getComputedStyle(document.body).fontFamily;
      const view = canvasRef.current?.getContext("2d");
      const blob = await recordCanvas({
        width: size.width, height: size.height, seconds: reelSeconds(scene.segments),
        frame: (ctx, t) => {
          drawReel(ctx, scene, format, t, family);
          view?.drawImage(ctx.canvas, 0, 0);
        },
      }, setProgress, () => cancelled.current);
      if (!blob) return;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(blob);
      setVideo({ file: new File([blob], `oma-reel-${format}.${videoExt(blob)}`, { type: blob.type }), url: urlRef.current, key: scene.key });
    } catch (err) {
      console.error("[share] Reel", err);
      setError("Das Video konnte nicht erstellt werden. Versuch es in einem aktuellen Chrome oder Safari noch einmal.");
    } finally {
      setProgress(null); onBusy(false);
    }
  }

  const canShare = !!ready && typeof navigator.canShare === "function" && navigator.canShare({ files: [ready.file] });

  async function share() {
    if (!ready) return;
    try {
      await navigator.share({ files: [ready.file], text });
      onTrack("share");
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") toast.error("Teilen hat nicht geklappt – speichere das Video und lade es selbst hoch.");
    }
  }

  function download() {
    if (!ready) return;
    const a = document.createElement("a");
    a.href = ready.url; a.download = ready.file.name; a.click();
    onTrack("download");
  }

  const nothing = !pending && usable.length === 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="relative mx-auto w-full max-w-[17rem] overflow-hidden rounded-2xl border border-line bg-surface-2" style={{ aspectRatio: `${size.width} / ${size.height}` }}>
        {ready
          ? <video ref={videoRef} src={ready.url} controls playsInline muted loop autoPlay className="size-full" />
          : <canvas ref={canvasRef} width={size.width} height={size.height} role="img" className="size-full"
              aria-label={scene ? `Vorschau des Reels mit ${scene.segments.length} Teilen` : "Vorschau wird geladen"} />}
        {!scene && !nothing && <div className="absolute inset-0 grid place-items-center"><Loader2 className="size-6 animate-spin text-muted" /></div>}
        {nothing && <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-muted">Die Vorschau konnte nicht erstellt werden.</p>}
      </div>

      {busy && (
        <div className="space-y-2">
          <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label="Video wird erstellt"
            aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-primary" style={{ width: `${progress * 100}%` }} />
          </div>
          <p className="text-center text-xs text-muted">Video wird aufgenommen – lass diese Seite bitte offen.</p>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {!ready && (
          <button type="button" disabled={!scene} onClick={busy ? () => { cancelled.current = true; } : create}
            className={buttonClasses(busy ? "secondary" : "primary", "md", "w-full justify-center")}>
            {busy ? <><Loader2 className="size-4 animate-spin" /> Abbrechen</> : <><Clapperboard className="size-4" /> Video erstellen</>}
          </button>
        )}
        {ready && canShare && (
          <button type="button" onClick={share} className={buttonClasses("primary", "md", "w-full justify-center")}><Share className="size-4" /> Video teilen …</button>
        )}
        {ready && (
          <button type="button" onClick={download} className={buttonClasses(canShare ? "secondary" : "primary", "md", "w-full justify-center")}><Download className="size-4" /> Video speichern</button>
        )}
      </div>

      {error && <p className="text-center text-sm text-red-400" aria-live="polite">{error}</p>}
      {missing && !nothing && <p className="text-center text-xs text-muted">Ein Teil konnte nicht geladen werden und fehlt im Video.</p>}
      <p className="text-center text-xs text-subtle">
        {ready && !ready.file.type.includes("mp4")
          ? "Dein Browser hat ein WebM-Video erstellt. Instagram nimmt das nicht an – in einem aktuellen Chrome oder Safari entsteht MP4."
          : scene ? `Ca. ${Math.round(reelSeconds(scene.segments))} Sekunden, ohne Ton. Musik fügst du beim Hochladen hinzu.` : ""}
      </p>
    </div>
  );
}
