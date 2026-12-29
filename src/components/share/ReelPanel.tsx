"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Clapperboard, Download, Loader2, Share } from "@/components/icons";
import { SHARE_FORMATS, type ShareAction, type ShareFormat, type ShareKind } from "@/lib/share-card/kinds";
import { isAnimated, reelAt, reelSeconds, reelSegments, type ReelPart, type ReelSegment, type ReelTempo } from "@/lib/share-card/reel";
import { raceSeconds, type RaceData } from "@/lib/share-card/series-race";
import type { TargetInfo } from "@/lib/share-card/share-targets";
import { canRecordVideo, recordCanvas, videoExt } from "./canvas-video";
import { drawJourney, drawRace, loadRaceImages, type RaceImages } from "./race-canvas";
import { shareButton, ShareLayout } from "./ShareLayout";
import { drawReveal, loadCardFont, prepareReveal, type Reveal } from "./slide-canvas";

/** Ein Teil des Reels. preview: Bildadresse, undefined = lädt noch, null = konnte nicht erstellt werden. */
export interface ReelItem { id: string; part: ReelPart; preview?: string | null;
  /** Kästen der Folie nacheinander zeigen, mit den Zahlen zum Hochzählen (leer = keine) */
  reveal?: string[] }

type Race = { data: RaceData; images: RaceImages };
type Scene = { key: string; ids: string[]; images: (HTMLImageElement | null)[]; segments: ReelSegment[]; race: Race | null;
  /** Rahmen ohne Inhalt */
  base: HTMLImageElement | null; reveals: (Reveal | null)[] };

const loadImage = (src: string) => new Promise<HTMLImageElement | null>(resolve => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});

function drawReel(ctx: CanvasRenderingContext2D, scene: Scene, format: ShareFormat, t: number) {
  const { width, height } = SHARE_FORMATS[format];
  const { index, local, next, mix } = reelAt(scene.segments, t);
  const draw = (i: number, at: number, alpha: number) => {
    const img = scene.images[i];
    if (!img) {
      if (!scene.race) return;
      // Das Tempo dehnt den Abschnitt, die Animation selbst rechnet immer in ihrer eigenen Länge
      const own = at * raceSeconds(scene.race.data.steps.length) / scene.segments[i].seconds;
      (scene.segments[i].part === "journey" ? drawJourney : drawRace)(ctx, scene.race.data, scene.race.images, scene.base, format, own);
      return;
    }
    const reveal = scene.reveals[i];
    if (reveal && scene.base) { drawReveal(ctx, img, scene.base, reveal, at, scene.segments[i].seconds, alpha); return; }
    // Leichter Zoom, damit stehende Folien nicht wie eingefroren wirken
    const zoom = 1 + 0.03 * (at / scene.segments[i].seconds);
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (width - width * zoom) / 2, (height - height * zoom) / 2, width * zoom, height * zoom);
    ctx.globalAlpha = 1;
  };
  if (next === null) { draw(index, local, 1); return; }
  // Animationen decken immer voll, liegt beim Überblenden also unten
  if (scene.images[next]) { draw(index, local, 1); draw(next, 0, mix); }
  else { draw(next, 0, 1); draw(index, local, 1 - mix); }
}

/**
 * Video im Teilen-Dialog, auf Wunsch über den eigenen Weg: die ausgewählten Folien und der animierte Verlauf in einem Video.
 * Die Vorschau läuft live auf einem Canvas, das Video entsteht im Browser. Teilen ist ein eigener Klick,
 * weil Safari navigator.share nur direkt danach erlaubt.
 */
