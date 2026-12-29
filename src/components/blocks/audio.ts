"use client";
// ============================================
// OMA Blocks — Musik und Soundeffekte
// ============================================
// Alles wird im Browser berechnet — keine Audiodateien, keine Rechtefragen (Streams!).
// Das Stück steht in song.ts, die Instrumente in lib/music/synth.ts. Sie werden nach dem ersten Klick einmal berechnet und
// danach nur noch abgespielt. Die Stufe (0–3) folgt dem Level (Versus startet auf Stufe 2), das Tempo zieht mit dem Level an.
// Wird das Feld eng („Gefahr“), treiben Bass und Bassdrum durch. Neue Schichten setzen zum nächsten Takt ein, Gefahr zum
// nächsten Schlag. Ein Lookahead-Scheduler plant die Noten ~120 ms im Voraus.

import { isDrumId, RELEASE, synth, type InstrumentId } from "@/lib/music/synth";
import { BLOCKS_DRUMS, BLOCKS_MELODIC, nearestRoot, rootsFor, stepNotes, type BlocksNote } from "./song";

type Wave = OscillatorType;

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/** Rechenrate der Instrumente; reicht für den Klang und hält das Berechnen kurz */
const SAMPLE_RATE = 32000;
/** Gesamtlautstärke der Musik, abgestimmt auf die Geräusche */
const MUSIC_LEVEL = 0.5;
/** Hallanteil */
const WET: Partial<Record<InstrumentId, number>> = { epiano: 0.2, pluck: 0.22, marimba: 0.24, guitar: 0.18, snare: 0.12, clap: 0.18, rim: 0.2, tom: 0.18, crash: 0.2 };
const LOOKAHEAD = 0.12;
const TICK_MS = 25;

export type ClearSound = { lines: number; spin: "none" | "mini" | "full"; combo: number; b2b: boolean; perfectClear: boolean };

/** Stufe 0–3 aus dem Level. */
export function intensityForLevel(level: number, versus: boolean): number {
  const byLevel = level >= 7 ? 3 : level >= 4 ? 2 : level >= 2 ? 1 : 0;
  return versus ? Math.max(2, byLevel) : byLevel;
}

/** Tempo in BPM: zieht mit dem Level an, gedeckelt. */
export function bpmForLevel(level: number): number {
  return Math.min(152, 108 + (Math.max(1, level) - 1) * 3);
}

class BlocksAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private sfxBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  private musicVol = 0.4;
  private sfxVol = 0.6;
  private playing = false;
  private hidden = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextTime = 0;
  private level = 1;
  private versus = false;
  private danger = false;
  /** Stufe und Gefahr, wie sie gerade klingen */
  private heard = { intensity: 0, danger: false };
  private samples = new Map<string, AudioBuffer>();
  private samplesState: "leer" | "rechnet" | "fertig" = "leer";
  private room: ConvolverNode | null = null;

  // ── Einrichtung ──

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === "undefined") return null;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    let ctx: AudioContext;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    comp.connect(ctx.destination);
    const master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(comp);

    const musicFilter = ctx.createBiquadFilter();
    musicFilter.type = "lowpass";
    musicFilter.frequency.value = 9000;
    musicFilter.connect(master);
    const musicBus = ctx.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(musicFilter);

    const room = ctx.createConvolver();
    room.buffer = smallRoom(ctx);
    room.connect(musicBus);

    const sfxBus = ctx.createGain();
    sfxBus.gain.value = this.sfxVol;
    sfxBus.connect(master);

    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    this.ctx = ctx;
    this.master = master;
    this.musicBus = musicBus;
    this.musicFilter = musicFilter;
    this.room = room;
    this.sfxBus = sfxBus;
    this.noise = noise;

    // Browser starten Ton erst nach einer Nutzeraktion — bei jeder Aktion nachhelfen.
    const resume = () => {
      if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    };
    window.addEventListener("pointerdown", resume, true);
    window.addEventListener("keydown", resume, true);
    document.addEventListener("visibilitychange", () => {
      this.hidden = document.hidden;
      this.applyMusicGain();
    });
    this.hidden = document.hidden;
    return ctx;
  }

  /** Bei einem Klick o.ä. aufrufen, damit der Ton freigeschaltet ist. */
  unlock(): void {
    const ctx = this.ensure();
    if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => {});
    if (this.musicVol > 0) this.prepare();
  }

  /** Instrumente vorberechnen, immer nur einen Klang am Stück, damit nichts hakt */
  private prepare(): void {
    const ctx = this.ctx;
    if (!ctx || this.samplesState !== "leer") return;
    this.samplesState = "rechnet";
    const todo = [...BLOCKS_DRUMS, ...BLOCKS_MELODIC].flatMap((inst) => rootsFor(inst).map((root) => ({ inst, root })));
    let i = 0;
    const next = () => {
      const { inst, root } = todo[i++], data = synth(inst, root, SAMPLE_RATE, 0, 1.6), buffer = ctx.createBuffer(1, data.length, SAMPLE_RATE);
      buffer.getChannelData(0).set(data);
      this.samples.set(inst + root, buffer);
      if (i < todo.length) setTimeout(next, 0);
      else this.samplesState = "fertig";
    };
    setTimeout(next, 0);
  }

  /** Lautstärken 0..1 (0 = aus). */
  setVolumes(music: number, sfx: number): void {
    this.musicVol = Math.max(0, Math.min(1, music));
    this.sfxVol = Math.max(0, Math.min(1, sfx));
    if (this.sfxBus && this.ctx) this.sfxBus.gain.setTargetAtTime(this.sfxVol, this.ctx.currentTime, 0.05);
    this.applyMusicGain();
    if (this.musicVol === 0) this.stopScheduler();
    else if (this.playing) this.startScheduler();
  }

  // ── Musik ──

  /** Neues Stück von vorn (Rundenstart). */
  musicStart(versus: boolean): void {
    this.versus = versus;
    this.level = 1;
    this.danger = false;
    this.step = 0;
    this.heard = { intensity: intensityForLevel(1, versus), danger: false };
    this.playing = true;
    const ctx = this.ensure();
    if (!ctx) return;
    this.nextTime = ctx.currentTime + 0.06;
    this.applyMusicGain();
    this.applyFilter();
    if (this.musicVol > 0) this.startScheduler();
  }

  /** Pause/Weiter — das Stück läuft an derselben Stelle weiter. */
  musicPause(paused: boolean): void {
    if (paused === !this.playing) return;
    this.playing = !paused;
    this.applyMusicGain();
    if (paused) this.stopScheduler();
    else if (this.musicVol > 0) {
      if (this.ctx) this.nextTime = this.ctx.currentTime + 0.08;
      this.startScheduler();
    }
  }

  musicStop(): void {
    this.playing = false;
    this.danger = false;
    this.applyMusicGain();
    this.stopScheduler();
  }

  /** Level und Gefahr (Feld fast voll / viel eingehender Garbage). */
  setState(level: number, danger: boolean): void {
    this.level = level;
    if (danger !== this.danger) {
      this.danger = danger;
      this.applyFilter();
    }
  }

  private applyMusicGain(): void {
    if (!this.ctx || !this.musicBus) return;
    const target = this.playing && !this.hidden ? this.musicVol * MUSIC_LEVEL : 0;
    this.musicBus.gain.setTargetAtTime(target, this.ctx.currentTime, this.playing ? 0.12 : 0.06);
  }

  private applyFilter(): void {
    if (!this.ctx || !this.musicFilter) return;
    this.musicFilter.frequency.setTargetAtTime(this.danger ? 14000 : 9000, this.ctx.currentTime, 0.3);
  }

  private startScheduler(): void {
    if (this.timer || !this.ctx) return;
    this.prepare();
    this.timer = setInterval(this.tick, TICK_MS);
    this.tick();
  }

  private stopScheduler(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private stepDur(): number {
    return 60 / bpmForLevel(this.level) / 4;
  }

  private tick = () => {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running" || this.samplesState !== "fertig") return;
    // Nach einem Hänger (Tab im Hintergrund) nicht alles auf einmal nachspielen.
    if (this.nextTime < ctx.currentTime - 0.2) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      if (!this.hidden) this.scheduleStep(this.step, this.nextTime);
      this.nextTime += this.stepDur();
      this.step++;
    }
  };

  private scheduleStep(step: number, t: number): void {
    if (step % 16 === 0) this.heard.intensity = intensityForLevel(this.level, this.versus);
    if (step % 4 === 0) this.heard.danger = this.danger;
    const d = this.stepDur();
    for (const n of stepNotes(step, this.heard)) this.play(n, t, n.len * d);
  }

  private play(n: BlocksNote, t: number, len: number): void {
    const ctx = this.ctx, root = nearestRoot(n.inst, n.note), buffer = this.samples.get(n.inst + root);
    if (!ctx || !this.musicBus || !this.room || !buffer) return;
    const src = ctx.createBufferSource(), g = ctx.createGain(), pan = ctx.createStereoPanner(), wet = WET[n.inst];
    src.buffer = buffer;
    src.playbackRate.value = 2 ** ((n.note - root) / 12);
    // Niemand spielt immer genau gleich laut
    g.gain.value = n.vol * (0.9 + Math.random() * 0.1);
    pan.pan.value = n.pan;
    src.connect(g).connect(pan).connect(this.musicBus);
    if (wet) {
      const send = ctx.createGain();
      send.gain.value = wet;
      pan.connect(send).connect(this.room);
    }
    src.start(t);
    if (isDrumId(n.inst)) return;
    const release = RELEASE[n.inst] ?? 0.1;
    g.gain.setTargetAtTime(0, t + len, release);
    src.stop(t + len + release * 6);
  }

  // ── Klangbausteine ──

  private tone(type: Wave, freq: number, t: number, dur: number, gain: number, bus: AudioNode, attack = 0.005, vibrato = 0, glideTo?: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    if (vibrato > 0 && dur > 0.2) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 5.5;
      lfoGain.gain.value = vibrato;
      lfo.connect(lfoGain).connect(o.detune);
      lfo.start(t + 0.1);
      lfo.stop(t + dur + 0.05);
    }
    const g = ctx.createGain();
    const a = Math.min(attack, dur * 0.5);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + a);
    g.gain.linearRampToValueAtTime(gain * 0.6, t + Math.max(a, dur * 0.6));
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noiseHit(t: number, dur: number, gain: number, type: BiquadFilterType, freq: number, bus: AudioNode, freqTo?: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(bus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  private kick(t: number, bus: AudioNode, gain: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + 0.22);
  }

  // ── Soundeffekte ──

  private sfxReady(): { ctx: AudioContext; bus: GainNode; t: number } | null {
    if (this.sfxVol <= 0) return null;
    const ctx = this.ensure();
    if (!ctx || !this.sfxBus || ctx.state !== "running") return null;
    return { ctx, bus: this.sfxBus, t: ctx.currentTime + 0.005 };
  }

  move(): void {
    const r = this.sfxReady();
    if (r) this.tone("triangle", 620, r.t, 0.03, 0.06, r.bus);
  }

  rotate(): void {
    const r = this.sfxReady();
    if (r) this.tone("square", 520, r.t, 0.05, 0.035, r.bus, 0.003, 0, 700);
  }

  hold(): void {
    const r = this.sfxReady();
    if (!r) return;
    this.tone("triangle", 660, r.t, 0.05, 0.08, r.bus);
    this.tone("triangle", 990, r.t + 0.05, 0.07, 0.08, r.bus);
  }

  hardDrop(): void {
    const r = this.sfxReady();
    if (!r) return;
    this.kick(r.t, r.bus, 0.35);
    this.noiseHit(r.t, 0.08, 0.12, "lowpass", 1200, r.bus, 300);
  }

  lock(): void {
    const r = this.sfxReady();
    if (r) this.tone("triangle", 210, r.t, 0.05, 0.1, r.bus);
  }

  clear(c: ClearSound): void {
    const r = this.sfxReady();
    if (!r || c.lines <= 0) return;
    // A-Dur-Pentatonik aufwärts, pro Combo einen Ganzton höher (gedeckelt)
    const scale = [69, 71, 73, 76, 78, 81, 83, 85];
    const shift = Math.min(c.combo, 6) * 2;
    const count = c.perfectClear ? 8 : Math.min(4, c.lines) + (c.spin === "full" ? 1 : 0);
    const gap = c.perfectClear ? 0.06 : 0.045;
    for (let i = 0; i < count; i++) {
      const n = scale[i] + shift;
      this.tone("square", midiHz(n), r.t + i * gap, 0.12, 0.05, r.bus);
      if (c.b2b || c.perfectClear) this.tone("triangle", midiHz(n + 12), r.t + i * gap, 0.12, 0.04, r.bus);
    }
    if (c.lines >= 4 || c.perfectClear) this.noiseHit(r.t, 0.5, 0.06, "highpass", 3000, r.bus, 9000);
    if (c.spin !== "none") this.noiseHit(r.t, 0.25, 0.07, "bandpass", 600, r.bus, 4000);
  }

  levelUp(): void {
    const r = this.sfxReady();
    if (!r) return;
    [69, 73, 76, 81, 85].forEach((n, i) => this.tone("square", midiHz(n), r.t + i * 0.07, 0.14, 0.045, r.bus));
  }

  garbage(lines: number): void {
    const r = this.sfxReady();
    if (!r) return;
    this.noiseHit(r.t, 0.25, Math.min(0.25, 0.1 + lines * 0.03), "lowpass", 500, r.bus, 120);
    this.tone("square", 82, r.t, 0.2, 0.05, r.bus, 0.003, 0, 55);
  }

  gameOver(): void {
    const r = this.sfxReady();
    if (!r) return;
    [69, 65, 62, 57].forEach((n, i) => this.tone("triangle", midiHz(n), r.t + i * 0.18, 0.3, 0.12, r.bus));
  }

  /** Countdown: 3, 2, 1 kurz — 0 („Los“) hoch. */
  count(n: number): void {
    const r = this.sfxReady();
    if (r) this.tone("square", n > 0 ? 660 : 990, r.t, n > 0 ? 0.08 : 0.22, 0.05, r.bus);
  }

  win(): void {
    const r = this.sfxReady();
    if (!r) return;
    [[72, 0], [76, 0.1], [79, 0.2], [84, 0.3], [79, 0.45], [84, 0.55]].forEach(([n, dt]) =>
      this.tone("square", midiHz(n), r.t + dt, dt >= 0.55 ? 0.45 : 0.11, 0.05, r.bus),
    );
  }
}

/** Nachhall eines kleinen Raums */
function smallRoom(ctx: AudioContext): AudioBuffer {
  const n = Math.round(ctx.sampleRate * 0.9), buffer = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let soft = 0;
    for (let i = 0; i < n; i++) {
      const x = i / n;
      soft += (Math.random() * 2 - 1 - soft) * (0.6 - 0.45 * x);
      data[i] = i < ctx.sampleRate * 0.01 ? 0 : soft * (1 - x) ** 3;
    }
  }
  return buffer;
}

/** Ein gemeinsamer Audio-Kontext für die ganze Seite. */
export const blocksAudio = new BlocksAudio();
