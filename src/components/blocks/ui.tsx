"use client";
// OMA Blocks — gemeinsame Bausteine im Spiel-Look (Knöpfe, Karten, Kopf-Knöpfe)

import Image from "next/image";
import { useEffect, useRef, type ReactNode } from "react";

const BTN = "inline-flex items-center justify-center gap-2 rounded-full font-extrabold transition active:translate-y-0.5 disabled:opacity-50 disabled:active:translate-y-0";
export const GO = `${BTN} min-h-14 px-6 text-xl bg-primary text-primary-ink shadow-[0_5px_0_#0b6b5f] hover:brightness-110 short:min-h-11 short:text-base`;
export const SEC = `${BTN} min-h-12 px-4 text-[15px] border border-white/25 bg-white/12 text-white hover:bg-white/20 short:min-h-10`;
export const QUIT = `${BTN} min-h-12 px-4 text-[15px] border border-[#ff8a9b] bg-black/35 text-[#ffc2ca] hover:bg-[#ff8a9b]/20 short:min-h-10`;
export const CARD = "rounded-2xl border border-white/18 bg-white/9";
export const ROUND = "grid size-11 shrink-0 place-items-center rounded-full border border-white/15 bg-[#0d0822]/75 text-white transition hover:bg-[#0d0822]";
export const TITLE = "font-extrabold leading-none tracking-tight text-white [text-shadow:0_0_22px_#a78bfa,0_3px_0_#4c1d95]";
export const SOFT = "text-[#cbbff2]";

export function Facts({ items }: { items: { value: ReactNode; label: string }[] }) {
  return (
    <dl className="grid text-center" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((f) => (
        <div key={f.label} className="flex flex-col-reverse"><dt className={`text-xs font-semibold ${SOFT}`}>{f.label}</dt><dd className="text-lg font-extrabold leading-tight tabular-nums">{f.value}</dd></div>
      ))}
    </dl>
  );
}

export function Face({ src, name, size, className = "" }: { src: string | null; name: string; size: number; className?: string }) {
  if (src) return <Image src={src} alt="" width={size} height={size} className={`shrink-0 rounded-full object-cover ${className}`} style={{ width: size, height: size }} />;
  return <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-[#5b43b5] font-extrabold text-white ${className}`} style={{ width: size, height: size, fontSize: size * 0.4 }}>{name.slice(0, 2).toUpperCase()}</span>;
}

/** Deko: ein paar Steine als Bild (Pause, Endbildschirm) */
const PIECES = { L: ["#fb923c", [2, 0], [0, 1], [1, 1], [2, 1]], T: ["#c084fc", [1, 0], [0, 1], [1, 1], [2, 1]], J: ["#60a5fa", [0, 0], [0, 1], [1, 1], [2, 1]] } as const;
export function Stones({ pieces, className }: { pieces: (keyof typeof PIECES)[]; className: string }) {
  return (
    <span aria-hidden className="flex items-end justify-center gap-2">
      {pieces.map((p) => {
        const [color, ...cells] = PIECES[p];
        return <svg key={p} viewBox="0 0 30 20" className={className}>{(cells as readonly (readonly [number, number])[]).map(([x, y]) => <g key={`${x}${y}`} transform={`translate(${x * 10} ${y * 10})`}><rect x=".4" y=".4" width="9.2" height="9.2" rx="2" fill={color} /><path d="M.4 6h9.2v1.6a2 2 0 0 1-2 2H2.4a2 2 0 0 1-2-2z" fill="#000" opacity=".16" /><rect x="1.6" y="1.3" width="6.8" height="2" rx="1" fill="#fff" opacity=".5" /></g>)}</svg>;
      })}
    </span>
  );
}

/** Menü über dem Spiel (Pause): nimmt den Fokus und meldet sich als Dialog, damit der Controller nur darin läuft */
export function Veil({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-20 overflow-y-auto bg-[#0d0626]/94 p-4 outline-none">
      <div className="mx-auto flex min-h-full w-full max-w-sm flex-col justify-center">{children}</div>
    </div>
  );
}
