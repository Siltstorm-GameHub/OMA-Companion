"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Music, Pause, Play } from "@/components/icons";
import { songLabel, SONGS, type SongKey } from "@/lib/music/event-song";
import { TRACKS } from "@/lib/music/tracks";
import { useLoopMusic } from "@/lib/music/useLoopMusic";

type SongData = { song: SongKey | null; fallback: SongKey; current: SongKey; seriesName: string | null };

/** Event-Song eines Events oder einer Reihe wählen und anhören. Speichert sofort. */
export default function EventSongCard({ eventId, seriesId }: { eventId?: string; seriesId?: string }) {
  const query = eventId ? `eventId=${encodeURIComponent(eventId)}` : `seriesId=${encodeURIComponent(seriesId ?? "")}`;
  const [data, setData] = useState<SongData | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [playing, setPlaying] = useState<SongKey | null>(null);
  const [heard, setHeard] = useState<SongKey>("chill");
  useLoopMusic(TRACKS[heard], playing !== null, 0.5, true);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/event-song?${query}`)
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then((d: SongData) => { if (!cancelled) setData(d); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [query]);

  async function save(song: SongKey | null) {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/event-song", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...(eventId ? { eventId } : { seriesId }), song }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Speichern fehlgeschlagen");
      setData(d => d && { ...d, song });
      toast.success("Event-Song gespeichert");
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "Speichern fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  }

  const listen = (song: SongKey) => { setHeard(song); setPlaying(p => (p === song ? null : song)); };

  if (failed) return null;
  if (!data) return <div className="glass rounded-2xl p-5 flex items-center gap-2 text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin" /> Event-Song wird geladen …</div>;

  const auto = `${data.seriesName ? `Von der Reihe „${data.seriesName}“` : "Automatisch"}: ${songLabel(data.fallback)}`;
  const row = (key: SongKey | null, label: string, hint: string, song: SongKey) => (
    <li key={key ?? "auto"} className="flex items-center gap-2">
      <label className="flex min-h-11 grow cursor-pointer items-center gap-3">
        <input type="radio" name="event-song" checked={data.song === key} disabled={saving} onChange={() => save(key)} className="accent-teal-400" />
        <span>
          <span className="block text-sm font-medium text-gray-200">{label}</span>
          <span className="block text-xs text-gray-500">{hint}</span>
        </span>
      </label>
      {key && (
        <button type="button" onClick={() => listen(song)} aria-label={playing === song ? `${label} stoppen` : `${label} anhören`}
          className="grid size-11 shrink-0 place-items-center rounded-lg text-teal-300 hover:bg-teal-500/10">
          {playing === song ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </button>
      )}
    </li>
  );

  return (
    <div className="glass rounded-2xl p-5">
      <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-400"><Music className="w-3.5 h-3.5" /> Event-Song</h2>
      <p className="mt-2 text-sm text-gray-300">
        Läuft in den Streams {eventId ? "zu diesem Event" : "zu allen Terminen dieser Reihe"} im Intro, in der Pause und bei der Siegerehrung, wenn der Streamer die Musik eingeschaltet hat. Auf der Eventseite kann ihn jeder anhören.
      </p>
      <ul className="mt-3 divide-y divide-white/[0.06]">
        {row(null, auto, "Nichts festlegen", data.fallback)}
        {SONGS.map(s => row(s.key, s.label, s.hint, s.key))}
      </ul>
    </div>
  );
}
