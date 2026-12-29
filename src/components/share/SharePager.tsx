"use client";

import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "@/components/icons";

export interface PagerItem { id: string; label: string;
  /** undefined = lädt noch, null = konnte nicht erstellt werden */
  image: string | null | undefined }

/** Große Vorschau zum Wischen; mit Tastatur über die Pfeiltasten, sobald sie den Fokus hat */
export default function SharePager({ items, active, onShow }: { items: PagerItem[]; active: string; onShow: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const index = Math.max(0, items.findIndex(i => i.id === active));
  const spot = (el: HTMLDivElement) => Math.round(el.scrollLeft / Math.max(1, el.clientWidth));

  // Auswahl von außen (Miniatur, Pfeil, neue Reihenfolge). Beim Wischen stimmt die Stelle schon.
  useEffect(() => {
    const el = ref.current;
    if (el && spot(el) !== index) el.scrollTo({ left: index * el.clientWidth, behavior: "instant" });
  }, [index, items.length]);

  return (
    <div ref={ref} role="group" aria-roledescription="Bilderfolge" aria-label={`Vorschau, Bild ${index + 1} von ${items.length}`} tabIndex={items.length > 1 ? 0 : undefined}
      onScroll={e => { const item = items[spot(e.currentTarget)]; if (item && item.id !== active) onShow(item.id); }}
      onKeyDown={e => {
        const next = items[index + (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0)];
        if (!next || next.id === active) return;
        e.preventDefault();
        onShow(next.id);
      }}
      className="flex size-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map(i => (
        <div key={i.id} aria-hidden={i.id !== items[index].id} className="grid size-full shrink-0 snap-center snap-always place-items-center">
          {i.image
            // eslint-disable-next-line @next/next/no-img-element -- lokales Blob-Bild
            ? <img src={i.image} alt={`Vorschau: ${i.label}`} draggable={false} className="size-full object-cover" />
            : i.image === null ? <p className="p-4 text-center text-sm text-muted">Das Bild konnte nicht erstellt werden.</p>
            : <Loader2 className="size-6 animate-spin text-muted" />}
        </div>
      ))}
    </div>
  );
}

/** Punkte unter der Vorschau, am Computer mit Pfeilen */
export function PagerDots({ items, active, onShow }: { items: PagerItem[]; active: string; onShow: (id: string) => void }) {
  const index = Math.max(0, items.findIndex(i => i.id === active));
  const arrow = "hidden size-[44px] place-items-center rounded-control text-muted hover:text-fg disabled:opacity-30 md:grid";
  return (
    <div className="flex items-center justify-center gap-2">
      <button type="button" aria-label="Voriges Bild" disabled={index === 0} onClick={() => onShow(items[index - 1].id)} className={arrow}><ChevronLeft className="size-5" /></button>
      <div className="flex min-w-0 items-center gap-2 md:flex-col md:gap-1.5">
        <div aria-hidden className="flex gap-1.5">
          {items.map((i, n) => <span key={i.id} className={`h-1.5 rounded-full transition-all ${n === index ? "w-4 bg-primary" : "w-1.5 bg-muted/40"}`} />)}
        </div>
        <span className="max-w-full truncate text-xs text-muted">{items[index].label}</span>
      </div>
      <button type="button" aria-label="Nächstes Bild" disabled={index === items.length - 1} onClick={() => onShow(items[index + 1].id)} className={arrow}><ChevronRight className="size-5" /></button>
    </div>
  );
}
