// ============================================
// OMAgeddon — Instrumente der Musik (berechnet, keine Audiodateien)
// ============================================
// Jedes Instrument wird einmal in ein paar Tonhöhen vorberechnet und danach nur noch abgespielt. Das klingt voller als
// einzelne Oszillatoren und kostet während des Spiels fast nichts. Ohne Browser nutzbar, damit Tests nachmessen können.

export const RATE = 32000;

export type MelodicId = "bass" | "guitar" | "egit" | "rhodes" | "piano" | "marimba" | "musicbox" | "synth" | "strings";
export type DrumId = "kick" | "brush" | "snare" | "hat" | "crash" | "tom" | "block" | "clap" | "heart" | "crackle";
export type InstrumentId = MelodicId | DrumId;

const freq = (note: number) => 440 * 2 ** ((note - 69) / 12);

/** Rauschen mit festem Startwert: jedes Gerät bekommt dieselben Klänge */
function noise(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return s / 2147483648;
  };
}

/** Teiltöne, die ausklingen: [Vielfaches des Grundtons, Stärke, Ausklang in Sekunden] */
function struck(note: number, seconds: number, partials: [number, number, number][], thump = 0): Float32Array {
  const out = new Float32Array(Math.round(seconds * RATE)), f = freq(note);
  for (const [ratio, amp, decay] of partials) {
    const w = (2 * Math.PI * f * ratio) / RATE;
    if (w > 2.8) continue;
    // Gedämpfte Schwingung als Rückkopplung, viel schneller als Math.sin je Wert
    const r = Math.exp(-1 / (decay * RATE)), a = 2 * r * Math.cos(w), b = r * r;
    let y1 = 0, y2 = -Math.sin(w) / r;
    for (let i = 0; i < out.length; i++) {
      const y = a * y1 - b * y2;
      y2 = y1;
      y1 = y;
      out[i] += y * amp;
    }
  }
  if (thump) {
    const n = noise(note);
    let low = 0;
    for (let i = 0; i < RATE * 0.03; i++) out[i] += (low += (n() - low) * 0.25) * thump * (1 - i / (RATE * 0.03));
  }
  return out;
}

/** Gezupfte Saite: Ein kurzes Rauschen läuft im Kreis und wird bei jeder Runde dumpfer, wie auf einer echten Saite */
function plucked(note: number, seconds: number, o: { decay: number; soft: number; dull: number }): Float32Array {
  const f = freq(note), out = new Float32Array(Math.round(seconds * RATE)), n = noise(note * 31);
  // Kurze Saiten laufen öfter im Kreis: je Runde weniger dämpfen, sonst verstummen hohe Töne sofort
  const dull = o.dull * Math.min(1, (330 / f) ** 1.6);
  const len = RATE / f - dull, size = Math.ceil(len) + 2, line = new Float32Array(size);
  // Anzupfen: Die Saite wird nahe am Steg zur Spitze gezogen, der Finger rauscht dabei etwas
  const whole = Math.floor(len - 0.1), part = len - whole, bend = (1 - part) / (1 + part);
  let low = 0, sum = 0;
  for (let i = 0; i < size; i++) {
    const p = (i / len) % 1;
    low += (n() - low) * Math.min(0.9, o.soft + f / 2500);
    line[i] = (p < 0.16 ? p / 0.16 : (1 - p) / 0.84) + low * 0.55;
    if (i >= size - whole) sum += line[i];
  }
  for (let i = 0; i < size; i++) line[i] -= sum / whole;
  const loss = Math.exp(-1 / (f * o.decay));
  let w = 0, before = 0, rest = 0, last = 0, x = 0;
  for (let i = 0; i < out.length; i++) {
    // Bruchteile eines Schritts verlustfrei verzögern, sonst wäre der Ton verstimmt
    const a = line[(w - whole + size) % size];
    x = bend * (a - x) + last;
    last = a;
    const y = loss * (x * (1 - dull) + before * dull);
    before = x;
    line[w] = y;
    w = (w + 1) % size;
    // Ruhelage abziehen, sonst zieht sie den Verstärker schief
    rest += (y - rest) * 0.004;
    out[i] = y - rest;
  }
  return out;
}

/** Holzkorpus: hebt die Tiefen um zwei Eigentöne an */
function body(x: Float32Array): Float32Array {
  const out = Float32Array.from(x);
  for (const [f, gain] of [[112, 0.9], [215, 0.7]]) {
    const r = Math.exp(-(Math.PI * 45) / RATE), a = 2 * r * Math.cos((2 * Math.PI * f) / RATE);
    let y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const y = (x[i] - (x[i - 2] ?? 0)) * (1 - r * r) * 0.5 * gain + a * y1 - r * r * y2; y2 = y1; y1 = y; out[i] += y; }
  }
  return out;
}

