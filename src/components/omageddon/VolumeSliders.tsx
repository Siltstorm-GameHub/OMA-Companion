"use client";
// ============================================
// OMAgeddon — Lautstärke für Geräusche und Musik, im Pausenmenü und auf dem Startbildschirm
// ============================================

import { useState } from "react";
import { gameAudio } from "./audio";

/** preview: Beim Loslassen des Reglers erklingt ein Geräusch zur Probe, weil sonst gerade nichts zu hören ist */
export function VolumeSliders({ sound, toggleSound, preview }: { sound: boolean; toggleSound: () => void; preview?: boolean }) {
  const [levels, setLevels] = useState(gameAudio.levels);
  const sample = () => { if (preview) { gameAudio.unlock(); gameAudio.play("buy"); } };
  const row = (key: "sfx" | "music", name: string) => (
    <label className="flex min-h-11 items-center gap-3">
      <span className="w-24 text-left font-semibold">{name}</span>
      <input type="range" min={0} max={10} step={1} value={sound ? Math.round(levels[key] * 10) : 0} className="h-11 grow accent-primary"
        onPointerUp={key === "sfx" ? sample : undefined} onKeyUp={key === "sfx" ? sample : undefined}
        onChange={(e) => {
          const next = { ...levels, [key]: Number(e.target.value) / 10 };
          setLevels(next);
          gameAudio.setLevels(next);
          if (!sound) toggleSound();
        }} />
    </label>
  );
  return <div>{row("sfx", "Geräusche")}{row("music", "Musik")}</div>;
}