export default function ReelPanel({ kind, targetId, target, format, tempo, text, items, baseUrl, jump, onTrack, onBusy, children }: {
  kind: ShareKind; targetId: string; target: TargetInfo; format: ShareFormat; tempo: ReelTempo; text: string;
  items: ReelItem[];
  /** Rahmen ohne Inhalt, auf dem Animationen und Folien aufbauen */
  baseUrl: string;
  /** Vorschau an diesen Teil springen lassen; n zählt hoch, damit derselbe Teil erneut geht */
  jump: { id: string; n: number } | null;
  onTrack: (action: ShareAction) => void;
  /** Während der Aufnahme dürfen Format und Auswahl nicht wechseln */
  onBusy: (busy: boolean) => void;
  /** Einstellungen neben bzw. unter der Vorschau */
  children?: ReactNode;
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
  /** Aufbereitete Folien je Bildadresse, damit Umsortieren nichts neu berechnet */
  const revealCache = useRef(new Map<string, Reveal | null>());
  const size = SHARE_FORMATS[format];
  const busy = progress !== null;

  const wantsRace = items.some(i => isAnimated(i.part));
  const pending = items.some(i => (isAnimated(i.part) ? !race && !raceFailed : i.preview === undefined));
  const usable = items.filter(i => (isAnimated(i.part) ? !!race : !!i.preview));
  const key = pending ? "" : JSON.stringify([`${format} ${tempo}`, usable.map(i => [i.id, i.part, i.preview ?? "", i.reveal ?? null])]);
  const scene = loaded && loaded.key === key ? loaded : null;
  // Für ein anderes Ziel kann dasselbe Video zu groß sein
  const ready = video && video.key === key && video.file.size <= (target.maxMb ?? Infinity) * 1_000_000 ? video : null;
  const missing = !pending && usable.length < items.length;

  useEffect(() => {
    cancelled.current = false;
    return () => { cancelled.current = true; if (urlRef.current) URL.revokeObjectURL(urlRef.current); };
  }, []);

  useEffect(() => {
    if (!wantsRace || race) return;
    let off = false;
    fetch(`/api/share/${kind}/${encodeURIComponent(targetId)}/race`)
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<RaceData>; })
      .then(async data => { const images = await loadRaceImages(data); if (!off) setRace({ data, images }); })
      .catch(() => { if (!off) setRaceFailed(true); });
    return () => { off = true; };
  }, [wantsRace, race, kind, targetId]);

  // Bilder der Folien laden und den Ablauf festlegen
  useEffect(() => {
    if (!key) return;
    let off = false;
    const [, list] = JSON.parse(key) as [string, [string, ReelPart, string, string[] | null][]];
    if (list.length === 0) return;
    void Promise.all([loadImage(baseUrl), loadCardFont(), ...list.map(([, part, src]) => (isAnimated(part) ? null : loadImage(src)))]).then(([base, , ...rest]) => {
      const images = rest as (HTMLImageElement | null)[];
      if (off) return;
      const keep = list.map((_, i) => i).filter(i => isAnimated(list[i][1]) || images[i]);
      if (keep.length === 0) return;
      const cache = revealCache.current;
      const reveals = keep.map(i => {
        const img = images[i], values = list[i][3], src = list[i][2];
        if (!img || !base || !values) return null;
        if (!cache.has(src)) cache.set(src, prepareReveal(img, base, values, format));
        return cache.get(src) ?? null;
      });
      setScene({
        key, race, base, reveals, ids: keep.map(i => list[i][0]), images: keep.map(i => images[i]),
        segments: reelSegments(keep.map(i => list[i][1]), race ? raceSeconds(race.data.steps.length) : 0, tempo),
      });
    });
    return () => { off = true; };
  }, [key, race, tempo, baseUrl, format]);

  // Vorschau in Dauerschleife; wer weniger Bewegung möchte, sieht ein stehendes Bild
  useEffect(() => {
    if (!scene || busy) return;
    const target = jump ? scene.segments[scene.ids.indexOf(jump.id)] : undefined;
    if (ready) { if (target && videoRef.current) videoRef.current.currentTime = target.start; return; }
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const total = reelSeconds(scene.segments);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const seg = target ?? scene.segments[0];
      // Fertigen Stand zeigen, kurz vor der Überblendung
      drawReel(ctx, scene, format, seg.start + seg.seconds - 0.6);
      return;
    }
    let id = 0;
    const start = performance.now() - (target?.start ?? 0) * 1000;
    const tick = () => { drawReel(ctx, scene, format, ((performance.now() - start) / 1000) % total); id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [scene, format, busy, ready, jump]);

  async function create() {
    if (!scene || busy) return;
    if (!canRecordVideo()) { setError("Dieser Browser kann keine Videos erstellen. Nimm einen aktuellen Chrome oder Safari."); return; }
    cancelled.current = false;
    setError(""); setProgress(0); onBusy(true);
    try {
      const view = canvasRef.current?.getContext("2d");
      const blob = await recordCanvas({
        maxMb: target.maxMb,
        width: size.width, height: size.height, seconds: reelSeconds(scene.segments),
        frame: (ctx, t) => {
          drawReel(ctx, scene, format, t);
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

  const preview = (
    <>
      {ready
        ? <video ref={videoRef} src={ready.url} controls playsInline muted loop autoPlay className="size-full" />
        : <canvas ref={canvasRef} width={size.width} height={size.height} role="img" className="size-full"
            aria-label={scene ? `Vorschau des Reels mit ${scene.segments.length} Teilen` : "Vorschau wird geladen"} />}
      {!scene && !nothing && <div className="absolute inset-0 grid place-items-center"><Loader2 className="size-6 animate-spin text-muted" /></div>}
      {nothing && <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-muted">Die Vorschau konnte nicht erstellt werden.</p>}
    </>
  );

  const actions = (
    <>
      {busy && (
        <>
          <div className="h-2 overflow-hidden rounded-full bg-surface" role="progressbar" aria-label="Video wird erstellt"
            aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-primary" style={{ width: `${progress * 100}%` }} />
          </div>
          <p className="text-center text-xs text-muted">Video wird erstellt – lass diese Seite bitte offen.</p>
        </>
      )}
      {error && <p className="text-center text-sm text-red-400" aria-live="polite">{error}</p>}
      {!ready && (
        <button type="button" disabled={!scene} onClick={busy ? () => { cancelled.current = true; } : create}
          className={shareButton(busy ? "secondary" : "primary", "w-full")}>
          {busy ? <><Loader2 className="size-4 animate-spin" /> Abbrechen</> : <><Clapperboard className="size-4" /> Video erstellen{scene ? ` (${Math.round(reelSeconds(scene.segments))} Sek.)` : ""}</>}
        </button>
      )}
      {ready && (
        <div className="flex gap-2">
          {canShare && <button type="button" onClick={share} className={shareButton("primary", "flex-1")}><Share className="size-4" /> Teilen …</button>}
          <button type="button" onClick={download} className={shareButton(canShare ? "secondary" : "primary", "flex-1")}><Download className="size-4" /> {canShare ? "Speichern" : "Video speichern"}</button>
        </div>
      )}
    </>
  );

  return (
    <ShareLayout ratio={`${size.width} / ${size.height}`} preview={preview} actions={actions}>
      {children}
      {missing && !nothing && <p className="text-xs text-muted">Ein Teil konnte nicht geladen werden und fehlt im Video.</p>}
      {ready && !ready.file.type.includes("mp4") && (
        <p className="text-xs text-muted">
          {`Dein Browser hat ein WebM-Video erstellt. ${target.label} nimmt das womöglich nicht an – in einem aktuellen Chrome oder Safari entsteht MP4.`}
        </p>
      )}
    </ShareLayout>
  );
}
