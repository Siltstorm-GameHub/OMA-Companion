"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, Wand2, X } from "@/components/icons";
import { cn } from "@/lib/utils";
import { formatBytes, formatChipLabel, imageFormatLabel, isNewDownload, optimizedImageUrl } from "@/lib/hub-downloads";

export type GalleryFormat = {
  id: string;
  fileUrl: string;
  fileSize: number;
  imageWidth: number | null;
  imageHeight: number | null;
};

/** Ein Motiv mit seinen Formaten (sortiert: Desktop → Ultrawide → Handy). */
export type GalleryMotif = {
  id: string;
  title: string;
  description: string | null;
  createdAt: string;
  downloadCount: number;
  formats: GalleryFormat[];
  /** Format-ID fürs Wallpaper-Studio (am liebsten Desktop) */
  studioId: string;
};

const downloadHref = (id: string) => `/api/hub/downloads/${id}`;
const isPortrait = (f: GalleryFormat) => !!f.imageWidth && !!f.imageHeight && f.imageHeight > f.imageWidth;
const formatTitle = (f: GalleryFormat) => [imageFormatLabel(f.imageWidth, f.imageHeight)?.size, formatBytes(f.fileSize)].filter(Boolean).join(" · ");

/**
 * Hintergrundbilder im OMA Hub: eine Kachel je Motiv mit kleiner Vorschau (Next-Bildoptimierer statt
 * Originaldatei) und den Formaten als Download-Knöpfe (4K, Ultrawide, Handy …). Die Großansicht
 * zeigt das gewählte Format, mit Blättern, Download und "Im Studio verwenden".
 */
