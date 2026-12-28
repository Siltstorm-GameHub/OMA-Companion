// ============================================
// OMAgeddon — spielt die Musik ab
// ============================================
// Bekommt laufend die Lage im Spiel (songs.ts: sceneOf) und legt immer den nächsten Takt fest, damit nichts stolpert, wenn
// das Spiel ruckelt. Neue Instrumente kommen zum nächsten Takt dazu, ein anderes Stück beginnt auf dem nächsten Schlag.

import { gameAudio } from "./audio";
import { isDrum, RATE, render, rootFor, SAMPLES, type InstrumentId } from "./instruments";
import { barNotes, SONGS, speedOf, timeOf, type Note, type Scene, type Song, type SongId } from "./songs";

/** So weit im Voraus wird der nächste Takt festgelegt (Sekunden) */
const AHEAD = 0.3;
/** Gesamtlautstärke, abgestimmt auf die Geräusche */
const MASTER = 0.42;
/** Platz im Raum (links −1, rechts 1) und Hallanteil */
const SEAT: Record<InstrumentId, [number, number]> = {
  bass: [0, 0.03], guitar: [0.22, 0.22], egit: [-0.15, 0.16], rhodes: [-0.22, 0.2], piano: [-0.28, 0.22], marimba: [0.35, 0.25], strings: [0.1, 0.45], musicbox: [0.45, 0.35], synth: [-0.1, 0.12],
  kick: [0, 0.03], brush: [0.12, 0.15], snare: [0.08, 0.15], hat: [0.3, 0.08], crash: [-0.3, 0.3], tom: [-0.2, 0.2], block: [0.45, 0.25], clap: [0.05, 0.25], heart: [0, 0], crackle: [-0.45, 0.1],
};

class GameMusic {
  private scene: Scene | null = null;
  private samples = new Map<string, AudioBuffer>();
  private state: "leer" | "rechnet" | "fertig" = "leer";
  private timer = 0;
  /** Dämpfung bei wenig Leben und in der Pause */
  private filter: BiquadFilterNode | null = null;
  private master: GainNode | null = null;
  private room: ConvolverNode | null = null;
  /** Ausgang des laufenden Stücks, damit das alte beim Wechsel weich ausklingt */
  private bus: GainNode | null = null;
  /** Hallanteil des laufenden Stücks, wird mit ausgeblendet */
  private wet: GainNode | null = null;
  private seats = new Map<InstrumentId, AudioNode>();
  private song: SongId | null = null;
  private part = 1;
  private bar = 0;
  /** Beginn des nächsten Takts und Schlaglänge des laufenden */
  private at = 0;
  private barAt = 0;
  private beat = 0.4;
  private heartAt = 0;
  /** Takt, bei dem ein Stück das nächste Mal einsetzt: So hört man nicht immer denselben Anfang */
  private from = new Map<SongId, number>();

  /** Klänge vorberechnen, je Bild nur einen. Gleich nach dem ersten Klick, dann ist beim Spielstart alles da */
  prepare(): void {
    const { ctx, musicOut } = gameAudio;
    if (!ctx || !musicOut || this.state !== "leer") return;
    this.state = "rechnet";
    this.filter = ctx.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 18000;
    this.master = ctx.createGain();
    this.master.gain.value = MASTER;
    this.filter.connect(this.master).connect(musicOut);
    this.room = ctx.createConvolver();
    this.room.buffer = echo(ctx);
    this.room.connect(this.filter);
    let i = 0;
    const next = () => {
      const { id, root, data } = render(SAMPLES[i++]), b = ctx.createBuffer(1, data.length, RATE);
      b.getChannelData(0).set(data);
      this.samples.set(id + root, b);
      if (i < SAMPLES.length) setTimeout(next, 4);
      else this.state = "fertig";
    };
    setTimeout(next);
  }

  /** Neue Lage im Spiel; null = Stille */
  update(scene: Scene | null): void {
    this.prepare();
    this.scene = scene;
    if (scene && !this.timer) this.timer = window.setInterval(this.tick, 60);
    if (!scene && this.timer) {
      clearInterval(this.timer);
      this.timer = 0;
      this.leave();
    }
  }

  private tick = () => {
    const { ctx } = gameAudio, s = this.scene;
    if (!ctx || !s || !this.filter || this.state !== "fertig" || ctx.state !== "running") return;
    const now = ctx.currentTime;
    // Anderer Tab, anderes Fenster oder Musik aus: still, danach geht es am Anfang des Abschnitts weiter
    if (!gameAudio.hasMusic || document.hidden || (s.soft && !document.hasFocus())) { this.leave(); return; }
    this.mood(s, ctx, now);
    if (s.song !== this.song || s.part !== this.part) this.change(s, ctx, now);
    if (!this.bus || this.at > now + AHEAD) return;
    // Nach einer Unterbrechung nichts nachholen
    if (this.at < now) this.at = now + 0.05;
    const song = SONGS[s.song];
    if (song.once && this.bar >= song.tune.length) return;
    this.bar = this.playBar(song, this.bar, s, this.at);
  };

