// ============================================
// Soundtrack der Community — Instrumente (berechnet, keine Audiodateien)
// ============================================
// Reine Rechnung ohne Browser: OMA Blocks berechnet damit seine Klänge beim Spielstart, scripts/soundtrack rendert damit
// die Stücke zum Herunterladen. Weil alles selbst berechnet ist, gibt es keine Rechtefragen in Streams und Videos.
// Bewusst keine gehaltenen Wellenklänge als Hauptstimme: gezupft, angeschlagen oder getrommelt.

export type MelodicId = "bass" | "sub" | "guitar" | "egit" | "epiano" | "piano" | "marimba" | "bell" | "pluck" | "pad" | "strings";
export type DrumId = "kick" | "softkick" | "snare" | "rim" | "clap" | "hat" | "openhat" | "shaker" | "tamb" | "crash" | "tom" | "boom" | "riser";
export type InstrumentId = MelodicId | DrumId;

export const DRUM_IDS: readonly DrumId[] = ["kick", "softkick", "snare", "rim", "clap", "hat", "openhat", "shaker", "tamb", "crash", "tom", "boom", "riser"];
export const isDrumId = (id: InstrumentId): id is DrumId => (DRUM_IDS as readonly string[]).includes(id);

export const midiHz = (note: number) => 440 * 2 ** ((note - 69) / 12);
const TAU = Math.PI * 2;

/** Rauschen mit festem Startwert: überall dieselben Klänge */
function noise(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return s / 2147483648;
  };
}

/** Teiltöne, die ausklingen: [Frequenz in Hz, Stärke, Ausklang in Sekunden] */
function partials(out: Float32Array, rate: number, list: [number, number, number][]): Float32Array {
  for (const [hz, amp, decay] of list) {
    if (hz > rate * 0.45) continue;
    const w = (TAU * hz) / rate, r = Math.exp(-1 / (decay * rate)), a = 2 * r * Math.cos(w), b = r * r;
    let y1 = 0, y2 = -Math.sin(w) / r;
    for (let i = 0; i < out.length; i++) {
      const y = a * y1 - b * y2;
      y2 = y1;
      y1 = y;
      out[i] += y * amp;
    }
  }
  return out;
}

/** Kurzes dumpfes Klopfen des Anschlags */
function knock(out: Float32Array, rate: number, amount: number, seconds: number, seed: number): Float32Array {
  const n = noise(seed), len = Math.min(out.length, Math.round(rate * seconds));
  const k = 1 - Math.exp((-TAU * 1800) / rate);
  let low = 0;
  for (let i = 0; i < len; i++) out[i] += (low += (n() - low) * k) * amount * (1 - i / len);
  return out;
}

/** Gezupfte Saite: ein Rauschen läuft im Kreis und wird bei jeder Runde dumpfer */
function string(note: number, seconds: number, rate: number, o: { decay: number; bright: number; dull: number }, seed: number): Float32Array {
  const f = midiHz(note), out = new Float32Array(Math.round(seconds * rate)), n = noise(note * 31 + seed * 977);
  const dull = o.dull * Math.min(1, (330 / f) ** 1.4);
  const len = rate / f - dull, size = Math.ceil(len) + 2, line = new Float32Array(size);
  const whole = Math.floor(len - 0.1), part = len - whole, bend = (1 - part) / (1 + part);
  let low = 0, sum = 0;
  for (let i = 0; i < size; i++) {
    const p = (i / len) % 1;
    low += (n() - low) * o.bright;
    line[i] = (p < 0.18 ? p / 0.18 : (1 - p) / 0.82) + low * 0.5;
    if (i >= size - whole) sum += line[i];
  }
  for (let i = 0; i < size; i++) line[i] -= sum / whole;
  const loss = Math.exp(-1 / (f * o.decay));
  let w = 0, before = 0, rest = 0, last = 0, x = 0;
  for (let i = 0; i < out.length; i++) {
    const a = line[(w - whole + size) % size];
    x = bend * (a - x) + last;
    last = a;
    const y = loss * (x * (1 - dull) + before * dull);
    before = x;
    line[w] = y;
    w = (w + 1) % size;
    rest += (y - rest) * 0.003;
    out[i] = y - rest;
  }
  return out;
}

