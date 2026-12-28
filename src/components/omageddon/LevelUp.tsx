"use client";
// ============================================
// OMAgeddon — Levelaufstieg nach einer Welle
// ============================================

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, Backpack, Coins, RefreshCw } from "lucide-react";
import { STAT_INFO } from "@/lib/omageddon/data";
import { Cmd, type OmageddonEngine } from "@/lib/omageddon/engine";
import { upgradeHelp } from "@/lib/omageddon/upgrade-help";
import { Loadout } from "./Shop";
import { heroIcon } from "./sprites";
import { Button, calm, PAD, Panel, SAFE_SIDES, signed, STAT_GROUPS, STAT_LOOK, waveTitle } from "./ui";

/** So lange nehmen neue Karten nichts an: Ein zweiter schneller Tipp soll nicht blind wählen */
const GUARD_MS = 400;
/** So lange leuchtet die gewählte Karte */
const GLOW_MS = 260;

/** Kartenfarben je Gruppe */
const CARD: Record<keyof typeof STAT_GROUPS, { light: string; dark: string; edge: string }> = {
  attack: { light: "#d95c26", dark: "#8a2d10", edge: "#ffc3a1" },
  protect: { light: "#2b78cc", dark: "#143a74", edge: "#b4d9ff" },
  use: { light: "#8449ca", dark: "#401f74", edge: "#e0c8ff" },
};
const RAYS: CSSProperties = { background: "repeating-conic-gradient(#ffd04a 0 7deg,#0000 7deg 20deg)", maskImage: "radial-gradient(closest-side,#000,#0000 48%)" };
const PILL = "whitespace-nowrap rounded-full! max-sm:gap-1.5! max-sm:px-3! max-sm:text-sm max-[380px]:px-2.5! max-[380px]:text-[0.8rem] border-white/35! bg-black/60! disabled:opacity-40";

