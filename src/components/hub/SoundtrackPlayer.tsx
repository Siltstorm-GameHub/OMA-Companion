"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { Badge } from "@/components/ui/Badge";
import { ChevronLeft, ChevronRight, Download, Pause, Play, Volume2 } from "@/components/icons";
import { fadeAt, formatTime, songSeconds, songTitle, SOUNDTRACK } from "@/lib/music/soundtrack";
import { TRACKS } from "@/lib/music/tracks";

const COUNT = SOUNDTRACK.length;

/** Kleine Balken, die nur beim Abspielen tanzen (.st-bars in globals.css) */
function Bars() {
  return <span className="st-bars" data-on aria-hidden>{[0, 1, 2, 3].map(i => <i key={i} />)}</span>;
}

/** OMA Soundtrack anhören: großes Abspielfeld, darunter alle Lieder. Nach einem Lied kommt das nächste. Spielt nie von allein. */
export default function SoundtrackPlayer() {
  const audio = useRef<HTMLAudioElement>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const song = SOUNDTRACK[index], seconds = songSeconds(song);

  function play(i: number) {
    const el = audio.current;
    if (!el) return;
    if (i !== index || !el.getAttribute("src")) {
      el.src = TRACKS[SOUNDTRACK[i].key].src;
      el.volume = volume;
      setIndex(i);
      setTime(0);
    }
    el.play().catch((e: unknown) => {
      if (e instanceof DOMException && e.name === "AbortError") return; // schnell weitergeschaltet
      toast.error("Das Lied lässt sich gerade nicht abspielen");
    });
  }
  const toggle = (i: number) => { if (i === index && playing) audio.current?.pause(); else play(i); };

  function onTime() {
    const el = audio.current!;
    setTime(Math.min(el.currentTime, seconds));
    el.volume = volume * fadeAt(el.currentTime, seconds);
    if (el.currentTime >= seconds) ended();
  }
  function ended() {
    if (index < COUNT - 1) return play(index + 1);
    audio.current?.pause();
    if (audio.current) audio.current.currentTime = 0;
  }
  function seek(t: number) {
    const el = audio.current;
    if (!el) return;
    if (!el.getAttribute("src")) el.src = TRACKS[song.key].src;
    el.currentTime = t;
    setTime(t);
  }

  // Sperrbildschirm und Medientasten
  useEffect(() => {
    if (!playing || !("mediaSession" in navigator)) return;
    const s = SOUNDTRACK[index];
    navigator.mediaSession.metadata = new MediaMetadata({ title: songTitle(s), artist: s.original?.artist ?? "OMA Soundtrack", album: "OMA Soundtrack", artwork: [{ src: `/overlay/pause/thumbs/${s.image}.jpg`, type: "image/jpeg" }] });
    navigator.mediaSession.setActionHandler("nexttrack", index < COUNT - 1 ? () => play(index + 1) : null);
    navigator.mediaSession.setActionHandler("previoustrack", index > 0 ? () => play(index - 1) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- play liest nur den aktuellen Stand
  }, [index, playing, volume]);

  const round = "grid size-11 place-items-center rounded-full text-white transition-colors hover:bg-white/15 disabled:opacity-30";

  return (
    <div className="space-y-6">
      <audio ref={audio} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onTimeUpdate={onTime} onEnded={ended} />

      <section aria-label="Abspielen" className="relative isolate overflow-hidden rounded-card border border-line bg-[#06080f] shadow-card" style={{ "--song": song.color } as CSSProperties}>
        <Image key={song.image} src={`/overlay/pause/${song.image}.jpg`} alt="" fill priority sizes="(min-width: 1024px) 1024px, 100vw" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#06080f] via-[#06080f]/70 to-[#06080f]/20" />
        <div className="flex min-h-80 flex-col justify-end gap-4 p-5 sm:min-h-96 sm:p-8">
          <div>
            <p className="text-sm font-semibold" style={{ color: song.color }}>{song.use}</p>
            <h2 className="font-display text-4xl font-bold tracking-tight text-white sm:text-6xl" aria-live="polite">{songTitle(song)}</h2>
            <p className="mt-1 text-sm text-white/75">{song.mood}</p>
          </div>
          <div>
            <input type="range" min={0} max={seconds} step={0.5} value={time} onChange={e => seek(Number(e.target.value))} className="st-range w-full"
              style={{ "--at": `${(time / seconds) * 100}%` } as CSSProperties} aria-label="Stelle im Lied" aria-valuetext={`${formatTime(time)} von ${formatTime(seconds)}`} />
            <div className="flex justify-between text-xs tabular-nums text-white/70"><span>{formatTime(time)}</span><span>{formatTime(seconds)}</span></div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className={round} disabled={index === 0} onClick={() => play(index - 1)} aria-label="Voriges Lied"><ChevronLeft className="size-5" /></button>
            <button type="button" onClick={() => toggle(index)} aria-label={playing ? "Pause" : "Abspielen"}
              className="grid size-14 place-items-center rounded-full text-[#06080f] transition-transform hover:scale-105" style={{ background: song.color }}>
              {playing ? <Pause className="size-6" /> : <Play className="size-6" />}
            </button>
            <button type="button" className={round} disabled={index === COUNT - 1} onClick={() => play(index + 1)} aria-label="Nächstes Lied"><ChevronRight className="size-5" /></button>
            {/* Am Handy regeln die Tasten am Gerät die Lautstärke */}
            <label className="ml-auto hidden items-center gap-2 text-white/80 sm:flex">
              <Volume2 className="size-4" />
              <input type="range" min={0} max={1} step={0.05} value={volume} aria-label="Lautstärke" className="st-range w-28" style={{ "--at": `${volume * 100}%` } as CSSProperties}
                onChange={e => { const v = Number(e.target.value); setVolume(v); if (audio.current) audio.current.volume = v * fadeAt(audio.current.currentTime, seconds); }} />
            </label>
          </div>
        </div>
      </section>

      <ol className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
        {SOUNDTRACK.map((s, i) => {
          const current = i === index, on = current && playing;
          return (
            <li key={s.key} className={`flex items-center gap-1 pr-2 sm:pr-4 ${current ? "bg-surface-2" : ""}`} style={{ "--song": s.color } as CSSProperties}>
              <button type="button" onClick={() => toggle(i)} aria-label={`${songTitle(s)} ${on ? "anhalten" : "abspielen"}`} className="group flex min-w-0 flex-1 items-center gap-3 p-3 text-left sm:gap-4 sm:px-4">
                <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-control">
                  <Image src={`/overlay/pause/thumbs/${s.image}.jpg`} alt="" fill sizes="56px" className="object-cover" />
                  <span className="relative grid size-8 place-items-center rounded-full bg-[#06080f]/75 text-white group-hover:bg-[#06080f]">{on ? <Pause className="size-4" /> : <Play className="size-4" />}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2"><span className="truncate font-semibold text-fg">{songTitle(s)}</span>{on && <Bars />}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted"><Badge>{s.use}</Badge><span className="tabular-nums">{formatTime(songSeconds(s))}</span></span>
                  {s.original && <span className="mt-1 block truncate text-xs text-subtle">„{s.original.title}“ von {s.original.artist}</span>}
                </span>
              </button>
              {s.original?.url && (
                <a href={s.original.url} target="_blank" rel="noopener noreferrer" aria-label={`${songTitle(s)} bei Pixabay herunterladen`}
                  className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-control border border-line-strong px-3 text-sm font-semibold text-muted hover:bg-surface-3 hover:text-fg">
                  <Download className="size-4" /><span className="hidden sm:inline">Bei Pixabay laden</span>
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
