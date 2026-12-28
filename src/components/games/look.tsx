// ============================================
// Aussehen des Games-Bereichs: Farbe je Bereich, Kopfkarte und Bausteine, gleich auf Übersicht und Unterseiten
// ============================================

import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import OmaWordmark, { OMA_PRODUCTS } from "@/components/OmaWordmark";
import { ARENA_H, ARENA_W } from "@/lib/omageddon/data";
import { groundSvg } from "@/components/omageddon/rooms";
import { heroIcon } from "@/components/omageddon/sprites";

export type GameArea = "gameSwipe" | "blocks" | "omageddon" | "shop" | "server";
export const AREAS: Record<GameArea, { name: string; color: string; background: string }> = {
  gameSwipe: { name: "GameSwipe", color: OMA_PRODUCTS.gameSwipe.color, background: "linear-gradient(135deg,#7a1f3d,#3a1029 60%,#1d0d1c)" },
  blocks: { name: "Blocks", color: OMA_PRODUCTS.blocks.color, background: "linear-gradient(135deg,#4c2aa8,#2a1763 60%,#150d2e)" },
  omageddon: { name: "OMAgeddon", color: OMA_PRODUCTS.omageddon.color, background: "linear-gradient(135deg,#0f6b62,#0b3a3c 60%,#0c1c22)" },
  shop: { name: "Shop", color: "#fbbf24", background: "linear-gradient(135deg,#8a5a0c,#46290b 60%,#1d1409)" },
  server: { name: "Gameserver", color: "#60a5fa", background: "linear-gradient(135deg,#1d4f94,#132c57 60%,#0c1526)" },
};

/** Name des Bereichs in Weiß, eigene Spiele mit OMA-Logo */
export function AreaName({ area, size = "md" }: { area: GameArea; size?: "md" | "lg" }) {
  if (area === "shop" || area === "server") return <span className={`font-display font-extrabold leading-none text-white ${size === "lg" ? "text-2xl sm:text-3xl" : "text-xl"}`}>{AREAS[area].name}</span>;
  return <span className="text-white"><OmaWordmark product={area} size={size} plainName /></span>;
}

export function Stat({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-black/45 px-2.5 py-1 text-xs font-bold tabular-nums text-white"><Icon className="size-3.5 shrink-0 text-coin" />{children}</span>;
}

const BUTTON = "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-control px-4 text-sm";
export const goClasses = `${BUTTON} font-extrabold text-[#0b0b14] transition hover:brightness-110`;
export const sideClasses = `${BUTTON} border border-white/25 bg-black/30 font-bold text-white transition hover:bg-black/50`;
export function GoLink({ area, href, className = "", label, children }: { area: GameArea; href: string; className?: string; label?: string; children: ReactNode }) {
  return <Link href={href} aria-label={label} className={`${goClasses} ${className}`} style={{ background: AREAS[area].color }}>{children}</Link>;
}
export function SideLink({ href, className = "", label, children }: { href: string; className?: string; label?: string; children: ReactNode }) {
  return <Link href={href} aria-label={label} className={`${sideClasses} ${className}`}>{children}</Link>;
}

/** Kopf einer Unterseite: Name, Stand und Hauptaktionen auf der Farbe des Bereichs */
export function AreaHeader({ area, art, stats, children }: { area: GameArea; /** Deko oben rechts */ art?: ReactNode; stats?: ReactNode; children?: ReactNode }) {
  return (
    <header className="relative overflow-hidden rounded-card p-4 text-white shadow-card sm:p-6" style={{ background: AREAS[area].background }}>
      {art && <div aria-hidden className="pointer-events-none absolute right-4 top-4 sm:right-8 sm:top-6">{art}</div>}
      <div className="relative">
        <h1><AreaName area={area} size="lg" /></h1>
        {stats && <div className="mt-3 flex flex-wrap gap-1.5 max-sm:max-w-[13rem]">{stats}</div>}
        {children}
      </div>
    </header>
  );
}

const PATTERN = ["....w...", "....ww..", "ab.a.wbb", "aacc.dbb"].join("");
const STONES: Record<string, string> = { a: "#7c3aed", b: "#a78bfa", c: "#f472b6", d: "#38bdf8", w: "#ede9fe" };
export function BlocksArt({ size }: { size: number }) {
  return (
    <span className="grid grid-cols-8" style={{ gap: size / 8 }}>
      {[...PATTERN].map((k, i) => <span key={i} style={{ width: size, height: size, borderRadius: size / 5, ...(STONES[k] && { background: STONES[k], boxShadow: `inset 0 ${-size / 7}px 0 #0004, inset 0 ${size / 10}px 0 #fff5` }) }} />)}
    </span>
  );
}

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

export function WheelArt({ className }: { className: string }) {
  return (
    <span aria-hidden className={`relative block shrink-0 rounded-full border-4 border-[#e7a92b] bg-[conic-gradient(#0f8a6c_0_60deg,#161628_0_120deg,#d13434_0_180deg,#26354f_0_240deg,#7a3fc4_0_300deg,#161628_0)] ${className}`}>
      <span className="absolute left-1/2 top-1/2 size-1/4 -translate-1/2 rounded-full border-4 border-[#e7a92b] bg-[#1a1408]" />
      <span className="absolute -top-2 left-1/2 h-4 w-3 -translate-x-1/2 bg-coin [clip-path:polygon(0_0,100%_0,50%_100%)]" />
    </span>
  );
}
