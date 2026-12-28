// ============================================
// OMAgeddon — die Musikstücke
// ============================================
// Melodien stehen als Text da, die Begleitung entsteht aus den Akkorden und dem Stil. In allen Stücken steckt Omas Melodie
// (e g c g, a e c e): am Küchentisch als Walzer, im Haus als Swing, auf der Kaffeefahrt als Polka, bei HELFI in Moll.
// Schreibweise: ein Zeichen je Achtel, „.“ ist eine Pause, „-“ hält den Ton, „|“ trennt die Takte.

import { ENEMIES, type RoomId } from "@/lib/omageddon/data";
import type { OmageddonEngine } from "@/lib/omageddon/engine";
import type { InstrumentId, MelodicId } from "./instruments";

export type SongId = "tisch" | "haus" | "keller" | "fahrt" | "boss" | "helfi" | "rabatto" | "tusch" | "sieg" | "ende";
type Style = "waltz" | "swing" | "sneak" | "polka" | "gallop" | "machine" | "show" | "none";

export interface Song {
  style: Style;
  /** Achtel in Sekunden */
  step: number;
  /** Achtel je Takt */
  beats: 6 | 8;
  /** Anteil des ersten Achtels an einem Paar, 0,5 = gerade */
  swing: number;
  lead: MelodicId;
  /** Je Takt ein Akkord, zwei mit „:“ getrennt */
  chords: string[];
  tune: (number | "-" | null)[][];
  /** Spielt nur einmal */
  once?: boolean;
}

/** Ein Ton: Beginn und Länge in Achteln ab Taktanfang */
export interface Note { at: number; len: number; inst: InstrumentId; note: number; vol: number; cents?: number }

/** Was gerade im Spiel los ist, aus Sicht der Musik */
export interface Scene {
  song: SongId;
  /** Wechselt der Endgegner die Phase, setzt die Musik sofort neu an */
  part: number;
  /** 1 bis 4: So viele Instrumente spielen mit */
  level: number;
  /** 0 bis 1: So weit hat der Gegenspieler die Musik schon durcheinandergebracht */
  odd: number;
  /** Leben wird knapp */
  low: boolean;
  /** Countdown läuft: Musik macht Platz für die Glocke */
  close: boolean;
  /** Pause: leise und gedämpft */
  soft: boolean;
  lead?: MelodicId;
  /** Tonart, in Halbtönen verschoben */
  key: number;
}

// ── Noten lesen ──

