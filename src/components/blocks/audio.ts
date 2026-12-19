"use client";
// ============================================
// OMA Blocks — Musik und Soundeffekte
// ============================================
// Alles wird im Browser mit Web Audio erzeugt — keine Audiodateien, keine Rechtefragen (Streams!).
// Die Musik ist ein eigenes 8-Takt-Stück in a-Moll, das in Schichten aufgebaut wird:
//   Stufe 0: Flächen + Bass + leise Hi-Hats   Stufe 1: + Arpeggio
//   Stufe 2: + Schlagzeug                      Stufe 3: + Melodie (wechselt zwischen zwei Fassungen)
// Die Stufe folgt dem Level (Versus startet auf Stufe 2), das Tempo zieht mit dem Level an.
// Wird das Feld eng („Gefahr“), kommen eine treibende Unruhe-Figur, Bass in Sechzehnteln und
// durchgehende Kick dazu. Ein Lookahead-Scheduler plant die Noten ~120 ms im Voraus.

type Wave = OscillatorType;

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/** Akkorde je Takt: Am – F – C – G – Am – F – Dm – E. */
const CHORDS: { root: number; tones: number[] }[] = [
  { root: 45, tones: [57, 60, 64] },
  { root: 41, tones: [57, 60, 65] },
  { root: 48, tones: [55, 60, 64] },
  { root: 43, tones: [55, 59, 62] },
  { root: 45, tones: [57, 60, 64] },
  { root: 41, tones: [57, 60, 65] },
  { root: 50, tones: [57, 62, 65] },
  { root: 40, tones: [56, 59, 64] },
];

