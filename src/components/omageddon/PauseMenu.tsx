"use client";
// ============================================
// OMAgeddon — Pause: Kaffeepause vor dem angehaltenen Spielfeld
// ============================================

import { useState, type ReactNode } from "react";
import { ArrowLeft, BookUser, Coins, Flag, Play, Save, Skull, Star, Timer } from "lucide-react";
import type { OmageddonEngine } from "@/lib/omageddon/engine";
import { NUMBER_MODES, numberMode, setNumberMode } from "./damage-numbers";
import { TABLE } from "./kitchen";
import { Loadout } from "./Shop";
import { heroIcon, weaponIcon } from "./sprites";
import { Button, Panel, SAFE_SIDES, SubView } from "./ui";
import { VolumeSliders } from "./VolumeSliders";

const fmt = (n: number) => n.toLocaleString("de-DE");
const CARD = "border-2 border-white/20 bg-[#30263a]/90 transition hover:border-primary active:translate-y-px";

interface Props {
  g: OmageddonEngine;
  /** Probelauf aus der Werkstatt: wird weder gespeichert noch gewertet */
  trial: boolean;
  codex: (close: () => void) => ReactNode;
  sound: boolean; toggleSound: () => void;
  onResume: () => void; onLeave: () => void; onForfeit: () => void;
}

