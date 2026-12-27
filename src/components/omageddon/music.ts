// ============================================
// OMAgeddon — Musik (im Browser erzeugt, keine Audiodateien)
// ============================================
// Zwei Stücke als Notenlisten: das Kaffeekränzchen (im Laden ruhig, in der Welle mit Rhythmus) und das Boss-Stück.
// Ein Zeitgeber legt die Töne immer ein kleines Stück im Voraus fest, so stolpert die Musik nicht, wenn das Spiel ruckelt.

import { gameAudio } from "./audio";

export type Track = "calm" | "wave" | "boss";

interface Piece {
  /** Achtel in Sekunden */
  step: number;
  /** Je Takt: Basston und Dreiklang (MIDI-Nummern) */
  chords: [number, number[]][];
  /** Je Takt acht Achtel, 0 = Pause */
  tune: number[][];
}

const C: [number, number[]] = [48, [60, 64, 67]], Am: [number, number[]] = [45, [60, 64, 69]], F: [number, number[]] = [41, [60, 65, 69]];
const G: [number, number[]] = [43, [59, 62, 67]], Dm: [number, number[]] = [50, [62, 65, 69]], Em: [number, number[]] = [40, [59, 64, 67]], E: [number, number[]] = [40, [59, 64, 68]];

const COFFEE: Omit<Piece, "step"> = {
  chords: [C, Am, F, G, C, Am, Dm, G, F, Em, Dm, G, F, Em, Dm, C],
  tune: [
    [76, 0, 79, 0, 84, 0, 79, 0], [81, 0, 76, 0, 72, 0, 76, 0], [77, 0, 81, 0, 84, 0, 81, 77], [79, 0, 74, 0, 71, 0, 74, 0],
    [76, 0, 79, 0, 84, 0, 88, 0], [86, 84, 81, 0, 76, 0, 81, 0], [77, 0, 81, 0, 79, 77, 74, 0], [79, 0, 77, 0, 74, 0, 71, 0],
    [72, 0, 77, 0, 81, 0, 0, 0], [71, 0, 76, 0, 79, 0, 0, 0], [74, 0, 77, 0, 81, 79, 77, 74], [79, 0, 0, 0, 74, 76, 77, 0],
    [81, 0, 84, 0, 81, 0, 77, 0], [79, 0, 83, 0, 79, 0, 76, 0], [77, 76, 74, 0, 71, 0, 74, 0], [72, 0, 0, 0, 0, 0, 0, 0],
  ],
};

const PIECES: Record<Track, Piece> = {
  calm: { step: 0.31, ...COFFEE },
  wave: { step: 0.235, ...COFFEE },
  boss: {
    step: 0.19,
    chords: [Am, Am, F, E, Am, Am, Dm, E],
    tune: [
      [69, 0, 0, 72, 0, 0, 76, 0], [75, 0, 76, 0, 72, 0, 69, 0], [77, 0, 0, 72, 0, 0, 69, 0], [68, 0, 71, 0, 76, 0, 74, 71],
      [69, 0, 0, 72, 0, 0, 76, 0], [81, 0, 80, 0, 81, 0, 76, 0], [77, 0, 76, 0, 74, 0, 69, 0], [68, 0, 71, 0, 68, 0, 64, 0],
    ],
  },
};

const LOOKAHEAD = 0.35;
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

class GameMusic {
  private track: Track | null = null;
  private timer = 0;
  private pos = 0;
  private at = 0;
  /** Eigener Regler je Stück, damit das alte beim Wechsel weich ausklingt */
  private bus: GainNode | null = null;

  play(track: Track | null): void {
    if (track === this.track) return;
    const { ctx, musicOut } = gameAudio;
    // Laden und Welle spielen dasselbe Stück: an derselben Stelle weiter
    const same = (this.track === "calm" || this.track === "wave") && track !== null && track !== "boss";
    if (!same) this.pos = 0;
    this.track = track;
    clearInterval(this.timer);
    this.timer = 0;
    if (ctx && this.bus) {
      const old = this.bus;
      old.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      setTimeout(() => old.disconnect(), 900);
    }
    this.bus = null;
    if (!track || !ctx || !musicOut) return;
    this.bus = ctx.createGain();
    this.bus.connect(musicOut);
    this.at = ctx.currentTime + 0.15;
    this.timer = window.setInterval(this.fill, 100);
  }

  private fill = () => {
    const { ctx } = gameAudio;
    if (!ctx || !this.track || ctx.state !== "running") return;
    const { step } = PIECES[this.track];
    // Nach einer Unterbrechung nicht alles auf einmal nachholen
    if (this.at < ctx.currentTime) this.at = ctx.currentTime + 0.05;
    while (this.at < ctx.currentTime + LOOKAHEAD) {
      if (gameAudio.hasMusic) this.notes(this.track, this.at);
      this.pos++;
      this.at += step;
    }
  };

  private notes(track: Track, t: number): void {
    const { step, chords, tune } = PIECES[track];
    const bar = Math.floor(this.pos / 8) % tune.length, i = this.pos % 8;
    const [bass, chord] = chords[bar], n = tune[bar][i];
    if (track === "boss") {
      this.note("sawtooth", bass - (i % 2 ? 0 : 12) + 12, t, step * 0.9, 0.2, 420);
      if (n) this.note("square", n, t, step * 1.7, 0.07, 1900);
      if (i === 0) for (const c of chord) this.note("sawtooth", c, t, step * 7, 0.03, 900);
      if (i % 4 === 0) this.drum(t, 0.4);
      if (i % 4 === 2) this.tick(t, 0.12, 0.1);
      this.tick(t, 0.03, 0.03);
      return;
    }
    const lively = track === "wave";
    if (n) {
      this.note("triangle", n, t, step * 2.6, 0.16);
      // Ein leiser Oberton macht daraus eine Spieluhr
      this.note("sine", n + 12, t, step * 1.4, 0.05);
    }
    // Bass und Akkord im Wechsel, wie beim Tanztee
    if (i === 0 || i === 4) this.note("triangle", i ? bass + 7 : bass, t, step * 1.8, 0.24);
    if (i === 2 || i === 6) for (const c of chord) this.note("triangle", c, t, step * (lively ? 0.8 : 1.6), 0.05);
    if (lively) {
      if (i % 4 === 0) this.drum(t, 0.22);
      if (i % 2) this.tick(t, 0.04, 0.03);
      if (i === 2 || i === 6) this.tick(t, 0.07, 0.07);
    }
  }

  private note(type: OscillatorType, n: number, t: number, dur: number, vol: number, cut = 0): void {
    const { ctx } = gameAudio;
    if (!ctx || !this.bus) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = hz(n);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    if (cut) {
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = cut;
      o.connect(f).connect(g);
    } else o.connect(g);
    g.connect(this.bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private drum(t: number, vol: number): void {
    const { ctx } = gameAudio;
    if (!ctx || !this.bus) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + 0.18);
  }

  private tick(t: number, vol: number, dur: number): void {
    const { ctx, noise } = gameAudio;
    if (!ctx || !this.bus || !noise) return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    f.type = "highpass";
    f.frequency.value = 5000;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f).connect(g).connect(this.bus);
    s.start(t, Math.random() * 0.5, dur + 0.02);
  }
}

export const gameMusic = new GameMusic();
