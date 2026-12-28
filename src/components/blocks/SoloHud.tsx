"use client";
// OMA Blocks — Anzeigen im Solo-Spiel: Punkte, Jagd auf den nächsten Platz, Pausenmenü

import { Flag, Medal, Play, Settings, Target } from "@/components/icons";
import type { Milestone } from "@/lib/blocks/hunt";
import type { BlocksSettings } from "./settings";
import { keyName } from "./settings";
import { Slider } from "./SettingsPanel";
import { CARD, Face, Facts, GO, QUIT, SEC, SOFT, Stones, TITLE, Veil } from "./ui";

export const fmt = (n: number) => n.toLocaleString("de-DE");
export type Chase = { next: Milestone; left: number; pct: number } | null;

/** Was noch fehlt, in einem Satz */
export function chaseText(c: Chase): string {
  if (!c) return "Platz 1, weiter so!";
  const left = `noch ${fmt(c.left)}`;
  return c.next.kind === "rival" ? `${left} bis Platz ${c.next.place}` : c.next.kind === "goal" ? `${left} zum Monatsziel` : `${left} zum Bestwert`;
}
export function passedText(m: Milestone): string {
  return m.kind === "rival" ? `${m.rival.name} überholt: Platz ${m.place}` : m.kind === "goal" ? "Monatsziel geschafft!" : "Neuer Bestwert!";
}

export function Hunt({ chase, passed, big = false }: { chase: Chase; passed: Milestone | null; big?: boolean }) {
  const m = passed ?? chase?.next ?? null, size = big ? 34 : 26;
  return (
    <div className="flex min-w-0 items-center gap-2">
      {m?.kind === "rival" ? <Face src={m.rival.image} name={m.rival.name} size={size} className="border-2 border-white" /> : <span aria-hidden className="grid shrink-0 place-items-center rounded-full bg-white/15 text-coin" style={{ width: size, height: size }}>{m?.kind === "goal" ? <Target className="size-1/2" /> : <Medal className="size-1/2" />}</span>}
      <div className="min-w-0 flex-1">
        <p key={passed ? passed.at : "jagd"} role="status" className={`truncate font-bold ${big ? "text-sm" : "text-xs"} ${passed ? "text-coin animate-[story-pop_300ms_ease-out]" : ""}`}>{passed ? passedText(passed) : chaseText(chase)}</p>
        <div aria-hidden className="mt-1 h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-coin transition-[width] duration-300" style={{ width: `${passed || !chase ? 100 : chase.pct}%` }} /></div>
      </div>
    </div>
  );
}

/** Kästchen unter „Halten“; die Schrift richtet sich nach der Breite der Spalte */
export function SideStats({ items }: { items: [string, string][] }) {
  return (
    <dl className="space-y-[0.6em] text-center">
      {items.map(([label, value]) => <div key={label} className="rounded-xl border border-white/15 bg-[#0d0822]/75 py-[0.5em]"><dt className={`font-bold leading-tight ${SOFT}`}>{label}</dt><dd className="text-[1.45em] font-extrabold leading-tight tabular-nums">{value}</dd></div>)}
    </dl>
  );
}

const KEYS = [["left", "Links"], ["right", "Rechts"], ["cw", "Drehen"], ["soft", "Runter"], ["hard", "Fallen lassen"], ["hold", "Halten"], ["pause", "Pause"]] as const;
export function KeyHelp({ settings }: { settings: BlocksSettings }) {
  return (
    <div className="rounded-2xl border border-white/15 bg-[#0d0822]/75 p-4 text-sm pointer-coarse:hidden">
      <p className="font-bold">Tasten</p>
      <dl>{KEYS.map(([a, name]) => settings.keys[a][0] && <div key={a} className="mt-2 flex items-center justify-between gap-3"><dt>{name}</dt><dd className="rounded-md border border-white/25 bg-white/8 px-2 py-0.5 text-xs font-bold">{keyName(settings.keys[a][0])}</dd></div>)}</dl>
    </div>
  );
}

export interface RoundFacts { score: number; lines: number; level: number; time: string }

export function PauseScreen({ facts, chase, confirm, setConfirm, onResume, onGiveUp, onSettings, settings, onChange }: {
  facts: RoundFacts; chase: Chase; confirm: boolean; setConfirm: (on: boolean) => void;
  onResume: () => void; onGiveUp: () => void; onSettings: () => void; settings: BlocksSettings; onChange: (s: BlocksSettings) => void;
}) {
  if (confirm) return (
    <Veil key="aufgeben" label="Runde aufgeben?">
      <h2 className={`${TITLE} text-center text-3xl`}>Runde aufgeben?</h2>
      <p className="mt-4 text-center text-balance">Sie endet jetzt, und deine {fmt(facts.score)} Punkte werden gewertet.</p>
      <div className="mt-6 grid gap-3">
        <button type="button" data-pad-default className={GO} onClick={() => setConfirm(false)}>Weiterspielen</button>
        <button type="button" className={QUIT} onClick={onGiveUp}><Flag className="size-4.5" /> Ja, aufgeben</button>
      </div>
    </Veil>
  );
  return (
    <Veil key="pause" label="Pause">
      <div className="space-y-3.5 short:space-y-2">
        <div className="space-y-4 text-center short:hidden"><Stones pieces={["T"]} className="w-20" /><h2 className={`${TITLE} text-5xl`}>Pause</h2></div>
        <div className={`${CARD} px-2 py-3`}>
          <Facts items={[{ value: fmt(facts.score), label: "Punkte" }, { value: facts.lines, label: "Linien" }, { value: facts.level, label: "Level" }, { value: facts.time, label: "Zeit" }]} />
          <p className="mt-2 text-center text-[13px] font-bold">{chaseText(chase)}</p>
        </div>
        <button type="button" data-pad-default className={`${GO} w-full`} onClick={onResume}><Play className="size-5" /> Weiter</button>
        <div className={`${CARD} space-y-1 px-4 py-3`}>
          <Slider label="Musik" value={settings.musicVolume} min={0} max={100} format={(v) => (v ? `${v} %` : "aus")} onChange={(musicVolume) => onChange({ ...settings, musicVolume })} />
          <Slider label="Effekte" value={settings.sfxVolume} min={0} max={100} format={(v) => (v ? `${v} %` : "aus")} onChange={(sfxVolume) => onChange({ ...settings, sfxVolume })} />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" className={SEC} onClick={onSettings}><Settings className="size-4.5" /> Einstellungen</button>
          <button type="button" className={QUIT} onClick={() => setConfirm(true)}><Flag className="size-4.5" /> Aufgeben</button>
        </div>
        <p className="text-center text-xs">Weiter geht es nach 3, 2, 1.</p>
      </div>
    </Veil>
  );
}