export function LevelUp({ g, send, menu }: { g: OmageddonEngine; send: (cmd: number) => boolean; menu: ReactNode }) {
  const [total] = useState(g.pendingLevels);
  const [picked, setPicked] = useState<number | null>(null);
  const [gear, setGear] = useState(false);
  const cards = useRef<HTMLDivElement>(null), head = useRef<HTMLDivElement>(null), gearBox = useRef<HTMLDivElement>(null), opener = useRef<HTMLButtonElement>(null), readyAt = useRef(Infinity), timer = useRef(0);
  const nth = total - g.pendingLevels + 1, price = g.rerollPrice, poor = g.coins < price;

  // Neue Karten: kurz gesperrt, dazu ein sichtbarer Wechsel
  useEffect(() => {
    readyAt.current = performance.now() + GUARD_MS;
    if (!calm()) [...(cards.current?.children ?? [])].forEach((el, i) => el.animate([{ opacity: 0, transform: "translateY(40px) scale(.85)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: i * 50, easing: "cubic-bezier(.2,1.4,.4,1)", fill: "backwards" }));
  }, [g.pendingLevels, g.levelRerolls]);
  // Neues Level: Die Überschrift springt auf
  useEffect(() => {
    if (!calm()) head.current?.animate([{ transform: "scale(.6)", opacity: 0 }, { transform: "scale(1.08)", opacity: 1, offset: 0.7 }, { transform: "none" }], { duration: 380, easing: "ease-out" });
  }, [g.pendingLevels]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const busy = () => performance.now() < readyAt.current;
  const choose = (i: number) => {
    if (busy() || !g.upgrades[i]) return;
    readyAt.current = Infinity;
    const go = () => { send(Cmd.Upgrade + i); setPicked(null); };
    if (calm()) return go();
    setPicked(i);
    timer.current = window.setTimeout(go, GLOW_MS);
  };
  const reroll = () => { if (!busy()) send(Cmd.Reroll); };

  const keys = useRef({ choose, reroll });
  useEffect(() => { keys.current = { choose, reroll }; });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // In der Pause liegt das Menü darüber (inert)
      if (e.repeat || e.ctrlKey || e.metaKey || cards.current?.closest("[inert]")) return;
      const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
      if (n) keys.current.choose(Number(n[1]) - 1);
      if (e.code === "KeyR") keys.current.reroll();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Ausrüstung: Esc schließt nur sie und pausiert nicht, der Fokus kehrt zum Knopf zurück
  const closeGear = () => { setGear(false); requestAnimationFrame(() => opener.current?.focus({ preventScroll: true })); };
  useEffect(() => {
    if (!gear) return;
    gearBox.current?.querySelector<HTMLElement>("[data-pad-back]")?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Escape" || gearBox.current?.closest("[inert]")) return;
      e.stopImmediatePropagation();
      closeGear();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [gear]);

  const level = g.level - g.pendingLevels + 1;
  return (
    <>
      <div inert={gear} role="dialog" aria-modal="true" aria-label={`Level ${level}, ${waveTitle(g)}`} className="absolute inset-0 overflow-hidden bg-[radial-gradient(circle_at_50%_20%,#ffcf4a4d,#0000_42%),linear-gradient(#0a0818e0,#0a0818e0)]">
        <div className="absolute inset-0 overflow-y-auto">
          {/* Schneidet den Strahlenkranz ab, damit er nichts zum Scrollen beiträgt */}
          <div className="isolate flex min-h-full flex-col overflow-clip py-3 short:py-2" style={SAFE_SIDES}>
          <div className="mx-auto flex w-full max-w-md grow flex-col items-center justify-center gap-3 split:max-w-5xl lg:gap-5 low:gap-3 short:gap-2">
            <div ref={head} className="flex flex-col items-center text-center short:flex-row short:gap-3 short:pr-12">
              <div className="relative">
                <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -z-10 size-[130vmax] -translate-x-1/2 -translate-y-1/2">
                  <div className="size-full opacity-25 motion-safe:animate-[oma-strahlen_90s_linear_infinite]" style={RAYS} />
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={heroIcon("level", g.hero)} alt="" draggable={false} className="h-20 w-auto drop-shadow-[0_8px_10px_#000a] motion-safe:animate-[oma-wippen_1.6s_ease-in-out_infinite] lg:h-30 low:h-20 short:h-13 [@media(max-height:700px)_and_(orientation:portrait)]:h-14" />
              </div>
              <h2 className="-mt-2 text-5xl font-extrabold leading-none tracking-wide text-coin [-webkit-text-stroke:6px_#3a1d00] [paint-order:stroke_fill] [text-shadow:0_5px_0_#3a1d00,0_10px_18px_#000] lg:text-7xl low:text-6xl short:mt-0 short:text-3xl [@media(max-height:700px)_and_(orientation:portrait)]:text-4xl">Level {level}!</h2>
              <p className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 font-bold short:mt-0 short:text-sm" aria-live="polite">Such dir etwas aus{total > 1 && <span className="whitespace-nowrap rounded-full bg-coin px-2.5 text-sm font-extrabold leading-6 text-canvas">Wahl {nth} von {total}</span>}</p>
            </div>
            <div ref={cards} className="grid w-full grid-cols-2 gap-3 split:grid-cols-4 lg:gap-4 short:gap-2">
              {g.upgrades.map((u, i) => {
                const { Icon, group } = STAT_LOOK[u.stat], c = CARD[group], { label, unit } = STAT_INFO[u.stat], now = g.stats[u.stat];
                return (
                  <button key={i} type="button" data-pad-default={i === 0 ? "" : undefined} onClick={() => choose(i)} style={{ background: `radial-gradient(circle at 50% 22%,${c.light},${c.dark} 75%)`, ...(picked === i ? {} : { borderColor: c.edge }) }}
                    className={`relative flex flex-col items-center rounded-2xl border-4 px-2 pb-3 pt-2 text-center text-white transition duration-150 hover:-translate-y-1.5 hover:shadow-[0_12px_0_#0007,0_0_30px_#ffd04a88] focus-visible:-translate-y-1.5 lg:px-4 lg:pb-5 lg:pt-3 low:pb-3 low:pt-2 short:pb-2 short:pt-1 ${picked === i ? "-translate-y-2 scale-105 border-coin shadow-[0_12px_0_#0007,0_0_48px_#ffd04acc]" : `shadow-[0_7px_0_#0007] ${picked !== null ? "opacity-35" : ""}`}`}>
                    <kbd className="absolute right-2 top-2 rounded border border-white/40 px-1.5 text-sm text-white/80 pointer-coarse:hidden short:hidden">{i + 1}</kbd>
                    <span className="text-xs font-extrabold uppercase tracking-widest" style={{ color: c.edge }}>{STAT_GROUPS[group].name}</span>
                    <Icon className="my-1.5 size-13 drop-shadow-[0_4px_0_#0006] lg:my-4 lg:size-22 low:my-2 low:size-15 short:my-0.5 short:size-9 [@media(max-height:700px)_and_(orientation:portrait)]:my-1 [@media(max-height:700px)_and_(orientation:portrait)]:size-10" strokeWidth={2.2} fill="#ffffff33" aria-hidden />
                    <b className="text-lg leading-tight lg:text-2xl low:text-xl short:text-base">{label}</b>
                    <b className="text-3xl leading-tight tabular-nums [text-shadow:0_3px_0_#0006] lg:text-5xl low:text-4xl short:text-2xl">{signed(u.value, unit)}</b>
                    <span className="mt-1 whitespace-nowrap rounded-full bg-black/45 px-3 text-sm font-bold leading-6 tabular-nums lg:text-base">{now} <span role="img" aria-label="wird zu">→</span> {now + u.value}{unit}</span>
                    <span className="mt-2 text-[0.8rem] text-balance font-medium leading-snug lg:text-[0.95rem] short:mt-1 short:text-xs">{upgradeHelp(g, u.stat, u.value)}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-1 flex w-full flex-wrap justify-center gap-2.5 max-sm:gap-1.5 short:mt-0.5">
              <Button padKey={PAD.Y} onClick={reroll} disabled={poor || picked !== null} label={`Andere Auswahl für ${price} Münzen, du hast ${g.coins}`} className={PILL}>
                <RefreshCw size={16} aria-hidden /> Andere Auswahl <span className="flex items-center gap-1 whitespace-nowrap text-coin"><Coins size={16} aria-hidden /> {price}</span><span className="whitespace-nowrap font-normal text-muted sm:text-sm">von {g.coins}</span>
              </Button>
              <button ref={opener} type="button" disabled={picked !== null} onClick={() => setGear(true)} className={`inline-flex min-h-11 items-center justify-center gap-2 border px-4 font-bold hover:border-primary! ${PILL}`}><Backpack size={16} aria-hidden /> Ausrüstung</button>
            </div>
          </div>
          </div>
        </div>
        <div className="absolute right-3 top-3 short:top-2" style={{ right: SAFE_SIDES.paddingRight }}>{menu}</div>
      </div>
      {gear && (
        <div ref={gearBox}>
          <Panel title="Deine Ausrüstung" mood="normal" hero={g.hero} wide action={<Button padBack onClick={closeGear}><ArrowLeft size={16} aria-hidden /> Zurück</Button>}><Loadout g={g} /></Panel>
        </div>
      )}
    </>
  );
}