const NAMES: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
function pitch(s: string): number {
  const m = /^([a-g])([#b]?)(\d)$/.exec(s);
  if (!m) throw new Error(`Keine Note: ${s}`);
  return NAMES[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + (Number(m[3]) + 1) * 12;
}
const read = (text: string): Song["tune"] => text.split("|").map((bar) => bar.trim().split(/\s+/).map((s) => (s === "." ? null : s === "-" ? "-" : pitch(s))));

const QUALITY: Record<string, number[]> = {
  "": [0, 4, 7], "6": [0, 4, 7, 9], "7": [0, 4, 7, 10], m: [0, 3, 7], m7: [0, 3, 7, 10], m6: [0, 3, 7, 9], dim: [0, 3, 6, 9], m7b5: [0, 3, 6, 10],
};
/** Töne eines Akkords (0–11), der Grundton zuerst */
export function chordTones(name: string): number[] {
  const m = /^([A-G])([#b]?)(.*)$/.exec(name)!;
  const root = NAMES[m[1].toLowerCase()] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return QUALITY[m[3]].map((i) => (root + i + 12) % 12);
}
/** Akkord an dieser Stelle des Takts */
export function chordAt(song: Song, bar: number, at: number): number[] {
  const parts = song.chords[bar % song.chords.length].split(":");
  return chordTones(parts[Math.min(parts.length - 1, Math.floor((at / song.beats) * parts.length))]);
}
const song = (s: Omit<Song, "chords" | "tune"> & { chords: string; tune: string }): Song => ({ ...s, chords: s.chords.trim().split(/\s+/), tune: read(s.tune) });

// ── Stücke ──

export const SONGS: Record<SongId, Song> = {
  tisch: song({
    style: "waltz", step: 0.225, beats: 6, swing: 0.5, lead: "accordion",
    chords: "C Am F G7 C Am Dm G7 F Em Dm G7 F G7 C C  F F C C G7 G7 C C7 F Fm C A7 D7 G7 C C",
    tune: `e5 - g5 - c6 - | a5 - e5 - c5 - | f5 - a5 - c6 - | b5 - - g5 d5 - | e5 - g5 - c6 - | c6 b5 a5 - e5 - | f5 - a5 g5 f5 d5 | g5 - - - . . |
      a5 - - c6 a5 f5 | g5 - - b5 g5 e5 | f5 - - a5 f5 d5 | d5 - g5 - b5 - | c6 - a5 - f5 - | b5 - g5 - d5 - | c5 - e5 g5 e5 - | c5 - - - . . |
      c6 - a5 - f5 - | a5 - - - g5 f5 | e5 - g5 - c6 - | g5 - - - . . | b5 - g5 - f5 - | d5 - - f5 a5 g5 | e5 - - g5 c6 - | bb5 - - - . . |
      a5 - c6 - a5 - | ab5 - c6 - ab5 - | g5 - c6 - e6 - | c#6 - - - a5 - | f#5 - a5 - c6 - | b5 - g5 - f5 - | e5 - - d5 c5 - | c5 - - - . .`,
  }),
  haus: song({
    style: "swing", step: 0.2, beats: 8, swing: 0.62, lead: "piano",
    chords: "C6 Am7 Dm7 G7 C6 Am7 Dm7 G7 F6 Em7 Dm7 G7 F6 C6 Dm7:G7 C6  C7 C7 F7 F7 C7 A7 D7 G7 C7 C7 F7 F7 C7 A7 Dm7:G7 C6",
    tune: `e5 . g5 . c6 - g5 . | a5 . e5 . c5 - e5 . | f5 . a5 . c6 - a5 f5 | g5 . d5 . b4 - d5 . | e5 . g5 . c6 - d6 e6 | d6 c6 a5 - e5 . a5 . | f5 . a5 . g5 f5 d5 . | g5 - - . . . . . |
      c5 . f5 . a5 - - . | b4 . e5 . g5 - - . | d5 . f5 . a5 g5 f5 d5 | g5 - . . d5 e5 f5 . | a5 . c6 . a5 - f5 . | g5 . c6 . g5 - e5 . | f5 e5 d5 . b4 . d5 . | c5 . . c5 . . . . |
      c6 . . g5 . . a5 . | g5 . e5 . . . . . | c6 . . a5 . . f5 . | eb5 . c5 . . . . . | e5 g5 . c6 . g5 . e5 | e5 g5 . c#6 . a5 . g5 | f#5 a5 . c6 . a5 . f#5 | g5 . f5 . d5 . b4 . |
      c6 . . g5 . . a5 . | g5 . e5 . . . . . | c6 . . a5 . . f5 . | eb5 . c5 . . . d5 eb5 | e5 . g5 . a5 . c6 . | c#6 . a5 . g5 . e5 . | f5 . a5 . b4 . d5 . | c5 . . g4 c5 . . .`,
  }),
  keller: song({
    style: "sneak", step: 0.205, beats: 8, swing: 0.64, lead: "clarinet",
    chords: "Am Am Dm6 E7 Am Am B7 E7 Dm Am E7 Am Dm Am B7 E7",
    tune: `a4 . c5 . e5 - c5 . | e5 f5 e5 . c5 . a4 . | d5 . f5 . a5 - f5 . | g#5 . e5 . b4 - d5 . | a4 . c5 . e5 - f5 g#5 | a5 g#5 e5 - c5 . a4 . | a4 . d#5 . f#5 - d#5 . | e5 - - . . . . . |
      f5 . . d5 . . a4 . | e5 . . c5 . . a4 . | g#4 . b4 . d5 . f5 . | e5 . c5 . a4 . . . | d5 . f5 . a5 . f5 . | c5 . e5 . a5 . e5 . | d#5 . f#5 . a5 . b5 . | g#5 . e5 . d5 . b4 .`,
  }),
  fahrt: song({
    style: "polka", step: 0.192, beats: 8, swing: 0.5, lead: "accordion",
    chords: "F Dm C7 C7 C7 C7 F F F F7 Bb Bb F C7 F F  Bb Bb Eb F7 Bb Gm Cm F7 Eb Bb G7 Cm Cm F7 Bb Bb",
    tune: `a5 . c6 . f6 - c6 . | d6 . a5 . f5 - a5 . | bb5 . g5 . e5 - g5 . | bb5 - a5 . g5 . . . | g5 . bb5 . c6 - bb5 . | g5 . e5 . c5 - e5 . | f5 . a5 . c6 . a5 . | f5 . . . c5 d5 e5 . |
      f5 . a5 . c6 - a5 . | eb6 - c6 . a5 . f5 . | d6 . bb5 . f5 - bb5 . | d6 - - . d6 c6 bb5 . | c6 . a5 . f5 - a5 . | bb5 . g5 . e5 . g5 . | f5 . a5 . f5 . c5 . | f5 . . f5 . . . . |
      d5 - - f5 bb5 - f5 . | d5 - - . f5 g5 a5 . | g5 - - bb5 eb6 - bb5 . | a5 - - . f5 . . . | d5 - - f5 bb5 - f5 . | g5 - - bb5 d6 - bb5 . | c6 - g5 . eb5 - g5 . | f5 - - . a5 . c6 . |
      eb6 - - bb5 g5 - bb5 . | d6 - - bb5 f5 - bb5 . | b5 - - d6 f6 - d6 . | eb6 - c6 . g5 . . . | c6 . eb6 . c6 . g5 . | a5 . c6 . eb5 . a5 . | bb5 . f5 . d5 . f5 . | bb5 . . bb5 . . . .`,
  }),
  // Küchenwunder und Vollautomat
  boss: song({
    style: "gallop", step: 0.17, beats: 8, swing: 0.5, lead: "trumpet",
    chords: "Am Am F E Am C Dm E F G Am Am Dm F E E7",
    tune: `a4 . . c5 . . e5 . | d#5 . e5 . c5 . a4 . | f5 . . c5 . . a4 . | g#4 . b4 . e5 . d5 b4 | a4 . . c5 . . e5 . | g5 . e5 . c5 . e5 . | f5 . e5 . d5 . a4 . | g#4 . b4 . e5 - - . |
      a5 - . f5 - . c5 . | b5 - . g5 - . d5 . | c6 . b5 . a5 . e5 . | c6 . b5 . a5 - - . | a5 . f5 . d5 . f5 . | a5 . f5 . c5 . f5 . | g#5 . e5 . b4 . e5 . | g#5 . b5 . e6 - - .`,
  }),
  helfi: song({
    style: "machine", step: 0.18, beats: 8, swing: 0.5, lead: "synth",
    chords: "Cm Ab Fm G Cm Ab Dm7b5 G Ab Gm Fm G Ab Bb Cm G",
    tune: `eb5 . g5 . c6 . g5 . | ab5 . eb5 . c5 . eb5 . | f5 . ab5 . c6 . ab5 f5 | g5 . d5 . b4 . d5 . | eb5 . g5 . c6 . eb6 . | c6 bb5 ab5 . eb5 . ab5 . | f5 . ab5 . g5 f5 d5 . | g5 . g5 . g5 g5 g5 . |
      ab5 - - - c6 - ab5 . | bb5 - - - g5 - d5 . | ab5 - - - f5 - c5 . | b5 - - - g5 - d5 . | ab5 . c6 . eb6 . c6 . | bb5 . d6 . f6 . d6 . | eb6 . c6 . g5 . eb5 . | d5 . b4 . g4 . . .`,
  }),
  rabatto: song({
    style: "show", step: 0.178, beats: 8, swing: 0.54, lead: "trumpet",
    chords: "F D7 Gm C7 F D7 Gm C7 Bb Bdim F D7 G7 C7 F C7",
    tune: `c6 a5 f5 . a5 . c6 . | d6 . c6 . a5 . f#5 . | g5 bb5 d6 . bb5 . g5 . | e5 . g5 . bb5 - - . | c6 a5 f5 . a5 . f6 . | d6 . c6 . a5 . c6 . | bb5 d6 g5 . d6 . bb5 . | g5 . e5 . c5 . . . |
      d6 - . bb5 . . f5 . | d6 - . b5 . . f5 . | c6 - . a5 . . f5 . | c6 . a5 . f#5 . d5 . | b5 . d6 . f6 . d6 . | e6 . c6 . bb5 . g5 . | f5 . a5 . c6 . f6 . | e5 . g5 . bb5 . c6 .`,
  }),
  // Welle geschafft: kurzer Tusch, danach beginnt der Walzer
  tusch: song({ style: "none", step: 0.17, beats: 8, swing: 0.5, lead: "trumpet", once: true, chords: "G7:C", tune: "g5 . g5 g5 c6 - - -" }),
  sieg: song({
    style: "none", step: 0.19, beats: 8, swing: 0.5, lead: "trumpet", once: true, chords: "C F G C C",
    tune: "e5 . g5 . c6 - g5 . | a5 . c6 . f6 - c6 . | d6 . b5 . g5 . b5 d6 | c6 . c6 c6 e6 - - - | c6 - - - . . . .",
  }),
  ende: song({
    style: "none", step: 0.27, beats: 8, swing: 0.5, lead: "clarinet", once: true, chords: "Am Fm C C",
    tune: "e5 - - c5 - - a4 - | ab4 - - c5 - - f4 - | e4 - - - g4 - - - | c4 - - - - - - -",
  }),
};

/** Jeder Raum klingt anders: Stück, Soloinstrument und Tonart */
export const ROOM_MUSIC: Record<RoomId, { song: SongId; lead: MelodicId; key: number }> = {
  wohnzimmer: { song: "haus", lead: "piano", key: 0 }, kueche: { song: "haus", lead: "clarinet", key: 2 }, garten: { song: "haus", lead: "musicbox", key: -3 }, keller: { song: "keller", lead: "clarinet", key: 0 },
  reisebus: { song: "fahrt", lead: "accordion", key: 0 }, raststaette: { song: "fahrt", lead: "clarinet", key: -2 }, kurpark: { song: "fahrt", lead: "trumpet", key: -3 }, verkaufssaal: { song: "fahrt", lead: "accordion", key: 1 },
};

// ── Begleitung ──

/** Ausgleich zwischen den Instrumenten: Der Bass drückt sonst, und Bläser gehen im Getümmel unter */
const TRIM: Partial<Record<InstrumentId, number>> = { bass: 0.76, trumpet: 1.3, synth: 0.85, clarinet: 1.1, snare: 1.25, brush: 1.25 };

/** Feste „Zufallszahl“ 0–1: gleiche Stelle, gleiche Musik */
const chance = (a: number, b: number): number => ((Math.imul(a * 73 + b * 151 + 7, 2654435761) >>> 8) & 0xffff) / 0x10000;
/** Ton einer Tonklasse, der `near` am nächsten liegt */
const close = (tone: number, near: number): number => near + ((((tone - near) % 12) + 18) % 12) - 6;

/** Alle Töne eines Takts. `bar` zählt durch, auch über das Ende des Stücks hinaus */
export function barNotes(s: Song, bar: number, scene: Pick<Scene, "level" | "odd" | "key" | "lead" | "part">): Note[] {
  const out: Note[] = [];
  const { level, odd, key } = scene, { style } = s;
  const i = bar % s.tune.length, lead = scene.lead ?? s.lead;
  const add = (inst: InstrumentId, note: number, at: number, len: number, vol: number, cents?: number) => out.push({ inst, note: note + key, at, len, vol: vol * (TRIM[inst] ?? 1), ...(cents ? { cents } : null) });
  const hit = (inst: InstrumentId, at: number, vol: number, note = 60) => out.push({ inst, note, at, len: 8, vol: vol * (TRIM[inst] ?? 1) });
  const chord = (at: number) => chordAt(s, i, at);
  const comp = (inst: MelodicId, at: number, len: number, vol: number, near = 62) => { for (const t of chord(at).slice(0, 4)) add(inst, close(t, near), at, len, vol); };
  const last = i % 8 === 7;

  // ── Melodie ──
  const line = s.tune[i];
  line.forEach((n, at) => {
    if (typeof n !== "number") return;
    let len = 1;
    while (line[at + len] === "-") len++;
    // Je weiter die Fahrt, desto schiefer spielt die Kapelle
    const cents = style === "polka" ? (chance(bar, at) - 0.5) * 90 * odd : 0;
    const vol = (at % 4 === 0 ? 0.62 : 0.52) * (lead === "accordion" || lead === "trumpet" ? 0.85 : 1);
    add(lead, n, at, len * (style === "machine" ? 0.8 : 1.15), vol, cents);
    // Spieldose und Klavier tragen allein nicht weit
    if (lead === "musicbox") add("clarinet", n - 12, at, len, vol * 0.45);
    if (lead === "piano" && level > 1) add("piano", n - 12, at, len, vol * 0.35);
    // Zweite Stimme: nächster Akkordton darunter
    if (style !== "none" && level > 2 && len + at < 9 && (at % 2 === 0 || len > 1)) {
      const under = Math.max(...chord(at).map((t) => { const x = close(t, n - 5); return x < n - 2 ? x : x - 12; }));
      add(style === "waltz" ? "clarinet" : style === "polka" ? "trumpet" : style === "machine" ? "strings" : style === "gallop" ? "strings" : "clarinet", under, at, len * 1.1, vol * 0.5, cents);
    }
  });

  const [root, third, fifth] = chord(0);
  const next = chordAt(s, i + 1, 0)[0];
  switch (style) {
    case "waltz":
      add("bass", close(i % 2 ? fifth : root, 41), 0, 2.4, 0.6);
      for (const at of [2, 4]) comp(level > 1 ? "accordion" : "piano", at, 1.1, 0.13, 60);
      if (level < 3 || i % 2) for (const at of [1, 3, 5]) add("musicbox", close(chord(at)[at % 3], 84), at, 1, 0.12);
      if (level > 1) { hit("brush", 2, 0.2); hit("brush", 4, 0.16); }
      break;

    case "swing": case "sneak": {
      const low = 40, sneak = style === "sneak";
      // Laufender Bass: Grundton, Terz, Quinte, Schritt zum nächsten Akkord
      const walk = [close(root, low), close(third, low + 2), close(chord(4)[2], low + 4), close(next, low) + (chance(bar, 3) < 0.5 ? 1 : -1)];
      if (sneak && level < 2) { add("bass", walk[0], 0, 3, 0.7); add("bass", walk[2], 4, 3, 0.6); } else walk.forEach((n, k) => add("bass", n, k * 2, 1.7, k % 2 ? 0.58 : 0.68));
      for (const at of i % 2 ? [3, 6] : [1, 5]) comp("piano", at, sneak ? 0.5 : 0.8, 0.17, 62);
      if (level > 1) {
        // Becken im Swing: tsch, tsch-ke, tsch, tsch-ke
        for (const at of [0, 2, 3, 4, 6, 7]) hit("hat", at, at % 2 ? 0.12 : 0.2);
        hit("brush", 2, 0.26); hit("brush", 6, 0.28);
      }
      if (level > 2) { hit("kick", 0, 0.4); hit("kick", 4, 0.32); hit("snare", 2, 0.22); hit("snare", 6, 0.26); }
      if (level > 3) for (const at of i % 2 ? [0, 3] : [3, 7]) comp("trumpet", at, 0.7, 0.16, 67);
      // HELFI mischt sich ein, von Welle zu Welle mehr
      if (odd > 0.15 && i % 4 === 3) for (let k = 0; k < 4; k++) add("synth", close(chord(4 + k)[k % 3], 84), 4 + k, 0.5, 0.1 + odd * 0.16);
      if (odd > 0.4) for (let k = i % 2; k < 8; k += 2) add("synth", close(chord(k)[(k >> 1) % 3], 74), k + 0.5, 0.35, odd * 0.13);
      if (odd > 0.6 && chance(bar, 9) < odd * 0.5) for (const at of [6, 6.5, 7, 7.5]) hit("crackle", at, 0.2);
      if (last && level > 1) for (const at of [5, 6, 6.67, 7.33]) hit("tom", at, 0.35, at < 6 ? 65 : 60);
      break;
    }

    case "polka": {
      for (let at = 0; at < 8; at += 4) {
        add(level > 1 ? "tuba" : "bass", close(chord(at)[at ? 2 : 0], 38), at, 1.4, 0.6);
        // Nachschlag
        for (const off of [2, ...(level > 2 ? [3] : [])]) comp(lead === "accordion" ? "clarinet" : "accordion", at + off, 0.6, off === 3 ? 0.08 : 0.13, 62);
        if (level > 1) { hit("kick", at, 0.42); hit("snare", at + 2, 0.24); hit("hat", at + 2, 0.2); }
        if (level > 2) { hit("snare", at + 3, 0.12); hit("hat", at + 1, 0.1); hit("hat", at + 3, 0.12); }
      }
      if (level > 3) for (const at of [2, 6]) comp("trumpet", at, 0.6, 0.12, 67);
      if (last && level > 1) { for (const at of [4, 5, 6, 6.5, 7, 7.5]) hit("snare", at, 0.16 + (at - 4) * 0.05); hit("crash", 7, 0.14); }
      break;
    }

    case "gallop":
      for (let at = 0; at < 8; at += 2) {
        const n = close(chord(at)[0], 38);
        add("bass", n, at, 0.9, 0.66);
        add("bass", n + (at % 4 ? 7 : 0), at + 1, 0.5, 0.44); add("bass", n, at + 1.5, 0.5, 0.44);
      }
      comp("strings", 0, 7.6, 0.13, 57);
      for (const at of [0, 4]) hit("kick", at, 0.55);
      for (const at of [2, 6]) hit("snare", at, 0.4);
      for (let at = 0; at < 8; at++) hit("hat", at, at % 2 ? 0.1 : 0.16);
      if (level > 2) { hit("tom", 3, 0.3, 57); hit("tom", 7, 0.34, 60); for (const at of [3, 7]) comp("trumpet", at, 0.6, 0.12, 64); }
      if (level > 3) for (let at = 0.5; at < 8; at++) hit("hat", at, 0.1);
      break;

    case "machine": {
      // Gleichmäßig wie ein Uhrwerk; in der letzten Phase stolpert es
      const crash = scene.part > 2;
      for (let at = 0; at < 8; at++) add("synth", close(root, 40) + (at % 2 ? 12 : 0), at, 0.7, 0.42);
      for (let at = 0; at < 8; at++) add("synth", close(chord(at)[at % 3], 72), at + 0.5, 0.35, 0.1 + level * 0.02);
      for (let at = 0; at < 8; at += 2) hit("kick", at, 0.5);
      for (const at of [2, 6]) hit("clap", at, 0.42);
      for (let at = 1; at < 8; at += 2) hit("hat", at, 0.2);
      comp("strings", 0, 7.8, 0.1 + 0.02 * level, 60);
      if (level > 2) { hit("block", 3, 0.2); hit("block", 5.5, 0.2); for (const at of [0, 3, 6]) comp("trumpet", at, 1.2, 0.1, 62); }
      if (crash) {
        for (let at = 4 + (i % 2) * 2; at < 8; at += 0.5) hit("crackle", at, 0.26);
        for (const at of [0, 1.5, 3, 4.5, 6]) hit("snare", at, 0.26);
        // Zum Schluss hält Oma mit dem Klavier dagegen
        line.forEach((n, at) => { if (typeof n === "number") { add("piano", n, at, 1.4, 0.42); add("trumpet", n - 12, at, 1, 0.22); } });
      }
      break;
    }

    case "show": {
      const sale = scene.part > 2;
      for (let at = 0; at < 8; at += 2) add("bass", close(chord(at)[at % 4 ? 2 : 0], 39), at, 1.4, 0.64);
      for (const at of [1, 3, 5, 7]) comp("piano", at, 0.6, 0.14, 64);
      for (const at of [0, 4]) hit("kick", at, 0.5);
      for (const at of [2, 6]) hit("snare", at, 0.36);
      for (let at = 0; at < 8; at++) hit("hat", at, at % 2 ? 0.18 : 0.12);
      // Glücksrad-Klingeln
      if (scene.part > 1 || i % 4 === 3) for (let k = 0; k < 8; k++) add("musicbox", close(chord(k)[k % 3], 84 + (k > 3 ? 7 : 0)), k, 0.8, 0.2);
      if (level > 2) for (const at of i % 2 ? [3, 6] : [3]) comp("trumpet", at, 0.8, 0.13, 67);
      if (sale) { for (let at = 0.5; at < 8; at++) hit("block", at, 0.18); for (const at of [1, 3, 5, 7]) hit("clap", at, 0.22); }
      if (last) for (const at of [4, 5, 6, 6.5, 7, 7.5]) hit("tom", at, 0.36, 64 - at);
      break;
    }

    case "none": {
      // Tusch, Sieg und Niederlage: Akkorde unter jedem langen Ton
      const sad = lead === "clarinet";
      for (const at of s.chords[i].includes(":") ? [0, 4] : [0]) {
        add("bass", close(chord(at)[0], 40), at, 4, 0.6);
        comp(sad ? "piano" : "strings", at, at ? 4 : 7, sad ? 0.17 : 0.13, 60);
        if (!sad) { comp("trumpet", at, 1.5, 0.12, 64); hit("kick", at, 0.4); }
      }
      if (!sad && bar === s.tune.length - (s.tune.length > 1 ? 2 : 1)) hit("crash", 4, 0.3);
    }
  }
  // Schlussstück: alles eine Spur dichter
  if (level > 3 && (style === "swing" || style === "sneak" || style === "polka")) for (const at of [1, 3, 5, 7]) hit("block", at, 0.12);
  if (bar === 0 && (style === "gallop" || style === "machine" || style === "show")) hit("crash", 0, 0.32);
  return out;
}

/** Zeitpunkt einer Stelle im Takt in Sekunden, mit Swing */
export function timeOf(s: Song, at: number, speed: number): number {
  const pair = Math.floor(at / 2) * 2, x = at - pair;
  return ((pair + (x < 1 ? x * 2 * s.swing : 2 * s.swing + (x - 1) * 2 * (1 - s.swing))) * s.step) / speed;
}
/** In den letzten Sekunden und den letzten Phasen zieht das Tempo an */
export const speedOf = (scene: Pick<Scene, "song" | "level" | "part">): number => (scene.part > 2 ? 1.12 : scene.level > 3 ? 1.07 : 1);

// ── Lage im Spiel ──

/** Die letzten 10 Sekunden einer Welle, davon die letzten 5 mit lautem Countdown (Ticks) */
export const FINALE = 600, COUNTDOWN = 300;

export function sceneOf(g: OmageddonEngine, paused: boolean): Scene {
  const base: Scene = { song: "tisch", part: 1, level: 2, odd: 0, low: false, close: g.phase === "wave" && g.waveTicks <= COUNTDOWN, soft: paused, key: 0 };
  if (g.phase === "won" || g.phase === "lost") return { ...base, song: g.phase === "won" ? "sieg" : "ende" };
  if (g.phase !== "wave") return { ...base, level: g.phase === "levelup" ? 1 : g.visit ? 3 : 2 };
  const low = g.hp < g.stats.maxHp * 0.3, end = g.waveTicks <= FINALE, share = 1 - g.waveTicks / g.waveLength;
  const def = g.waveDef(g.wave), boss = g.bossEnemy, kind = boss?.kind ?? def.boss;
  if (kind && ENEMIES[kind].boss) {
    const final = kind === "helfi" || kind === "boss" ? "helfi" : kind === "rabatto" || kind === "sellout" ? "rabatto" : null;
    if (final) {
      const part = kind === "boss" || kind === "sellout" ? 3 : boss?.mode === 1 ? 2 : 1;
      return { ...base, song: final, part, level: end ? 4 : part + 1, low };
    }
    return { ...base, song: "boss", level: end || (boss && boss.hp < boss.maxHp / 2) ? 4 : share > 0.2 ? 3 : 2, low };
  }
  // Spätere Wellen steigen schon voller ein
  const from = g.wave > 5 ? 2 : 1;
  return { ...base, ...ROOM_MUSIC[def.room], level: end ? 4 : Math.min(3, from + Math.floor(share * 3)), odd: Math.min(1, (g.wave - 1) / 8), low };
}