  /** Legt einen Takt fest und gibt die Nummer des nächsten zurück */
  private playBar(song: Song, bar: number, s: Scene, at: number): number {
    const speed = speedOf(s);
    for (const n of barNotes(song, bar, s)) this.note(n, at + timeOf(song, n.at, speed), (n.len * song.step) / speed);
    this.barAt = at;
    this.beat = (2 * song.step) / speed;
    this.at = at + (song.beats * song.step) / speed;
    return bar + 1;
  }

  private change(s: Scene, ctx: AudioContext, now: number): void {
    const before = this.song;
    // Auf dem nächsten Schlag des alten Stücks
    const at = this.bus ? this.barAt + Math.max(0, Math.ceil((now + 0.06 - this.barAt) / this.beat)) * this.beat : now + 0.1;
    this.leave(at);
    this.song = s.song;
    this.part = s.part;
    this.bus = ctx.createGain();
    this.bus.connect(this.filter!);
    this.wet = ctx.createGain();
    this.wet.connect(this.room!);
    this.seats.clear();
    this.bar = SONGS[s.song].once ? 0 : (this.from.get(s.song) ?? 0);
    this.at = at;
    // Welle geschafft
    if (s.song === "tisch" && before && before !== "tisch") this.playBar(SONGS.tusch, 0, s, at);
  }

  /** Laufendes Stück ausklingen lassen */
  private leave(at = 0): void {
    const { ctx } = gameAudio, { bus, wet } = this;
    if (ctx && bus && wet) {
      const t = Math.max(at, ctx.currentTime);
      for (const out of [bus, wet]) out.gain.setTargetAtTime(0, t, 0.07);
      setTimeout(() => { bus.disconnect(); wet.disconnect(); }, (t - ctx.currentTime) * 1000 + 700);
      // Beim nächsten Mal mit dem folgenden Abschnitt weiter
      if (this.song) this.from.set(this.song, (Math.ceil(this.bar / 8) * 8) % SONGS[this.song].tune.length);
    }
    this.bus = null;
    this.wet = null;
    this.song = null;
  }

  /** Wenig Leben: dumpf, dazu ein Herzschlag. Pause: leise im Hintergrund */
  private mood(s: Scene, ctx: AudioContext, now: number): void {
    this.filter!.frequency.setTargetAtTime(s.soft ? 500 : s.low ? 1100 : 18000, now, s.low || s.soft ? 0.12 : 0.4);
    this.master!.gain.setTargetAtTime(s.soft ? MASTER * 0.45 : s.close ? MASTER * 0.65 : MASTER, now, 0.15);
    if (!s.low || s.soft || now < this.heartAt - 0.15) return;
    const at = Math.max(now + 0.03, this.heartAt);
    this.heartAt = at + 0.85;
    // Am Filter vorbei, sonst ginge er mit unter
    const { musicOut } = gameAudio;
    if (musicOut) for (const [off, vol] of [[0, 0.42], [0.2, 0.28]]) this.voice("heart", 60, at + off, 0.4, vol, 0, musicOut);
  }

  private note(n: Note, t: number, len: number): void {
    const { ctx } = gameAudio;
    if (!ctx || !this.bus || !this.wet) return;
    let seat = this.seats.get(n.inst);
    if (!seat) {
      const [pan, wet] = SEAT[n.inst], p = ctx.createStereoPanner(), send = ctx.createGain();
      p.pan.value = pan;
      send.gain.value = wet;
      p.connect(this.bus);
      p.connect(send).connect(this.wet);
      this.seats.set(n.inst, (seat = p));
    }
    this.voice(n.inst, n.note, t, len, n.vol, n.cents ?? 0, seat);
  }

  private voice(id: InstrumentId, note: number, t: number, len: number, vol: number, cents: number, to: AudioNode): void {
    const ctx = gameAudio.ctx!, root = rootFor(id, note), buffer = this.samples.get(id + root);
    if (!buffer) return;
    const src = ctx.createBufferSource(), g = ctx.createGain(), start = Math.max(t, ctx.currentTime);
    src.buffer = buffer;
    src.playbackRate.value = 2 ** ((note - root) / 12 + cents / 1200);
    g.gain.value = vol;
    src.connect(g).connect(to);
    src.start(start);
    if (isDrum(id)) return;
    const release = id === "synth" || id === "egit" ? 0.04 : id === "strings" ? 0.2 : 0.11;
    g.gain.setTargetAtTime(0, start + len, release);
    src.stop(start + len + release * 7);
  }
}

/** Nachhall eines kleinen Saals */
function echo(ctx: AudioContext): AudioBuffer {
  const n = Math.round(ctx.sampleRate * 1.1), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = b.getChannelData(c);
    let soft = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      // Hinten dunkler als vorn
      soft += (Math.random() * 2 - 1 - soft) * (0.55 - 0.4 * t);
      data[i] = i < ctx.sampleRate * 0.012 ? 0 : soft * (1 - t) ** 3.2;
    }
  }
  return b;
}

export const gameMusic = new GameMusic();
