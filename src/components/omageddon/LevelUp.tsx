"use client";
// ============================================
// OMAgeddon — Levelaufstieg nach einer Welle
// ============================================

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Backpack, ChevronDown, Coins, RefreshCw } from "lucide-react";
import { STAT_INFO } from "@/lib/omageddon/data";
import { Cmd, type OmageddonEngine } from "@/lib/omageddon/engine";
import { upgradeHelp } from "@/lib/omageddon/upgrade-help";
import { Loadout } from "./Shop";
import { Button, calm, PAD, Panel, signed, STAT_GROUPS, STAT_LOOK, waveTitle } from "./ui";

/** So lange nehmen neue Karten nichts an: Ein zweiter schneller Tipp soll nicht blind wählen */
const GUARD_MS = 400;
/** So lange leuchtet die gewählte Karte */
const GLOW_MS = 260;

export function LevelUp({ g, send, menu }: { g: OmageddonEngine; send: (cmd: number) => boolean; menu: ReactNode }) {
  const [total] = useState(g.pendingLevels);
  const [picked, setPicked] = useState<number | null>(null);
  const [gear, setGear] = useState(false);
  const cards = useRef<HTMLDivElement>(null), readyAt = useRef(Infinity), timer = useRef(0);
  const nth = total - g.pendingLevels + 1, price = g.rerollPrice, poor = g.coins < price;

  // Neue Karten: kurz gesperrt, dazu ein sichtbarer Wechsel
  useEffect(() => {
    readyAt.current = performance.now() + GUARD_MS;
    if (!calm()) [...(cards.current?.children ?? [])].forEach((el, i) => el.animate([{ opacity: 0, transform: "translateY(14px) scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: i * 40, easing: "ease-out", fill: "backwards" }));
  }, [g.pendingLevels, g.levelRerolls]);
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

  return (
    <Panel title={waveTitle(g)} mood="level" hero={g.hero} action={menu} wide>
      <div className="lg:grid lg:grid-cols-[1.25fr_1fr] lg:gap-8">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-baseline gap-x-3 short:mb-2">
            <h3 className="text-lg font-bold text-coin">Level {g.level - g.pendingLevels + 1} erreicht</h3>
            {total > 1 && <p className="rounded-full bg-coin px-2.5 text-sm font-extrabold leading-6 text-canvas" aria-live="polite">Wahl {nth} von {total}</p>}
            <p className="w-full text-sm text-muted short:w-auto">Such dir eine Verbesserung aus.</p>
          </div>
          <div ref={cards} className="grid gap-3 sm:grid-cols-2 short:gap-2">
            {g.upgrades.map((u, i) => {
              const { Icon, group } = STAT_LOOK[u.stat], { name, text, tint } = STAT_GROUPS[group], { label, unit } = STAT_INFO[u.stat], now = g.stats[u.stat];
              return (
                <button key={i} type="button" data-pad-default={i === 0 ? "" : undefined} onClick={() => choose(i)}
                  className={`flex items-start gap-3 rounded-card border-2 p-3 text-left transition short:gap-2 short:p-2 ${picked === i ? "scale-[1.02] border-coin bg-coin-soft shadow-[0_0_24px_#ffc02e66]" : `border-line bg-surface-2 hover:border-coin ${picked !== null ? "opacity-40" : ""}`}`}>
                  <span className="flex shrink-0 flex-col items-center gap-1.5">
                    <span className={`grid size-11 place-items-center rounded-control short:size-9 ${tint} ${text}`}><Icon size={24} aria-hidden /></span>
                    <kbd className="rounded border border-line-strong px-2 text-sm text-subtle pointer-coarse:hidden short:hidden">{i + 1}</kbd>
                  </span>
                  <span className="min-w-0 grow">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-2 leading-tight"><b>{label}</b><span className={`text-xs font-semibold ${text}`}>{name}</span></span>
                    <span className="flex flex-wrap items-baseline gap-x-2 tabular-nums"><span className="whitespace-nowrap text-xl font-extrabold short:text-lg"><span className="text-muted">{now}</span> <span aria-label="wird zu" role="img" className="text-muted">→</span> <span className="text-success">{now + u.value}{unit}</span></span><span className="text-sm font-semibold text-muted">{signed(u.value, unit)}</span></span>
                    <span className="mt-0.5 block text-sm leading-snug text-muted short:text-xs">{upgradeHelp(g, u.stat, u.value)}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-2 short:mt-2">
            <Button padKey={PAD.Y} onClick={reroll} disabled={poor || picked !== null} label={`Andere Auswahl für ${price} Münzen, du hast ${g.coins}`} className="grow">
              <RefreshCw size={16} aria-hidden /> Andere Auswahl <span className="flex items-center gap-1 whitespace-nowrap text-coin"><Coins size={16} aria-hidden /> {price}</span><span className="whitespace-nowrap text-sm font-normal text-muted">von {g.coins}</span>
            </Button>
            <button type="button" aria-expanded={gear} onClick={() => setGear(!gear)} className="inline-flex min-h-11 grow items-center justify-center gap-2 rounded-control border border-line-strong bg-surface-3 px-4 font-bold hover:border-primary lg:hidden"><Backpack size={16} aria-hidden /> Deine Ausrüstung <ChevronDown size={16} className={gear ? "rotate-180" : ""} aria-hidden /></button>
          </div>
        </div>
        <div className={`mt-4 lg:mt-0 lg:block ${gear ? "" : "hidden"}`}><Loadout g={g} /></div>
      </div>
    </Panel>
  );
}