/** Melodie je Takt: [Sechzehntel, MIDI-Note, Länge in Sechzehnteln]. */
type Bar = [number, number, number][];
const MELODY_A: Bar[] = [
  [[0, 76, 4], [4, 72, 2], [6, 74, 2], [8, 76, 4], [12, 79, 2], [14, 76, 2]],
  [[0, 77, 6], [6, 76, 2], [8, 74, 4], [12, 72, 4]],
  [[0, 72, 2], [2, 74, 2], [4, 76, 4], [8, 79, 4], [12, 76, 4]],
  [[0, 74, 8], [8, 71, 4], [12, 74, 4]],
  [[0, 81, 4], [4, 79, 2], [6, 77, 2], [8, 76, 4], [12, 72, 4]],
  [[0, 77, 4], [4, 76, 2], [6, 74, 2], [8, 72, 4], [12, 69, 4]],
  [[0, 74, 4], [4, 77, 4], [8, 81, 4], [12, 77, 4]],
  [[0, 76, 6], [6, 74, 2], [8, 71, 4], [12, 68, 4]],
];
const MELODY_B: Bar[] = [
  [[0, 72, 2], [2, 76, 2], [4, 81, 4], [10, 79, 2], [12, 76, 4]],
  [[0, 77, 2], [2, 81, 2], [4, 84, 4], [10, 81, 2], [12, 77, 4]],
  [[0, 79, 4], [4, 76, 4], [8, 72, 2], [10, 74, 2], [12, 76, 4]],
  [[0, 74, 4], [4, 79, 4], [8, 83, 8]],
  [[0, 84, 4], [4, 83, 2], [6, 81, 2], [8, 79, 4], [12, 76, 4]],
  [[0, 77, 2], [2, 76, 2], [4, 77, 4], [8, 81, 8]],
  [[0, 77, 4], [4, 76, 4], [8, 74, 4], [12, 72, 4]],
  [[0, 71, 4], [4, 68, 4], [8, 64, 8]],
];
const BASS_PATTERN = [0, 0, 12, 0, 7, 0, 12, 7];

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
    musicFilter.frequency.value = 4200;
    musicFilter.connect(master);
    const musicBus = ctx.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(musicFilter);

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
    const target = this.playing && !this.hidden ? this.musicVol * 0.55 : 0;
    this.musicBus.gain.setTargetAtTime(target, this.ctx.currentTime, this.playing ? 0.12 : 0.06);
  }

  private applyFilter(): void {
    if (!this.ctx || !this.musicFilter) return;
    this.musicFilter.frequency.setTargetAtTime(this.danger ? 7500 : 4200, this.ctx.currentTime, 0.3);
  }

  private startScheduler(): void {
    if (this.timer || !this.ctx) return;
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
    if (!ctx || ctx.state !== "running") return;
    // Nach einem Hänger (Tab im Hintergrund) nicht alles auf einmal nachspielen.
    if (this.nextTime < ctx.currentTime - 0.2) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      if (!this.hidden) this.scheduleStep(this.step, this.nextTime);
      this.nextTime += this.stepDur();
      this.step++;
    }
  };

  private scheduleStep(step: number, t: number): void {
    const bus = this.musicBus;
    if (!bus) return;
    const s = step % 16;
    const bar = Math.floor(step / 16);
    const chord = CHORDS[bar % 8];
    const d = this.stepDur();
    const inten = intensityForLevel(this.level, this.versus);
    const danger = this.danger;

    // Fläche: Akkord über den ganzen Takt
    if (s === 0) {
      for (const n of chord.tones) this.tone("triangle", midiHz(n), t, d * 16, 0.035, bus, 0.25);
    }

    // Bass: Achtel, in Gefahr Sechzehntel
    if (danger) {
      this.tone("triangle", midiHz(chord.root + (s % 2 ? 12 : 0)), t, d * 0.9, 0.2, bus);
    } else if (s % 2 === 0) {
      this.tone("triangle", midiHz(chord.root + BASS_PATTERN[s / 2]), t, d * 1.7, 0.2, bus);
    }

    // Hi-Hats: Off-Beats, ab Stufe 2 alle Achtel, in Gefahr Sechzehntel
    if (danger || (inten >= 2 ? s % 2 === 0 : s % 4 === 2)) this.hat(t, s % 4 === 2 ? 0.05 : 0.03);

    // Arpeggio ab Stufe 1
    if (inten >= 1) {
      const tones = [...chord.tones.map((n) => n + 12), chord.tones[0] + 24];
      const i = s % 4;
      const n = tones[bar % 2 === 0 ? i : 3 - i];
      this.tone("square", midiHz(n), t, d * 0.75, 0.022, bus);
    }

    // Schlagzeug ab Stufe 2 (in Gefahr durchgehende Kick)
    if (inten >= 2 || danger) {
      if (danger ? s % 4 === 0 : s === 0 || s === 8 || (s === 10 && bar % 2 === 1)) this.kick(t);
      if (s === 4 || s === 12) this.snare(t);
    }

    // Melodie ab Stufe 3
    if (inten >= 3) {
      const melody = Math.floor(bar / 8) % 2 === 0 ? MELODY_A : MELODY_B;
      for (const [ns, n, len] of melody[bar % 8]) {
        if (ns === s) this.tone("square", midiHz(n), t, d * len * 0.92, 0.05, bus, 0.01, 6);
      }
    }

    // Gefahr: unruhige Halbton-Figur obendrüber
    if (danger && s % 2 === 0) {
      const n = (s / 2) % 2 === 0 ? 88 : 89;
      this.tone("square", midiHz(n), t, d * 0.8, 0.018, bus);
    }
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

  private kick(t: number, bus: AudioNode | null = this.musicBus, gain = 0.5): void {
    const ctx = this.ctx;
    if (!ctx || !bus) return;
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

  private snare(t: number): void {
    if (!this.musicBus) return;
    this.noiseHit(t, 0.13, 0.16, "bandpass", 1900, this.musicBus);
    this.tone("triangle", 190, t, 0.07, 0.08, this.musicBus);
  }

  private hat(t: number, gain: number): void {
    if (!this.musicBus) return;
    this.noiseHit(t, 0.04, gain, "highpass", 7500, this.musicBus);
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

/** Ein gemeinsamer Audio-Kontext für die ganze Seite. */
export const blocksAudio = new BlocksAudio();
