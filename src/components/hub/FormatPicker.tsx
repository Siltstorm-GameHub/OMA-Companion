"use client";
import { useEffect, useRef } from "react";
import { WALLPAPER_FORMATS, frameOf, type WallpaperDesign, type WallpaperFormatKey } from "@/lib/wallpaper/design";
import { drawBackdrop, drawElements, type FontFamilies, type WallpaperImages, type WallpaperProfile } from "@/lib/wallpaper/render";

const GROUPS = [...new Set(WALLPAPER_FORMATS.map((f) => f.group))];
const THUMB = 420;

function FormatThumb({ w, h, design, images, profile, fonts }: { w: number; h: number; design: WallpaperDesign; images: WallpaperImages; profile: WallpaperProfile; fonts: FontFamilies | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const k = THUMB / Math.max(w, h), tw = Math.round(w * k), th = Math.round(h * k);
  useEffect(() => {
    if (!fonts) return;
    // Etwas warten: Beim Ziehen soll nur die große Vorschau mitlaufen
    const t = setTimeout(() => {
      const ctx = ref.current?.getContext("2d");
      if (!ctx) return;
      drawBackdrop(ctx, tw, th, design, images);
      drawElements(ctx, tw, th, design, images, profile, fonts);
    }, 220);
    return () => clearTimeout(t);
  }, [tw, th, design, images, profile, fonts]);
  return <canvas ref={ref} width={tw} height={th} aria-hidden className="max-h-full max-w-full rounded" />;
}

/** Alle Formate nebeneinander: antippen zum Bearbeiten, Häkchen für den gemeinsamen Download. */
export default function FormatPicker({ value, onChange, picked, onPicked, design, images, profile, fonts }: {
  value: WallpaperFormatKey; onChange: (k: WallpaperFormatKey) => void;
  picked: WallpaperFormatKey[]; onPicked: (k: WallpaperFormatKey[]) => void;
  design: WallpaperDesign; images: WallpaperImages; profile: WallpaperProfile; fonts: FontFamilies | null;
}) {
  return (
    <div className="space-y-3">
      {GROUPS.map((group) => (
        <div key={group} className="space-y-1.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-subtle">{group}</span>
          <div className="grid grid-cols-2 gap-2">
            {WALLPAPER_FORMATS.filter((f) => f.group === group).map((f) => {
              const on = value === f.key, own = design.overrides[frameOf(f.w, f.h)];
              return (
                <div key={f.key} className={`relative rounded-control border transition-colors ${on ? "border-primary bg-primary-soft" : "border-line hover:border-line-strong"}`}>
                  <button type="button" aria-pressed={on} onClick={() => onChange(f.key)} className="block w-full rounded-control p-2 text-left">
                    <span className={`flex items-center justify-center ${f.h > f.w ? "h-32" : "h-[5.25rem]"}`}>
                      <FormatThumb w={f.w} h={f.h} design={design} images={images} profile={profile} fonts={fonts} />
                    </span>
                    <span className={`mt-1.5 block truncate text-sm font-semibold ${on ? "text-primary-fg" : "text-fg"}`}>{f.label}</span>
                    <span className="block text-xs text-subtle">{f.w} × {f.h}{own && Object.keys(own).length > 0 ? " · angepasst" : ""}</span>
                  </button>
                  <label className="absolute right-0 top-0 grid size-10 cursor-pointer place-items-center">
                    <input type="checkbox" checked={picked.includes(f.key)} aria-label={`${f.label} für den gemeinsamen Download`}
                      onChange={(e) => onPicked(e.target.checked ? [...picked, f.key] : picked.filter((k) => k !== f.key))}
                      className="size-4 accent-[var(--color-primary)]" />
                  </label>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
