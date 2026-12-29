"use client";

import { Reorder, useDragControls } from "motion/react";
import { Check, ChevronLeft, ChevronRight, Clapperboard, GripVertical, Loader2 } from "@/components/icons";

export interface StripItem {
  id:     string;
  label:  string;
  /** Kleines Bild; undefined = lädt noch, null = nicht verfügbar */
  image:  string | null | undefined;
  /** Animierter Verlauf statt Bild */
  animated: boolean;
  /** Position unter den ausgewählten (ab 1); 0 = nicht ausgewählt */
  nr:     number;
}

function Thumb({ item, active, editable, disabled, ratio, onShow, onToggle }: {
  item: StripItem; active: boolean; editable: boolean; disabled: boolean; ratio: string; onShow: () => void; onToggle: () => void;
}) {
  const controls = useDragControls();
  const on = item.nr > 0;
  return (
    <Reorder.Item as="li" value={item.id} dragListener={false} dragControls={controls} className="relative w-24 shrink-0">
      <button type="button" onClick={onShow} disabled={disabled} aria-pressed={active} aria-label={`${item.label} ansehen`} className="block w-full rounded-xl text-left disabled:opacity-60">
        <span className={`relative grid w-full place-items-center overflow-hidden rounded-xl border-2 bg-surface transition-colors ${active ? "border-primary" : "border-line"}`} style={{ aspectRatio: ratio }}>
          {item.animated ? <Clapperboard className="size-7 text-primary-fg" />
            // eslint-disable-next-line @next/next/no-img-element -- lokales Blob-Bild
            : item.image ? <img src={item.image} alt="" draggable={false} className={`size-full object-cover transition-opacity ${on ? "" : "opacity-40"}`} />
            : item.image === undefined ? <Loader2 className="size-5 animate-spin text-muted" /> : <span className="px-1 text-center text-[11px] text-muted">Nicht verfügbar</span>}
        </span>
        <span className={`mt-1 block truncate text-center text-xs font-semibold ${active ? "text-fg" : "text-muted"}`}>{item.label}</span>
      </button>
      {editable && (
        <>
          <button type="button" role="checkbox" aria-checked={on} aria-label={`${item.label} auswählen`} disabled={disabled} onClick={onToggle} className="absolute right-0 top-0 grid size-[44px] place-items-center">
            <span className={`grid size-6 place-items-center rounded-full border-2 text-xs font-bold tabular-nums shadow ${on ? "border-primary bg-primary text-primary-ink" : "border-white/70 bg-black/50"}`}>{on && item.nr}</span>
          </button>
          {/* Nur Maus und Finger; mit der Tastatur geht es über „Früher“ und „Später“ */}
          <span aria-hidden onPointerDown={e => { if (!disabled) { e.preventDefault(); controls.start(e); } }}
            className="absolute left-0 top-0 grid size-[44px] cursor-grab touch-none place-items-center active:cursor-grabbing">
            <span className="grid size-6 place-items-center rounded-full bg-black/60 text-white"><GripVertical className="size-3.5" /></span>
          </span>
        </>
      )}
      {!editable && on && <span aria-hidden className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-primary text-primary-ink"><Check className="size-3" /></span>}
    </Reorder.Item>
  );
}

/** Folien als wischbare Leiste. editable: auswählen, ziehen und mit den Pfeilknöpfen verschieben. */
export default function ShareStrip({ items, active, editable, disabled, ratio, onShow, onToggle, onOrder }: {
  items: StripItem[]; active: string; editable: boolean; disabled: boolean; ratio: string;
  onShow: (id: string) => void; onToggle: (id: string) => void; onOrder: (ids: string[]) => void;
}) {
  const ids = items.map(i => i.id);
  // Getauscht wird mit dem nächsten ausgewählten Nachbarn; Abgewähltes dazwischen zählt nicht mit
  const chosen = items.filter(i => i.nr > 0);
  const spot = chosen.findIndex(i => i.id === active);
  const move = (by: -1 | 1) => {
    const other = chosen[spot + by];
    if (!other) return;
    const next = [...ids], a = ids.indexOf(active), b = ids.indexOf(other.id);
    [next[a], next[b]] = [next[b], next[a]];
    onOrder(next);
  };
  const arrow = "inline-flex min-h-[44px] items-center gap-1 rounded-control border border-line px-3 text-sm font-semibold text-muted hover:text-fg disabled:opacity-40";
  return (
    <div className="flex flex-col gap-2">
      <Reorder.Group as="ul" axis="x" values={ids} onReorder={next => { if (editable) onOrder(next); }} aria-label="Folien" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
        {items.map(i => <Thumb key={i.id} item={i} active={i.id === active} editable={editable} disabled={disabled} ratio={ratio} onShow={() => onShow(i.id)} onToggle={() => onToggle(i.id)} />)}
      </Reorder.Group>
      {editable && chosen.length > 1 && spot >= 0 && (
        <div role="group" aria-label={`${chosen[spot].label} verschieben`} className="flex items-center justify-between gap-2">
          <button type="button" disabled={disabled || spot === 0} onClick={() => move(-1)} className={arrow}><ChevronLeft className="size-4" /> Früher</button>
          <span className="min-w-0 truncate text-sm font-semibold text-fg">{chosen[spot].label}</span>
          <button type="button" disabled={disabled || spot === chosen.length - 1} onClick={() => move(1)} className={arrow}>Später <ChevronRight className="size-4" /></button>
        </div>
      )}
    </div>
  );
}
