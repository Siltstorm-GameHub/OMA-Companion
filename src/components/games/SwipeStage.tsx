"use client";

// ============================================
// SwipeStage: GameSwipe im Vollbild
// ============================================
// Füllt den Platz vom eigenen oberen Rand bis über die untere Navigation (bzw. den Fensterrand am Desktop)
// und sperrt solange das Scrollen der Seite — kein Runter-/Hochscrollen, kein Nachfedern beim Wischen.
// Handy quer: die Bühne füllt den Bildschirm, Kopfzeile und Navigation sind ausgeblendet (globals.css) (dort bliebe sonst kaum Platz für die Karte);
// hinaus geht es über den Pfeil in SwipeDeck.
// Ist das Fenster zu niedrig (MIN_HEIGHT), bleibt die Seite scrollbar und die Bühne behält die Mindesthöhe.

import { useEffect, useRef, useState, type ReactNode } from "react";

const MIN_HEIGHT = 360;
/** Am Desktop nicht beliebig hoch — die Karte bleibt handlich */
const MAX_HEIGHT = 860;
/** Luft zur unteren Navigation bzw. zum Fensterrand */
const GAP = 12;

/** Untere Kante, bis zu der die Bühne reichen darf (Bildschirmkoordinaten): Oberkante der Navigation, sonst
 *  der Fensterrand. Direkt an der Navigation gemessen statt „Fensterhöhe − Navi-Höhe“ — auf Android weichen
 *  innerHeight/visualViewport je nach Adressleiste und Systemleiste von der Lage fixer Elemente ab. */
function bottomLimit(): number {
  const viewport = Math.min(window.innerHeight, window.visualViewport?.height ?? window.innerHeight);
  const nav = document.querySelector<HTMLElement>("[data-bottom-nav]");
  const rect = nav?.getBoundingClientRect();
  // Ausgeblendet (Desktop) oder noch nicht gelayoutet: Fensterrand
  if (!rect || rect.height === 0) return viewport;
  return Math.min(viewport, rect.top);
}

export default function SwipeStage({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    window.scrollTo(0, 0);
    const root = document.documentElement;
    const prev = { overflow: root.style.overflow, overscroll: root.style.overscrollBehavior };

    const measure = () => {
      // Beide Werte in Bildschirmkoordinaten bei Scrollstand 0 (die Bühne sperrt das Scrollen ohnehin)
      const top = el.getBoundingClientRect().top + window.scrollY;
      const available = Math.floor(bottomLimit() + window.scrollY - top - GAP);
      const fits = available >= MIN_HEIGHT;
      setHeight(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, available)));
      const full = window.matchMedia("(max-height: 500px) and (orientation: landscape)").matches;
      root.style.overflow = fits || full ? "hidden" : prev.overflow;
      root.style.overscrollBehavior = fits || full ? "none" : prev.overscroll;
      if (fits || full) window.scrollTo(0, 0);
    };
    measure();
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    // Inhalt darüber (Kopf, Tabs, Bilder, Schriften) kann nach dem ersten Messen noch wachsen und die Bühne
    // nach unten schieben — dann neu messen, sonst rutscht ihr unterer Teil unter die Navigation
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => measure()) : null;
    ro?.observe(document.body);
    const nav = document.querySelector<HTMLElement>("[data-bottom-nav]");
    if (nav) ro?.observe(nav);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
      root.style.overflow = prev.overflow;
      root.style.overscrollBehavior = prev.overscroll;
    };
  }, []);

  return (
    <div ref={ref} data-swipe-stage style={{ height: height ?? MIN_HEIGHT }} className="min-h-0 short:fixed short:inset-0 short:z-50 short:!h-auto short:bg-canvas short:py-3 short:pr-[max(env(safe-area-inset-right),0.75rem)] short:pl-[max(env(safe-area-inset-left),0.75rem)]">
      {children}
    </div>
  );
}
