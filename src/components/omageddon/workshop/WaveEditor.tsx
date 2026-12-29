"use client";
// OMAgeddon-Werkstatt — eine Welle oder einen Raum einstellen, daneben ein Beispielbild

import type { CSSProperties } from "react";
import { Play } from "lucide-react";
import { BOSS_CHOICE, CROWDS, isBossWave, kindsFor, LIMITS, maxKinds, SECTIONS, type Campaign, type CampaignWave, type Crowd } from "@/lib/omageddon/campaign";
import { ENEMIES, isStoryKind, ROOMS, STORY_KINDS, STORY_ROOMS, type EnemyKind, type RoomId } from "@/lib/omageddon/data";
import { heroIcon, spriteIcon } from "../sprites";
import type { Change } from "./CampaignEditor";
import { BOX, GO, Group, HEAD, HINT, RoomImage, Stage, Switch, TextField, tile } from "./shell";

const CROWD_NAMES = CROWDS.map((id) => [id, { ruhig: "Ruhig", normal: "Normal", voll: "Voll" }[id]] as const);
const sectionOf = (n: number) => SECTIONS.findIndex(([, to]) => n <= to);
const COLS = "grid gap-3 split:min-h-0 split:grow split:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_490px]";
// eslint-disable-next-line @next/next/no-img-element
const Sprite = ({ k, className, style }: { k: EnemyKind; className: string; style?: CSSProperties }) => <img src={spriteIcon(k)} alt="" draggable={false} style={style} className={`object-contain ${className}`} />;

/** Plätze im Beispielbild in Prozent, die Mitte bleibt für Oma und den Endgegner frei */
const PLACES = [[14, 22], [80, 18], [30, 74], [72, 72], [10, 56], [88, 50], [26, 38], [68, 34], [48, 14], [58, 84], [8, 82], [90, 82], [38, 20], [82, 34]];
const HOW_MANY: Record<Crowd, number> = { ruhig: 6, normal: 9, voll: 14 };
function WavePreview({ c, n }: { c: Campaign; n: number }) {
  const w = c.waves[n - 1], kinds: EnemyKind[] = w.kinds.flatMap((k) => [k, "bug" as const]), all = kinds.length ? kinds : (["bug"] as EnemyKind[]);
  return (
    <Stage room={c.rooms[sectionOf(n)]} label="Beispielbild" className="flex h-72 flex-col justify-between p-2.5 split:h-auto lg:p-4 short:p-1.5">
      <div aria-hidden className="absolute inset-0">
        {PLACES.slice(0, HOW_MANY[w.crowd]).map(([x, y], i) => <Sprite key={i} k={all[i % all.length]} style={{ left: `${x}%`, top: `${y}%` }} className="absolute h-9 w-10 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_5px_4px_#0009] lg:h-13 lg:w-15 short:h-8" />)}
        {isBossWave(n) && <Sprite k={c.bosses[n / 5 - 1]} className="absolute left-1/2 top-[40%] h-24 w-28 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_8px_6px_#000b] lg:h-34 lg:w-40 short:h-18" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={heroIcon("normal", "oma")} alt="" draggable={false} className="absolute left-1/2 top-[68%] h-12 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_6px_5px_#000b] lg:h-17 short:h-10" />
      </div>
      <p className="relative mx-auto max-w-full text-center">{w.line && <span className="inline-block rounded-2xl bg-[#fff8ea] px-3 py-1.5 text-sm font-semibold leading-snug text-[#2a1a1f] shadow-[0_3px_0_#0004] [overflow-wrap:anywhere] short:text-xs"><b className="text-[#0f766e]">{w.by || c.villain || "RABATTO"}:</b> {w.line}</span>}</p>
      <p className="relative text-center text-xs text-white/85 [text-shadow:0_1px_3px_#000]">Beispielbild, so voll wird es ungefähr</p>
    </Stage>
  );
}

function BossChoice({ c, n, change }: { c: Campaign; n: number; change: Change }) {
  const slot = n / 5 - 1, choice = BOSS_CHOICE[slot];
  return (
    <Group label={`Endgegner in Welle ${n}`} note={choice.length === 1 ? "Hier gibt es nur diesen" : undefined}>
      <div className="flex flex-wrap gap-3 p-0.5">
        {choice.map((id) => <button key={id} type="button" aria-pressed={c.bosses[slot] === id} onClick={() => change({ bosses: c.bosses.map((b, k) => (k === slot ? id : b)) as Campaign["bosses"] })} className={`${tile(c.bosses[slot] === id)} ${c.bosses[slot] === id ? "" : "ring-3 ring-coin"} h-28 w-36 gap-1 text-xs short:h-20 short:w-28`}><Sprite k={id} className="h-[68%] w-4/5" />{ENEMIES[id].name}</button>)}
      </div>
      {isStoryKind(c.bosses[slot]) && <p className="mt-2 text-sm text-white/85"><b>{ENEMIES[c.bosses[slot]].name}:</b> {STORY_KINDS[c.bosses[slot]].text}</p>}
    </Group>
  );
}

export function WaveEditor({ c, n, change, onTry }: { c: Campaign; n: number; change: Change; /** Ab hier probespielen */ onTry: () => void }) {
  const w = c.waves[n - 1], choice = kindsFor(n), max = Math.min(maxKinds(n), choice.length), full = w.kinds.length >= max;
  const set = (part: Partial<CampaignWave>, key?: string) => change({ waves: c.waves.map((x, k) => (k === n - 1 ? { ...x, ...part } : x)) }, key);
  return (
    <div className={COLS}>
      <div className={`${BOX} flex flex-col gap-4 split:order-last split:min-h-0 split:overflow-y-auto`}>
        <div className="flex items-center justify-between gap-3">
          <div><p className="text-xs font-extrabold uppercase text-coin">{ROOMS[c.rooms[sectionOf(n)]].name}</p><h2 className={HEAD}>Welle {n}</h2></div>
          <button type="button" className={GO} onClick={onTry}><Play size={15} fill="currentColor" aria-hidden /> Ab hier testen</button>
        </div>
        {isBossWave(n) && <BossChoice c={c} n={n} change={change} />}
        <Group label="Gegner, Bugs sind immer dabei" note={`${w.kinds.length} von ${max}`}>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(4.9rem,1fr))] gap-2.5 p-0.5">
            {choice.map((k) => {
              const on = w.kinds.includes(k);
              return <button key={k} type="button" lang="de" aria-pressed={on} disabled={!on && full} onClick={() => set({ kinds: on ? w.kinds.filter((x) => x !== k) : [...w.kinds, k] })} className={`${tile(on)} h-17 gap-1 hyphens-auto px-0.5 ${on ? "" : "opacity-85 disabled:opacity-45"}`}><Sprite k={k} className="h-8 w-10" />{ENEMIES[k].name}</button>;
            })}
          </div>
          {w.kinds.filter(isStoryKind).map((k) => <p key={k} className="text-sm text-white/85"><b>{ENEMIES[k].name}:</b> {STORY_KINDS[k].text}</p>)}
          <p className={HINT}>{full && choice.length > max ? "Nimm erst einen heraus, um einen anderen zu wählen." : n < 8 ? "Schwere Gegner gibt es erst in späteren Wellen." : ""}</p>
        </Group>
        <Group label="Andrang"><Switch label="Andrang" value={w.crowd} options={CROWD_NAMES} onChange={(crowd) => set({ crowd })} /></Group>
        <div className="grid gap-3 sm:grid-cols-[1fr_11rem] split:grid-cols-1 xl:grid-cols-[1fr_11rem]">
          <TextField label="Ansage vor der Welle" value={w.line} max={LIMITS.waveLine} placeholder="Kann leer bleiben" onChange={(e) => set({ line: e.target.value }, `wl${n}`)} />
          <TextField label="Wer sagt das?" value={w.by} max={LIMITS.by} placeholder={c.villain || "RABATTO"} onChange={(e) => set({ by: e.target.value }, `wb${n}`)} />
        </div>
      </div>
      <WavePreview c={c} n={n} />
    </div>
  );
}

