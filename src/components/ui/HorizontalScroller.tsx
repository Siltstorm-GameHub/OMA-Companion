"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "@/components/icons";

/**
 * Seitlich scrollbare Leiste. Auf Touch wird gewischt; ab sm erscheinen Pfeil-Knöpfe an den Rändern,
 * solange es in die jeweilige Richtung noch etwas zu sehen gibt (Maus-Nutzer können sonst kaum
 * seitlich scrollen). Die Kinder bestimmen ihre Breite selbst (shrink-0 + snap-start).
 */
export default function HorizontalScroller({ children, className = "", label }: {
  children: React.ReactNode;
  className?: string;
  label?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update]);

  const scroll = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  const btn = "absolute top-1/2 z-10 hidden -translate-y-1/2 items-center justify-center rounded-full border border-line bg-canvas/90 p-2 text-fg shadow-md transition-colors hover:bg-surface-2 sm:flex";
  return (
    <div className="relative">
      <div ref={ref} onScroll={update} className={`flex snap-x snap-mandatory overflow-x-auto scrollbar-none ${className}`}>
        {children}
      </div>
      {canLeft && (
        <button type="button" onClick={() => scroll(-1)} aria-label={label ? `${label}: zurück` : "Zurück"} className={`${btn} -left-3`}>
          <ChevronLeft className="size-4" aria-hidden />
        </button>
      )}
      {canRight && (
        <button type="button" onClick={() => scroll(1)} aria-label={label ? `${label}: weiter` : "Weiter"} className={`${btn} -right-3`}>
          <ChevronRight className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}
