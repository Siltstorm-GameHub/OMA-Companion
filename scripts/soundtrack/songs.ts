// ============================================
// Soundtrack der Old Masters Allies — die Stücke
// ============================================
// Alles hängt an einem Motiv aus drei Tönen, die nach oben steigen: O – M – A (Terz, Quinte, Oktave), kurz, kurz, lang.
// Im Titelstück eröffnet es den Refrain, in den Stücken der Eventkategorien und bei OMA Blocks kehrt es in jeweils
// eigener Farbe wieder. Schreibweise der Melodien: ein Zeichen je Achtel, „.“ Pause, „-“ Ton halten, „|“ neuer Takt.
import type { DrumId, InstrumentId, MelodicId } from "../../src/lib/music/synth";
import { SONG_BARS, stepNotes } from "../../src/components/blocks/song";
import type { Hit, MixOptions } from "./mixer";

export interface Piece { file: string; title: string; group: string; about: string; bpm: number; key: string; hits: Hit[]; mix: MixOptions }

const NAMES: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const QUALITY: Record<string, number[]> = { "": [0, 4, 7], "7": [0, 4, 7, 10], maj7: [0, 4, 7, 11], add9: [0, 4, 7, 14], sus4: [0, 5, 7], m: [0, 3, 7], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 14], "5": [0, 7] };
const semi = (letter: string, acc: string) => NAMES[letter.toLowerCase()] + (acc === "#" ? 1 : acc === "b" ? -1 : 0);
interface Chord { tones: number[]; bass: number }
function parseChord(name: string): Chord {
  const m = /^([A-G])([#b]?)([a-z0-9]*)(?:\/([A-G])([#b]?))?$/.exec(name);
  if (!m || !QUALITY[m[3]]) throw new Error(`Kein Akkord: ${name}`);
  const root = semi(m[1], m[2]);
  return { tones: QUALITY[m[3]].map((i) => (root + i + 12) % 12), bass: ((m[4] ? semi(m[4], m[5]) : root) + 12) % 12 };
}
type Line = (number | "-" | null)[][];
function tune(text: string): Line {
  return text.split("|").map((bar, i) => {
    const out = bar.trim().split(/\s+/).map((s) => {
      if (s === ".") return null;
      if (s === "-") return "-" as const;
      const m = /^([a-g])([#b]?)(\d)$/.exec(s);
      if (!m) throw new Error(`Keine Note: ${s}`);
      return semi(m[1], m[2]) + (Number(m[3]) + 1) * 12;
    });
    if (out.length !== 8) throw new Error(`Takt ${i + 1} hat ${out.length} Achtel: ${bar}`);
    return out;
  });
}
const near = (tone: number, to: number) => to + ((((tone - to) % 12) + 18) % 12) - 6;
const rnd = (a: number, b: number) => ((Math.imul(a * 7349 + b * 1511 + 77, 2654435761) >>> 8) & 0xffff) / 0x10000;

/** Notenblatt: Stellen in Takten und Achteln, am Ende Sekunden */
class Sheet {
  hits: Hit[] = [];
  chords: Chord[][] = [];
  private count = 0;
  constructor(readonly bpm: number, readonly swing = 0.5, readonly human = 1) {}
  get eighth() { return 30 / this.bpm; }
  /** Akkorde ab einem Takt, zwei je Takt mit „:“ getrennt */
  harmony(from: number, text: string) { text.trim().split(/\s+/).forEach((c, i) => { this.chords[from + i] = c.split(":").map(parseChord); }); }
  chord(bar: number, at = 0): Chord { const c = this.chords[Math.min(bar, this.chords.length - 1)] ?? this.chords[0]; return c[Math.min(c.length - 1, Math.floor((at / 8) * c.length))]; }
  time(bar: number, at: number): number {
    const pair = Math.floor(at / 2) * 2, x = at - pair, s = this.swing;
    return (bar * 8 + pair + (x < 1 ? x * 2 * s : 2 * s + (x - 1) * 2 * (1 - s))) * this.eighth;
  }
  add(inst: InstrumentId, bar: number, at: number, len: number, note: number, vol: number, pan?: number) {
    if (inst === "snare") vol *= 1.4;
    if (inst === "hat" || inst === "shaker" || inst === "tamb") vol *= 1.2;
    const r = rnd(++this.count, note), q = rnd(this.count, 991);
    this.hits.push({ inst, note, t: Math.max(0, this.time(bar, at) + (r - 0.35) * 0.009 * this.human), len: len * this.eighth, vol: vol * (1 - 0.16 * q * this.human), pan });
  }
  hit(inst: DrumId, bar: number, at: number, vol: number, note = 60, pan?: number) { this.add(inst, bar, at, 8, note, vol, pan); }
  /** Schlagfolge für einen Takt: 16 Zeichen, x laut, o mittel, - leise */
  beat(inst: DrumId, bar: number, pattern: string, vol: number) { [...pattern].forEach((c, i) => { if (c !== ".") this.hit(inst, bar, i / 2, vol * (c === "x" ? 1 : c === "o" ? 0.62 : 0.36)); }); }
  comp(inst: MelodicId, bar: number, at: number, len: number, vol: number, center: number, strum = 0.02) {
    [...new Set(this.chord(bar, at).tones.map((t) => near(t, center)))].sort((a, b) => a - b).forEach((n, k) => this.add(inst, bar, at + strum * k, len, n, vol));
  }
  /** Melodie; Töne klingen in den nächsten hinein */
  sing(inst: MelodicId, from: number, line: Line, vol: number, o: { shift?: number; ring?: number; pan?: number } = {}) {
    line.forEach((bar, b) => bar.forEach((n, at) => {
      if (typeof n !== "number") return;
      let len = 1, x = b * 8 + at + 1;
      while (x < line.length * 8 && line[x >> 3][x % 8] === "-") { len++; x++; }
      this.add(inst, from + b, at, len + (o.ring ?? 0.8), n + (o.shift ?? 0), vol * (at % 4 === 0 ? 1 : 0.88), o.pan);
    }));
  }
  /** Zweite Stimme: nächster Akkordton unter der Melodie */
  harmonize(inst: MelodicId, from: number, line: Line, vol: number, pan?: number) {
    line.forEach((bar, b) => bar.forEach((n, at) => {
      if (typeof n !== "number") return;
      let len = 1; while (bar[at + len] === "-") len++;
      if (at % 2 && len === 1) return;
      const under = Math.max(...this.chord(from + b, at).tones.map((t) => { const x = near(t, n - 5); return x < n - 2 ? x : x - 12; }));
      this.add(inst, from + b, at, len + 0.6, under, vol, pan);
    }));
  }
  low(bar: number, at = 0, center = 38) { return near(this.chord(bar, at).bass, center); }
  piece(p: Omit<Piece, "hits" | "bpm" | "mix">, bars: number, mix: Partial<MixOptions> & { loop: boolean }): Piece {
    const seconds = bars * 8 * this.eighth;
    return { ...p, bpm: this.bpm, hits: this.hits.filter((h) => h.t < seconds + (mix.seconds ?? 0)), mix: { lufs: -14, beat: 60 / this.bpm, ...mix, seconds: seconds + (mix.seconds ?? 0) } };
  }
}

// ── Titelstück „Verbündete“ ──

const T = {
  bpm: 112,
  verse: "Bm7 Gmaj7 D A Bm7 Gmaj7 Em7 Asus4:A",
  verseTune: tune(`. f#4 b4 d5 - c#5 b4 . | . d5 - b4 - - . . | . f#4 a4 d5 - e5 d5 . | c#5 - - a4 - - . . | . f#4 b4 d5 - f#5 e5 . | . d5 - g5 - f#5 d5 . | . e5 - g5 - f#5 e5 . | d5 - - - c#5 - . .`),
  chorus: "D A Bm7 G D A G A", chorusEnd: "D A Bm7 G D A G:A D",
  // Takt 1: das Motiv O – M – A
  chorusTune: tune(`f#4 a4 d5 - - - e5 d5 | c#5 - a4 - - - . . | f#4 a4 d5 - - - f#5 e5 | d5 - b4 - - - . . | f#4 a4 d5 - - - e5 f#5 | a5 - e5 - - - f#5 e5 | d5 - b4 - d5 - e5 - | e5 - - - c#5 - a4 -`),
  chorusTuneEnd: tune(`f#4 a4 d5 - - - e5 d5 | c#5 - a4 - - - . . | f#4 a4 d5 - - - f#5 e5 | d5 - b4 - - - . . | f#4 a4 d5 - - - e5 f#5 | a5 - e5 - - - f#5 a5 | b5 - a5 g5 f#5 - e5 - | d5 - - - - - . .`),
  bridge: "G A Bm7 D/F# G A Bm7 Asus4:A",
  bridgeTune: tune(`b4 d5 g5 - - - . . | . . . . a4 c#5 e5 - | f#5 - - d5 - - . . | . . . . a4 d5 f#5 - | b4 d5 g5 - - - a5 g5 | e5 - - - c#5 - . . | d5 - - f#5 - - b5 - | a5 - - - - - - -`),
};
const MOTIF = [66, 69, 74];

/** Begleitband des Titelstücks. power 0–4: so viele Instrumente spielen mit */
function band(s: Sheet, from: number, bars: number, power: number, o: { fill?: boolean; soft?: boolean } = {}) {
  for (let i = 0; i < bars; i++) {
    const b = from + i, last = i % 8 === 7;
    const next = s.low(b + 1);
    // Bass: federt auf den Zwischenzeiten
    if (power >= 1) {
      const r = s.low(b), r2 = s.low(b, 4);
      if (power === 1) { s.add("bass", b, 0, 3.4, r, 0.44); s.add("bass", b, 4, 3, r2, 0.36); }
      else {
        for (const [at, n, v] of [[0, r, 0.52], [1.5, r, 0.34], [3, r + 12, 0.34], [4, r2, 0.48], [5.5, r2, 0.33], [7, near(next + (i % 2 ? 2 : -2), r2), 0.34]]) s.add("bass", b, at, 1.2, n, v);
        s.add("sub", b, 0, 3.8, r, 0.2); s.add("sub", b, 4, 3.6, r2, 0.18);
      }
    }
    s.comp("pad", b, 0, 7.8, power >= 3 ? 0.075 : 0.06, 62, 0);
    // Gezupfte Gitarre als laufende Begleitung
    if (power >= 1) {
      const t = s.chord(b).tones, run = [near(t[0], 54), near(t[2] ?? t[1], 58), near(t[0], 64), near(t[1], 66)];
      [0, 1, 2, 3, 1, 2, 3, 2].forEach((k, at) => s.add("guitar", b, at, 1.8, run[k], at % 4 === 0 ? 0.21 : 0.15, -0.45));
    }
    if (power >= 2) for (const at of i % 2 ? [1.5, 5.5] : [0, 3, 6]) s.comp("epiano", b, at, 1.2, 0.085, 64);
    // Schlagzeug
    if (power === 1 && !o.soft) { s.beat("shaker", b, "o-x-o-x-o-x-o-x-", 0.13); s.beat("softkick", b, "x.......x.......", 0.36); s.beat("rim", b, "....x.......x...", 0.12); }
    if (power >= 2) {
      s.beat("kick", b, power >= 3 ? "x...x...x...x..." : "x.....o.x.......", 0.52);
      s.beat("hat", b, "..x...x...x...xo", 0.19); s.beat("shaker", b, "o-x-o-x-o-x-o-x-", 0.12);
      s.beat("snare", b, "....x.......x...", power >= 3 ? 0.25 : 0.2);
      if (power >= 3) { s.beat("clap", b, "....x.......x...", 0.24); s.beat("openhat", b, "..x...x...x...x.", 0.09); }
      if (power >= 4) s.beat("tamb", b, "x-o-x-o-x-o-x-o-", 0.1);
    }
    // Heller Zupfklang, der die Harmonie glitzern lässt
    if (power >= 3) for (let k = 0; k < 16; k++) if (k % 4 !== 1) s.add("pluck", b, k / 2, 0.5, near(s.chord(b, k / 2).tones[[0, 1, 2, 1, 2, 0, 1, 2][k % 8]], power >= 4 ? 81 : 76), 0.055 + 0.02 * (k % 4 === 0 ? 1 : 0), k % 2 ? 0.55 : -0.55);
    if (last && o.fill !== false && power >= 2) { s.beat("snare", b, "............oxox", 0.24); s.hit("tom", b, 6, 0.3, 64); s.hit("tom", b, 7, 0.34, 58); }
  }
}

function theme(): Piece {
  const s = new Sheet(T.bpm);
  // Aufbau in Takten: 4 Einstieg, 8 Strophe, 8+8 Refrain, 8 Strophe, 8 Zwischenteil, 8+9 Refrain
  s.harmony(0, "D Gmaj7 D Asus4:A"); s.harmony(4, T.verse); s.harmony(12, T.chorus); s.harmony(20, "D A Bm7 G D A G:A D"); s.harmony(28, T.verse); s.harmony(36, T.bridge); s.harmony(44, T.chorus); s.harmony(52, "D A Bm7 G D A G:A D D");
  // Einstieg: nur das Motiv, erst fern, dann nah
  for (const b of [0, 2]) MOTIF.forEach((n, k) => { s.add("piano", b, k, k === 2 ? 7 : 2, n, 0.36 + b * 0.05); s.add("bell", b, k, 5, n + 12, 0.08); });
  s.sing("piano", 1, tune(". . . . b4 - d5 - | . . . . . . . . | e5 - d5 - c#5 - a4 -"), 0.3);
  for (let b = 0; b < 4; b++) s.comp("pad", b, 0, 7.8, 0.075, 62, 0);
  s.beat("shaker", 2, "--o---o---o---o-", 0.12); s.beat("shaker", 3, "--o---o-o-o-oxox", 0.14);
  s.add("bass", 2, 0, 7, 38, 0.36); s.add("bass", 3, 0, 7, 33, 0.38);
  // Strophe
  band(s, 4, 8, 1, { fill: false }); s.sing("epiano", 4, T.verseTune, 0.33, { pan: 0.05 });
  s.beat("snare", 11, "........o.o.oxxx", 0.2); s.hit("riser", 11, 0.5, 0.1);
  // Refrain
  band(s, 12, 8, 3); band(s, 20, 8, 3);
  for (const [from, line] of [[12, T.chorusTune], [20, T.chorusTuneEnd]] as const) { s.sing("guitar", from, line, 0.42, { pan: 0.08 }); s.sing("piano", from, line, 0.25); s.harmonize("epiano", from, line, 0.13, -0.2); s.hit("crash", from, 0, 0.17); }
  // Zweite Strophe, voller
  band(s, 28, 8, 2); s.sing("marimba", 28, T.verseTune, 0.32, { pan: 0.1 }); s.sing("epiano", 28, T.verseTune, 0.14); s.hit("crash", 28, 0, 0.1);
  // Zwischenteil: durchatmen, das Motiv wandert
  band(s, 36, 8, 1, { soft: true, fill: false }); s.sing("piano", 36, T.bridgeTune, 0.38); s.sing("bell", 36, T.bridgeTune, 0.07, { shift: 12 });
  for (let b = 36; b < 44; b++) { s.comp("strings", b, 0, 7.8, 0.03 + (b - 36) * 0.006, 67, 0); s.hit("softkick", b, 0, 0.32); if (b > 39) s.beat("softkick", b, "....x...x...x...", 0.26); }
  s.beat("snare", 42, "o...o...o...o...", 0.15); s.beat("snare", 43, "o.o.o.o.xxxxxxxx", 0.2); s.hit("riser", 43, 0, 0.13);
  // Großer Schluss
  band(s, 44, 8, 4); band(s, 52, 7, 4, { fill: false });
  for (const [from, line] of [[44, T.chorusTune], [52, T.chorusTuneEnd]] as const) { s.sing("guitar", from, line, 0.42, { pan: 0.08 }); s.sing("piano", from, line, 0.27); s.sing("bell", from, line, 0.07, { shift: 12 }); s.harmonize("epiano", from, line, 0.15, -0.2); s.hit("crash", from, 0, 0.2); s.hit("boom", from, 0, 0.16); }
  for (let b = 44; b < 59; b++) s.comp("strings", b, 0, 7.8, 0.055, 69, 0);
  ending(s, 59);
  return s.piece({ file: "01-verbuendete-titelstueck", title: "Verbündete (Titelstück)", group: "OMA", key: "D-Dur", about: "Das ganze Stück mit Einstieg, Strophe, Refrain, Zwischenteil und großem Schluss. Für Trailer, Rückblicke und Highlight-Videos." }, 61, { loop: false, seconds: 1.5, pump: 0.32, fade: 1.6 });
}

/** Schlusstakt: Akkord und noch einmal O – M – A */
function ending(s: Sheet, b: number, vol = 1) {
  s.hit("kick", b, 0, 0.52 * vol); s.hit("crash", b, 0, 0.18 * vol); s.add("bass", b, 0, 12, 38, 0.5 * vol); s.add("sub", b, 0, 12, 38, 0.22 * vol);
  s.chords[b] = [parseChord("D")]; s.comp("pad", b, 0, 13, 0.07 * vol, 62, 0); s.comp("guitar", b, 0, 12, 0.2 * vol, 60, 0.12);
  MOTIF.forEach((n, k) => { const at = 2 + k; s.add("piano", b, at, k === 2 ? 10 : 2, n, 0.42 * vol); s.add("guitar", b, at, k === 2 ? 10 : 2, n, 0.36 * vol, 0.1); s.add("bell", b, at, 9, n + 12, 0.12 * vol); });
  s.hit("clap", b, 4, 0.18 * vol); s.hit("softkick", b, 4, 0.4 * vol);
}

/** Hintergrund zum Reden: Harmonien des Titelstücks, das Motiv nur als Andeutung */
function talk(): Piece {
  const s = new Sheet(T.bpm);
  s.harmony(0, T.verse); s.harmony(8, T.chorus); s.harmony(16, T.verse); s.harmony(24, T.bridge); s.harmony(32, T.chorus);
  for (let b = 0; b < 40; b++) {
    const part = b >> 3, quiet = part === 3;
    const r = s.low(b), r2 = s.low(b, 4);
    s.add("bass", b, 0, 2.6, r, 0.4); if (!quiet) s.add("bass", b, 3, 0.9, r, 0.24); s.add("bass", b, 4, 2.6, r2, 0.34); if (b % 2 && !quiet) s.add("bass", b, 7, 0.9, near(s.low((b + 1) % 40) - 2, r2), 0.22);
    s.comp("pad", b, 0, 7.8, 0.075, 60, 0);
    const t = s.chord(b).tones, run = [near(t[0], 54), near(t[2] ?? t[1], 58), near(t[0], 62), near(t[1], 64)];
    [0, 1, 2, 3, 1, 2, 3, 2].forEach((k, at) => { if (!quiet || at % 2 === 0) s.add("guitar", b, at, 1.8, run[k], at % 4 === 0 ? 0.19 : 0.13, -0.5); });
    if (part % 2) for (const at of b % 2 ? [1.5, 5.5] : [0, 3, 6]) s.comp("epiano", b, at, 1.2, 0.08, 62);
    s.beat("softkick", b, quiet ? "x..............." : "x.....o.x.......", 0.4);
    s.beat("shaker", b, "--o---o---o---o-", 0.12);
    if (!quiet) { s.beat("rim", b, "....x.......x...", 0.13); s.beat("hat", b, "..x...x...x...x.", 0.07); }
    // Alle vier Takte grüßt das Motiv aus der Ferne
    if (b % 4 === 0 && s.chord(b).tones.includes(2)) MOTIF.forEach((n, k) => s.add("marimba", b, k, k === 2 ? 4 : 1.5, n, 0.13, 0.5));
    else if (b % 8 === 6) [0, 2, 1].forEach((k, i) => s.add("epiano", b, 4 + i, 2, near(t[k], 71), 0.09, 0.4));
  }
  return s.piece({ file: "02-verbuendete-loop", title: "Verbündete (Loop zum Reden)", group: "OMA", key: "D-Dur", about: "Ruhige Fassung ohne durchgehende Melodie, läuft nahtlos im Kreis. Lässt Platz für Stimmen: An- und Abmoderation, Podcast, Pausenbild." }, 40, { loop: true, lufs: -18, voiceDip: 3.5, pump: 0.12 });
}

function intro(): Piece {
  const s = new Sheet(T.bpm);
  // Auftakt, dann Refrain in Kurzfassung
  s.harmony(0, "Asus4 D A G:A D D");
  s.hit("riser", 0, 0, 0.12); s.beat("snare", 0, "........o.o.oxxx", 0.2); [57, 62, 64, 69].forEach((n, k) => s.add("guitar", 0, 4 + k, 1.5, n, 0.28));
  s.comp("pad", 0, 0, 7.8, 0.07, 62, 0);
  band(s, 1, 3, 4, { fill: false });
  const line = tune("f#4 a4 d5 - - - e5 f#5 | a5 - e5 - - - f#5 a5 | b5 - a5 g5 f#5 - e5 -");
  s.sing("guitar", 1, line, 0.42, { pan: 0.08 }); s.sing("piano", 1, line, 0.27); s.sing("bell", 1, line, 0.07, { shift: 12 }); s.harmonize("epiano", 1, line, 0.14, -0.2);
  s.hit("crash", 1, 0, 0.2); s.hit("boom", 1, 0, 0.16); s.beat("snare", 3, "............xxxx", 0.22);
  ending(s, 4);
  return s.piece({ file: "03-verbuendete-intro", title: "Verbündete (Intro)", group: "OMA", key: "D-Dur", about: "Auftakt, Refrain in Kurzform, Schluss mit O-M-A. Für den Anfang von Videos, Clips und Podcasts." }, 5, { loop: false, seconds: 1.6, pump: 0.32, fade: 1.2 });
}

function outro(): Piece {
  const s = new Sheet(T.bpm);
  s.harmony(0, "D A Bm7 G D A G:A D D");
  band(s, 0, 4, 2, { fill: false }); band(s, 4, 3, 3, { fill: false });
  s.sing("epiano", 0, T.chorusTuneEnd.slice(0, 4), 0.32); s.sing("guitar", 0, T.chorusTuneEnd.slice(0, 4), 0.24, { pan: 0.1 });
  s.sing("guitar", 4, T.chorusTuneEnd.slice(4, 7), 0.42, { pan: 0.08 }); s.sing("piano", 4, T.chorusTuneEnd.slice(4, 7), 0.26); s.harmonize("epiano", 4, T.chorusTuneEnd.slice(4, 7), 0.13, -0.2);
  s.hit("crash", 0, 0, 0.12); s.hit("crash", 4, 0, 0.17); s.beat("snare", 6, "............xxxx", 0.2);
  ending(s, 7, 0.92);
  return s.piece({ file: "04-verbuendete-outro", title: "Verbündete (Outro)", group: "OMA", key: "D-Dur", about: "Beginnt gelassen, damit man noch darüber sprechen kann, und schließt mit O-M-A ab. Für Abspann und Verabschiedung." }, 8, { loop: false, seconds: 2.6, pump: 0.28, fade: 2.2 });
}

function sting(): Piece {
  const s = new Sheet(T.bpm);
  s.harmony(0, "D D");
  s.hit("riser", 0, -3.4, 0.05);
  MOTIF.forEach((n, k) => { const last = k === 2; s.add("piano", 0, k, last ? 9 : 2, n, 0.44); s.add("guitar", 0, k, last ? 9 : 2, n, 0.36, 0.1); s.add("bell", 0, k, 8, n + 12, 0.12); s.add("bass", 0, k, last ? 9 : 0.8, last ? 38 : [30, 33][k], 0.42); });
  s.hit("softkick", 0, 0, 0.3); s.hit("softkick", 0, 1, 0.3); s.hit("kick", 0, 2, 0.5); s.hit("clap", 0, 2, 0.2); s.hit("boom", 0, 2, 0.2); s.hit("crash", 0, 2, 0.12);
  s.comp("pad", 0, 2, 9, 0.08, 62, 0); s.comp("guitar", 0, 2, 9, 0.16, 60, 0.1);
  return s.piece({ file: "05-oma-kennung", title: "OMA-Kennung", group: "OMA", key: "D-Dur", about: "Nur die drei Töne O-M-A. Für Logo-Einblendungen, Übergänge und das Ende sehr kurzer Clips." }, 1, { loop: false, seconds: 1.9, lufs: -15, fade: 1.2 });
}

// ── Eventkategorien ──
// Jede Fassung: ein nahtloser Loop und ein kurzer Einspieler, der mit dem Motiv endet.

interface Category { file: string; title: string; key: string; about: string; bpm: number; swing: number; form: { chords: string; line: Line; power: number }[]; play: (s: Sheet, bar: number, i: number, power: number) => void; lead: (s: Sheet, from: number, line: Line, power: number) => void; motif: number[]; end: string; jingle: { chords: string; line: Line } }

const COMPETITIVE: Category = {
  file: "competitive", title: "Competitive: Alles oder nichts", key: "d-Moll", bpm: 136, swing: 0.5, motif: [65, 69, 74], end: "Dm",
  about: "Treibend und angespannt, mit verzerrter Gitarre und Trommeln. Für Turniere, Ligen und das Leaderboard.",
  form: (() => {
    const a = tune(`f4 a4 d5 - - - c5 d5 | f5 - d5 - - - . . | e5 - c5 - g4 - c5 e5 | d5 - - - a4 - . . | f4 a4 d5 - - - e5 f5 | g5 - f5 - d5 - . . | bb5 - a5 - g5 - d5 - | a5 - - - e5 - c#5 -`);
    const b = tune(`d5 . d5 f5 . d5 a5 - | . . g5 f5 - d5 . . | c5 . c5 f5 . c5 a5 - | . . g5 e5 - c5 . . | d5 . d5 g5 . d5 bb5 - | . . a5 g5 - f5 . . | e5 - f5 - g5 - e5 - | a5 - - - - - . .`);
    const rest = tune(`f4 a4 d5 - - - - - | . . . . . . . . | f4 a4 d5 - - - f5 e5 | c5 - - - - - . . | f4 a4 d5 - - - - - | . . . . . . . . | g4 bb4 d5 - - - g5 f5 | e5 - - - c#5 - - -`);
    return [
      { chords: "Dm Bb C Dm Dm Bb Gm A", line: rest, power: 2 }, { chords: "Dm Bb C Dm Dm Bb Gm A", line: a, power: 3 },
      { chords: "Dm Bb F C Gm Bb C A", line: b, power: 4 }, { chords: "Dm Bb F C Gm Gm A A", line: rest, power: 1 }, { chords: "Dm Bb C Dm Dm Bb Gm A", line: a, power: 4 },
    ];
  })(),
  lead: (s, from, line, power) => {
    s.sing(power <= 2 ? "piano" : "egit", from, line, power <= 2 ? 0.38 : 0.3, { ring: 0.2, pan: 0.12 });
    if (power > 2) { s.sing("pluck", from, line, 0.2, { shift: 12 }); s.sing("piano", from, line, 0.22); }
  },
  play: (s, b, i, power) => {
    const r = s.low(b), last = i % 8 === 7;
    for (let k = 0; k < 16; k++) if (power > 1 ? k % 4 !== 1 : k % 4 === 0) s.add("bass", b, k / 2, 0.45, r + (k % 8 === 6 ? 12 : 0), k % 4 === 0 ? 0.5 : 0.34);
    s.add("sub", b, 0, 7.6, r, 0.17);
    for (let k = 0; k < 16; k++) s.add("pluck", b, k / 2, 0.45, near(s.chord(b).tones[[0, 2, 1, 2][k % 4]], power > 2 ? 74 : 62), k % 4 === 0 ? 0.1 : 0.065, k % 2 ? 0.5 : -0.5);
    s.comp("strings", b, 0, 7.8, power === 1 ? 0.035 + i * 0.005 : 0.045, 62, 0);
    if (power > 2) for (const [at, len] of i % 2 ? [[0, 1.2], [1.5, 1.2], [3, 0.8], [6, 1.6]] : [[0, 2.6], [3, 0.8], [5, 1]]) for (const [n, pan] of [[r + 12, -0.65], [r + 19, 0.65]]) s.add("egit", b, at, len, n, 0.17, pan);
    if (power === 1) { s.beat("softkick", b, "x...x...x...x...", 0.4); s.beat("tom", b, i % 2 ? "x..x..x.x..x..x." : "x..x..x.x.......", 0.2 + i * 0.015); if (last) { s.beat("snare", b, "o.o.o.o.xxxxxxxx", 0.26); s.hit("riser", b, 0, 0.12); } return; }
    s.beat("kick", b, power > 2 ? (i % 2 ? "x..x..x...x..x.." : "x..x..x...x.....") : "x.......x.......", 0.55);
    s.beat("snare", b, "....x.......x...", 0.36); if (power > 2) s.beat("clap", b, "....x.......x...", 0.16);
    s.beat("hat", b, power > 2 ? "x-o-x-o-x-o-x-o-" : "o.x.o.x.o.x.o.x.", 0.2);
    if (i % 8 === 0) { s.hit("crash", b, 0, 0.2); s.hit("boom", b, 0, 0.18); }
    if (last) [64, 64, 62, 60, 57, 55].forEach((n, k) => s.hit("tom", b, 5 + k / 2, 0.34, n, 0.5 - k * 0.2));
  },
  jingle: { chords: "Dm Bb Gm:A", line: tune("f4 a4 d5 - - - e5 f5 | g5 - f5 - d5 - f5 - | bb5 - a5 g5 a5 - c#5 -") },
};

const FUN: Category = {
  file: "fun", title: "Fun: Feierabendrunde", key: "F-Dur", bpm: 114, swing: 0.56, motif: [69, 72, 77], end: "F",
  about: "Lockerer Funk mit Marimba, E-Piano und Klatschen. Für Spieleabende, Fun-Events und die Level-UP-League.",
  form: (() => {
    const a = tune(`a4 c5 f5 . . f5 . d5 | . f5 . d5 c5 . a4 . | bb4 . d5 . f5 . d5 . | c5 . . e5 . g5 . . | a4 c5 f5 . . f5 . a5 | . a5 . f5 d5 . f5 . | g5 . f5 . d5 . bb4 . | c5 c5 . e5 . c5 . .`);
    const b = tune(`d5 . . f5 . . bb5 . | c6 . bb5 . g5 . . . | c6 . a5 . e5 . g5 . | f5 . . d5 . . . . | d5 . . f5 . . bb5 . | c6 . bb5 . e5 . g5 . | a5 . f5 . c5 . f5 . | . . f5 a5 c6 . . .`);
    const rest = tune(`a4 c5 f5 . . . . . | . . . . . . . . | . . . . f5 . d5 . | c5 . . . . . . . | a4 c5 f5 . . . . . | . . . . . . . . | g5 . f5 . d5 . bb4 . | c5 . . . . . . .`);
    const A = "F Dm7 Bb C7 F Dm7 Gm7 C7", B = "Bb C7 Am7 Dm7 Bb C7 F F7";
    return [{ chords: A, line: rest, power: 2 }, { chords: A, line: a, power: 3 }, { chords: B, line: b, power: 4 }, { chords: A, line: a, power: 3 }, { chords: B, line: b, power: 4 }];
  })(),
  lead: (s, from, line, power) => {
    s.sing("marimba", from, line, 0.42, { pan: 0.12 }); s.sing("guitar", from, line, power > 2 ? 0.2 : 0.12, { pan: -0.1 });
    if (power > 3) { s.sing("bell", from, line, 0.06); s.harmonize("epiano", from, line, 0.14, -0.2); }
  },
  play: (s, b, i, power) => {
    const r = s.low(b, 0, 40), last = i % 8 === 7, goal = s.low(b + 1, 0, 40);
    for (const [at, n, v] of [[0, r, 0.56], [1.5, r + 12, 0.3], [2.5, r, 0.36], [3, r + 12, 0.34], [4.5, r + 7, 0.42], [6, r + 10 - (i % 2 ? 0 : 3), 0.34], [7, goal - 1, 0.38]]) s.add("bass", b, at, 0.75, n, v);
    for (const at of i % 2 ? [0.5, 2, 3.5, 6] : [0.5, 3, 5]) s.comp("epiano", b, at, 0.7, 0.11, 65);
    if (power > 2) for (const at of [1, 2.5, 3, 5, 6.5, 7]) s.comp("guitar", b, at, 0.22, 0.075, 70, 0.015);
    if (power > 3) s.comp("strings", b, 0, 7.6, 0.035, 72, 0);
    s.beat("kick", b, i % 2 ? "x..o..x...x....." : "x..o....x.x.....", 0.52); s.beat("snare", b, "....x..-.-..x..-", 0.26); s.beat("clap", b, "....x.......x...", power > 2 ? 0.26 : 0.16);
    s.beat("hat", b, "x-x-x-x-x-x-x-x-", 0.13); s.beat("openhat", b, "..............x.", 0.1); if (power > 2) s.beat("tamb", b, "..x...x...x...x.", 0.13);
    if (i % 8 === 0 && power > 2) s.hit("crash", b, 0, 0.12);
    if (last) { s.beat("clap", b, "........x.x.xx..", 0.2); s.beat("tom", b, "............o.xx", 0.3); }
  },
  jingle: { chords: "F Dm7 Bb:C7", line: tune("a4 c5 f5 . . f5 . a5 | . a5 . f5 d5 . f5 . | g5 . f5 . e5 . g5 .") },
};

const TRAINING: Category = {
  file: "training", title: "Training: Übung macht den Altmeister", key: "G-Dur", bpm: 84, swing: 0.58, motif: [71, 74, 79], end: "Gmaj7",
  about: "Entspannter Lo-Fi mit Filzklavier und weichem Schlagzeug. Stört beim Erklären nicht. Für Trainings, Anleitungen und Coaching.",
  form: (() => {
    const a = tune(`b4 d5 g5 - - . f#5 d5 | . e5 - . b4 - . . | . g4 b4 e5 - d5 b4 . | a4 - - - . . . . | b4 d5 g5 - - . a5 g5 | . f#5 - . d5 - . . | . e5 g5 . e5 d5 b4 . | a4 - - - - . . .`);
    const b = tune(`. . g5 . f#5 . e5 . | d5 - - . . . . . | . . e5 . d5 . b4 . | g4 - - . . . . . | . . c5 . e5 . g5 . | f#5 - - d5 - . . . | . e5 . g5 - b5 - . | a5 - - - . . . .`);
    const A = "Gmaj7 Em7 Cmaj7 D7 Gmaj7 Bm7 Cmaj7 D7", B = "Em9 Bm7 Cmaj7 Gmaj7 Am7 Bm7 Cmaj7 D7";
    return [{ chords: A, line: a, power: 2 }, { chords: B, line: b, power: 3 }, { chords: A, line: a, power: 3 }, { chords: B, line: b, power: 1 }];
  })(),
  lead: (s, from, line, power) => { s.sing(power === 3 ? "epiano" : "piano", from, line, 0.3); if (power === 3) s.sing("guitar", from, line, 0.11, { pan: 0.35 }); },
  play: (s, b, i, power) => {
    const r = s.low(b, 0, 40);
    s.add("bass", b, 0, 2.4, r, 0.5); s.add("bass", b, 3, 0.9, r + 7, 0.3); s.add("bass", b, 4.5, 2, r, 0.38); if (i % 2) s.add("bass", b, 7, 0.9, s.low(b + 1, 0, 40) - 2, 0.3);
    s.comp("epiano", b, 0, 3.4, 0.095, 62, 0.05); s.comp("epiano", b, i % 2 ? 3 : 4.5, 2, 0.07, 62, 0.05); s.comp("pad", b, 0, 7.8, 0.05, 60, 0);
    if (power > 2) [0, 2, 1, 2].forEach((k, n) => s.add("guitar", b, n * 2 + 1, 1.8, near(s.chord(b).tones[k], 67), 0.1, -0.5));
    s.beat("softkick", b, i % 2 ? "x....o..x.o....." : "x....o....x.....", 0.55);
    if (power > 1) { s.beat("rim", b, "....x.......x...", 0.17); s.beat("snare", b, "....o.......o..-", 0.17); }
    s.beat("hat", b, power > 1 ? "x-o-x-o-x-o-x-oo" : "..o...o...o...o.", 0.1); s.beat("shaker", b, "..x...x...x...x.", 0.09);
  },
  jingle: { chords: "Gmaj7 Cmaj7:D7", line: tune("b4 d5 g5 - - . a5 g5 | . e5 g5 . f#5 - d5 .") },
};

const SPECIAL: Category = {
  file: "special", title: "Special: Ein großer Abend", key: "C-Dur", bpm: 104, swing: 0.5, motif: [64, 67, 72], end: "C",
  about: "Festlich mit Klavier, Glocken, Streichern und großen Trommeln. Für Jubiläum, Geburtstag, Weihnachtsfeier und Finale.",
  form: (() => {
    const a = tune(`e5 g5 c6 - - - d6 c6 | b5 - g5 - - - . . | a5 - c6 - e6 - d6 c6 | a5 - - - f5 - . . | e5 g5 c6 - - - d6 e6 | d6 - b5 - g5 - . . | f5 - a5 - g5 - b5 - | c6 - - - - - . .`);
    const b = tune(`a5 - - f5 - - c6 - | b5 - - g5 - - d6 - | c6 - g5 - e5 - g5 - | a5 - - - . . . . | a5 - - c6 - - f6 - | e6 - d6 - b5 - g5 - | d5 . g5 . b5 . d6 . | d6 - - - - - . .`);
    const A = "C G Am F C G F:G C", B = "F G C/E Am F G Gsus4 G";
    return [{ chords: A, line: a, power: 1 }, { chords: A, line: a, power: 3 }, { chords: B, line: b, power: 2 }, { chords: A, line: a, power: 4 }];
  })(),
  lead: (s, from, line, power) => {
    s.sing("piano", from, line, 0.4); s.sing("piano", from, line, 0.2, { shift: -12 }); s.sing("bell", from, line, power > 1 ? 0.13 : 0.09);
    if (power > 2) { s.sing("guitar", from, line, 0.24, { pan: 0.15, shift: -12 }); s.harmonize("epiano", from, line, 0.14, -0.25); }
  },
  play: (s, b, i, power) => {
    const r = s.low(b), r2 = s.low(b, 4), last = i % 8 === 7;
    s.add("bass", b, 0, 3.4, r, 0.5); s.add("bass", b, 4, power > 2 ? 1.4 : 3.2, r2, 0.44); if (power > 2) { s.add("bass", b, 3, 0.9, r + 12, 0.3); s.add("bass", b, 6, 1.6, r2 + 7, 0.34); }
    s.comp("strings", b, 0, s.chords[b].length > 1 ? 3.9 : 7.8, power === 1 ? 0.045 : 0.07, 67, 0); if (s.chords[b].length > 1) s.comp("strings", b, 4, 3.9, 0.07, 67, 0);
    s.comp("pad", b, 0, 7.8, 0.05, 60, 0);
    for (let at = 0; at < 8; at++) s.add("piano", b, at, 1.6, near(s.chord(b, at).tones[[0, 2, 1, 2][at % 4]], 60), at % 4 === 0 ? 0.17 : 0.11, -0.35);
    if (power === 1) { s.hit("softkick", b, 0, 0.36); s.beat("tamb", b, "....x.......x...", 0.1); if (last) { s.beat("snare", b, "--------oooooxxx", 0.18); s.hit("riser", b, 0.3, 0.1); } return; }
    s.beat("kick", b, power > 2 ? "x.....x.x......." : "x.......x.......", 0.52); s.beat("snare", b, "....x.......x...", 0.26); s.beat("clap", b, "....x.......x...", power > 2 ? 0.3 : 0.18);
    s.beat("tamb", b, "x-o-x-o-x-o-x-o-", 0.14); s.beat("tom", b, i % 2 ? "x.....x.x..x..x." : "x.......x.......", power > 2 ? 0.26 : 0.18);
    if (power > 2) for (let k = 0; k < 8; k++) s.add("bell", b, k, 1, near(s.chord(b, k).tones[[0, 1, 2, 1][k % 4]], 88), 0.045, k % 2 ? 0.6 : -0.6);
    if (i % 8 === 0) { s.hit("crash", b, 0, 0.2); s.hit("boom", b, 0, 0.2); }
    if (last) s.beat("snare", b, "........--ooxxxx", 0.24);
  },
  jingle: { chords: "C Am F:G", line: tune("e5 g5 c6 - - - d6 e6 | e6 - d6 c6 a5 - c6 - | a5 - c6 - b5 - d6 -") },
};

function category(c: Category, no: number): Piece[] {
  const s = new Sheet(c.bpm, c.swing);
  c.form.forEach((f, k) => s.harmony(k * 8, f.chords));
  // Für den Übergang zurück an den Anfang
  s.harmony(c.form.length * 8, c.form[0].chords.split(" ")[0]);
  c.form.forEach((f, k) => { for (let i = 0; i < 8; i++) c.play(s, k * 8 + i, i, f.power); c.lead(s, k * 8, f.line, f.power); });
  const j = new Sheet(c.bpm, c.swing), n = c.jingle.line.length;
  j.harmony(0, `${c.jingle.chords} ${c.end} ${c.end}`);
  const top = Math.max(3, Math.min(4, c.form.reduce((m, f) => Math.max(m, f.power), 0)));
  for (let i = 0; i < n; i++) c.play(j, i, i, top);
  c.lead(j, 0, c.jingle.line, top);
  // Schluss: Akkord, darüber das Motiv
  j.hit("kick", n, 0, 0.5); j.hit("crash", n, 0, c.file === "training" ? 0.05 : 0.18); j.add("bass", n, 0, 9, j.low(n), 0.5); j.comp("guitar", n, 0, 9, 0.18, 60, 0.1); j.comp("pad", n, 0, 9, 0.06, 62, 0);
  c.motif.forEach((x, k) => { const len = k === 2 ? 8 : 1.6; j.add("piano", n, 1 + k, len, x, 0.4); j.add(c.file === "competitive" ? "egit" : c.file === "fun" ? "marimba" : "guitar", n, 1 + k, len, x, 0.3, 0.1); j.add("bell", n, 1 + k, 7, x + 12, 0.1); });
  if (c.file !== "training") { j.hit("clap", n, 3, 0.2); j.hit("softkick", n, 3, 0.4); }
  const num = String(no).padStart(2, "0"), pump = c.file === "training" ? 0.2 : 0.28, group = "Eventkategorien";
  return [
    s.piece({ file: `${num}-${c.file}-loop`, title: c.title, group, key: c.key, about: c.about }, c.form.length * 8, { loop: true, pump, lufs: c.file === "training" ? -16 : -14 }),
    j.piece({ file: `${num}-${c.file}-jingle`, title: `${c.title.split(":")[0]} (Einspieler)`, group, key: c.key, about: "Kurzfassung mit Schluss für Ankündigungen, Clips und Siegerehrungen." }, n + 1, { loop: false, pump, seconds: 1.8, fade: 1.3 }),
  ];
}

// ── OMA Blocks ──

/** Dasselbe Stück wie im Spiel, als feste Fassung mit Aufbau */
function blocks(): Piece[] {
  const about = "Die Musik aus dem Spiel als feste Fassung mit Aufbau. Für Blocks-Turniere, Streams und Clips.";
  const put = (s: Sheet, bar: number, step: number, intensity: number) => { for (const n of stepNotes(step, { intensity, danger: false })) s.add(n.inst, bar, (step % 16) / 2, n.len / 2, n.note, n.vol, n.pan); };
  const s = new Sheet(126), bars = SONG_BARS + 8;
  // Einmal Teil A leise als Einstieg, dann das ganze Stück
  for (let b = 0; b < bars; b++) for (let k = 0; k < 16; k++) put(s, b, (b < 8 ? b : b - 8) * 16 + k, b < 4 ? 1 : b < 8 ? 2 : 3);
  const j = new Sheet(126);
  for (let b = 0; b < 3; b++) for (let k = 0; k < 16; k++) put(j, b, (8 + [0, 1, 3][b]) * 16 + k, 3);
  j.harmony(0, "Am F G Am");
  j.hit("kick", 3, 0, 0.5); j.hit("crash", 3, 0, 0.18); j.add("bass", 3, 0, 9, 45, 0.5); j.comp("epiano", 3, 0, 8, 0.12, 62); j.comp("guitar", 3, 0, 9, 0.18, 60, 0.1);
  [72, 76, 81].forEach((n, k) => { const len = k === 2 ? 8 : 1.6; j.add("marimba", 3, 1 + k, len, n, 0.4); j.add("guitar", 3, 1 + k, len, n, 0.36); j.add("bell", 3, 1 + k, 7, n + 12, 0.1); });
  j.hit("clap", 3, 3, 0.2); j.hit("softkick", 3, 3, 0.4);
  return [
    s.piece({ file: "06-oma-blocks-loop", title: "OMA Blocks", group: "OMA Blocks", key: "a-Moll", about }, bars, { loop: true, pump: 0.25 }),
    j.piece({ file: "06-oma-blocks-jingle", title: "OMA Blocks (Einspieler)", group: "OMA Blocks", key: "a-Moll", about: "Kurzfassung mit Schluss für Ankündigungen, Clips und Siegerehrungen." }, 4, { loop: false, pump: 0.25, seconds: 1.8, fade: 1.3 }),
  ];
}

export const PIECES: (() => Piece[])[] = [
  () => [theme()], () => [talk()], () => [intro()], () => [outro()], () => [sting()], blocks,
  () => category(COMPETITIVE, 7), () => category(FUN, 8), () => category(TRAINING, 9), () => category(SPECIAL, 10),
];
