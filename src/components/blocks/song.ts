// ============================================
// OMA Blocks — das Musikstück
// ============================================
// a-Moll, 32 Takte: A – B – C – A. Die Melodien A und B gibt es seit der ersten Fassung, C ist der ruhigere Mittelteil.
// Teil B beginnt mit dem Motiv der Community (O – M – A: Terz, Quinte, Oktave), das auch leise in den ersten Leveln läuft.
// Schichten nach Stufe:
//   0: E-Piano, Bass, leise Trommel, Motiv    1: + laufende Zupftöne, Melodie leise
//   2: + ganzes Schlagzeug, Melodie Marimba   3: + Melodie voll mit zweiter Stimme
// Ohne Browser nutzbar: Der Test prüft die Noten, scripts/soundtrack rendert daraus die Fassung zum Herunterladen.

import type { DrumId, InstrumentId, MelodicId } from "@/lib/music/synth";

/** Ein Ton: Länge in Sechzehnteln, Platz von −1 (links) bis 1 (rechts) */
export interface BlocksNote { inst: InstrumentId; note: number; len: number; vol: number; pan: number }

/** Akkorde je Takt: Grundton im Bass und Töne in der Mitte */
type Chord = { root: number; tones: number[] };
const Am: Chord = { root: 45, tones: [57, 60, 64] }, F: Chord = { root: 41, tones: [57, 60, 65] }, C: Chord = { root: 48, tones: [55, 60, 64] }, G: Chord = { root: 43, tones: [55, 59, 62] };
const Dm: Chord = { root: 38, tones: [57, 62, 65] }, E: Chord = { root: 40, tones: [56, 59, 64] }, Em: Chord = { root: 40, tones: [55, 59, 64] };
const MAIN = [Am, F, C, G, Am, F, Dm, E], MIDDLE = [F, G, Em, Am, F, G, E, E];

/** Melodie je Takt: [Sechzehntel, MIDI-Note, Länge in Sechzehnteln] */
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
const MELODY_C: Bar[] = [
  [[0, 69, 2], [2, 72, 2], [4, 77, 8], [14, 76, 2]],
  [[0, 74, 6], [6, 71, 2], [8, 67, 8]],
  [[0, 67, 2], [2, 71, 2], [4, 76, 8], [14, 74, 2]],
  [[0, 72, 6], [6, 76, 2], [8, 69, 8]],
  [[0, 69, 2], [2, 72, 2], [4, 77, 6], [10, 79, 2], [12, 81, 4]],
  [[0, 83, 6], [6, 79, 2], [8, 74, 8]],
  [[0, 76, 4], [4, 80, 4], [8, 83, 8]],
  [[0, 80, 4], [4, 76, 4], [8, 71, 4], [12, 74, 4]],
];
const FORM: { chords: Chord[]; melody: Bar[] }[] = [{ chords: MAIN, melody: MELODY_A }, { chords: MAIN, melody: MELODY_B }, { chords: MIDDLE, melody: MELODY_C }, { chords: MAIN, melody: MELODY_A }];
export const SONG_BARS = FORM.length * 8;

/** Bass in Achteln: Abstand zum Grundton, null = Pause */
const BASS: (number | null)[][] = [[0, null, 12, 0, null, 0, 12, 7], [0, 0, 12, null, 7, 0, 12, null]];
/** Trommeln in Sechzehnteln: x laut, o mittel, - leise */
const HIT: Record<string, number> = { x: 1, o: 0.6, "-": 0.34, ".": 0 };

/** Nur diese Klänge braucht das Spiel */
export const BLOCKS_MELODIC: MelodicId[] = ["bass", "epiano", "pluck", "marimba", "guitar"];
export const BLOCKS_DRUMS: DrumId[] = ["kick", "softkick", "snare", "clap", "rim", "hat", "openhat", "crash", "tom"];

export interface BlocksMood { intensity: number; danger: boolean }

