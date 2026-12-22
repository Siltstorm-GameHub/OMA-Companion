"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  frameOf, overridesFor, resolveLayout, snapMove, withOverride,
  type Box, type ElementKey, type WallpaperDesign,
} from "@/lib/wallpaper/design";
import {
  drawBackdrop, drawElements,
  type ElementBoxes, type FontFamilies, type WallpaperImages, type WallpaperProfile,
} from "@/lib/wallpaper/render";

import DeviceOverlay, { type DeviceView } from "./DeviceOverlay";

const PREVIEW_MAX = 1280;
const LABELS: Record<ElementKey, string> = { photo: "Profilbild", text: "Name", logo: "OMA-Logo" };
const clampScale = (s: number) => Math.max(0.3, Math.min(3, s));

export function previewSize(w: number, h: number) {
  const scale = Math.min(1, PREVIEW_MAX / Math.max(w, h));
  return { w: Math.round(w * scale), h: Math.round(h * scale) };
}

type Gesture = {
  key: ElementKey; mode: "move" | "resize"; px: number; py: number;
  box: Box; x: number; y: number; scale: number;
};

/** Vorschau mit anfassbaren Elementen: ziehen, an der Ecke skalieren, mit den Pfeiltasten verschieben. */
export default function StudioPreview({
  design, onChange, format, images, profile, fonts, selected, onSelect, onBoxes, device,
}: {
  design: WallpaperDesign;
  onChange: (next: WallpaperDesign) => void;
  format: { w: number; h: number };
  images: WallpaperImages;
  profile: WallpaperProfile;
  fonts: FontFamilies | null;
  selected: ElementKey | null;
  onSelect: (key: ElementKey | null) => void;
  onBoxes: (boxes: ElementBoxes) => void;
  /** Was auf dem Gerät davor liegt (nur Ansicht) */
  device: DeviceView | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const backdrop = useRef<{ key: unknown[]; canvas: HTMLCanvasElement } | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const [boxes, setBoxes] = useState<ElementBoxes>({});
  const [guides, setGuides] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const { w, h } = previewSize(format.w, format.h);
  const portrait = h > w;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !fonts) return;
    const raf = requestAnimationFrame(() => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      // Hintergrund nur neu zeichnen, wenn sich dort etwas ändert — so bleibt das Ziehen flüssig
      const key = [w, h, design.background, design.colors, design.layout, design.dim, design.zoom, design.offsetX, design.offsetY, images.photo, images.scene];
      if (!backdrop.current || key.some((v, i) => v !== backdrop.current!.key[i])) {
        const layer = backdrop.current?.canvas ?? document.createElement("canvas");
        layer.width = w; layer.height = h;
        const bctx = layer.getContext("2d");
        if (!bctx) return;
        drawBackdrop(bctx, w, h, design, images);
        backdrop.current = { key, canvas: layer };
      }
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      ctx.drawImage(backdrop.current.canvas, 0, 0);
      const next = drawElements(ctx, w, h, design, images, profile, fonts);
      setBoxes(next);
      onBoxes(next);
    });
    return () => cancelAnimationFrame(raf);
  }, [design, images, profile, fonts, w, h, onBoxes]);

  const o = frameOf(w, h), own = overridesFor(design, o);

  const start = (e: React.PointerEvent<HTMLElement>, key: ElementKey, mode: Gesture["mode"]) => {
    const box = boxes[key];
    if (!box || e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const at = resolveLayout(design, w, h)[key];
    gesture.current = { key, mode, px: e.clientX, py: e.clientY, box, x: at.x, y: at.y, scale: own[key]?.scale ?? 1 };
    onSelect(key);
  };

  const move = (e: React.PointerEvent<HTMLElement>) => {
    const g = gesture.current, rect = canvasRef.current?.getBoundingClientRect();
    if (!g || !rect) return;
    const k = w / rect.width;
    if (g.mode === "resize") {
      const cx = rect.left + (g.box.x + g.box.w / 2) / k, cy = rect.top + (g.box.y + g.box.h / 2) / k;
      const from = Math.max(8, Math.hypot(g.px - cx, g.py - cy)), to = Math.hypot(e.clientX - cx, e.clientY - cy);
      onChange(withOverride(design, o, g.key, { scale: clampScale(g.scale * (to / from)) }));
      return;
    }
    const dx = (e.clientX - g.px) * k, dy = (e.clientY - g.py) * k;
    if (Math.hypot(dx, dy) < 3 * k && !own[g.key]) return;
    const s = snapMove(g.box, dx, dy, w, h, 8 * k);
    setGuides({ x: s.gx, y: s.gy });
    onChange(withOverride(design, o, g.key, { x: (g.x + s.dx) / w, y: (g.y + s.dy) / h }));
  };

  const end = useCallback(() => { gesture.current = null; setGuides({ x: null, y: null }); }, []);

  const onKey = (e: React.KeyboardEvent, key: ElementKey) => {
    const box = boxes[key];
    const dir = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
    if (e.key === "Escape") { onSelect(null); return; }
    if (!box || !dir) return;
    e.preventDefault();
    const step = (e.shiftKey ? 40 : 8) * (Math.min(w, h) / 1000);
    const s = snapMove(box, dir[0] * step, dir[1] * step, w, h, 0);
    const at = resolveLayout(design, w, h)[key];
    onSelect(key);
    onChange(withOverride(design, o, key, { x: (at.x + s.dx) / w, y: (at.y + s.dy) / h }));
  };

  const pct = (v: number, total: number) => `${(v / total) * 100}%`;

  return (
    <div className="flex items-center justify-center overflow-hidden rounded-card border border-line bg-surface-2 p-2 sm:p-3">
      <div
        className={`relative ${portrait ? "h-[36vh] lg:h-[70vh]" : "w-full"}`}
        style={{ aspectRatio: `${w} / ${h}` }}
        onPointerDown={() => onSelect(null)}
      >
        <canvas ref={canvasRef} role="img" aria-label="Vorschau deines Wallpapers" className="block size-full rounded-control shadow-card" />
        {device && <DeviceOverlay view={device} w={w} h={h} />}
        {(["photo", "logo", "text"] as const).map((key) => {
          const b = boxes[key];
          if (!b) return null;
          const on = selected === key;
          return (
            <div key={key} className="absolute" style={{ left: pct(b.x, w), top: pct(b.y, h), width: pct(b.w, w), height: pct(b.h, h) }}>
              <button
                type="button"
                aria-label={`${LABELS[key]} verschieben (ziehen oder Pfeiltasten)`}
                onPointerDown={(e) => start(e, key, "move")}
                onPointerMove={move}
                onPointerUp={end}
                onPointerCancel={end}
                onKeyDown={(e) => onKey(e, key)}
                className={`absolute -inset-1.5 cursor-move touch-none rounded-lg border-2 outline-none transition-colors ${on ? "border-white/90" : "border-transparent hover:border-white/50 focus-visible:border-white/90"}`}
              />
              {on && (
                <span
                  aria-hidden
                  onPointerDown={(e) => start(e, key, "resize")}
                  onPointerMove={move}
                  onPointerUp={end}
                  onPointerCancel={end}
                  className="absolute -bottom-5 -right-5 grid size-9 cursor-nwse-resize touch-none place-items-center"
                >
                  <span className="size-4 rounded-full border-2 border-primary bg-white shadow" />
                </span>
              )}
            </div>
          );
        })}
        {guides.x !== null && <span aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-primary" style={{ left: pct(guides.x, w) }} />}
        {guides.y !== null && <span aria-hidden className="pointer-events-none absolute inset-x-0 h-px bg-primary" style={{ top: pct(guides.y, h) }} />}
      </div>
    </div>
  );
}