export default function WallpaperGallery({ motifs }: { motifs: GalleryMotif[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const [formatIdx, setFormatIdx] = useState(0);
  const close = useCallback(() => setOpenIdx(null), []);
  const step = useCallback((d: 1 | -1) => {
    setOpenIdx((i) => (i === null ? i : (i + d + motifs.length) % motifs.length));
    setFormatIdx(0);
  }, [motifs.length]);

  useEffect(() => {
    if (openIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prevOverflow; };
  }, [openIdx, close, step]);

  const open = openIdx !== null ? motifs[openIdx] : null;
  const openFormat = open ? open.formats[Math.min(formatIdx, open.formats.length - 1)] : null;

  return (
    <>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {motifs.map((m, idx) => {
          const preview = m.formats[0];
          const single = m.formats.length === 1;
          return (
            <li key={m.id} className="group flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-card transition-colors hover:border-line-strong">
              <button type="button" onClick={() => { setOpenIdx(idx); setFormatIdx(0); }}
                className="relative block aspect-video w-full overflow-hidden bg-surface-2" aria-label={`${m.title} groß ansehen`}>
                {isPortrait(preview) ? (
                  // Hochformat (nur Handy): ganz zeigen, dahinter unscharf als Füllung
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- verkleinerte Vorschau über den Bildoptimierer */}
                    <img src={optimizedImageUrl(preview.fileUrl, 640)} alt="" loading="lazy" aria-hidden className="absolute inset-0 size-full scale-110 object-cover opacity-60 blur-xl" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={optimizedImageUrl(preview.fileUrl, 640)} alt="" loading="lazy" className="relative mx-auto h-full w-auto object-contain shadow-2xl transition-transform duration-300 group-hover:scale-[1.03]" />
                  </>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- verkleinerte Vorschau über den Bildoptimierer
                  <img src={optimizedImageUrl(preview.fileUrl, 640)} alt="" loading="lazy" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                )}
                <span className="absolute left-2 top-2 flex gap-1.5">
                  {isNewDownload(m.createdAt) && (
                    <span className="inline-flex items-center rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-ink">Neu</span>
                  )}
                  {!single && (
                    <span className="inline-flex items-center rounded-full border border-white/15 bg-black/60 px-2 py-0.5 text-xs font-semibold text-white backdrop-blur">
                      {m.formats.length} Formate
                    </span>
                  )}
                </span>
              </button>
              <div className="flex flex-1 flex-col gap-2.5 p-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-fg">{m.title}</p>
                  {m.downloadCount > 0 && <p className="text-xs text-subtle">{m.downloadCount}× geladen</p>}
                </div>
                {/* Format wählen = direkt herunterladen */}
                <div className="mt-auto flex flex-wrap gap-1.5" role="group" aria-label={`${m.title} herunterladen`}>
                  {m.formats.map((f) => (
                    <a key={f.id} href={downloadHref(f.id)} rel="nofollow" title={formatTitle(f)}
                      aria-label={`${m.title} als ${formatChipLabel(f.imageWidth, f.imageHeight)} herunterladen (${formatTitle(f)})`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-control border border-primary/40 bg-primary-soft px-2.5 text-xs font-bold text-primary-fg hover:border-primary hover:bg-primary hover:text-primary-ink">
                      <Download className="size-3.5" />
                      {formatChipLabel(f.imageWidth, f.imageHeight)}
                    </a>
                  ))}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {open && openFormat && (
        <div role="dialog" aria-modal="true" aria-label={open.title} className="fixed inset-0 z-[100] flex flex-col bg-black/90 backdrop-blur-sm" onClick={close}>
          <div className="flex items-center gap-3 p-3 text-white sm:p-4" onClick={(e) => e.stopPropagation()}>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{open.title}</p>
              <p className="truncate text-xs text-white/60">{formatTitle(openFormat)}</p>
            </div>
            <button type="button" onClick={close} aria-label="Schließen" className="grid size-10 place-items-center rounded-full hover:bg-white/10">
              <X className="size-5" />
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-16">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={openFormat.id} src={optimizedImageUrl(openFormat.fileUrl, 1920)} alt={open.title}
              className="max-h-full max-w-full rounded-control object-contain shadow-2xl" onClick={(e) => e.stopPropagation()} />
            {motifs.length > 1 && (
              <>
                <button type="button" aria-label="Vorheriges Motiv" onClick={(e) => { e.stopPropagation(); step(-1); }}
                  className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white hover:bg-black/70 sm:left-4">
                  <ChevronLeft className="size-5" />
                </button>
                <button type="button" aria-label="Nächstes Motiv" onClick={(e) => { e.stopPropagation(); step(1); }}
                  className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white hover:bg-black/70 sm:right-4">
                  <ChevronRight className="size-5" />
                </button>
              </>
            )}
          </div>

          <div className="flex flex-col items-center gap-3 p-4" onClick={(e) => e.stopPropagation()}>
            {open.description && <p className="text-center text-sm text-white/70">{open.description}</p>}
            {open.formats.length > 1 && (
              <div className="inline-flex rounded-control border border-white/15 bg-white/5 p-1" role="radiogroup" aria-label="Format">
                {open.formats.map((f, i) => (
                  <button key={f.id} type="button" role="radio" aria-checked={f.id === openFormat.id} onClick={() => setFormatIdx(i)}
                    className={cn(
                      "min-h-9 rounded-[calc(var(--radius-control)-4px)] px-3 text-sm font-semibold transition-colors",
                      f.id === openFormat.id ? "bg-white text-black" : "text-white/75 hover:text-white",
                    )}>
                    {formatChipLabel(f.imageWidth, f.imageHeight)}
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <a href={downloadHref(openFormat.id)} rel="nofollow"
                className="inline-flex min-h-11 items-center gap-2 rounded-control bg-primary px-4 text-sm font-bold text-primary-ink hover:bg-primary-hover">
                <Download className="size-4" /> {formatChipLabel(openFormat.imageWidth, openFormat.imageHeight)} herunterladen
              </a>
              <Link href={`/hub/wallpaper?bg=${open.studioId}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-control border border-white/20 px-4 text-sm font-bold text-white hover:bg-white/10">
                <Wand2 className="size-4" /> Im Studio verwenden
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