/** Korpus: hebt Eigentöne des Holzes an */
function body(x: Float32Array, rate: number, tones: [number, number][]): Float32Array {
  const out = Float32Array.from(x);
  for (const [f, gain] of tones) {
    const r = Math.exp(-(Math.PI * 50) / rate), a = 2 * r * Math.cos((TAU * f) / rate);
    let y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const y = (x[i] - (i > 1 ? x[i - 2] : 0)) * (1 - r * r) * 0.5 * gain + a * y1 - r * r * y2;
      y2 = y1;
      y1 = y;
      out[i] += y;
    }
  }
  return out;
}

/** Mehrere leicht verstimmte Stimmen aus einer Tabelle, weich gefiltert. Nur als Hintergrund gedacht */
function ensemble(note: number, seconds: number, rate: number, cents: number[], tilt: number, cutoff: number, attack: number, seed: number): Float32Array {
  const SIZE = 2048, f = midiHz(note), table = new Float32Array(SIZE + 1), out = new Float32Array(Math.round(seconds * rate));
  for (let k = 1; k <= 40 && f * k < rate * 0.42; k++) {
    const amp = (1 / k ** tilt) / Math.sqrt(1 + ((f * k) / cutoff) ** 4);
    for (let i = 0; i <= SIZE; i++) table[i] += amp * Math.sin((TAU * k * i) / SIZE);
  }
  const n = noise(seed * 131 + note);
  for (const c of cents) {
    let p = ((n() + 1) / 2) * SIZE;
    const wob = 0.15 + (n() + 1) * 0.2, phase = n() * Math.PI, base = (f * 2 ** (c / 1200) * SIZE) / rate;
    let inc = base;
    for (let i = 0; i < out.length; i++) {
      if (i % 64 === 0) inc = base * (1 + 0.0012 * Math.sin(TAU * wob * (i / rate) + phase));
      p += inc;
      if (p >= SIZE) p -= SIZE;
      const k = p | 0;
      out[i] += (table[k] + (table[k + 1] - table[k]) * (p - k)) * Math.min(1, i / (attack * rate));
    }
  }
  return out;
}

