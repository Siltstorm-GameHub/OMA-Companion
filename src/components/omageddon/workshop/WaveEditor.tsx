"use client";
// OMAgeddon-Workshop — Räume, Gegner, Endgegner und Ansagen je Welle

import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { BOSS_CHOICE, CROWDS, isBossWave, kindsFor, LIMITS, maxKinds, SECTIONS, usedSections, type Campaign, type CampaignWave, type Crowd } from "@/lib/omageddon/campaign";
import { ENEMIES, ROOMS, type EnemyKind, type RoomId } from "@/lib/omageddon/data";
import { spriteIcon } from "../sprites";
import type { Change } from "./CampaignEditor";

const CROWD_NAMES: Record<Crowd, string> = { ruhig: "Ruhig: weniger Gegner", normal: "Normal", voll: "Voll: mehr Gegner" };

export function WaveEditor({ c, change }: { c: Campaign; change: Change }) {
  const set = (i: number, part: Partial<CampaignWave>) => change({ waves: c.waves.map((w, k) => (k === i ? { ...w, ...part } : w)) });
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">Bugs sind immer dabei. Dauer und Stärke gibt das Spiel vor, damit jede Kampagne schaffbar bleibt. Schwere Gegner tauchen deshalb erst in späteren Wellen zur Auswahl auf.</p>
      {usedSections(c.length).map(([from, to]) => {
        const s = SECTIONS.findIndex(([x]) => x === from), room = ROOMS[c.rooms[s]];
        return (
          <section key={from} aria-label={`Welle ${from} bis ${to}`} className="space-y-3 rounded-card border border-line bg-surface p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="text-lg font-bold text-fg">Welle {from} bis {to}</h2>
              <label className="flex items-center gap-2 text-sm font-semibold text-fg">Raum
                <Select size="md" className="h-11 font-normal" value={c.rooms[s]} onChange={(e) => change({ rooms: c.rooms.map((r, k) => (k === s ? (e.target.value as RoomId) : r)) })}>
                  {(Object.keys(ROOMS) as RoomId[]).map((id) => <option key={id} value={id}>{ROOMS[id].name}</option>)}
                </Select>
              </label>
            </div>
            <p className="text-xs text-subtle">{room.hint}</p>
            <ol className="space-y-3">
              {Array.from({ length: to - from + 1 }, (_, k) => from + k).map((n) => <WaveRow key={n} c={c} n={n} set={(part) => set(n - 1, part)} change={change} />)}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

function WaveRow({ c, n, set, change }: { c: Campaign; n: number; set: (part: Partial<CampaignWave>) => void; change: Change }) {
  const w = c.waves[n - 1], max = Math.min(maxKinds(n), kindsFor(n).length), slot = n / 5 - 1, full = w.kinds.length >= max;
  const toggle = (k: EnemyKind) => set({ kinds: w.kinds.includes(k) ? w.kinds.filter((x) => x !== k) : [...w.kinds, k] });
  return (
    <li className="space-y-3 rounded-control border border-line bg-surface-2 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-fg">Welle {n}</h3>
        <Select size="md" className="h-11" aria-label={`Welle ${n}: Andrang`} value={w.crowd} onChange={(e) => set({ crowd: e.target.value as Crowd })}>
          {CROWDS.map((id) => <option key={id} value={id}>{CROWD_NAMES[id]}</option>)}
        </Select>
      </div>
      {isBossWave(n) && (
        <label className="flex flex-wrap items-center gap-2 text-sm font-semibold text-coin">Endgegner
          <Select size="md" className="h-11 font-normal" value={c.bosses[slot]} onChange={(e) => change({ bosses: c.bosses.map((b, k) => (k === slot ? (e.target.value as EnemyKind) : b)) as Campaign["bosses"] })}>
            {BOSS_CHOICE[slot].map((id) => <option key={id} value={id}>{ENEMIES[id].name}</option>)}
          </Select>
        </label>
      )}
      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold text-muted">Weitere Gegner ({w.kinds.length} von höchstens {max})</legend>
        <div className="flex flex-wrap gap-2">
          {kindsFor(n).map((k) => {
            const on = w.kinds.includes(k);
            return (
              <button key={k} type="button" aria-pressed={on} disabled={!on && full} onClick={() => toggle(k)}
                className={`flex min-h-11 items-center gap-2 rounded-control border px-2.5 py-1 text-sm transition disabled:opacity-40 ${on ? "border-primary bg-primary-soft font-semibold text-fg" : "border-line bg-surface text-muted hover:text-fg"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={spriteIcon(k)} alt="" className="h-7 w-8 object-contain" />{ENEMIES[k].name}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
        <Input label="Ansage vor der Welle" value={w.line} maxLength={LIMITS.waveLine} placeholder="Kann leer bleiben" onChange={(e) => set({ line: e.target.value })} />
        <Input label="Wer sagt das?" value={w.by} maxLength={LIMITS.by} placeholder={c.villain || "RABATTO"} onChange={(e) => set({ by: e.target.value })} />
      </div>
    </li>
  );
}
