// ============================================
// OMAgeddon — die Musikstücke
// ============================================
// Melodien stehen als Text da, die Begleitung entsteht aus den Akkorden und dem Stil. Omas Motiv (e g c g) kehrt wieder:
// am Küchentisch als Kaffeehaus-Jazz, im Haus mit Swing-Groove, auf der Kaffeefahrt als Tanznummer, bei ALLY in Moll.
// Schreibweise: ein Zeichen je Achtel, „.“ ist eine Pause, „-“ hält den Ton, „|“ trennt die Takte.

import { ENEMIES, type RoomId } from "@/lib/omageddon/data";
import type { OmageddonEngine } from "@/lib/omageddon/engine";
import type { InstrumentId, MelodicId } from "./instruments";

export type SongId = "tisch" | "haus" | "keller" | "fahrt" | "boss" | "helfi" | "rabatto" | "tusch" | "sieg" | "ende";
type Style = "cafe" | "swing" | "sneak" | "dance" | "gallop" | "machine" | "show" | "none";

export interface Song {
  style: Style;
  /** Achtel in Sekunden */
  step: number;
  /** Achtel je Takt */
  beats: 8;
  /** Anteil des ersten Achtels an einem Paar, 0,5 = gerade */
  swing: number;
  lead: MelodicId;
  /** Je Takt ein Akkord, zwei mit „:“ getrennt */
  chords: string[];
  tune: (number | "-" | null)[][];
  /** Schlussmelodie zum Verlieren */
  sad?: boolean;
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
  "": [0, 4, 7], "6": [0, 4, 7, 9], "7": [0, 4, 7, 10], maj7: [0, 4, 7, 11], m: [0, 3, 7], m7: [0, 3, 7, 10], m6: [0, 3, 7, 9], dim: [0, 3, 6, 9], m7b5: [0, 3, 6, 10],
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
    style: "cafe", step: 0.259, beats: 8, swing: 0.63, lead: "piano",
    chords: "Fmaj7 Dm7 Gm7 C7 Am7 D7 Gm7 C7 Fmaj7 Dm7 Gm7 C7 Am7 D7 Gm7 C7:F6",
    tune: `c5 a4 . c5 e5 - - . | . d5 c5 a4 - - . . | bb4 d5 . f5 a5 - g5 . | . e5 c5 - - - . . | g5 e5 . c5 b4 c5 - . | . eb5 d5 c5 a4 - - . | bb4 c5 d5 f5 - - e5 . | . d5 c5 bb4 g4 - - . |
      c5 a4 . c5 e5 g5 - . | . f5 e5 d5 c5 - . . | d5 f5 . a5 c6 - - . | . bb5 a5 g5 e5 - - . | e5 g5 . e5 c5 - - . | . c5 d5 eb5 f#5 - . . | f5 - . d5 bb4 a4 g4 . | . a4 c5 f4 - - - .`,
  }),
  haus: song({
    style: "swing", step: 0.2, beats: 8, swing: 0.6, lead: "rhodes",
    chords: "Am7 Fmaj7 Cmaj7 G7 Am7 Fmaj7 Dm7 E7 Am7 Fmaj7 Cmaj7 G7 Am7 Fmaj7 Dm7:E7 Am7 Fmaj7 G7 Em7 Am7 Fmaj7 G7 Am7 E7",
    tune: `. a5 . c6 . e5 g5 . | a5 - . . c6 . a5 . | . g5 . c6 . g5 e5 . | d5 - . . b4 . d5 . | . a5 . c6 . e6 d6 c6 | a5 - . f5 - . . . | . f5 . a5 . c6 a5 . | b5 - . g#5 - . e5 . |
      e6 . c6 . a5 . g5 a5 | . . c6 . a5 . f5 . | e6 . c6 . g5 . e5 g5 | . . d6 . b5 . g5 . | a5 a5 . c6 . a5 . g5 | f5 . a5 . c6 - - . | d5 . f5 . g#5 . b5 . | a5 - - . . . . . |
      c6 - - a5 - - f5 . | b5 - - g5 - - d5 . | g5 - - b5 - - e6 . | c6 - - . a5 . . . | c6 - - a5 - . c6 . | d6 - - b5 - . d6 . | e6 . e6 . c6 . a5 . | b5 - . g#5 - . . .`,
  }),
  keller: song({
    style: "sneak", step: 0.21, beats: 8, swing: 0.6, lead: "marimba",
    chords: "Am Am Dm7 E7 Am Am Bm7b5 E7 Fmaj7 G Am7 Am7 Dm7 Am Bm7b5 E7",
    tune: `a4 . . c5 . e5 . . | f5 e5 . c5 . a4 . . | d5 . . f5 . a5 . . | g#5 - . e5 . d5 b4 . | a4 . . c5 . e5 . a5 | . g#5 . a5 . e5 . c5 | d5 . . f5 . b5 . a5 | g#5 - - . . . . . |
      c6 - . a5 . f5 . . | b5 - . g5 . d5 . . | a5 . e5 . c5 . e5 . | g5 - . e5 - . . . | f5 . . a5 . d6 . . | e5 . . a5 . c6 . . | d6 . b5 . a5 . f5 . | e5 . g#5 . b5 - - .`,
  }),
  fahrt: song({
    style: "dance", step: 0.225, beats: 8, swing: 0.5, lead: "guitar",
    chords: "F C Dm7 Bb F C Bb C F C Dm7 Bb F C Bb:C F Dm Bb F C Dm Bb Gm7 C7",
    tune: `a5 . a5 c6 . a5 . f5 | g5 . . e5 . g5 . . | f5 . f5 a5 . f5 . d5 | d5 - . f5 - . . . | a5 . a5 c6 . f6 . c6 | e6 - . c6 . g5 . . | d6 . d6 bb5 . f5 . d5 | e5 - g5 - c6 - . . |
      c6 . a5 . f5 . a5 c6 | . g5 . c6 . e6 . . | d6 . a5 . f5 . a5 d6 | . f5 . bb5 . d6 . . | c6 . c6 a5 . c6 . f6 | e6 . . c6 . g5 . . | d6 . bb5 . g5 . e5 . | f5 - - . . . . . |
      d6 - - a5 - - f5 . | d6 - - bb5 - - f5 . | c6 - - a5 - - f5 . | g5 - - c6 - - . . | d6 . d6 . f6 . d6 . | d6 . bb5 . f5 . . . | bb5 . d6 . f6 . d6 . | e6 - c6 . bb5 . g5 .`,
  }),
  // Küchenwunder und Vollautomat
  boss: song({
    style: "gallop", step: 0.175, beats: 8, swing: 0.5, lead: "egit",
    chords: "Am Am F E Am C Dm E F G Am Am Dm F E E7",
    tune: `a4 . . c5 . . e5 . | d#5 . e5 . c5 . a4 . | f5 . . c5 . . a4 . | g#4 . b4 . e5 . d5 b4 | a4 . . c5 . . e5 . | g5 . e5 . c5 . e5 . | f5 . e5 . d5 . a4 . | g#4 . b4 . e5 - - . |
      a5 - . f5 - . c5 . | b5 - . g5 - . d5 . | c6 . b5 . a5 . e5 . | c6 . b5 . a5 - - . | a5 . f5 . d5 . f5 . | a5 . f5 . c5 . f5 . | g#5 . e5 . b4 . e5 . | g#5 . b5 . e6 - - .`,
  }),
  helfi: song({
    style: "machine", step: 0.185, beats: 8, swing: 0.5, lead: "egit",
    chords: "Cm Ab Fm G Cm Ab Dm7b5 G Ab Gm Fm G Ab Bb Cm G",
    tune: `eb5 . g5 . c6 . g5 . | ab5 . eb5 . c5 . eb5 . | f5 . ab5 . c6 . ab5 f5 | g5 . d5 . b4 . d5 . | eb5 . g5 . c6 . eb6 . | c6 bb5 ab5 . eb5 . ab5 . | f5 . ab5 . g5 f5 d5 . | g5 . g5 . g5 g5 g5 . |
      ab5 - - - c6 - ab5 . | bb5 - - - g5 - d5 . | ab5 - - - f5 - c5 . | b5 - - - g5 - d5 . | ab5 . c6 . eb6 . c6 . | bb5 . d6 . f6 . d6 . | eb6 . c6 . g5 . eb5 . | d5 . b4 . g4 . . .`,
  }),
  rabatto: song({
    style: "show", step: 0.2, beats: 8, swing: 0.55, lead: "marimba",
    chords: "F D7 Gm7 C7 F D7 Gm7 C7 Bb Bdim F D7 Gm7 C7 F C7",
    tune: `c6 . a5 c6 . a5 . f5 | d6 . a5 c6 . a5 . f#5 | d6 . bb5 d6 . bb5 . g5 | e6 - . c6 - . bb5 . | c6 . a5 c6 . f6 . c6 | d6 . c6 a5 . f#5 . d5 | g5 . bb5 d6 . f6 . d6 | c6 - . g5 - . . . |
      d6 - . bb5 - . f5 . | d6 - . b5 - . f5 . | c6 - . a5 - . f5 . | c6 - . a5 - . f#5 . | bb5 . d6 . f6 . d6 . | e6 . c6 . bb5 . g5 . | f5 . a5 c6 . f6 . . | e5 . g5 bb5 . c6 . .`,
  }),
  // Welle geschafft: kurzer Tusch, danach beginnt die Tischmusik
  tusch: song({ style: "none", step: 0.17, beats: 8, swing: 0.5, lead: "guitar", once: true, chords: "G7:C", tune: "g5 . g5 g5 c6 - - -" }),
  sieg: song({
    style: "none", step: 0.19, beats: 8, swing: 0.5, lead: "guitar", once: true, chords: "C F G C C",
    tune: "e5 . g5 . c6 - g5 . | a5 . c6 . f6 - c6 . | d6 . b5 . g5 . b5 d6 | c6 . c6 c6 e6 - - - | c6 - - - . . . .",
  }),
  ende: song({
    style: "none", step: 0.27, beats: 8, swing: 0.5, lead: "rhodes", once: true, sad: true, chords: "Am7 Fm6 Cmaj7 Cmaj7",
    tune: "e5 - - c5 - - a4 - | ab4 - - c5 - - f4 - | e4 - - - g4 - - - | c4 - - - - - - -",
  }),
};

