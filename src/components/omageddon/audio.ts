// ============================================
// OMAgeddon — Soundeffekte (im Browser erzeugt, keine Audiodateien)
// ============================================

export type Sfx = "bass" | "program" | "fizzle" | "charge" | "splat" | "steal" | "call" | "suck" | "fence" | "stab" | "beam" | "throw" | "boom" | "hit" | "kill" | "coin" | "hurt" | "level" | "shot" | "buy" | "no" | "wave" | "boss" | "won" | "lost" | "spray" | "sweep" | "parry" | "unlock" | "soup" | "ram" | "build" | "bolt" | "zap" | "horn" | "slide" | "steam" | "spin" | "prize" | "print" | "merge" | "bark" | "dark" | "dig" | "burst" | "echo" | "lag" | "snapback";

export interface Levels { sfx: number; music: number }
const LEVELS_KEY = "omageddon-lautstaerke";
/** Regler ganz oben entspricht dieser Verstärkung */
const MAX_SFX = 0.8, MAX_MUSIC = 0.7;

/** Mindestabstand gleicher Töne in ms, sonst wird es im Getümmel zu Rauschen */
const GAP: Partial<Record<Sfx, number>> = { hit: 45, kill: 50, coin: 35, stab: 60, beam: 60, shot: 80, spray: 130, sweep: 60, parry: 50, bolt: 110, ram: 60, charge: 120 };

class GameAudio {
  /** Von der Musik mitbenutzt (music.ts) */
  ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  musicOut: GainNode | null = null;
  noise: AudioBuffer | null = null;
  private last = new Map<Sfx, number>();
  private coinRun = 0;
  private on = true;
  levels: Levels = { sfx: 0.6, music: 0.4 };
  /** Lautstärke vor dem Stummschalten, damit der Lautsprecher sie zurückholt */
  readonly before: Levels = { sfx: 0.6, music: 0.4 };

  /** Muss in einer Nutzer-Aktion aufgerufen werden, sonst bleibt der Browser stumm. */
  unlock(): void {
    if (!this.ctx) {
      try {
        const ctx = new AudioContext();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.connect(ctx.destination);
        this.out = ctx.createGain();
        this.out.connect(comp);
        this.musicOut = ctx.createGain();
        this.musicOut.connect(comp);
        this.applyLevels();
        this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.ctx = ctx;
      } catch {
        return;
      }
    }
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
  }

  /** Gespeicherte Lautstärken übernehmen */
  load(on: boolean): void {
    this.on = on;
    try {
      const o = JSON.parse(localStorage.getItem(LEVELS_KEY) ?? "null") as Partial<Levels> | null;
      const ok = (v: unknown): v is number => typeof v === "number" && v >= 0 && v <= 1;
      if (o && ok(o.sfx) && ok(o.music)) this.levels = { sfx: o.sfx, music: o.music };
    } catch { /* privater Modus oder unlesbar: Voreinstellung */ }
    this.applyLevels();
  }

  mute(off: boolean): void {
    this.on = !off;
    this.applyLevels();
  }

  setLevels(l: Levels): void {
    for (const k of ["sfx", "music"] as const) if (l[k] === 0 && this.levels[k] > 0) this.before[k] = this.levels[k];
    this.levels = l;
    this.applyLevels();
    try { localStorage.setItem(LEVELS_KEY, JSON.stringify(l)); } catch { /* privater Modus */ }
  }

  get hasMusic(): boolean { return this.on && this.levels.music > 0; }

  private applyLevels(): void {
    if (this.out) this.out.gain.value = this.on ? this.levels.sfx * MAX_SFX : 0;
    if (this.musicOut) this.musicOut.gain.value = this.on ? this.levels.music * MAX_MUSIC : 0;
  }

