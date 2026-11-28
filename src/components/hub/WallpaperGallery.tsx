"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { ChevronLeft, ChevronRight, Download, Wand2, X } from "@/components/icons";
import { formatBytes, imageFormatLabel, isNewDownload, optimizedImageUrl } from "@/lib/hub-downloads";

export type GalleryItem = {
  id: string;
  title: string;
  description: string | null;
  fileUrl: string;
  fileSize: number;
  imageWidth: number | null;
  imageHeight: number | null;
  downloadCount: number;
  createdAt: string;
};

/**
 * Hintergrundbilder im OMA Hub: Kacheln mit kleiner Vorschau (Next-Bildoptimierer statt
 * Originaldatei — ein 4K-PNG wären sonst mehrere MB pro Kachel) und eine Großansicht mit
 * Blättern, Download und "Im Studio verwenden".
 */
export default function WallpaperGallery({ items }: { items: GalleryItem[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const close = useCallback(() => setOpenIdx(null), []);
  const step = useCallback((d: 1 | -1) => setOpenIdx((i) => (i === null ? i : (i + d + items.length) % items.length)), [items.length]);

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

  const open = openIdx !== null ? items[openIdx] : null;

  return (
    <>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((i, idx) => {
          const fmt = imageFormatLabel(i.imageWidth, i.imageHeight);
          return (
            <li key={i.id} className="group overflow-hidden rounded-card border border-line bg-surface shadow-card transition-colors hover:border-line-strong">
              <button type="button" onClick={() => setOpenIdx(idx)} className="relative block aspect-video w-full overflow-hidden bg-surface-2" aria-label={`${i.title} groß ansehen`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- verkleinerte Vorschau über den Bildoptimierer */}
                <img src={optimizedImageUrl(i.fileUrl, 640)} alt="" loading="lazy" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                <span className="absolute left-2 top-2 flex gap-1.5">
                  {isNewDownload(i.createdAt) && <Badge tone="primary" className="bg-primary text-primary-ink">Neu</Badge>}
                  {fmt && <Badge className="border-white/15 bg-black/60 text-white backdrop-blur">{fmt.device}</Badge>}
                </span>
              </button>
              <div className="flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-fg">{i.title}</p>
                  <p className="truncate text-xs text-subtle">
                    {fmt ? `${fmt.size} · ` : ""}{formatBytes(i.fileSize)}
                    {i.downloadCount > 0 ? ` · ${i.downloadCount}× geladen` : ""}
                  </p>
                </div>
                <a href={`/api/hub/downloads/${i.id}`} rel="nofollow" aria-label={`${i.title} herunterladen`}
                  className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-control bg-primary px-3 text-sm font-bold text-primary-ink hover:bg-primary-hover">
                  <Download className="size-4" />
                </a>
              </div>
            </li>
          );
        })}
      </ul>

      {open && (
        <div role="dialog" aria-modal="true" aria-label={open.title} className="fixed inset-0 z-[100] flex flex-col bg-black/90 backdrop-blur-sm" onClick={close}>
          <div className="flex items-center gap-3 p-3 text-white sm:p-4" onClick={(e) => e.stopPropagation()}>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{open.title}</p>
              <p className="truncate text-xs text-white/60">
                {[imageFormatLabel(open.imageWidth, open.imageHeight)?.size, imageFormatLabel(open.imageWidth, open.imageHeight)?.device, formatBytes(open.fileSize)].filter(Boolean).join(" · ")}
              </p>
            </div>
            <button type="button" onClick={close} aria-label="Schließen" className="grid size-10 place-items-center rounded-full hover:bg-white/10">
              <X className="size-5" />
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-16">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={open.id} src={optimizedImageUrl(open.fileUrl, 1920)} alt={open.title}
              className="max-h-full max-w-full rounded-control object-contain shadow-2xl" onClick={(e) => e.stopPropagation()} />
            {items.length > 1 && (
              <>
                <button type="button" aria-label="Vorheriges Bild" onClick={(e) => { e.stopPropagation(); step(-1); }}
                  className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white hover:bg-black/70 sm:left-4">
                  <ChevronLeft className="size-5" />
                </button>
                <button type="button" aria-label="Nächstes Bild" onClick={(e) => { e.stopPropagation(); step(1); }}
                  className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white hover:bg-black/70 sm:right-4">
                  <ChevronRight className="size-5" />
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 p-4" onClick={(e) => e.stopPropagation()}>
            {open.description && <p className="w-full text-center text-sm text-white/70">{open.description}</p>}
            <a href={`/api/hub/downloads/${open.id}`} rel="nofollow"
              className="inline-flex min-h-11 items-center gap-2 rounded-control bg-primary px-4 text-sm font-bold text-primary-ink hover:bg-primary-hover">
              <Download className="size-4" /> Herunterladen
            </a>
            <Link href={`/hub/wallpaper?bg=${open.id}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-control border border-white/20 px-4 text-sm font-bold text-white hover:bg-white/10">
              <Wand2 className="size-4" /> Im Studio verwenden
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