function melodic(id: MelodicId, note: number, rate: number, seed: number, seconds: number): Float32Array {
  const f = midiHz(note), long = 2 ** ((60 - note) / 28), empty = (s: number) => new Float32Array(Math.round(Math.min(s, seconds) * rate));
  switch (id) {
    // Fingerbass: runder Grundton mit kurzem Knurren am Anfang
    case "bass": {
      const out = empty(2.4);
      partials(out, rate, [[f, 1, 1.5], [f * 2, 0.55, 0.65], [f * 3, 0.34, 0.32], [f * 4, 0.2, 0.18], [f * 5, 0.14, 0.12], [f * 6, 0.1, 0.08], [f * 7, 0.07, 0.06]]);
      knock(out, rate, 0.35, 0.012, note + seed);
      for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * 1.1);
      return out;
    }
    case "sub": return partials(empty(2.4), rate, [[f, 1, 2.2], [f * 2, 0.22, 1.2], [f * 3, 0.08, 0.6]]);
    case "guitar": return body(string(note, Math.min(seconds, 2.6), rate, { decay: 0.95 * long ** 0.5, bright: 0.3, dull: 0.4 }, seed), rate, [[108, 0.8], [205, 0.7], [390, 0.3]]);
    // Verzerrt, die Box schluckt die schrillen Höhen
    case "egit": {
      const x = string(note, Math.min(seconds, 2.6), rate, { decay: 2.2, bright: 0.5, dull: 0.25 }, seed);
      const k = 1 - Math.exp((-TAU * 3200) / rate), h = 1 - Math.exp((-TAU * 90) / rate);
      let a = 0, b = 0, c = 0, d = 0;
      for (let i = 0; i < x.length; i++) {
        d += (x[i] - d) * h;
        a += (Math.tanh((x[i] - d) * 11) - a) * k;
        b += (a - b) * k;
        c += (b - c) * h;
        x[i] = (b - c) * Math.exp((-i / rate) * 0.7);
      }
      return x;
    }
    // Hammer auf Metallzunge: am Anfang glockig, danach rund
    case "epiano": {
      const out = empty(3), w = (TAU * f) / rate, life = 1.5 * long;
      for (let i = 0; i < out.length; i++) {
        const t = i / rate, bark = 1.0 * Math.exp(-t * 3.5) + 0.2;
        const tone = Math.sin(w * i + bark * Math.sin(w * i)) + 0.3 * Math.sin(w * 1.0011 * i);
        const tine = f * 7 < rate * 0.42 ? 0.1 * Math.sin(w * 7.02 * i) * Math.exp(-t * 17) : 0;
        out[i] = (tone * Math.exp(-t / life) + tine) * Math.min(1, t / 0.003);
      }
      return out;
    }
    // Klavier mit Filz: je Ton drei leicht verstimmte Saiten
    case "piano": {
      const list: [number, number, number][] = [];
      for (let h = 1; h <= 14; h++) {
        const hz = f * h * Math.sqrt(1 + 0.00035 * h * h), amp = (1 / h ** 1.55) * (0.7 + 0.3 * Math.abs(Math.sin(h * 0.37 * Math.PI)));
        const decay = (1.15 * long) / h ** 0.7;
        list.push([hz, amp * 0.6, decay], [hz * 1.0005, amp * 0.3, decay * 1.7], [hz * 0.9994, amp * 0.25, decay * 1.3]);
      }
      return knock(partials(empty(3.4), rate, list), rate, 0.5, 0.025, note * 7 + seed);
    }
    case "marimba": return knock(partials(empty(1.4), rate, [[f, 1, 0.34 * long], [f * 3.93, 0.26, 0.08], [f * 9.4, 0.09, 0.025]]), rate, 0.35, 0.015, note + seed);
    case "bell": return partials(empty(2.6), rate, [[f, 1, 0.9], [f * 1.002, 0.35, 1.3], [f * 2.005, 0.22, 0.5], [f * 3.01, 0.1, 0.3], [f * 5.4, 0.2, 0.1], [f * 8.9, 0.07, 0.04]]);
    // Moderner Zupfklang: Obertöne verschwinden sofort, der Grundton klingt kurz nach
    case "pluck": {
      const list: [number, number, number][] = [];
      for (let h = 1; h <= 24; h++) {
        const amp = 1 / h ** 1.05, decay = 0.42 / (1 + (h - 1) * 0.42);
        list.push([f * h * 1.0022, amp * 0.5, decay], [f * h * 0.9978, amp * 0.5, decay]);
      }
      return partials(empty(1.6), rate, list);
    }
    case "pad": return ensemble(note, seconds, rate, [-11, -6, -2, 3, 7, 12], 1.15, 900, 0.35, seed);
    case "strings": return ensemble(note, seconds, rate, [-9, -4, 1, 5, 10], 1.0, 2600, 0.12, seed);
  }
}