/** Jeder Raum klingt anders: Stück, Soloinstrument und Tonart */
export const ROOM_MUSIC: Record<RoomId, { song: SongId; lead: MelodicId; key: number }> = {
  wohnzimmer: { song: "haus", lead: "rhodes", key: 0 }, kueche: { song: "haus", lead: "marimba", key: 2 }, garten: { song: "haus", lead: "guitar", key: -3 }, keller: { song: "keller", lead: "marimba", key: 0 },
  reisebus: { song: "fahrt", lead: "guitar", key: 0 }, raststaette: { song: "fahrt", lead: "rhodes", key: -2 }, kurpark: { song: "fahrt", lead: "marimba", key: -3 }, verkaufssaal: { song: "fahrt", lead: "egit", key: 1 },
  lankeller: { song: "keller", lead: "synth", key: 2 }, bolzplatz: { song: "fahrt", lead: "marimba", key: 2 }, schreinerei: { song: "haus", lead: "egit", key: -2 },
};

// ── Begleitung ──

/** Ausgleich zwischen den Instrumenten, damit Bass und Verstärker nicht drücken */
const TRIM: Partial<Record<InstrumentId, number>> = { bass: 0.8, egit: 0.75, synth: 0.6, snare: 1.25, brush: 1.3, hat: 1.2 };

