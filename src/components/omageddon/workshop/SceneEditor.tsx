"use client";
// OMAgeddon-Workshop — Szenen schreiben: wer was sagt, mit Vorschau wie im Spiel

import { useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronUp, Eye, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { LIMITS, MOODS, PICTURES, SCENE_SLOTS, SECTIONS, SPEAKERS, usedSlots, type Campaign, type CampaignScene } from "@/lib/omageddon/campaign";
import { HERO_IDS, ROOMS } from "@/lib/omageddon/data";
import { SPEAKER_NAMES, type SceneAt, type Speaker, type StoryLine } from "@/lib/omageddon/story";
import { portrait, SceneView } from "../Story";
import type { Change } from "./CampaignEditor";

const MOOD_NAMES: Record<(typeof MOODS)[number], string> = { normal: "Normal", level: "Fröhlich", low: "Bedrückt" };
const PICTURE_NAMES: Record<(typeof PICTURES)[number], string> = { freunde: "Die Gründer am Handy", alle: "Oma und die Gründer zusammen", hirsch: "Der Hirsch" };
const isHero = (who: Speaker) => HERO_IDS.some((h) => h === who);
export const roomAt = (c: Campaign, at: SceneAt) => c.rooms[at === "sieg" ? 0 : SECTIONS.findIndex(([, to]) => at <= to)];
const slotName = (c: Campaign, at: SceneAt): string => (at === "sieg" ? "Nach dem Sieg" : at === 1 ? "Zum Start" : `Vor Welle ${at}${at % 5 === 0 ? " (Endgegner)" : ""}`) + `, ${ROOMS[roomAt(c, at)].name}`;

export function SceneEditor({ c, change }: { c: Campaign; change: Change }) {
  const [preview, setPreview] = useState<SceneAt | null>(null);
  const set = (i: number, part: Partial<CampaignScene>) => change({ scenes: c.scenes.map((s, k) => (k === i ? { ...s, ...part } : s)) });
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Szenen laufen vor den Wellen und nach dem Sieg. Leere Szenen fallen weg. Kurze Sätze wirken am besten, zwei bis sechs Zeilen reichen.</p>
      {usedSlots(c.length).map((at) => {
        const i = SCENE_SLOTS.indexOf(at), s = c.scenes[i], ready = s.lines.length > 0 && s.lines.every((l) => l.text.trim());
        const lines = (next: StoryLine[]) => set(i, { lines: next });
        return (
          <section key={at} aria-label={slotName(c, at)} className="space-y-3 rounded-card border border-line bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-fg">{slotName(c, at)}</h2>
              {ready && <Button size="sm" variant="ghost" icon={<Eye className="size-4" />} onClick={() => setPreview(at)}>Ansehen</Button>}
            </div>
            {s.lines.length > 0 && <Input label="Titel der Szene" value={s.title} maxLength={LIMITS.sceneTitle} onChange={(e) => set(i, { title: e.target.value })} />}
            <ol className="space-y-3">
              {s.lines.map((l, n) => (
                <LineEditor key={n} line={l} nr={n + 1} count={s.lines.length}
                  onChange={(part) => lines(s.lines.map((x, k) => (k === n ? { ...x, ...part } : x)))}
                  onRemove={() => lines(s.lines.filter((_, k) => k !== n))}
                  onMove={(by) => { const next = [...s.lines]; [next[n], next[n + by]] = [next[n + by], next[n]]; lines(next); }} />
              ))}
            </ol>
            {s.lines.length < LIMITS.lines && (
              <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => lines([...s.lines, { who: s.lines.length ? "oma" : "erzaehler", text: "" }])}>{s.lines.length ? "Zeile anfügen" : "Szene schreiben"}</Button>
            )}
          </section>
        );
      })}
      {preview !== null && createPortal(
        <div className="omageddon fixed inset-0 z-[9999] bg-canvas font-sans text-fg">
          <SceneView place={{ name: c.title || "Ohne Titel", room: roomAt(c, preview), trip: true }} scene={{ at: preview, ...c.scenes[SCENE_SLOTS.indexOf(preview)] }} onDone={() => setPreview(null)} last="Fertig" />
        </div>, document.body)}
    </div>
  );
}

function LineEditor({ line, nr, count, onChange, onRemove, onMove }: { line: StoryLine; nr: number; count: number; onChange: (part: Partial<StoryLine>) => void; onRemove: () => void; onMove: (by: -1 | 1) => void }) {
  const picture = portrait(line), icon = "grid size-11 place-items-center rounded-control text-muted hover:text-fg disabled:opacity-30";
  return (
    <li className="flex gap-3 rounded-control border border-line bg-surface-2 p-3">
      <div className="hidden w-14 shrink-0 sm:block" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {picture && <img src={picture} alt="" className="h-16 w-full object-contain" />}
      </div>
      <div className="min-w-0 grow space-y-2">
        <div className="flex flex-wrap gap-2">
          <Select size="md" className="h-11" aria-label={`Zeile ${nr}: Wer spricht?`} value={line.who} onChange={(e) => onChange({ who: e.target.value as Speaker, mood: undefined, picture: undefined })}>
            {SPEAKERS.map((id) => <option key={id} value={id}>{SPEAKER_NAMES[id] || "Erzähler"}</option>)}
          </Select>
          {isHero(line.who) && (
            <Select size="md" className="h-11" aria-label={`Zeile ${nr}: Gesichtsausdruck`} value={line.mood ?? "normal"} onChange={(e) => onChange({ mood: e.target.value as (typeof MOODS)[number] })}>
              {MOODS.map((m) => <option key={m} value={m}>{MOOD_NAMES[m]}</option>)}
            </Select>
          )}
          {line.who === "erzaehler" && (
            <Select size="md" className="h-11" aria-label={`Zeile ${nr}: Bild`} value={line.picture ?? ""} onChange={(e) => onChange({ picture: (e.target.value || undefined) as StoryLine["picture"] })}>
              <option value="">Ohne Bild</option>
              {PICTURES.map((p) => <option key={p} value={p}>{PICTURE_NAMES[p]}</option>)}
            </Select>
          )}
          <div className="ml-auto flex">
            <button type="button" className={icon} disabled={nr === 1} onClick={() => onMove(-1)} aria-label={`Zeile ${nr} nach oben`}><ChevronUp size={18} /></button>
            <button type="button" className={icon} disabled={nr === count} onClick={() => onMove(1)} aria-label={`Zeile ${nr} nach unten`}><ChevronDown size={18} /></button>
            <button type="button" className={icon} onClick={onRemove} aria-label={`Zeile ${nr} löschen`}><Trash2 size={16} /></button>
          </div>
        </div>
        <Textarea aria-label={`Zeile ${nr}: Text`} value={line.text} maxLength={LIMITS.text} rows={2} onChange={(e) => onChange({ text: e.target.value })} hint={`${line.text.length} von ${LIMITS.text} Zeichen`} />
      </div>
    </li>
  );
}
