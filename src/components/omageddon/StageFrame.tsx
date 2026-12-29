"use client";
// ============================================
// OMAgeddon — Bühne für Kodex und Sammlung: abgedunkelter Raum mit Lichtkegel, Titel und der Wechsel zwischen beiden
// ============================================

import { type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, BookUser, Trophy } from "lucide-react";
import type { RoomId } from "@/lib/omageddon/data";
import { RoomFloor } from "./Stage";
import { Button } from "./ui";

export interface CardLook { light: string; dark: string; edge: string }
/** Leuchtende Farbkarte wie beim Levelaufstieg und am Küchentisch */
export const glow = ({ light, dark, edge }: CardLook, at = "50% 22%"): CSSProperties => ({ borderColor: edge, background: `radial-gradient(circle at ${at},${light},${dark} 75%)` });
export const BOX = "rounded-2xl bg-black/55";
export const PILL = "rounded-full! border-white/30! bg-black/55! hover:border-primary!";
export const FACT = "inline-flex items-center gap-1.5 rounded-2xl bg-black/60 px-3 py-1 text-sm lg:px-3.5 lg:text-[0.95rem] short:px-2.5 short:text-xs";
export const TITLE = "font-extrabold text-[#ffe3b8] [-webkit-text-stroke:6px_#4a2412] [paint-order:stroke_fill] [text-shadow:0_4px_0_#4a2412,0_9px_16px_#000]";
export const SPEECH = "min-w-0 rounded-2xl bg-[#fff8ea] px-3 py-1.5 text-sm font-semibold leading-snug text-[#2a1a1f] shadow-[0_3px_0_#0004] short:text-xs";
export const NewBadge = ({ className = "" }: { className?: string }) => <span className={`rounded-full bg-coin px-2 text-xs font-extrabold leading-5 text-[#2a1a00] shadow ${className}`}>Neu</span>;

/** Lichtstrahlen hinter dem, was im Mittelpunkt steht */
export const Rays = ({ color = "#ffd04a", className }: { color?: string; className: string }) => (
  <span aria-hidden className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 ${className}`}>
    <span className="block size-full motion-safe:animate-[oma-strahlen_90s_linear_infinite]" style={{ background: `repeating-conic-gradient(${color} 0 8deg,#0000 8deg 20deg)`, maskImage: "radial-gradient(closest-side,#000,#0000)" }} />
  </span>
);

const LIGHT = {
  kodex: "bg-[radial-gradient(ellipse_at_50%_26%,#ffb45a59,#0000_44%),radial-gradient(ellipse_at_50%_26%,#1c0f1840_10%,#1c0f18ee_72%)] split:bg-[radial-gradient(ellipse_at_72%_36%,#ffb45a59,#0000_36%),radial-gradient(ellipse_at_72%_36%,#1c0f1838_12%,#1c0f18ec_74%)]",
  sammlung: "bg-[radial-gradient(ellipse_at_50%_32%,#ffb45a4d,#0000_46%),radial-gradient(ellipse_at_50%_32%,#1c0f1866_10%,#1c0f18ee_72%)] split:bg-[radial-gradient(ellipse_at_35%_42%,#ffb45a4d,#0000_42%),radial-gradient(ellipse_at_35%_42%,#1c0f1866_12%,#1c0f18ec_74%)]",
};
const PAGES = [{ id: "kodex", name: "Kodex", Icon: BookUser }, { id: "sammlung", name: "Sammlung", Icon: Trophy }] as const;

interface Props {
  page: "kodex" | "sammlung"; room: RoomId;
  /** Wie viel schon da ist, „56/70“. Fehlt die andere Seite, gibt es keinen Wechsel (Pause und Endbildschirm) */
  counts: { kodex?: string; sammlung?: string }; onSwitch?: () => void;
  onBack: () => void; backLabel: string;
  /** Schmale Bildschirme: ein Eintrag steht allein da, sein Name ersetzt den Titel */
  bare?: boolean; children: ReactNode;
}
export function StageFrame({ page, room, counts, onSwitch, onBack, backLabel, bare, children }: Props) {
  const name = PAGES.find((x) => x.id === page)!.name;
  return (
    <div role="dialog" aria-modal="true" aria-label={name} className="absolute inset-0 isolate overflow-hidden bg-[#1c0f18]">
      <div aria-hidden className="absolute inset-0 -z-10">
        <RoomFloor room={room} className="top-[30%] w-[1300px] split:top-[42%] split:w-[max(1500px,138vw)] short:w-[max(1000px,130vw)]" />
        <div className={`absolute inset-0 ${LIGHT[page]}`} />
      </div>
      <div className="mx-auto flex h-full max-w-[100rem] flex-col gap-2.5 lg:gap-4 low:gap-3 short:gap-2" style={{ padding: "max(0.75rem, env(safe-area-inset-top)) max(0.75rem, env(safe-area-inset-right)) max(0.75rem, env(safe-area-inset-bottom)) max(0.75rem, env(safe-area-inset-left))" }}>
        <header className="relative z-10 grid shrink-0 grid-cols-[1fr_auto] items-center gap-x-2 gap-y-2 split:grid-cols-[1fr_auto_1fr] lg:px-3">
          <Button onClick={onBack} padBack label={backLabel} className={`${PILL} justify-self-start max-lg:px-3! short:min-h-10!`}><ArrowLeft size={18} aria-hidden /><span className="max-lg:hidden">Zurück</span></Button>
          <h2 className={`text-center text-[2.1rem] leading-none order-last col-span-2 split:order-none split:col-span-1 lg:text-5xl short:text-2xl ${TITLE} ${bare ? "sr-only" : ""}`}>{name}</h2>
          <div role="group" aria-label="Kodex oder Sammlung" className="flex justify-self-end rounded-full border border-white/30 bg-black/55 p-0.5">
            {PAGES.filter((x) => x.id === page || onSwitch).map(({ id, name: label, Icon }) => {
              const active = id === page, look = `inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-bold lg:px-4 lg:text-[0.95rem] short:min-h-9 short:text-xs`;
              const inside = <><Icon size={16} className={active && onSwitch ? "" : "text-coin"} aria-hidden /> {onSwitch ? label : "Entdeckt"} <span className={`font-medium tabular-nums ${onSwitch ? "max-lg:sr-only" : ""}`}>{counts[id]}</span></>;
              return active ? <span key={id} aria-current={onSwitch ? "page" : undefined} className={`${look} ${onSwitch ? "bg-primary text-primary-ink" : ""}`}>{inside}</span>
                : <button key={id} type="button" onClick={onSwitch} className={`${look} hover:bg-white/10`}>{inside}</button>;
            })}
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
