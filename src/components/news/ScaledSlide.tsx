"use client";
/* eslint-disable @next/next/no-img-element -- Profilbilder von Discord */

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { CountUp } from "@/components/CountUp";
import RankRing from "@/components/RankRing";
import { BRAND_LOGO } from "@/lib/brand";
import { getCosmeticOf } from "@/lib/cosmetics/catalog";
import { getFrameRing } from "@/lib/cosmetics/frame-style";
import { NEWS_FORMATS, type NewsFormat, type NewsPerson, type NewsSlide } from "@/lib/news/types";
import "@/components/stories/looks.css";
import NewsSlideCanvas from "./NewsSlideCanvas";
import { ringWidth, StaticLookAvatar } from "./look-avatar";

/**
 * Profilbild in der App: mit gekauftem Rahmen und Aura animiert (RankRing) — wie im Profil.
 * Folien sind immer dunkel, darum gelten die Farben des Dunkelmodus auch im hellen Design.
 */
export function domAvatar(p: NewsPerson, size: number, ring: string) {
  const frame = getCosmeticOf(p.look?.frame, "frame");
  const aura = getCosmeticOf(p.look?.aura, "aura");
  if (!frame && !aura) return <StaticLookAvatar person={p} size={size} ring={ring} />;
  const w = ringWidth(size);
  const inner = size - w * 2;
  const st = getFrameRing(frame).style as Record<string, string>;
  const dark = {
    "--rr-lc1": st["--rr-dc1"], "--rr-lc2": st["--rr-dc2"], "--rr-lc3": st["--rr-dc3"],
    "--rr-lglow": st["--rr-dglow"], "--rr-lglowc": st["--rr-dglowc"],
  } as CSSProperties;
  return (
    <RankRing look={p.look ?? {}} width={w} rounded="rounded-full" style={{ width: size, height: size, flexShrink: 0, ...dark }}>
      {p.image ? (
        <img src={p.image} alt="" width={inner} height={inner} style={{ width: inner, height: inner, objectFit: "cover", display: "block" }} />
      ) : (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: inner, height: inner, background: "#141a2a", fontSize: Math.round(size * 0.42), fontWeight: 800, color: "rgba(255,255,255,0.85)" }}>
          {p.name.slice(0, 1).toUpperCase()}
        </div>
      )}
    </RankRing>
  );
}

/**
 * Folie in fester Pixelgröße (1080×1920 bzw. 1920×1080), passend in den verfügbaren Platz skaliert.
 * Mit `fill` (Story): Ist der Platz schmaler als 9:16 (lange Handys), wächst die Folie in der Höhe mit,
 * statt oben und unten leere Streifen zu lassen.
 */
export default function ScaledSlide({
  slide, format, animate = true, showCta = false, position, className = "relative", fill = false,
}: {
  slide: NewsSlide;
  format: NewsFormat;
  animate?: boolean;
  showCta?: boolean;
  position?: { index: number; total: number };
  className?: string;
  fill?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ scale: 0, height: 0 });
  const size = NEWS_FORMATS[format];

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth, h = el.clientHeight;
      const tall = fill && format === "portrait" && w > 0 && h / w > size.height / size.width;
      const scale = tall ? w / size.width : Math.min(w / size.width, h / size.height);
      setView({ scale, height: tall ? Math.floor(h / scale) : size.height });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size.width, size.height, fill, format]);

  const { scale, height } = view;
  return (
    <div ref={box} className={`grid place-items-center overflow-hidden ${className}`}>
      <div style={{ width: size.width * scale, height: height * scale, position: "relative" }}>
        {scale > 0 && (
          <div style={{ position: "absolute", top: 0, left: 0, transform: `scale(${scale})`, transformOrigin: "top left" }}>
            <NewsSlideCanvas
              key={slide.key}
              slide={slide}
              format={format}
              height={height}
              logo={BRAND_LOGO}
              animate={animate}
              showCta={showCta}
              position={position}
              fontFamily="var(--font-display, 'Space Grotesk', sans-serif)"
              renderValue={animate ? v => <CountUp to={v} duration={1200} /> : undefined}
              renderAvatar={domAvatar}
            />
          </div>
        )}
      </div>
    </div>
  );
}