export function PauseMenu({ g, trial, codex, sound, toggleSound, onResume, onLeave, onForfeit }: Props) {
  const [view, setView] = useState<"gear" | "codex" | "quit" | null>(null);
  const close = () => setView(null), inWave = g.phase === "wave";
  const wave = `Welle ${g.wave}${g.endless ? "" : ` von ${g.scenario.waves.length}`}${inWave ? "" : " geschafft"}`;
  const facts = [
    ...(inWave && !g.victory ? [{ Icon: Timer, value: `${Math.ceil(g.waveTicks / 60)} s`, label: "übrig" }] : []),
    { Icon: Star, value: fmt(g.score), label: "Punkte" }, { Icon: Skull, value: fmt(g.kills), label: "besiegt" }, { Icon: Coins, value: fmt(g.coins), label: "Münzen" },
  ];
  return (
    <>
      <div inert={view !== null} role="dialog" aria-modal="true" aria-label="Pause" className={`absolute inset-0 overflow-y-auto ${inWave ? "bg-[radial-gradient(circle_at_50%_14%,#ffb45a4d,#0000_45%),linear-gradient(#120a18dd,#120a18dd)]" : "bg-[radial-gradient(circle_at_50%_14%,#ffb45a4d,#0000_45%),linear-gradient(#120a18f7,#120a18f7)]"}`}>
        <div className="flex min-h-full py-3 short:py-2" style={SAFE_SIDES}>
          <div className="mx-auto flex w-full max-w-md flex-col items-center justify-center gap-3 split:max-w-5xl lg:gap-5 low:gap-3.5 short:gap-2">
            <div className="flex flex-col items-center text-center short:flex-row short:gap-3">
              <div aria-hidden className="flex items-end">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={heroIcon("normal", g.hero)} alt="" draggable={false} className="h-22 w-auto drop-shadow-[0_8px_10px_#000a] lg:h-32 low:h-24 short:h-13 [@media(max-height:700px)_and_(orientation:portrait)]:h-15" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={TABLE.cup} alt="" draggable={false} className="-ml-1 w-16 drop-shadow-[0_5px_6px_#000a] lg:w-22 low:w-17 short:w-10 [@media(max-height:700px)_and_(orientation:portrait)]:w-11" />
              </div>
              <h2 className="-mt-1 text-5xl font-extrabold leading-none text-[#ffe3b8] [-webkit-text-stroke:6px_#4a2412] [paint-order:stroke_fill] [text-shadow:0_5px_0_#4a2412,0_10px_18px_#000] lg:text-6xl low:text-5xl short:mt-0 short:text-3xl [@media(max-height:700px)_and_(orientation:portrait)]:text-4xl">Kaffeepause</h2>
              <p className="mt-2.5 text-balance text-sm font-bold lg:text-base short:mt-0 short:text-left"><span className="short:block">{g.endless ? "Endlos-Modus" : `${g.scenario.name}, Stufe ${g.danger}`}<span className="short:hidden">, </span></span><span className="whitespace-nowrap">{wave}</span></p>
            </div>
            <ul className="flex flex-wrap justify-center gap-1.5 lg:gap-2.5">
              {facts.map(({ Icon, value, label }) => (
                <li key={label} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-black/50 px-2.5 py-1 text-xs lg:px-4 lg:text-base"><Icon size={15} className="text-coin" aria-hidden /> <b className="tabular-nums">{value}</b> {label}</li>
              ))}
            </ul>
            <div className="grid w-full gap-2.5 split:grid-cols-2 lg:gap-5 short:gap-3">
              <div className="grid content-start gap-2.5 lg:gap-3 short:gap-2">
                <Button onClick={onResume} primary padDefault padBack className="min-h-14! rounded-full! text-xl shadow-[0_5px_0_#0b6b5f] lg:min-h-16! lg:text-2xl short:min-h-12! short:text-lg"><Play size={24} fill="currentColor" aria-hidden /> Weiterspielen</Button>
                <div className="grid grid-cols-2 gap-2.5 lg:gap-3 short:gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <Tile onClick={() => setView("gear")} title="Ausrüstung" text="Waffen und Werte" icon={g.weapons[0] ? <img src={weaponIcon(g.weapons[0].id, g.weapons[0].tier)} alt="" draggable={false} className="size-9 object-contain" /> : null} />
                  <Tile onClick={() => setView("codex")} title="Kodex" text="Gegner und Regeln" icon={<BookUser size={26} />} />
                </div>
                <button type="button" onClick={onLeave} className={`flex min-h-13 items-center gap-3 rounded-2xl px-4 py-1.5 text-left ${CARD}`}>
                  <Save size={22} className="shrink-0" aria-hidden />
                  <span><b className="block leading-tight">{trial ? "Probelauf beenden" : "Später weiterspielen"}</b><span className="block text-xs text-muted lg:text-sm">{trial ? "Probeläufe werden nicht gespeichert" : "Dein Lauf wird gespeichert"}</span></span>
                </button>
              </div>
              <div className="flex flex-col items-center gap-2.5 lg:gap-4 short:gap-2">
                <div className="w-full rounded-2xl bg-black/60 px-3 py-2 lg:p-4 short:py-1.5">
                  <VolumeSliders sound={sound} toggleSound={toggleSound} />
                  <DamageNumbers />
                </div>
                <button type="button" onClick={() => setView("quit")} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-danger/60 bg-black/50 px-4 text-sm font-bold text-[#ff9aa5] transition hover:border-danger hover:text-fg"><Flag size={16} aria-hidden /> Lauf aufgeben</button>
              </div>
            </div>
          </div>
        </div>
      </div>
      {view === "gear" && <SubView><Panel title="Deine Ausrüstung" mood="normal" hero={g.hero} wide action={<Button padBack onClick={close}><ArrowLeft size={16} aria-hidden /> Zurück</Button>}><Loadout g={g} /></Panel></SubView>}
      {view === "codex" && <SubView><div className="fixed inset-0 z-20">{codex(close)}</div></SubView>}
      {view === "quit" && (
        <SubView>
          <Panel title="Lauf aufgeben?" mood="low" hero={g.hero}>
            <p className="mb-4">{trial ? "Weiterspielen kannst du ihn dann nicht mehr." : <>Er wird mit deinen bisherigen <b className="whitespace-nowrap text-coin">{fmt(g.score)} Punkten</b> gewertet. Weiterspielen kannst du ihn dann nicht mehr.</>}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Button onClick={close} primary padDefault padBack>Nicht aufgeben</Button>
              <Button onClick={onForfeit} className="border-danger/60! text-[#ff9aa5]! hover:border-danger!"><Flag size={16} aria-hidden /> Ja, Lauf aufgeben</Button>
            </div>
          </Panel>
        </SubView>
      )}
    </>
  );
}

function Tile({ onClick, icon, title, text }: { onClick: () => void; icon: ReactNode; title: string; text: string }) {
  return (
    <button type="button" onClick={onClick} className={`flex min-w-0 items-center gap-2.5 rounded-2xl p-2 text-left lg:p-3 short:p-1.5 ${CARD}`}>
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/12 lg:size-13 short:size-10">{icon}</span>
      <span className="min-w-0"><b className="block leading-tight lg:text-lg">{title}</b><span className="block text-xs leading-snug text-muted lg:text-sm">{text}</span></span>
    </button>
  );
}

/** Wie viele Schadenszahlen über den Gegnern erscheinen */
function DamageNumbers() {
  const [mode, setMode] = useState(numberMode);
  return (
    <div role="group" aria-label="Schadenszahlen" className="flex flex-wrap items-center gap-x-3 gap-y-1 max-[380px]:gap-x-2">
      <span className="font-semibold max-sm:text-sm">Schadenszahlen</span>
      <div className="flex grow gap-1 rounded-control bg-white/12 p-1">
        {NUMBER_MODES.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={mode === id} onClick={() => { setNumberMode(id); setMode(id); }} className={`min-h-9 grow whitespace-nowrap rounded-control px-2 text-sm font-semibold max-sm:px-1.5 max-sm:text-xs pointer-coarse:min-h-10 ${mode === id ? "bg-primary text-primary-ink" : "text-muted hover:text-fg"}`}>{label}</button>
        ))}
      </div>
    </div>
  );
}
