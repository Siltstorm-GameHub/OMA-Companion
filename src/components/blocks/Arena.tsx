"use client";
// ============================================
// OMA Blocks — Zuschauer-Ansicht: alle Felder so groß wie möglich, eines lässt sich heranholen
// ============================================
// Wird in der App (Zuschauer und Ausgeschiedene) und in der Stream-Ansicht für OBS benutzt. Dort gibt es kein
// globals.css, deshalb hier nur feste Farben statt der Farbnamen der App.

import { useEffect, useRef, useState } from "react";
import { VISIBLE_ROWS, WIDTH } from "@/lib/blocks/engine";
import type { BoardView } from "@/lib/blocks/protocol";
import { drawMiniBoard } from "./render";
import { Face } from "./ui";

export interface ArenaPlayer { id: string; name: string; image: string | null; view: BoardView | null; place: number | null; /** Hat den Raum verlassen */ gone: boolean }

const GAP = 12, COLS = WIDTH + 0.6;

/** Spaltenzahl und Zellgröße, mit der `n` Felder am größten werden */
export function bestFit(width: number, height: number, n: number, text: number): { cols: number; cell: number } {
  let best = { cols: 1, cell: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const cell = Math.min((width - GAP * (cols - 1)) / cols / COLS, ((height - GAP * (rows - 1)) / rows - text) / VISIBLE_ROWS, 44);
    if (cell > best.cell + 0.01) best = { cols, cell };
  }
  return { cols: best.cols, cell: Math.max(2, Math.floor(best.cell * 2) / 2) };
}

function Field({ player: p, cell, small, plate }: { player: ArenaPlayer; cell: number; small: boolean; /** Dunkler Grund, damit die Schrift im Stream auf jedem Bild lesbar ist */ plate: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const width = COLS * cell, height = VISIBLE_ROWS * cell, out = p.place !== null && p.place > 1;
  const board = p.view?.b ?? null, garbage = p.view?.g ?? 0;
  useEffect(() => {
    const c = ref.current, ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(width * dpr), h = Math.round(height * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    drawMiniBoard(ctx, board, garbage, out);
  }, [board, garbage, out, width, height]);
  const v = p.view, wide = width >= 170;
  return (
    <span className={`block ${plate ? "rounded-xl bg-[#170d38]" : ""}`} style={{ width }}>
      <span className="flex items-center justify-center gap-1.5 font-extrabold" style={{ height: small ? 18 : 30, fontSize: small ? 11 : Math.min(18, 11 + cell / 4) }}>
        {!small && <Face src={p.image} name={p.name} size={22} />}<span className="truncate">{p.name}</span>
      </span>
      <span className="relative block">
        <canvas ref={ref} style={{ width, height }} className={`block transition ${out || p.gone ? "grayscale" : ""}`} />
        {(p.place !== null || p.gone) && (
          <span className="absolute inset-0 grid place-items-center"><span className={`rounded-full px-[0.8em] py-[0.3em] font-extrabold ${p.place === 1 ? "bg-[#fbbf24] text-[#3a2203]" : "bg-[#0d0822]/90 text-white"}`} style={{ fontSize: Math.max(11, Math.min(30, cell * 1.3)) }}>{p.place !== null ? `Platz ${p.place}` : "Weg"}</span></span>
        )}
      </span>
      {!small && <span className="flex items-center justify-center gap-x-3 text-[13px] font-semibold whitespace-nowrap tabular-nums text-[#d9d0fa]" style={{ height: 24 }}>{v?.n !== undefined && <>{wide && <span>Level {v.lv || 1}</span>}<span>{v.n} Linien</span>{wide && <span>{v.s} geschickt</span>}</>}</span>}
    </span>
  );
}

function Grid({ players, small = false, picked, onPick, className }: { players: ArenaPlayer[]; small?: boolean; picked?: string | null; onPick?: (id: string) => void; className: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ cols: 1, cell: 0 });
  const n = players.length;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setFit(bestFit(el.clientWidth, el.clientHeight, n, small ? 18 : 54));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [n, small]);
  return (
    <div ref={ref} className={`grid min-h-0 min-w-0 place-content-center overflow-hidden ${className}`} style={{ gap: GAP, gridTemplateColumns: `repeat(${fit.cols}, max-content)` }}>
      {fit.cell > 0 && players.map((p) => onPick
        ? <button key={p.id} type="button" aria-pressed={picked === p.id} aria-label={picked === p.id ? "Wieder alle zeigen" : `${p.name} groß zeigen`} onClick={() => onPick(p.id)} className="cursor-pointer rounded-lg transition hover:brightness-125"><Field player={p} cell={fit.cell} small={small} plate={false} /></button>
        : <Field key={p.id} player={p} cell={fit.cell} small={small} plate />)}
    </div>
  );
}

export default function Arena({ players, countdown, canPick = true }: { players: ArenaPlayer[]; countdown: number | null; canPick?: boolean }) {
  const [picked, setPicked] = useState<string | null>(null);
  const big = players.length > 1 ? players.find((p) => p.id === picked) : undefined;
  const pick = (id: string) => setPicked((o) => (o === id ? null : id));
  return (
    <div className="relative flex h-full min-h-0 flex-col gap-3 landscape:flex-row">
      {big ? <>
        <Grid key="gross" players={[big]} picked={big.id} onPick={pick} className="flex-1" />
        <Grid key="rest" small players={players.filter((p) => p !== big)} onPick={pick} className="h-[24%] landscape:h-auto landscape:w-[34%]" />
      </> : <Grid key="alle" players={players} onPick={canPick ? pick : undefined} className="flex-1" />}
      {countdown !== null && <div className="pointer-events-none absolute inset-0 grid place-items-center"><p key={countdown} className="text-[9rem] leading-none font-extrabold text-white [text-shadow:0_0_22px_#a78bfa,0_3px_0_#4c1d95] animate-[story-pop_260ms_ease-out]">{countdown}</p></div>}
    </div>
  );
}