/** Alle Töne, die auf diesem Sechzehntel beginnen. `step` zählt durch, auch über das Ende des Stücks hinaus */
export function stepNotes(step: number, { intensity: level, danger }: BlocksMood): BlocksNote[] {
  const out: BlocksNote[] = [], s = step % 16, bar = Math.floor(step / 16) % SONG_BARS, i = bar % 8, part = FORM[bar >> 3], chord = part.chords[i];
  const add = (inst: InstrumentId, note: number, len: number, vol: number, pan = 0) => out.push({ inst, note, len, vol, pan });
  const beat = (inst: DrumId, pattern: string, vol: number, pan = 0) => { const v = HIT[pattern[s]]; if (v) add(inst, 60, 8, vol * v, pan); };

  // ── Bass: in Gefahr durchgehende Sechzehntel ──
  if (danger) add("bass", chord.root + (s % 4 === 2 ? 12 : 0), 0.9, s % 4 === 0 ? 0.52 : 0.36);
  else if (s % 2 === 0) { const n = BASS[bar % 2][s / 2]; if (n !== null) add("bass", chord.root + n, 1.8, s % 8 === 0 ? 0.52 : 0.38); }

  // ── Akkorde: kurz angetupft, mit Luft dazwischen ──
  if ((bar % 2 ? [0, 6, 11] : [0, 3, 10]).includes(s)) chord.tones.forEach((n) => add("epiano", n, s === 0 ? 5 : 2.5, level >= 3 ? 0.085 : 0.11, -0.25));

  // ── Laufende Zupftöne ──
  if (level >= 1) {
    const tones = [...chord.tones.map((n) => n + 12), chord.tones[0] + 24], k = s % 4;
    if (s % 8 !== 7) add("pluck", tones[bar % 2 ? 3 - k : k], 0.8, s % 4 === 0 ? 0.12 : 0.08, s % 2 ? 0.5 : -0.5);
  }

  // ── Melodie ──
  const line = part.melody[i];
  for (const [at, n, len] of line) {
    if (at !== s || level < 1) continue;
    if (level === 1) add("epiano", n, len + 1, 0.2, 0.1);
    else add("marimba", n, len + 1, level === 2 ? 0.34 : 0.3, 0.15);
    if (level < 3) continue;
    add("guitar", n, len + 1, 0.34, -0.05);
    if (len < 4 && at % 4) continue;
    // Zweite Stimme: nächster Akkordton darunter
    const under = Math.max(...chord.tones.flatMap((t) => [t, t + 12, t + 24]).filter((t) => t < n - 2));
    add("epiano", under, len, 0.12, 0.35);
  }
  // Ohne Melodie grüßt alle vier Takte das Motiv
  if (level === 0 && bar % 4 === 0) { const k = [0, 2, 4].indexOf(s); if (k >= 0) add("marimba", chord === F ? [69, 72, 77][k] : [72, 76, 81][k], k === 2 ? 8 : 3, 0.24, 0.3); }

  // ── Schlagzeug ──
  const last = i === 7;
  if (danger) { beat("kick", "x...x...x...x...", 0.5); beat("snare", "....x.......x..o", 0.32); beat("hat", "x-o-x-o-x-o-x-o-", 0.2, 0.3); }
  else if (level >= 2) {
    beat("kick", bar % 2 ? "x.....x...x....." : "x.....o.x.......", 0.5);
    beat("snare", last ? "....x.......xoxx" : "....x.......x...", 0.32);
    beat("hat", level >= 3 ? "x-o-x-o-x-o-x-o-" : "x.o.x.o.x.o.x.o.", 0.17, 0.3);
    if (level >= 3) { beat("clap", "....x.......x...", 0.2, -0.1); beat("openhat", "..............x.", 0.12, 0.3); }
  } else {
    beat("softkick", "x.......x.......", 0.42);
    beat("hat", level ? "..x...x...x...x." : "....o.......o...", 0.14, 0.3);
    if (level) beat("rim", "....x.......x...", 0.17, -0.2);
  }
  // Übergang zum nächsten Teil
  if (last && (level >= 2 || danger) && s >= 10 && s % 2 === 0) add("tom", [64, 60, 56][(s - 10) / 2], 4, 0.34, [0.4, 0, -0.4][(s - 10) / 2]);
  if (i === 0 && s === 0 && level >= 2) add("crash", 60, 16, 0.14, -0.2);
  // Gefahr: unruhige Halbton-Figur obendrüber
  if (danger && s % 2 === 0) add("pluck", (s / 2) % 2 ? 89 : 88, 0.8, 0.1, s % 4 ? 0.4 : -0.4);
  return out;
}

const ROOTS: Record<string, number[]> = { bass: [38, 43, 48, 53, 58], epiano: [57, 62, 67, 72, 77, 82], pluck: [67, 72, 77, 82, 87], marimba: [66, 71, 76, 81, 85], guitar: [66, 71, 76, 81, 85], tom: [56, 60, 64] };
/** Vorberechnete Tonhöhen, dazwischen wird schneller oder langsamer abgespielt */
export const rootsFor = (inst: InstrumentId): number[] => ROOTS[inst] ?? [60];
export const nearestRoot = (inst: InstrumentId, note: number): number => rootsFor(inst).reduce((a, b) => (Math.abs(b - note) < Math.abs(a - note) ? b : a));
