// Bilder aus OMAgeddon für den Games-Bereich. Eigene Datei, damit look.tsx keine Spieldaten zum Browser mitnimmt.
import { ARENA_H, ARENA_W } from "@/lib/omageddon/data";
import { groundSvg } from "@/components/omageddon/rooms";
import { heroIcon } from "@/components/omageddon/sprites";

export function HeroesArt({ className }: { className: string }) {
  return (
    <span className={`flex items-end justify-center ${className}`}>
      {(["hilde", "oma", "rosi"] as const).map((h) => (
        // eslint-disable-next-line @next/next/no-img-element -- SVG aus dem Code, kein Bild-Asset
        <img key={h} src={heroIcon("normal", h)} alt="" className={`w-auto max-w-none ${h === "oma" ? "-mx-1 h-full" : "h-[66%]"}`} />
      ))}
    </span>
  );
}

/** Wohnzimmer aus OMAgeddon als Hintergrund */
export function RoomArt() {
  return (
    <span aria-hidden className="absolute inset-0">
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG aus dem Code */}
      <img src={`data:image/svg+xml,${encodeURIComponent(groundSvg("wohnzimmer", ARENA_W, ARENA_H))}`} alt="" className="absolute inset-0 size-full object-cover opacity-50" />
      <span className="absolute inset-0 bg-[radial-gradient(ellipse_at_60%_40%,#ffb45a40,#0000_55%),linear-gradient(#0000_30%,#0b1519f0)]" />
    </span>
  );
}
