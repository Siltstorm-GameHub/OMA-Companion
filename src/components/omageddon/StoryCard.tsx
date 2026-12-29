// OMAgeddon — Karte einer Geschichte aus der Werkstatt: im Community-Fenster und als Vorschau vor dem Veröffentlichen

import type { ReactNode } from "react";
import { waveCount, type Campaign } from "@/lib/omageddon/campaign";
import { ARENA_H, ARENA_W, ENEMIES } from "@/lib/omageddon/data";
import { groundSvg } from "./rooms";
import { spriteIcon } from "./sprites";

export const PLAY = "relative grid size-13 shrink-0 place-items-center rounded-full bg-primary text-primary-ink shadow-[0_4px_0_#0b6b5f] hover:bg-primary-hover";

export function StoryCard({ campaign: c, note, event, locked, children }: { campaign: Campaign; note: string; event?: ReactNode; locked?: boolean; /** Knopf rechts */ children?: ReactNode }) {
  const waves = waveCount(c.length), boss = c.bosses[waves / 5 - 1];
  return (
    <div className={`relative flex items-center gap-3 overflow-hidden rounded-2xl border-3 border-[#cfdaf0] p-3 ${locked ? "grayscale" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`data:image/svg+xml,${encodeURIComponent(groundSvg(c.rooms[0], ARENA_W, ARENA_H))}`} alt="" loading="lazy" className="absolute inset-0 size-full object-cover brightness-[.32]" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={spriteIcon(boss)} alt="" className="relative h-18 w-16 shrink-0 object-contain" />
      <div className="relative min-w-0 grow text-sm [text-shadow:0_1px_3px_#000]">
        <h4 className="text-base font-extrabold leading-tight [overflow-wrap:anywhere]">{c.title || "Ohne Titel"}</h4>
        <p className="[overflow-wrap:anywhere]">{c.story}</p>
        <p className="mt-1 text-xs text-white/85">{waves} Wellen, Endgegner: {ENEMIES[boss].name}. {note}</p>
        {event && <p className="mt-1 text-xs">Erzählt von: {event}</p>}
      </div>
      {children}
    </div>
  );
}
