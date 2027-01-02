"use client";
// ============================================
// OMA Blocks — Musik und Soundeffekte
// ============================================
// Musik: „Liquid Drum and Bass“ als Datei (lib/music/tracks.ts), läuft in der Schleife. Mit dem Level wird sie etwas
// schneller, und wird das Feld eng („Gefahr“), zieht sie noch einmal an. In der Pause läuft sie leise und gedämpft weiter.
// Die Geräusche werden im Browser berechnet und sind auf das Lied gestimmt: Töne aus f-Moll, Echo im Takt (170 bpm).
// Neues Lied für Blocks = SCALE und BEAT anpassen.

import { loadTrack, loopSource, TRACKS } from "@/lib/music/tracks";

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/** Musik und Geräusche bei vollem Regler */
const MUSIC_LEVEL = 0.55;
const SFX_LEVEL = 1.5;
/** In der Pause: leiser und dumpf, wie aus dem Nebenraum */
const PAUSE_LEVEL = 0.75;
const PAUSE_CUTOFF = 600;
const OPEN_CUTOFF = 20_000;
/** Ein Schlag des Lieds in Sekunden */
const BEAT = 60 / 170;
/** f-Moll-Pentatonik (F As B C Es) ab F4: klingt über jedem Akkord des Lieds richtig */
const SCALE = [65, 68, 70, 72, 75];

/** Regler 0..1 → Verstärkung. Quadratisch, weil sich die Mitte sonst fast so laut anhört wie voll. */
export const volumeGain = (v: number): number => Math.max(0, Math.min(1, v)) ** 2;

/** Stufe der Tonleiter als MIDI-Note, 0 = F4, 5 = F5 */
export const scaleNote = (step: number): number => SCALE[step % SCALE.length] + 12 * Math.floor(step / SCALE.length);

/** Töne für volle Linien: je Linie einer, mit jeder Combo startet der Lauf eine Stufe höher */
export function clearNotes(c: { lines: number; spin: "none" | "mini" | "full"; combo: number; perfectClear: boolean }): number[] {
  const count = c.perfectClear ? 8 : Math.min(4, c.lines) + (c.spin === "full" ? 1 : 0);
  return Array.from({ length: count }, (_, i) => scaleNote(Math.max(0, Math.min(c.combo, 6)) + i));
}

export type ClearSound = { lines: number; spin: "none" | "mini" | "full"; combo: number; b2b: boolean; perfectClear: boolean };

/** Abspieltempo: je Level ein halbes Prozent schneller (gedeckelt), bei Gefahr 3 % obendrauf. Mehr verstimmt das Stück hörbar. */
export function musicRate(level: number, danger: boolean): number {
  return 1 + Math.min(0.06, (Math.max(1, level) - 1) * 0.005) + (danger ? 0.03 : 0);
}

class BlocksAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private sfxBus: GainNode | null = null;
  private echo: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  private musicVol = 0.4;
  private sfxVol = 0.6;
  private playing = false;
  private hidden = false;
  private level = 1;
  private danger = false;
  private track: AudioBuffer | null = null;
  private loading = false;
  private source: AudioBufferSourceNode | null = null;
  /** Eine Runde läuft oder pausiert: Die Musik gehört dazu, auch wenn die Datei erst noch lädt */
  private round = false;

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

    const musicBus = ctx.createGain();
    musicBus.gain.value = 0;
    const musicFilter = ctx.createBiquadFilter();
    musicFilter.type = "lowpass";
    musicFilter.frequency.value = OPEN_CUTOFF;
    musicBus.connect(musicFilter).connect(master);

    const sfxBus = ctx.createGain();
    sfxBus.gain.value = volumeGain(this.sfxVol) * SFX_LEVEL;
    sfxBus.connect(master);

    // Echo für die klingenden Geräusche: punktierte Achtel, mit jeder Wiederholung leiser und dumpfer
    const echo = ctx.createGain(), delay = ctx.createDelay(1), feedback = ctx.createGain(), damp = ctx.createBiquadFilter();
    echo.gain.value = 0.3;
    delay.delayTime.value = BEAT * 0.75;
    feedback.gain.value = 0.3;
    damp.type = "lowpass";
    damp.frequency.value = 2200;
    echo.connect(delay).connect(damp).connect(sfxBus);
    damp.connect(feedback).connect(delay);

    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    this.ctx = ctx;
    this.master = master;
    this.musicBus = musicBus;
    this.musicFilter = musicFilter;
    this.sfxBus = sfxBus;
    this.echo = echo;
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
      this.applyRate();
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

  /** Lied laden; schlägt es fehl, klappt es beim nächsten Anlass */
  private prepare(): void {
    const ctx = this.ctx;
    if (!ctx || this.track || this.loading) return;
    this.loading = true;
    loadTrack(ctx, TRACKS.blocks)
      .then((buffer) => { this.track = buffer; this.startSource(); })
      .catch((err) => console.warn("[blocks] Musik", err))
      .finally(() => { this.loading = false; });
  }

  /** Lautstärken 0..1 (0 = aus). */
  setVolumes(music: number, sfx: number): void {
    this.musicVol = Math.max(0, Math.min(1, music));
    this.sfxVol = Math.max(0, Math.min(1, sfx));
    if (this.sfxBus && this.ctx) this.sfxBus.gain.setTargetAtTime(volumeGain(this.sfxVol) * SFX_LEVEL, this.ctx.currentTime, 0.05);
    this.applyMusicGain();
    if (this.musicVol > 0 && this.round) this.startSource();
  }

  // ── Musik ──

  /** Neues Stück von vorn (Rundenstart). */
  musicStart(): void {
    this.stopSource();
    this.level = 1;
    this.danger = false;
    this.round = true;
    this.playing = true;
    if (!this.ensure()) return;
    this.applyMusicGain();
    if (this.musicVol > 0) this.startSource();
  }

  /** Pause/Weiter — in der Pause läuft das Stück leise und gedämpft weiter. */
  musicPause(paused: boolean): void {
    if (!this.round || paused === !this.playing) return;
    this.playing = !paused;
    this.applyMusicGain();
  }

  musicStop(): void {
    this.round = false;
    this.playing = false;
    this.danger = false;
    this.applyMusicGain();
    this.stopSource();
  }

  /** Level und Gefahr (Feld fast voll / viel eingehender Garbage). */
  setState(level: number, danger: boolean): void {
    if (level === this.level && danger === this.danger) return;
    this.level = level;
    this.danger = danger;
    this.applyRate();
  }

  private applyMusicGain(): void {
    if (!this.ctx || !this.musicBus || !this.musicFilter) return;
    const now = this.ctx.currentTime;
    const target = this.round && !this.hidden ? volumeGain(this.musicVol) * MUSIC_LEVEL * (this.playing ? 1 : PAUSE_LEVEL) : 0;
    this.musicBus.gain.setTargetAtTime(target, now, target > 0 ? 0.12 : 0.06);
    this.musicFilter.frequency.setTargetAtTime(this.playing || !this.round ? OPEN_CUTOFF : PAUSE_CUTOFF, now, 0.1);
  }

  /** Im Hintergrund steht das Stück still (Tempo 0), sobald es ausgeblendet ist, und macht danach dort weiter */
  private applyRate(): void {
    if (!this.ctx || !this.source) return;
    const now = this.ctx.currentTime, rate = this.source.playbackRate;
    rate.cancelScheduledValues(now);
    if (this.hidden) rate.setValueAtTime(0, now + 0.3);
    else rate.setTargetAtTime(musicRate(this.level, this.danger), now, rate.value === 0 ? 0.001 : 0.4);
  }

  private startSource(): void {
    const { ctx, musicBus } = this;
    if (!ctx || !musicBus || this.source || !this.round) return;
    if (!this.track) { this.prepare(); return; }
    this.source = loopSource(ctx, this.track, TRACKS.blocks);
    this.source.playbackRate.value = this.hidden ? 0 : musicRate(this.level, this.danger);
    this.source.connect(musicBus);
    this.source.start();
  }

  private stopSource(): void {
    if (!this.ctx || !this.source) return;
    this.source.stop(this.ctx.currentTime + 0.3);
    this.source = null;
  }

  // ── Klangbausteine ──

  /** Das schnellere Lied klingt etwas höher — gestimmte Geräusche gehen mit */
  private pitch(): number {
    return this.source?.playbackRate.value || 1;
  }

  /** Weicher, angeschlagener Ton wie ein E-Piano: ein Sinus, den ein zweiter nur im Anschlag heller macht. */
  private pluck(note: number, t: number, dur: number, gain: number, bus: AudioNode, echo = false): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const freq = midiHz(note) * this.pitch();
    const o = ctx.createOscillator(), mod = ctx.createOscillator(), depth = ctx.createGain(), g = ctx.createGain();
    o.frequency.value = freq;
    mod.frequency.value = freq * 2;
    depth.gain.setValueAtTime(freq * 1.6, t);
    depth.gain.exponentialRampToValueAtTime(freq * 0.05, t + Math.min(0.18, dur));
    mod.connect(depth).connect(o.frequency);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus);
    if (echo && this.echo) g.connect(this.echo);
    for (const n of [o, mod]) { n.start(t); n.stop(t + dur + 0.02); }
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

  /** Dumpfer Schlag, der auf dem tiefen F des Lieds landet */
  private thud(t: number, bus: AudioNode, gain: number, dur: number, from: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(midiHz(29) * this.pitch(), t + dur * 0.5);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  // ── Soundeffekte ──

  private sfxReady(): { ctx: AudioContext; bus: GainNode; t: number } | null {
    if (this.sfxVol <= 0) return null;
    const ctx = this.ensure();
    if (!ctx || !this.sfxBus || ctx.state !== "running") return null;
    return { ctx, bus: this.sfxBus, t: ctx.currentTime + 0.005 };
  }

  /** Schieben und Drehen kommen ständig: nur kurze, trockene Klicks wie von einer Hi-Hat, ohne Tonhöhe */
  move(): void {
    const r = this.sfxReady();
    if (r) this.noiseHit(r.t, 0.025, 0.2, "bandpass", 2600, r.bus);
  }

  rotate(): void {
    const r = this.sfxReady();
    if (r) this.noiseHit(r.t, 0.05, 0.22, "bandpass", 1500, r.bus, 4200);
  }

  hold(): void {
    const r = this.sfxReady();
    if (!r) return;
    this.pluck(scaleNote(3), r.t, 0.14, 0.07, r.bus);
    this.pluck(scaleNote(5), r.t + BEAT / 6, 0.2, 0.07, r.bus);
  }

  hardDrop(): void {
    const r = this.sfxReady();
    if (!r) return;
    this.thud(r.t, r.bus, 0.22, 0.22, 150);
    this.noiseHit(r.t, 0.07, 0.12, "lowpass", 1800, r.bus, 300);
  }

  lock(): void {
    const r = this.sfxReady();
    if (!r) return;
    this.thud(r.t, r.bus, 0.16, 0.1, 190);
    this.noiseHit(r.t, 0.03, 0.07, "bandpass", 900, r.bus);
  }

  clear(c: ClearSound): void {
    const r = this.sfxReady();
    if (!r || c.lines <= 0) return;
    const notes = clearNotes(c), gap = BEAT / 6;
    notes.forEach((n, i) => {
      this.pluck(n, r.t + i * gap, 0.35, 0.1, r.bus, true);
      if (c.b2b || c.perfectClear) this.pluck(n + 12, r.t + i * gap, 0.3, 0.05, r.bus, true);
    });
    if (c.lines >= 4 || c.perfectClear) {
      // Großer Moment: Bass-Schlag, f-Moll-Akkord mit Septime und ein Rauschen nach oben
      this.thud(r.t, r.bus, 0.24, 0.4, 120);
      [53, 60, 63, 68].forEach((n) => this.pluck(n, r.t, 0.9, 0.06, r.bus, true));
      this.noiseHit(r.t, 0.5, 0.08, "highpass", 3000, r.bus, 9000);
    }
    if (c.spin !== "none") this.noiseHit(r.t, 0.25, 0.1, "bandpass", 600, r.bus, 4000);
  }

  levelUp(): void {
    const r = this.sfxReady();
    if (r) [5, 6, 8, 9, 10].forEach((step, i) => this.pluck(scaleNote(step), r.t + i * (BEAT / 4), 0.4, 0.08, r.bus, true));
  }

  garbage(lines: number): void {
    const r = this.sfxReady();
    if (!r) return;
    this.noiseHit(r.t, 0.25, Math.min(0.25, 0.1 + lines * 0.03), "lowpass", 500, r.bus, 120);
    this.thud(r.t, r.bus, Math.min(0.26, 0.14 + lines * 0.03), 0.3, 95);
  }

  gameOver(): void {
    const r = this.sfxReady();
    if (r) [5, 4, 3, 1, 0].forEach((step, i) => this.pluck(scaleNote(step), r.t + i * (BEAT / 2), 0.7, 0.12, r.bus, true));
  }

  /** Countdown: 3, 2, 1 kurz — 0 („Los“) hoch. */
  count(n: number): void {
    const r = this.sfxReady();
    if (!r) return;
    if (n > 0) return this.pluck(scaleNote(3), r.t, 0.2, 0.1, r.bus);
    this.pluck(scaleNote(5), r.t, 0.5, 0.1, r.bus, true);
    this.pluck(scaleNote(10), r.t, 0.4, 0.05, r.bus, true);
  }

  /** As-Dur, die helle Schwester von f-Moll: klingt nach Sieg und passt trotzdem zum Lied */
  win(): void {
    const r = this.sfxReady();
    if (!r) return;
    [[68, 0], [72, 1], [75, 2], [80, 3], [75, 5], [80, 6]].forEach(([n, i]) => this.pluck(n, r.t + i * (BEAT / 4), i === 6 ? 1 : 0.35, 0.1, r.bus, true));
  }
}

/** Ein gemeinsamer Audio-Kontext für die ganze Seite. */
export const blocksAudio = new BlocksAudio();
