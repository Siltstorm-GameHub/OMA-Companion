"use client";

import { useEffect, useRef, useState } from "react";
import { BRAND_LOGO } from "@/lib/brand";
import type { SeriesId } from "@/lib/content/series";
import type { ContentSettings, ContentSlide } from "@/lib/content/types";
import "@/components/stories/looks.css";
import { CONTENT_SIZES, type ContentFormat } from "./kit";
import SeriesCanvas from "./SeriesCanvas";

/** Folie der Redaktion in der App, auf die verfügbare Breite skaliert */
export default function ScaledSeries({ series, slide, format, episode = null, position, settings, className = "" }: {
  series: SeriesId; slide: ContentSlide; format: ContentFormat; episode?: number | null; position: { index: number; total: number }; settings: ContentSettings; className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const { width, height } = CONTENT_SIZES[format];
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / width);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={box} className={`relative overflow-hidden ${className}`} style={{ aspectRatio: `${width} / ${height}` }}>
      {scale > 0 && (
        <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `scale(${scale})` }}>
          <SeriesCanvas series={series} slide={slide} format={format} logo={BRAND_LOGO} episode={episode} position={position} handle={settings.handle} link={settings.link} />
        </div>
      )}
    </div>
  );
}
