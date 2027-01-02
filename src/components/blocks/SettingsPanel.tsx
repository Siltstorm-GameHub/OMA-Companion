"use client";
// OMA Blocks — Einstellungen in vier Reitern: Ton, Steuerung, Tasten, Controller (gespeichert je Gerät)

import { useMemo, useRef, useState, type ReactNode } from "react";
import { HANDLING_LIMITS, SDF_INSTANT, FPS } from "@/lib/blocks/engine";
import { Modal } from "@/components/ui";
import { ChevronDown } from "@/components/icons";
import type { Action, BlocksSettings } from "./settings";
import { NO_SELECT_STYLE, useBoardGestures } from "./TouchControls";
import KeyBindingsEditor from "./KeyBindingsEditor";
import GamepadBindingsEditor from "./GamepadBindingsEditor";

type Tab = "ton" | "steuerung" | "tasten" | "controller";
const TABS: [Tab, string][] = [["ton", "Ton"], ["steuerung", "Steuerung"], ["tasten", "Tasten"], ["controller", "Controller"]];
const SENSITIVITY = ["sehr träge", "träge", "normal", "empfindlich", "sehr empfindlich"];
const percent = (v: number) => (v === 0 ? "aus" : `${v} %`);
const ms = (frames: number) => `${Math.round((frames * 1000) / FPS)} ms`;

export function Slider({ label, hint, value, min, max, onChange, format }: { label: string; hint?: string; value: number; min: number; max: number; onChange: (v: number) => void; format: (v: number) => string }) {
  return (
    <label className="block">
      <span className="flex justify-between gap-3 text-sm"><span className="font-bold">{label}</span><span className="tabular-nums opacity-80">{format(value)}</span></span>
      <input type="range" min={min} max={max} value={value} aria-valuetext={format(value)} onChange={(e) => onChange(Number(e.target.value))} className="h-8 w-full accent-primary" />
      {hint && <span className="block text-xs text-[#cbbff2]">{hint}</span>}
    </label>
  );
}

function Switch({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-12 w-full items-center justify-between gap-4 text-left">
      <span><span className="block text-sm font-bold text-fg">{label}</span>{hint && <span className="block text-xs text-[#cbbff2]">{hint}</span>}</span>
      <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-primary" : "bg-white/25"}`}><span className={`absolute top-1 size-5 rounded-full bg-white transition-all ${on ? "left-6" : "left-1"}`} /></span>
    </button>
  );
}

/** Übungsfeld: dieselben Gesten wie im Spiel, ohne dass etwas passiert */
const TRY_CELL = 22, TRY_COLS = 9;
const DONE: Partial<Record<Action, string>> = { cw: "Gedreht", ccw: "Gedreht", hard: "Fallen gelassen", hold: "Gehalten", soft: "Schneller runter", left: "Nach links", right: "Nach rechts" };
function TryOut({ sensitivity, haptics }: { sensitivity: number; haptics: boolean }) {
  const [s, setS] = useState({ x: 3, turn: 0, text: "Wisch oder tipp hier, um deine Einstellung zu testen" });
  const runner = useMemo(() => ({
    isRunning: true, release: () => {},
    press: (a: Action) => setS((o) => ({
      x: a === "left" ? Math.max(0, o.x - 1) : a === "right" ? Math.min(TRY_COLS - 3, o.x + 1) : o.x,
      turn: a === "cw" ? o.turn + 90 : a === "ccw" ? o.turn - 90 : o.turn, text: DONE[a] ?? o.text,
    })),
  }), []);
  const ref = useRef(runner);
  const gestures = useBoardGestures(ref, TRY_CELL, 0, true, haptics, sensitivity);
  return (
    <div {...gestures} className="touch-none rounded-2xl border border-white/18 bg-[#0d0822] p-4 pointer-fine:hidden" style={NO_SELECT_STYLE}>
      <p className="text-sm font-bold text-fg">Ausprobieren</p>
      <div className="mx-auto my-3" style={{ width: TRY_COLS * TRY_CELL, height: 3 * TRY_CELL }}>
        <svg viewBox="0 0 30 30" style={{ width: 3 * TRY_CELL, transform: `translateX(${s.x * TRY_CELL}px) rotate(${s.turn}deg)` }} className="transition-transform duration-75">
          {[[1, 0], [0, 1], [1, 1], [2, 1]].map(([x, y]) => <rect key={`${x}${y}`} x={x * 10 + 0.4} y={y * 10 + 0.4} width="9.2" height="9.2" rx="2" fill="#c084fc" />)}
        </svg>
      </div>
      <p aria-live="polite" className="text-center text-xs text-[#cbbff2]">{s.text}</p>
    </div>
  );
}

const Box = ({ children }: { children: ReactNode }) => <div className="rounded-2xl border border-white/18 bg-white/9 px-4 py-3">{children}</div>;

