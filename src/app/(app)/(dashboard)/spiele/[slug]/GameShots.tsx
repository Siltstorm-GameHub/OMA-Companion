"use client";

import { useState } from "react";
import { ScreenshotGallery } from "@/components/games/swipe-ui";
import type { CardScreenshot } from "@/lib/games/card-extras-parse";

/** Bilder aus dem Spiel: am Handy zum Schieben, am PC vier nebeneinander; Tippen öffnet sie groß */
export default function GameShots({ name, shots }: { name: string; shots: CardScreenshot[] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (shots.length === 0) return null;
  return (
    <>
      <div className="flex snap-x gap-2 overflow-x-auto scrollbar-none max-sm:-mx-5 max-sm:scroll-px-5 max-sm:px-5">
        {shots.map((s, i) => (
          <button key={s.full} type="button" onClick={() => setOpen(i)} aria-label={`Bild ${i + 1} von ${shots.length} groß ansehen`}
            className="aspect-video w-44 shrink-0 snap-start overflow-hidden rounded-xl bg-surface-2 sm:w-[calc((100%-1.5rem)/4)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.thumb} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 hover:scale-105" />
          </button>
        ))}
      </div>
      {open !== null && <ScreenshotGallery shots={shots} start={open} title={name} onClose={() => setOpen(null)} />}
    </>
  );
}
