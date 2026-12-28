"use client";
// ============================================
// OMAgeddon — Lautstärke für Geräusche und Musik, im Pausenmenü und auf dem Startbildschirm
// ============================================

import { useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { gameAudio, type Levels } from "./audio";

/** preview: Beim Loslassen des Reglers erklingt ein Geräusch zur Probe, weil sonst gerade nichts zu hören ist */
export function VolumeSliders({ sound, toggleSound, preview }: { sound: boolean; toggleSound: () => void; preview?: boolean }) {
  const [levels, setLevels] = useState(gameAudio.levels);
  const sample = () => { if (preview) { gameAudio.unlock(); gameAudio.play("buy"); } };
  /** Bei ganz ausgeschaltetem Ton kommt nur das zurück, was man anfasst */
  const set = (key: keyof Levels, value: number) => {
    const next = { ...(sound ? levels : { sfx: 0, music: 0 }), [key]: value };
    setLevels(next);
    gameAudio.setLevels(next);
    if (!sound) toggleSound();
  };
  const row = (key: keyof Levels, name: string) => {
    const off = !sound || levels[key] === 0, Icon = off ? VolumeX : Volume2;
    return (
    <div className="flex min-h-11 items-center gap-2.5">
      <button type="button" aria-label={`${name} ${off ? "einschalten" : "stumm schalten"}`} title={`${name} ${off ? "einschalten" : "stumm schalten"}`} onClick={() => { set(key, off ? levels[key] || gameAudio.before[key] : 0); if (off && key === "sfx") sample(); }}
        className={`grid size-11 shrink-0 place-items-center rounded-control hover:text-primary ${off ? "text-subtle" : "text-fg"}`}><Icon size={20} aria-hidden /></button>
      <label className="flex min-w-0 grow items-center gap-3">
      <span className="w-20 shrink-0 text-left font-semibold">{name}</span>
      <input type="range" min={0} max={10} step={1} value={sound ? Math.round(levels[key] * 10) : 0} className="h-11 min-w-0 grow accent-primary"
        onPointerUp={key === "sfx" ? sample : undefined} onKeyUp={key === "sfx" ? sample : undefined}
        onChange={(e) => set(key, Number(e.target.value) / 10)} />
      </label>
    </div>
    );
  };
  return <div>{row("sfx", "Geräusche")}{row("music", "Musik")}</div>;
}