export function RoomEditor({ c, section, change }: { c: Campaign; section: number; change: Change }) {
  const [from, to] = SECTIONS[section];
  return (
    <div className={COLS}>
      <div className={`${BOX} flex flex-col gap-4 split:min-h-0 split:overflow-y-auto`}>
        <h2 className={HEAD}>Raum für Welle {from} bis {to}</h2>
        <div className="grid grid-cols-2 gap-2.5 p-0.5 sm:grid-cols-4 split:grid-cols-2 xl:grid-cols-4">
          {(Object.keys(ROOMS) as RoomId[]).map((id) => {
            const on = c.rooms[section] === id;
            return (
              <button key={id} type="button" aria-pressed={on} onClick={() => change({ rooms: c.rooms.map((r, k) => (k === section ? id : r)) })} className={`relative isolate flex h-22 items-end justify-center overflow-hidden rounded-xl border-3 pb-1 text-xs font-bold outline-none [text-shadow:0_1px_3px_#000] focus-visible:ring-3 focus-visible:ring-white short:h-14 ${on ? "border-primary shadow-[0_0_16px_#2dd4bf66]" : "border-white/30 hover:border-white/70"}`}>
                <RoomImage room={id} className="-z-10" /><span className="rounded-full bg-black/60 px-2 py-0.5">{ROOMS[id].name}</span>
              </button>
            );
          })}
        </div>
        <p className="text-sm text-white/85">{ROOMS[c.rooms[section]].hint}{STORY_ROOMS.includes(c.rooms[section]) && " Diesen Raum gibt es nur in Geschichten."}</p>
        {isBossWave(to) && <BossChoice c={c} n={to} change={change} />}
      </div>
      <WavePreview c={c} n={to} />
    </div>
  );
}