export default function BlocksSettingsModal({ open, onClose, settings, onChange }: { open: boolean; onClose: () => void; settings: BlocksSettings; onChange: (s: BlocksSettings) => void }) {
  const [tab, setTab] = useState<Tab>("steuerung");
  const set = (part: Partial<BlocksSettings>) => onChange({ ...settings, ...part });
  const h = settings.handling, handle = (part: Partial<typeof h>) => set({ handling: { ...h, ...part } });
  return (
    <Modal open={open} onClose={onClose} title="Einstellungen" panelClassName="rounded-3xl border border-white/20 bg-[linear-gradient(#3b2391,#170d38_45%)] text-white shadow-2xl">
      <div role="group" aria-label="Bereich" className="mb-4 grid grid-cols-4 gap-1 rounded-2xl bg-black/30 p-1">
        {TABS.map(([id, name]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`min-h-11 min-w-0 rounded-xl text-xs font-bold sm:text-sm ${tab === id ? "bg-primary text-primary-ink" : "text-white/80 hover:text-white"}`}>{name}</button>)}
      </div>
      {/* Feste Mindesthöhe: Das Fenster springt beim Wechseln nicht */}
      <div className="min-h-80 space-y-3 text-fg">
        {tab === "ton" && <Box><div className="space-y-4">
          <Slider label="Musik" hint="Wird mit dem Level etwas schneller und zieht an, wenn es eng wird." value={settings.musicVolume} min={0} max={100} format={percent} onChange={(musicVolume) => set({ musicVolume })} />
          <Slider label="Effekte" hint="Drehen, Ablegen, volle Linien." value={settings.sfxVolume} min={0} max={100} format={percent} onChange={(sfxVolume) => set({ sfxVolume })} />
        </div></Box>}
        {tab === "steuerung" && <>
          <Box>
            <p id="blocks-knoepfe" className="mb-2 text-sm font-bold">Knöpfe am Bildschirm</p>
            <div role="group" aria-labelledby="blocks-knoepfe" className="grid grid-cols-3 gap-1 rounded-xl bg-black/30 p-1">
              {([["auto", "Automatisch"], ["on", "Immer"], ["off", "Nie"]] as const).map(([id, name]) => <button key={id} type="button" aria-pressed={settings.touchControls === id} onClick={() => set({ touchControls: id })} className={`min-h-10 rounded-lg text-xs font-bold ${settings.touchControls === id ? "bg-primary text-primary-ink" : "text-white/80 hover:text-white"}`}>{name}</button>)}
            </div>
            <div className="mt-1.5">
              <Switch label="Wischen" hint="Seitlich bewegt, tippen dreht, runter lässt fallen, hoch hält" on={settings.gestures} onChange={(gestures) => set({ gestures })} />
              {settings.gestures && <Slider label="Empfindlichkeit" value={settings.gestureSensitivity} min={1} max={5} format={(v) => SENSITIVITY[v - 1] ?? String(v)} onChange={(gestureSensitivity) => set({ gestureSensitivity })} />}
              <Switch label="Vibration" on={settings.haptics} onChange={(haptics) => set({ haptics })} />
              <Switch label="Landeplatz anzeigen" hint="Umriss, wo der Stein landet" on={settings.ghost} onChange={(ghost) => set({ ghost })} />
            </div>
          </Box>
          {settings.gestures && <TryOut sensitivity={settings.gestureSensitivity} haptics={settings.haptics} />}
          <details className="group rounded-2xl border border-white/18 bg-white/9 px-4">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden"><span><span className="block text-sm font-bold">Feinheiten</span><span className="block text-xs text-[#cbbff2]">Tempo beim Gedrückthalten</span></span><ChevronDown className="size-5 transition-transform group-open:rotate-180" /></summary>
            <div className="space-y-4 pb-4">
              <Slider label="Wartezeit (DAS)" hint="So lange dauert es, bis gehaltenes Links oder Rechts weiterläuft." value={h.das} min={HANDLING_LIMITS.das.min} max={HANDLING_LIMITS.das.max} format={ms} onChange={(das) => handle({ das })} />
              <Slider label="Wiederholung (ARR)" hint="Danach geht es in diesem Abstand weiter." value={h.arr} min={HANDLING_LIMITS.arr.min} max={HANDLING_LIMITS.arr.max} format={(v) => (v === 0 ? "sofort" : ms(v))} onChange={(arr) => handle({ arr })} />
              <Slider label="Runter" hint="Wie viel schneller der Stein fällt, wenn du „Runter“ hältst." value={h.sdf} min={HANDLING_LIMITS.sdf.min} max={HANDLING_LIMITS.sdf.max} format={(v) => (v >= SDF_INSTANT ? "sofort" : `${v}×`)} onChange={(sdf) => handle({ sdf })} />
              <p className="text-xs text-[#cbbff2]">Feinheiten gelten ab der nächsten Runde.</p>
            </div>
          </details>
        </>}
        {tab === "tasten" && <Box><KeyBindingsEditor bindings={settings.keys} onChange={(keys) => set({ keys })} /></Box>}
        {tab === "controller" && <Box><Switch label="Mit Controller spielen" on={settings.gamepad} onChange={(gamepad) => set({ gamepad })} />{settings.gamepad && <div className="mt-2"><GamepadBindingsEditor bindings={settings.pad} onChange={(pad) => set({ pad })} /></div>}</Box>}
      </div>
    </Modal>
  );
}