/** E-Piano: ein Hammer schlägt eine Metallzunge an, laut angeschlagen glockig, danach rund */
function epiano(note: number, seconds: number): Float32Array {
  const w = (2 * Math.PI * freq(note)) / RATE, out = new Float32Array(Math.round(seconds * RATE)), life = 1.5 * 2 ** ((60 - note) / 26);
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE, bark = 1.15 * Math.exp(-t * 3.2) + 0.18;
    const tone = Math.sin(w * i + bark * Math.sin(w * i)) + 0.35 * Math.sin(w * 1.0012 * i);
    const tine = w * 7 < 2.6 ? 0.11 * Math.sin(w * 7 * i) * Math.exp(-t * 16) : 0;
    out[i] = (tone * Math.exp(-t / life) + tine) * Math.min(1, t / 0.003) * (1 + 0.07 * Math.sin(2 * Math.PI * 4.6 * t));
  }
  return out;
}

interface Blown {
  /** Stärke der Teiltöne, leise und laut angespielt */
  dull: number[]; bright: number[];
  attack: number;
  /** Sekunden bis zum hellen Klang */
  bloom: number;
  vibrato?: number;
  /** Verstimmte Stimmen in Cent */
  voices?: number[];
}

/** Gehaltene Töne (Zungen, Bläser, Streicher): eine Schwingung als Tabelle, die langsam heller wird */
function held(note: number, seconds: number, o: Blown): Float32Array {
  const SIZE = 1024, f = freq(note);
  const table = (amps: number[]) => {
    const t = new Float32Array(SIZE + 1);
    amps.forEach((amp, k) => {
      if (!amp || f * (k + 1) > RATE * 0.42) return;
      for (let i = 0; i <= SIZE; i++) t[i] += amp * Math.sin((2 * Math.PI * (k + 1) * i) / SIZE);
    });
    return t;
  };
  const dull = table(o.dull), bright = table(o.bright), out = new Float32Array(Math.round(seconds * RATE));
  (o.voices ?? [0]).forEach((cents, v) => {
    const inc = (f * 2 ** (cents / 1200) * SIZE) / RATE;
    let p = (v * 337) % SIZE, wobble = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE;
      if (o.vibrato && i % 32 === 0) wobble = o.vibrato * Math.min(1, Math.max(0, (t - 0.18) / 0.3)) * Math.sin(2 * Math.PI * 5.4 * t);
      p += inc * (1 + wobble);
      if (p >= SIZE) p -= SIZE;
      const k = p | 0, x = p - k, mix = Math.min(1, t / o.bloom);
      out[i] += ((dull[k] + (dull[k + 1] - dull[k]) * x) * (1 - mix) + (bright[k] + (bright[k + 1] - bright[k]) * x) * mix) * Math.min(1, t / o.attack);
    }
  });
  return out;
}

const falling = (n: number, power: number, odd = 1): number[] => Array.from({ length: n }, (_, k) => (k % 2 ? odd : 1) / (k + 1) ** power);

function drum(id: DrumId): Float32Array {
  const make = (seconds: number, at: (t: number, i: number) => number) => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => at(i / RATE, i));
  const n = noise(77);
  let low = 0, band = 0;
  /** Hohe Anteile des Rauschens */
  const hiss = (cut: number) => { const x = n(); low += (x - low) * cut; return x - low; };
  /** Fallender Ton */
  const drop = (t: number, from: number, to: number, speed: number) => Math.sin(2 * Math.PI * (to * t + ((from - to) / speed) * (1 - Math.exp(-speed * t))));
  switch (id) {
    case "kick": return make(0.32, (t) => drop(t, 170, 48, 32) * Math.exp(-t * 13) + (t < 0.004 ? n() * 0.3 : 0));
    // Mit Obertönen, sonst bliebe er auf Handylautsprechern stumm
    case "heart": return make(0.4, (t) => Math.tanh(2.4 * drop(t, 125, 62, 20) + 0.5 * drop(t, 250, 130, 20)) * Math.exp(-t * 13));
    case "tom": return make(0.4, (t) => drop(t, 190, 92, 14) * Math.exp(-t * 10) + hiss(0.5) * 0.12 * Math.exp(-t * 50));
    case "brush": return make(0.26, (t) => hiss(0.32) * Math.min(1, t / 0.02) * Math.exp(-t * 15));
    case "snare": return make(0.24, (t) => hiss(0.25) * Math.exp(-t * 19) + drop(t, 240, 180, 30) * 0.5 * Math.exp(-t * 26));
    case "hat": return make(0.09, (t) => hiss(0.75) * Math.exp(-t * 55));
    case "crash": return make(1.5, (t) => (hiss(0.6) + 0.25 * Math.sin(2 * Math.PI * 3170 * t) * Math.sin(2 * Math.PI * 4730 * t)) * Math.exp(-t * 3.4));
    case "block": return make(0.12, (t) => (Math.sin(2 * Math.PI * 880 * t) + 0.5 * Math.sin(2 * Math.PI * 1420 * t)) * Math.exp(-t * 48));
    case "clap": return make(0.22, (t) => { band += (hiss(0.2) - band) * 0.55; return band * (Math.exp(-t * 22) + (t < 0.03 && (t * 100) % 1 < 0.5 ? 0.9 : 0)); });
    case "crackle": return make(0.14, (t, i) => { if (i % 9 === 0) band = n(); return band * Math.exp(-t * 20) * (Math.sin(2 * Math.PI * 47 * t) > 0 ? 1 : 0.15); });
  }
}