  private tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, delay = 0): void {
    const { ctx, out } = this;
    if (!ctx || !out) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private hiss(freq: number, dur: number, vol: number): void {
    const { ctx, out } = this;
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(80, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 0.5, dur + 0.02);
  }

  /** Letzte Sekunden der Welle: erst tickt die Küchenuhr, ab 5 steigt eine Glocke an, ab 3 rasselt es immer dichter */
  countdown(second: number): void {
    if (!this.ctx || !this.on || this.levels.sfx <= 0 || this.ctx.state !== "running") return;
    const tick = (at: number, vol: number) => this.tone("square", second % 2 ? 1500 : 1900, 1100, 0.035, vol, at);
    if (second > 5) { tick(0, 0.07); return; }
    // g a h d f: läuft auf das c im Tusch zu
    const f = [1397, 1175, 988, 880, 784][second - 1];
    this.tone("triangle", f, f, 0.5, 0.26);
    this.tone("sine", f * 2.76, f * 2.76, 0.18, 0.07);
    const parts = second > 3 ? 2 : 4;
    for (let i = 1; i < parts; i++) tick(i / parts, 0.06 + (5 - second) * 0.012);
  }

  play(s: Sfx): void {
    if (!this.ctx || !this.on || this.levels.sfx <= 0 || this.ctx.state !== "running") return;
    // Sieg und Niederlage übernimmt die Musik, wenn sie an ist
    if ((s === "won" || s === "lost") && this.hasMusic) return;
    const now = performance.now();
    const since = now - (this.last.get(s) ?? -1e9);
    if (since < (GAP[s] ?? 0)) return;
    this.last.set(s, now);
    const r = 0.94 + Math.random() * 0.12;
    switch (s) {
      case "stab": this.hiss(5200 * r, 0.06, 0.16); break;
      case "spray": this.hiss(3400 * r, 0.16, 0.07); break;
      case "sweep": this.hiss(1500 * r, 0.14, 0.22); this.tone("triangle", 320 * r, 180, 0.12, 0.08); break;
      case "parry": this.tone("square", 1180 * r, 940, 0.1, 0.07); this.tone("triangle", 1760 * r, 1500, 0.22, 0.12); break;
      case "soup": this.tone("sine", 440, 880, 0.22, 0.2); this.tone("sine", 660, 1100, 0.22, 0.12, 0.08); break;
      case "ram": this.hiss(900 * r, 0.16, 0.35); this.tone("triangle", 170 * r, 60, 0.18, 0.35); break;
      case "bass": this.tone("sine", 95, 38, 0.34, 0.6); this.tone("square", 190, 70, 0.08, 0.05); break;
      case "program": [880, 1175, 1568].forEach((f, i) => this.tone("square", f, f, 0.07, 0.05, i * 0.06)); break;
      case "fizzle": this.tone("square", 330, 160, 0.22, 0.05); break;
      case "build": this.tone("square", 520, 700, 0.06, 0.08); this.tone("square", 700, 900, 0.06, 0.08, 0.09); break;
      case "zap": this.tone("sawtooth", 1900 * r, 300, 0.12, 0.06); this.hiss(6000, 0.08, 0.1); break;
      case "bolt": this.tone("square", 900 * r, 420, 0.06, 0.03); break;
      case "unlock": [659, 784, 988, 1319].forEach((f, i) => this.tone("triangle", f, f, 0.32, 0.2, 0.25 + i * 0.09)); break;
      case "beam": this.tone("sawtooth", 1500 * r, 260, 0.13, 0.08); break;
      case "throw": this.tone("sine", 260 * r, 520, 0.14, 0.12); break;
      case "boom": this.hiss(1300, 0.42, 0.6); this.tone("sine", 130, 34, 0.36, 0.5); break;
      case "hit": this.tone("square", 210 * r, 120, 0.05, 0.05); break;
      case "kill": this.tone("triangle", 380 * r, 70, 0.13, 0.22); this.hiss(2600, 0.08, 0.12); break;
      case "coin":
        // Schnell hintereinander gesammelte Münzen klettern die Tonleiter hoch
        this.coinRun = since < 400 ? Math.min(12, this.coinRun + 1) : 0;
        this.tone("triangle", 880 * Math.pow(2, this.coinRun / 12), 900 * Math.pow(2, this.coinRun / 12), 0.09, 0.14);
        break;
      case "hurt": this.tone("sawtooth", 190, 60, 0.24, 0.3); this.hiss(900, 0.16, 0.3); break;
      case "level": [523, 659, 784, 1047].forEach((f, i) => this.tone("triangle", f, f, 0.2, 0.18, i * 0.07)); break;
      case "shot": this.tone("square", 620 * r, 240, 0.12, 0.07); break;
      case "buy": this.tone("triangle", 660, 990, 0.12, 0.2); break;
      case "no": this.tone("square", 150, 110, 0.12, 0.1); break;
      case "wave": [392, 523].forEach((f, i) => this.tone("triangle", f, f, 0.24, 0.18, i * 0.12)); break;
      case "boss": [110, 104, 98].forEach((f, i) => this.tone("sawtooth", f, f * 0.94, 0.4, 0.26, i * 0.32)); break;
      case "charge": this.tone("sawtooth", 90 * r, 340, 0.4, 0.14); this.hiss(1800, 0.35, 0.14); break;
      case "splat": this.hiss(700 * r, 0.14, 0.26); this.tone("sine", 240 * r, 80, 0.12, 0.16); break;
      case "steal": [880, 740, 560].forEach((f, i) => this.tone("square", f, f * 0.95, 0.08, 0.09, i * 0.07)); break;
      case "call": [660, 880, 660].forEach((f, i) => this.tone("sine", f, f, 0.14, 0.2, i * 0.13)); break;
      case "suck": this.tone("sawtooth", 70, 260, 1.7, 0.1); this.hiss(2600, 1.8, 0.2); break;
      case "fence": this.tone("square", 1200, 300, 0.3, 0.07); this.tone("sawtooth", 120, 118, 0.6, 0.1, 0.1); break;
      case "horn": for (const at of [0, 0.22]) { this.tone("square", 392, 390, 0.15, 0.06, at); this.tone("square", 494, 492, 0.15, 0.06, at); } break;
      case "slide": this.hiss(2200, 1.1, 0.2); this.tone("sawtooth", 520, 260, 0.9, 0.05); break;
      case "steam": this.hiss(7000, 0.8, 0.4); break;
      // Das Rad klackert und wird langsamer
      case "spin": for (let i = 0; i < 17; i++) this.tone("square", 1500, 900, 0.025, 0.05, 0.02 + 1.75 * (i / 17) ** 1.6); break;
      case "prize": [784, 1047].forEach((f, i) => this.tone("triangle", f, f, 0.25, 0.2, i * 0.1)); break;
      case "print": for (const at of [0, 0.09, 0.18, 0.27]) this.tone("sawtooth", 240, 200, 0.06, 0.05, at); this.hiss(4200, 0.35, 0.12); break;
      // Metall auf Metall, dann ein heller Dreiklang
      case "bark": for (const at of [0, 0.19]) { this.tone("sawtooth", 300 * r, 130, 0.11, 0.2, at); this.hiss(1100, 0.09, 0.16); } break;
      case "dark": this.tone("sawtooth", 240, 34, 0.7, 0.16); this.hiss(500, 0.3, 0.14); break;
      case "dig": this.hiss(1500 * r, 0.45, 0.28); this.tone("sawtooth", 70, 46, 0.5, 0.14); break;
      case "burst": this.hiss(3200, 0.14, 0.4); this.hiss(900, 0.4, 0.5); this.tone("square", 240 * r, 60, 0.12, 0.16); this.tone("sine", 110, 36, 0.32, 0.45); break;
      // Dieselben drei Töne kommen leiser noch einmal
      case "echo": [0.12, 0.06, 0.03].forEach((vol, k) => [740, 587, 440].forEach((f, i) => this.tone("triangle", f, f * 0.98, 0.1, vol, k * 0.3 + i * 0.08))); break;
      case "lag": for (const at of [0, 0.09, 0.18, 0.4]) this.tone("square", 520, 515, 0.05, 0.06, at); break;
      case "snapback": this.tone("sawtooth", 1400, 160, 0.2, 0.1); this.tone("triangle", 200, 900, 0.14, 0.14, 0.14); break;
      case "merge": this.tone("square", 1180, 760, 0.07, 0.07); this.hiss(5200, 0.08, 0.14); [784, 988, 1319].forEach((f, i) => this.tone("triangle", f, f, 0.34, 0.2, 0.1 + i * 0.07)); break;
      case "won": [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone("triangle", f, f, 0.4, 0.2, i * 0.12)); break;
      case "lost": [392, 330, 262, 196].forEach((f, i) => this.tone("triangle", f, f * 0.97, 0.4, 0.2, i * 0.18)); break;
    }
  }
}

export const gameAudio = new GameAudio();