/** Feste „Zufallszahl“ 0–1: gleiche Stelle, gleiche Musik */
const chance = (a: number, b: number): number => ((Math.imul(a * 73 + b * 151 + 7, 2654435761) >>> 8) & 0xffff) / 0x10000;
/** Ton einer Tonklasse, der `near` am nächsten liegt */
const close = (tone: number, near: number): number => near + ((((tone - near) % 12) + 18) % 12) - 6;

/** Alle Töne eines Takts. `bar` zählt durch, auch über das Ende des Stücks hinaus */
export function barNotes(s: Song, bar: number, scene: Pick<Scene, "level" | "odd" | "key" | "lead" | "part">): Note[] {
  const out: Note[] = [];
  const { level, odd, key } = scene, { style } = s;
  const i = bar % s.tune.length, lead = scene.lead ?? s.lead;
  // Niemand spielt auf die Millisekunde genau und immer gleich laut, nur ALLYs Maschinen
  const human = style === "machine" ? 0 : 1;
  const add = (inst: InstrumentId, note: number, at: number, len: number, vol: number, cents?: number) => {
    const r = chance(bar * 8 + at * 2, note);
    out.push({ inst, note: note + key, at: at + human * r * 0.05, len, vol: vol * (TRIM[inst] ?? 1) * (1 - human * 0.18 * r), ...(cents ? { cents } : null) });
  };
  const hit = (inst: InstrumentId, at: number, vol: number, note = 60) => out.push({ inst, note, at, len: 8, vol: vol * (TRIM[inst] ?? 1) * (1 - human * 0.2 * chance(bar, at * 4)) });
  const chord = (at: number) => chordAt(s, i, at);
  /** Akkord, von unten nach oben ganz leicht versetzt wie angeschlagen */
  const comp = (inst: MelodicId, at: number, len: number, vol: number, near = 62) => {
    [...chord(at)].map((t) => close(t, near)).sort((a, b) => a - b).forEach((n, k) => add(inst, n, at + (inst === "guitar" ? 0.07 : 0.02) * k, len, vol));
  };
  const last = i % 8 === 7;

  // ── Melodie ──
  const line = s.tune[i];
  line.forEach((n, at) => {
    if (typeof n !== "number") return;
    let len = 1;
    while (line[at + len] === "-") len++;
    // Je weiter die Fahrt, desto schiefer spielt die Kapelle
    const cents = style === "dance" ? (chance(bar, at) - 0.5) * 70 * odd : 0;
    const vol = (at % 4 === 0 ? 0.62 : 0.54) * (style === "sneak" ? 1.12 : style === "cafe" ? 0.9 : style === "dance" || style === "none" ? 0.92 : 1);
    // Töne klingen in den nächsten hinein, das wirkt gespielt statt getippt
    add(lead, n, at, lead === "egit" ? len : len + 1.2, vol, cents);
    if (style !== "none" && style !== "cafe" && level > 2 && (at % 2 === 0 || len > 1)) {
      // Zweite Stimme: nächster Akkordton darunter
      const under = Math.max(...chord(at).map((t) => { const x = close(t, n - 5); return x < n - 2 ? x : x - 12; }));
      add(lead === "guitar" ? "rhodes" : "guitar", under, at, len + 0.8, vol * 0.42, cents);
    }
  });

  const [root, third] = chord(0);
  const next = chordAt(s, i + 1, 0)[0];
  const low = (tone: number) => close(tone, 38);
  switch (style) {
    case "cafe": {
      // Klaviertrio: Der Bass läuft in Vierteln auf den nächsten Akkord zu, die linke Hand tupft dazwischen, Besen auf der Trommel
      const start = low(root), goal = low(next);
      const steps = i % 2 ? [start, close(third, start), close(chord(4)[2], start), goal + (goal > start ? -1 : 1)] : [start, close(third, start + 4), close(chord(4)[2], start + 7), goal + (chance(bar, 5) < 0.5 ? 1 : -1)];
      steps.forEach((n, k) => add("bass", n, k * 2, 1.8, k % 2 ? 0.46 : 0.52));
      comp("piano", i % 2 ? 3 : 0, i % 2 ? 0.8 : 1.3, 0.13, 60);
      comp("piano", i % 2 ? 7 : 5, 0.8, 0.1, 60);
      if (level > 1) {
        for (const at of [0, 2, 3, 4, 6, 7]) hit("brush", at, at % 4 === 2 ? 0.2 : 0.1);
        for (const at of [2, 6]) hit("hat", at, 0.09);
      }
      // Kommt Besuch, spielt die Gitarre mit
      if (level > 2 && i % 2) comp("guitar", 4, 2.4, 0.07, 66);
      break;
    }

    case "swing": case "sneak": {
      const sneak = style === "sneak";
      // Bass mit Lücken: Grundton, Oktave, Auftakt zum nächsten Akkord
      add("bass", low(root), 0, 1.6, 0.7);
      add("bass", low(root) + (sneak ? 0 : 12), 3, 0.7, 0.46);
      add("bass", low(chord(4)[s.chords[i].includes(":") ? 0 : 2]), 4, 1.3, 0.58);
      add("bass", low(next) + (chance(bar, 3) < 0.5 ? 1 : -1), 7, 0.8, 0.5);
      const pad: MelodicId = lead === "rhodes" ? "guitar" : "rhodes";
      if (sneak) { for (const at of [2, 5]) comp(pad, at, 0.7, 0.13, 60); add("marimba", close(third, 55), 6, 0.8, 0.2); }
      else for (const at of i % 2 ? [1, 4.5] : [1, 3, 6]) comp(pad, at, 0.8, 0.15, 62);
      if (level > 1) {
        for (let at = 0; at < 8; at++) hit("hat", at, at % 2 ? 0.1 : 0.16);
        hit("kick", 0, 0.46); hit("kick", i % 2 ? 5 : 3, 0.3);
        for (const at of [2, 6]) { hit("snare", at, level > 2 ? 0.28 : 0.13); hit("brush", at, 0.14); }
      }
      if (level > 2) { hit("clap", 6, 0.14); hit("kick", 4, 0.3); if (i % 2) hit("snare", 7, 0.1); }
      if (level > 3) for (let at = 0; at < 8; at += 2) comp("piano", at + 1, 0.6, 0.12, 69);
      // ALLY mischt sich ein, von Welle zu Welle mehr
      if (odd > 0.15 && i % 4 === 3) for (let k = 0; k < 4; k++) add("synth", close(chord(4 + k)[k % 3], 79), 4 + k, 0.4, 0.1 + odd * 0.14);
      if (odd > 0.6 && chance(bar, 9) < odd * 0.5) for (const at of [6, 6.5, 7, 7.5]) hit("crackle", at, 0.18);
      if (last && level > 1) for (const at of [5, 6, 6.67, 7.33]) hit("tom", at, 0.3, at < 6 ? 65 : 60);
      break;
    }

    case "dance": {
      // Durchgehende Bassdrum, Bass auf den Zwischenzeiten, Gitarre schlägt dagegen
      for (let at = 0; at < 8; at += 2) {
        add("bass", low(chord(at)[0]), at, 0.8, 0.5);
        add("bass", low(chord(at)[0]) + 12, at + 1, 0.7, 0.42);
        if (level > 1) { hit("kick", at, 0.4); hit("hat", at + 1, 0.22); }
        if (level > 2) hit("hat", at + 0.5, 0.09);
      }
      for (const at of [1, 3, 5, 7]) comp(lead === "guitar" ? "rhodes" : "guitar", at, 0.45, 0.13, 64);
      if (level > 1) for (const at of [2, 6]) { hit("clap", at, 0.24); hit("snare", at, 0.12); }
      if (level > 2) for (let k = 0; k < 4; k++) add("marimba", close(chord(k * 2)[k % 3], 77), k * 2 + (k % 2 ? 0.5 : 1.5), 0.8, 0.15);
      if (level > 3) comp("strings", 0, 7.6, 0.1, 67);
      if (last && level > 1) { for (const at of [4, 5, 6, 6.5, 7, 7.5]) hit("snare", at, 0.12 + (at - 4) * 0.05); hit("crash", 7, 0.12); }
      break;
    }

    case "gallop":
      for (let at = 0; at < 8; at += 2) {
        const n = low(chord(at)[0]);
        add("bass", n, at, 0.9, 0.66);
        add("bass", n, at + 1, 0.5, 0.44); add("bass", n, at + 1.5, 0.5, 0.44);
      }
      // Verstärkte Quinten
      for (const at of i % 2 ? [0, 3, 6] : [0, 3]) for (const t of [low(root) + 12, low(root) + 19]) add("egit", t, at, at ? 1.6 : 2.6, 0.24);
      for (const at of [0, 3, 4]) hit("kick", at, 0.55);
      for (const at of [2, 6]) hit("snare", at, 0.42);
      for (let at = 0; at < 8; at++) hit("hat", at, at % 2 ? 0.1 : 0.16);
      if (level > 2) { comp("strings", 0, 7.6, 0.1, 60); hit("tom", 7, 0.32, 60); hit("tom", 7.5, 0.32, 56); }
      if (level > 3) for (let at = 0.5; at < 8; at++) hit("hat", at, 0.1);
      break;

    case "machine": {
      // Gleichmäßig wie ein Uhrwerk; in der letzten Phase stolpert es
      const crash = scene.part > 2;
      for (let at = 0; at < 8; at++) { add("bass", low(root) + (at % 2 ? 12 : 0), at, 0.6, 0.56); if (at % 2 === 0) add("synth", low(root) + 12, at, 0.5, 0.3); }
      for (let at = 0; at < 8; at++) add("marimba", close(chord(at)[at % 3], 72), at + 0.5, 0.5, 0.12 + level * 0.02);
      for (const at of [0, 2, 4, 6]) hit("kick", at, 0.52);
      for (const at of [2, 6]) { hit("clap", at, 0.36); hit("snare", at, 0.16); }
      for (let at = 1; at < 8; at += 2) hit("hat", at, 0.2);
      comp("strings", 0, 7.8, 0.09 + 0.02 * level, 60);
      if (level > 2) { hit("block", 3, 0.2); hit("block", 5.5, 0.2); for (const at of [0, 3, 6]) for (const t of [low(root) + 12, low(root) + 19]) add("egit", t, at, 1.4, 0.2); }
      if (crash) {
        for (let at = 4 + (i % 2) * 2; at < 8; at += 0.5) hit("crackle", at, 0.24);
        for (const at of [1.5, 3, 4.5]) hit("snare", at, 0.24);
        // Zum Schluss hält Oma mit dem Klavier dagegen
        line.forEach((n, at) => { if (typeof n === "number") { add("piano", n, at, 1.8, 0.42); add("piano", n - 12, at, 1.8, 0.24); } });
      }
      break;
    }

    case "show": {
      const sale = scene.part > 2;
      // Funk: Bass springt, E-Piano hackt dazwischen
      for (const [at, up] of [[0, 0], [1.5, 12], [3, 0], [4, 0], [5.5, 12], [7, 0]]) add("bass", low(chord(at)[0]) + up, at, 0.7, up ? 0.44 : 0.62);
      for (const at of [1, 2.5, 5, 6.5]) comp("rhodes", at, 0.45, 0.15, 64);
      for (const at of [0, 3, 4]) hit("kick", at, 0.48);
      for (const at of [2, 6]) { hit("snare", at, 0.32); hit("clap", at, 0.14); }
      for (let at = 0; at < 8; at++) hit("hat", at, at % 2 ? 0.18 : 0.12);
      // Glücksrad-Klingeln
      if (scene.part > 1 || i % 4 === 3) for (let k = 0; k < 8; k += scene.part > 1 ? 1 : 2) add("musicbox", close(chord(k)[k % 3], 84), k, 0.8, 0.14);
      if (level > 2) for (const at of i % 2 ? [3, 6] : [3]) comp("guitar", at, 0.8, 0.13, 67);
      if (sale) { for (let at = 0.5; at < 8; at++) hit("block", at, 0.16); for (const at of [1, 3, 5, 7]) hit("clap", at, 0.18); }
      if (last) for (const at of [4, 5, 6, 6.5, 7, 7.5]) hit("tom", at, 0.34, 64 - at);
      break;
    }

    case "none":
      // Tusch, Sieg und Niederlage: Akkorde unter jedem langen Ton
      for (const at of s.chords[i].includes(":") ? [0, 4] : [0]) {
        add("bass", low(chord(at)[0]), at, 4, 0.6);
        comp("rhodes", at, at ? 4 : 7, 0.16, 60);
        if (!s.sad) { comp("guitar", at, 3, 0.13, 65); hit("kick", at, 0.4); }
      }
      if (!s.sad) for (const at of [2, 6]) hit("clap", at, 0.2);
      if (!s.sad && bar === s.tune.length - (s.tune.length > 1 ? 2 : 1)) hit("crash", 4, 0.22);
  }
  if (bar === 0 && (style === "gallop" || style === "machine" || style === "show")) hit("crash", 0, 0.28);
  return out.map((n) => (n.at < s.beats ? n : { ...n, at: s.beats - 0.01 }));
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
  if (g.victory > 0) return { ...base, song: "sieg", close: false };
  if (g.phase !== "wave") return { ...base, level: g.phase === "levelup" ? 1 : g.visit ? 3 : 2 };
  const low = g.hp < g.stats.maxHp * 0.3, end = g.waveTicks <= FINALE, share = 1 - g.waveTicks / g.waveLength;
  const def = g.waveDef(g.wave), boss = g.bossEnemy, kind = boss?.kind ?? def.boss;
  if (kind && ENEMIES[kind].boss) {
    const final = kind === "helfi" || kind === "boss" || kind === "server" ? "helfi" : kind === "rabatto" || kind === "sellout" ? "rabatto" : null;
    if (final) {
      const part = kind === "boss" || kind === "sellout" || (kind === "server" && boss?.mode === 2) ? 3 : boss?.mode === 1 ? 2 : 1;
      return { ...base, song: final, part, level: end ? 4 : part + 1, low };
    }
    return { ...base, song: "boss", level: end || (boss && boss.hp < boss.maxHp / 2) ? 4 : share > 0.2 ? 3 : 2, low };
  }
  // Spätere Wellen steigen schon voller ein
  const from = g.wave > 5 ? 2 : 1;
  return { ...base, ...ROOM_MUSIC[def.room], level: end ? 4 : Math.min(3, from + Math.floor(share * 3)), odd: Math.min(1, (g.wave - 1) / 8), low };
}
