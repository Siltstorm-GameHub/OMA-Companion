"use client";

import { useEffect, useRef, useState } from "react";
import { CountUp } from "@/components/CountUp";
import { BRAND_LOGO } from "@/lib/brand";
import { NEWS_FORMATS, type NewsFormat, type NewsSlide } from "@/lib/news/types";
import NewsSlideCanvas from "./NewsSlideCanvas";

/**
 * Folie in fester Pixelgröße (1080×1920 bzw. 1920×1080), passend in den verfügbaren Platz skaliert.
 * Der Rahmen hält das Seitenverhältnis; die Folie wird per transform verkleinert.
 */
export default function ScaledSlide({
  slide, format, animate = true, showCta = false, position, className = "relative",
}: {
  slide: NewsSlide;
  format: NewsFormat;
  animate?: boolean;
  showCta?: boolean;
  position?: { index: number; total: number };
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const size = NEWS_FORMATS[format];

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const update = () => setScale(Math.min(el.clientWidth / size.width, el.clientHeight / size.height));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size.width, size.height]);

  return (
    <div ref={box} className={`grid place-items-center overflow-hidden ${className}`}>
      <div style={{ width: size.width * scale, height: size.height * scale, position: "relative" }}>
        {scale > 0 && (
          <div style={{ position: "absolute", top: 0, left: 0, transform: `scale(${scale})`, transformOrigin: "top left" }}>
            <NewsSlideCanvas
              key={slide.key}
              slide={slide}
              format={format}
              logo={BRAND_LOGO}
              animate={animate}
              showCta={showCta}
              position={position}
              fontFamily="var(--font-display, 'Space Grotesk', sans-serif)"
              renderValue={animate ? v => <CountUp to={v} duration={1200} /> : undefined}
            />
          </div>
        )}
      </div>
    </div>
  );
}
