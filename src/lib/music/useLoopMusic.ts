"use client";

import { useEffect, useRef } from "react";
import { loadTrack, loopSource, type Track } from "./tracks";

const FADE = 0.4;

/** Hintergrundmusik: lädt erst beim ersten Einschalten, blendet weich und macht nach einer Unterbrechung an derselben Stelle weiter. */
class LoopPlayer {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private on = false;
  private closed = false;

  constructor(private track: Track, private skipIntro: boolean) {}

  set(on: boolean, volume: number): void {
    this.on = on;
    if (on && !this.ctx) this.open();
    const { ctx, gain } = this;
    if (!ctx || !gain) return;
    clearTimeout(this.timer);
    gain.gain.setTargetAtTime(on ? volume : 0, ctx.currentTime, FADE / 3);
    if (on) void ctx.resume().catch(() => {});
    else this.timer = setTimeout(() => void ctx.suspend().catch(() => {}), FADE * 1000);
  }

  private open(): void {
    let ctx: AudioContext;
    try { ctx = new AudioContext(); } catch { return; }
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    this.ctx = ctx;
    this.gain = gain;
    window.addEventListener("pointerdown", this.nudge, true);
    window.addEventListener("keydown", this.nudge, true);
    loadTrack(ctx, this.track).then(buffer => {
      if (this.closed) return;
      const src = loopSource(ctx, buffer, this.track);
      src.connect(gain);
      src.start(0, this.skipIntro ? this.track.start : 0);
    }).catch(err => console.warn("[musik]", err));
  }

  /** Browser erlauben Ton oft erst nach einem Tippen */
  private nudge = () => { if (this.on && this.ctx?.state === "suspended") void this.ctx.resume().catch(() => {}); };

  close(): void {
    this.set(false, 0);
    this.closed = true;
    clearTimeout(this.timer);
    window.removeEventListener("pointerdown", this.nudge, true);
    window.removeEventListener("keydown", this.nudge, true);
    const ctx = this.ctx;
    if (ctx) setTimeout(() => void ctx.close().catch(() => {}), FADE * 1000);
  }
}

/** Spielt `track`, solange `on` gilt. `volume` 0..1. `pauseHidden`: still, solange der Tab im Hintergrund ist (nicht für OBS).
 *  `skipIntro`: ohne Vorspann gleich in die Schleife. */
export function useLoopMusic(track: Track, on: boolean, volume: number, pauseHidden = false, skipIntro = false): void {
  const player = useRef<LoopPlayer | null>(null);

  useEffect(() => {
    const p = new LoopPlayer(track, skipIntro);
    player.current = p;
    return () => { player.current = null; p.close(); };
  }, [track, skipIntro]);

  useEffect(() => {
    const apply = () => player.current?.set(on && !(pauseHidden && document.hidden), volume);
    apply();
    if (!pauseHidden) return;
    document.addEventListener("visibilitychange", apply);
    return () => document.removeEventListener("visibilitychange", apply);
  }, [track, skipIntro, on, volume, pauseHidden]);
}