function melodic(id: MelodicId, note: number): Float32Array {
  // Tiefe Saiten klingen länger nach
  const long = 2 ** ((60 - note) / 30);
  switch (id) {
    case "bass": return plucked(note, 1.5, { decay: 0.75, soft: 0.16, dull: 0.5 });
    case "guitar": return body(plucked(note, 2, { decay: 0.95 * long ** 0.5, soft: 0.34, dull: 0.42 }));
    // Verstärker übersteuert, die Box schluckt die schrillen Höhen
    case "egit": {
      const x = plucked(note, 1.8, { decay: 1.7, soft: 0.5, dull: 0.3 });
      let a = 0, b = 0;
      for (let i = 0; i < x.length; i++) { a += (Math.tanh(x[i] * 9) - a) * 0.4; b += (a - b) * 0.4; x[i] = b * Math.exp((-i / RATE) * 1.1); }
      return x;
    }
    case "rhodes": return epiano(note, 2.2);
    case "marimba": return struck(note, 1, [[1, 1, 0.3 * long], [3.93, 0.28, 0.07], [9.4, 0.1, 0.025]], 0.5);
    case "piano": return struck(note, 1.9, Array.from({ length: 11 }, (_, k): [number, number, number] => {
      const h = k + 1;
      // Mit Filz gedämpft
      return [h * Math.sqrt(1 + 0.0005 * h * h) * (k % 2 ? 1.0007 : 1), 1 / h ** 1.75, (0.75 * long) / h ** 0.75];
    }).concat([[1.0008, 0.22, 1.1 * long]]), 0.6);
    case "musicbox": return struck(note, 1.6, [[1, 1, 0.55], [2.005, 0.18, 0.3], [5.4, 0.3, 0.09], [8.9, 0.12, 0.04]], 0.05);
    case "strings": return held(note, 3, { dull: falling(12, 1.4), bright: falling(18, 1.1), attack: 0.14, bloom: 0.8, vibrato: 0.003, voices: [-9, -3, 4, 10] });
    // ALLY: hohl und kantig, ohne jede Wärme
    case "synth": {
      const out = held(note, 0.9, { dull: falling(17, 0.9, 0), bright: falling(17, 1.2, 0), attack: 0.003, bloom: 0.12, voices: [0, 5] });
      for (let i = 0; i < out.length; i++) out[i] = (Math.round(out[i] * 14) / 14) * (0.35 + 0.65 * Math.exp((-i / RATE) * 7));
      return out;
    }
  }
}

/** Vorberechnete Tonhöhen; dazwischen wird schneller oder langsamer abgespielt */
const ROOTS: Record<MelodicId, number[]> = {
  bass: [29, 35, 41, 47, 53], guitar: [48, 54, 60, 66, 72, 78, 84, 90], egit: [42, 48, 54, 60, 66, 72, 78, 84], rhodes: [48, 54, 60, 66, 72, 78, 84, 90], piano: [48, 54, 60, 66, 72, 78, 84, 90], marimba: [54, 60, 66, 72, 78, 84, 90],
  
strings: [48, 54, 60, 66, 72, 78, 84], musicbox: [66, 72, 78, 84, 90, 96], synth: [36, 42, 48, 54, 60, 66, 72, 78, 84, 90],
};
const DRUMS: DrumId[] = ["kick", "brush", "snare", "hat", "crash", "tom", "block", "clap", "heart", "crackle"];

/** Gleiche Lautheit für alle, damit die Lautstärken in den Stücken vergleichbar sind */
function level(x: Float32Array): Float32Array {
  const n = Math.min(x.length, Math.round(RATE * 0.35));
  let sum = 0, peak = 0;
  for (let i = 0; i < n; i++) sum += x[i] * x[i];
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  const k = Math.min(0.2 / Math.sqrt(sum / n), 0.98 / peak), fade = Math.min(x.length, Math.round(RATE * 0.03));
  for (let i = 0; i < x.length; i++) x[i] *= k;
  for (let i = 0; i < fade; i++) x[x.length - 1 - i] *= i / fade;
  return x;
}

export interface Sample { id: InstrumentId; root: number; data: Float32Array }
/** Alle Klänge als einzelne Rechenschritte, damit der Browser dazwischen zeichnen kann */
export const SAMPLES: { id: InstrumentId; root: number }[] = [
  ...DRUMS.map((id) => ({ id, root: 60 })),
  ...(Object.keys(ROOTS) as MelodicId[]).flatMap((id) => ROOTS[id].map((root) => ({ id, root }))),
];
export const isDrum = (id: InstrumentId): id is DrumId => DRUMS.includes(id as DrumId);
export const render = ({ id, root }: { id: InstrumentId; root: number }): Sample => ({ id, root, data: level(isDrum(id) ? drum(id) : melodic(id, root)) });
/** Nächstgelegene vorberechnete Tonhöhe */
export function rootFor(id: InstrumentId, note: number): number {
  if (isDrum(id)) return 60;
  return ROOTS[id].reduce((a, b) => (Math.abs(b - note) < Math.abs(a - note) ? b : a));
}
