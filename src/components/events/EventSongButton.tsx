"use client";

import { useState } from "react";
import { Music, Pause } from "@/components/icons";
import { songLabel, type SongKey } from "@/lib/music/event-song";
import { TRACKS } from "@/lib/music/tracks";
import { useLoopMusic } from "@/lib/music/useLoopMusic";

/** Hörprobe des Event-Songs. Spielt nie von allein und verstummt, sobald der Tab im Hintergrund ist. */
export default function EventSongButton({ song }: { song: SongKey }) {
  const [on, setOn] = useState(false);
  useLoopMusic(TRACKS[song], on, 0.5, true);
  return (
    <button type="button" onClick={() => setOn(v => !v)} aria-pressed={on} title={`Event-Song: ${songLabel(song)}`}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-canvas/80 px-3 py-1.5 text-xs font-bold text-fg hover:bg-canvas" style={{ textShadow: "none" }}>
      {on ? <Pause className="w-3.5 h-3.5" /> : <Music className="w-3.5 h-3.5" />}
      {on ? "Event-Song stoppen" : "Event-Song anhören"}
    </button>
  );
}