function drum(id: DrumId, note: number, rate: number, seed: number): Float32Array {
  const make = (seconds: number, at: (t: number, i: number) => number) => {
    const out = new Float32Array(Math.round(seconds * rate));
    for (let i = 0; i < out.length; i++) out[i] = at(i / rate, i);
    return out;
  };
  const n = noise(77 + seed * 1013);
  /** Rauschen zwischen zwei Grenzfrequenzen */
  const band = (from: number, to: number) => {
    const a = 1 - Math.exp((-TAU * from) / rate), b = 1 - Math.exp((-TAU * Math.min(to, rate * 0.45)) / rate);
    let lo = 0, lo2 = 0, hi = 0, hi2 = 0;
    return () => {
      const x = n();
      lo += (x - lo) * a;
      const y = x - lo;
      lo2 += (y - lo2) * a;
      hi += (y - lo2 - hi) * b;
      return (hi2 += (hi - hi2) * b);
    };
  };
  const drop = (t: number, from: number, to: number, speed: number) => Math.sin(TAU * (to * t + ((from - to) / speed) * (1 - Math.exp(-speed * t))));
  // Metall: mehrere schiefe Töne ergeben zusammen das Zischen eines Beckens
  const metal = (t: number) => [2137, 3011, 4171, 5437, 6793, 8231].reduce((s, f, k) => s + (f < rate * 0.45 ? Math.sin(TAU * f * t + k) : 0), 0) / 6;
  switch (id) {
    case "kick": { const c = band(1500, 6000); return make(0.42, (t) => Math.tanh(1.7 * drop(t, 210, 47, 38) * Math.exp(-t * 9)) + c() * 1.3 * Math.exp(-t * 320)); }
    case "softkick": return make(0.4, (t) => drop(t, 120, 46, 30) * Math.exp(-t * 11) * Math.min(1, t / 0.002));
    case "snare": { const c = band(1600, 9500); return make(0.32, (t) => c() * 1.5 * Math.exp(-t * 17) + (drop(t, 290, 188, 45) * 0.75 + 0.3 * Math.sin(TAU * 332 * t)) * Math.exp(-t * 24)); }
    case "rim": { const c = band(1800, 7000); return make(0.12, (t) => (Math.sin(TAU * 820 * t) + 0.6 * Math.sin(TAU * 1730 * t)) * Math.exp(-t * 75) + c() * 0.8 * Math.exp(-t * 90)); }
    case "clap": {
      const c = band(900, 5200);
      return make(0.34, (t) => {
        let e = t > 0.028 ? Math.exp(-(t - 0.028) * 20) : 0;
        for (const s of [0, 0.01, 0.02]) if (t >= s && t < s + 0.01) e = Math.max(e, Math.exp(-(t - s) * 260));
        return c() * e;
      });
    }
    case "hat": { const c = band(6500, 15000); return make(0.09, (t) => (c() + 0.16 * metal(t)) * Math.exp(-t * 62)); }
    case "openhat": { const c = band(6000, 15000); return make(0.42, (t) => (c() + 0.16 * metal(t)) * Math.exp(-t * 11)); }
    case "shaker": { const c = band(5000, 11000); return make(0.13, (t) => c() * Math.min(1, t / 0.022) * Math.exp(-Math.max(0, t - 0.022) * 42)); }
    case "tamb": { const c = band(7000, 15000); return make(0.24, (t) => (c() * 0.7 + 0.5 * metal(t * 1.13)) * Math.exp(-t * 21)); }
    case "crash": { const c = band(3200, 14000); return make(2.4, (t) => (c() + 0.12 * metal(t)) * (0.55 * Math.exp(-t * 2.1) + 0.45 * Math.exp(-t * 9))); }
    case "tom": { const f = midiHz(note - 17); const c = band(500, 3000); return make(0.55, (t) => drop(t, f * 1.7, f, 22) * Math.exp(-t * 7.5) + c() * 0.35 * Math.exp(-t * 60)); }
    case "boom": { const c = band(60, 700); return make(2, (t) => drop(t, 95, 38, 9) * Math.exp(-t * 2.6) + c() * 0.6 * Math.exp(-t * 5)); }
    // Rauschen, das bis zum Ende ansteigt
    case "riser": {
      let lo = 0, prev = 0;
      return make(2, (t) => {
        const x = t / 2, k = 1 - Math.exp((-TAU * (300 + 7000 * x * x)) / rate);
        lo += (n() - lo) * k;
        const y = lo - prev * 0.6;
        prev = lo;
        return y * x * x * Math.min(1, (2 - t) / 0.02);
      });
    }
  }
}

/** Gleiche Lautheit für alle Klänge, damit die Lautstärken in den Stücken vergleichbar sind */
function level(x: Float32Array, rate: number): Float32Array {
  const n = Math.min(x.length, Math.round(rate * 0.3));
  let sum = 0, peak = 1e-9;
  // Lautester Abschnitt zählt: Flächen schwellen erst an
  for (let s = 0; s + n <= x.length; s += n) {
    let e = 0;
    for (let i = s; i < s + n; i++) e += x[i] * x[i];
    sum = Math.max(sum, e);
  }
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
  const k = Math.min(0.2 / Math.sqrt(sum / n + 1e-12), 0.98 / peak), fade = Math.min(x.length, Math.round(rate * 0.02));
  for (let i = 0; i < x.length; i++) x[i] *= k;
  for (let i = 0; i < fade; i++) x[x.length - 1 - i] *= i / fade;
  return x;
}

/** Einen Klang berechnen. `seed` ergibt kleine Unterschiede, `seconds` begrenzt die Länge */
export function synth(id: InstrumentId, note: number, rate: number, seed = 0, seconds = 3): Float32Array {
  return level(isDrumId(id) ? drum(id, note, rate, seed) : melodic(id, note, rate, seed, seconds), rate);
}

/** Zeit bis zur Stille nach dem Loslassen (Sekunden, Zeitkonstante) */
export const RELEASE: Partial<Record<InstrumentId, number>> = { bass: 0.04, sub: 0.05, egit: 0.05, pluck: 0.1, guitar: 0.16, epiano: 0.14, piano: 0.18, marimba: 0.2, bell: 0.5, pad: 0.35, strings: 0.22 };
