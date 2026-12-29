// Mischt Noten zu einem fertigen Stereo-Stück: Platz im Raum, Hall, Echo, Pumpen zur Bassdrum, Lautheit nach Rundfunk-Norm.
import { isDrumId, RELEASE, synth, type InstrumentId } from "../../src/lib/music/synth";

export const RATE = 48000;
/** Ein Ton, Zeiten in Sekunden */
export interface Hit { inst: InstrumentId; note: number; t: number; len: number; vol: number; pan?: number }
export interface MixOptions {
  seconds: number;
  /** Nahtlos: Der Ausklang vom Ende liegt schon unter dem Anfang */
  loop: boolean;
  lufs: number;
  /** Sekunden je Schlag, für das Echo */
  beat: number;
  /** Wie stark Bass und Flächen bei der Bassdrum Platz machen, 0–1 */
  pump?: number;
  /** Platz für Stimmen: senkt den Bereich um 2 kHz ab (dB) */
  voiceDip?: number;
  /** Ausklang am Ende in Sekunden */
  fade?: number;
}
export type Stereo = [Float32Array, Float32Array];

/** Platz (links −1, rechts 1), Hall, Echo, Tiefen abschneiden unter (Hz) */
const SEAT: Record<InstrumentId, [number, number, number, number]> = {
  bass: [0, 0.02, 0, 32], sub: [0, 0, 0, 28], guitar: [0.3, 0.18, 0.06, 110], egit: [-0.3, 0.1, 0.03, 95], epiano: [-0.25, 0.18, 0.06, 130], piano: [-0.12, 0.22, 0.05, 90],
  marimba: [0.35, 0.22, 0.14, 160], bell: [0.25, 0.34, 0.2, 300], pluck: [-0.1, 0.18, 0.2, 180], pad: [0, 0.3, 0, 200], strings: [0, 0.35, 0, 190],
  kick: [0, 0.01, 0, 28], softkick: [0, 0.02, 0, 28], snare: [0.04, 0.13, 0, 120], rim: [-0.2, 0.2, 0.05, 300], clap: [-0.05, 0.18, 0, 350], hat: [0.28, 0.04, 0, 3000], openhat: [0.28, 0.06, 0, 3000],
  shaker: [-0.35, 0.06, 0, 2500], tamb: [-0.3, 0.12, 0, 3000], crash: [-0.2, 0.2, 0, 500], tom: [0.15, 0.2, 0, 50], boom: [0, 0.25, 0, 28], riser: [0, 0.3, 0, 300],
};
const PUMPED: InstrumentId[] = ["bass", "sub", "pad", "strings"];

const cache = new Map<string, Float32Array>();
function sound(id: InstrumentId, note: number, seed: number, seconds: number): Float32Array {
  const key = `${id}:${note}:${seed}:${seconds}`;
  let s = cache.get(key);
  if (!s) cache.set(key, (s = synth(id, note, RATE, seed, seconds)));
  return s;
}

type Biquad = [number, number, number, number, number];
const norm = (b0: number, b1: number, b2: number, a0: number, a1: number, a2: number): Biquad => [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
const highpass = (f: number, q = 0.707): Biquad => { const w = (2 * Math.PI * f) / RATE, c = Math.cos(w), a = Math.sin(w) / (2 * q); return norm((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + a, -2 * c, 1 - a); };
const peaking = (f: number, db: number, q: number): Biquad => { const A = 10 ** (db / 40), w = (2 * Math.PI * f) / RATE, c = Math.cos(w), a = Math.sin(w) / (2 * q); return norm(1 + a * A, -2 * c, 1 - a * A, 1 + a / A, -2 * c, 1 - a / A); };
function shelf(f: number, db: number, high: boolean): Biquad {
  const A = 10 ** (db / 40), w = (2 * Math.PI * f) / RATE, c = Math.cos(w) * (high ? 1 : -1), s = Math.sin(w) * Math.SQRT1_2, r = 2 * Math.sqrt(A) * s, m = high ? 1 : -1;
  return norm(A * (A + 1 + (A - 1) * c + r), -2 * m * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - r), A + 1 - (A - 1) * c + r, 2 * m * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r);
}
function filter(x: Float32Array, [b0, b1, b2, a1, a2]: Biquad): Float32Array {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
  return x;
}

/** Hall: acht Verzögerungen, die sich gegenseitig speisen */
function reverb(input: Stereo): Stereo {
  const lens = [1433, 1601, 1867, 2053, 2251, 2399, 2687, 2903].map((n) => Math.round(n * 1.15)), lines = lens.map((n) => new Float32Array(n)), pos = lens.map(() => 0), damp = lens.map(() => 0);
  const gain = lens.map((n) => 10 ** ((-3 * n) / RATE / 1.7)), pre = Math.round(RATE * 0.018), n = input[0].length, out: Stereo = [new Float32Array(n), new Float32Array(n)], v = new Float32Array(8);
  // Erst verwischen, damit einzelne Schläge nicht flattern
  for (const x of input) for (const d of [223, 347, 509]) {
    const buf = new Float32Array(d); let p = 0;
    for (let i = 0; i < n; i++) { const b = buf[p], y = b - 0.6 * x[i]; buf[p] = x[i] + 0.6 * y; x[i] = y; p = (p + 1) % d; }
  }
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = 0; k < 8; k++) { const o = lines[k][pos[k]]; damp[k] += (o - damp[k]) * 0.42; v[k] = damp[k] * gain[k]; sum += v[k]; }
    const l = i >= pre ? input[0][i - pre] : 0, r = i >= pre ? input[1][i - pre] : 0;
    for (let k = 0; k < 8; k++) { lines[k][pos[k]] = v[k] - sum / 4 + (k % 2 ? r : l) * 0.5; pos[k] = (pos[k] + 1) % lens[k]; }
    out[0][i] = v[0] - v[2] + v[4] - v[6];
    out[1][i] = v[1] - v[3] + v[5] - v[7];
  }
  return [filter(out[0], highpass(220)), filter(out[1], highpass(220))];
}

/** Echo, das zwischen links und rechts wandert (punktierte Achtel) */
function echo(input: Stereo, beat: number): Stereo {
  const d = Math.round(beat * 0.75 * RATE), n = input[0].length, l = new Float32Array(n), r = new Float32Array(n);
  let a = 0, b = 0;
  for (let i = d; i < n; i++) {
    a += ((input[0][i - d] + input[1][i - d]) * 0.5 + r[i - d] * 0.42 - a) * 0.4;
    b += (l[i - d] * 0.8 - b) * 0.4;
    l[i] = a; r[i] = b;
  }
  return [filter(l, highpass(300)), filter(r, highpass(300))];
}

/** Lautheit nach ITU-R BS.1770 (integriert, mit beiden Schwellen) */
export function loudness([l, r]: Stereo): number {
  const w = [l, r].map((x) => filter(filter(Float32Array.from(x), [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585]), [1, -2, 1, -1.99004745483398, 0.99007225036621]));
  const size = Math.round(RATE * 0.4), hop = size / 4, blocks: number[] = [];
  for (let s = 0; s + size <= l.length; s += hop) { let e = 0; for (const x of w) for (let i = s; i < s + size; i++) e += x[i] * x[i]; blocks.push(e / size); }
  const lufs = (e: number) => -0.691 + 10 * Math.log10(e + 1e-15), mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  const loud = blocks.filter((e) => lufs(e) > -70), gate = lufs(mean(loud)) - 10;
  return lufs(mean(loud.filter((e) => lufs(e) > gate)));
}

/** Spitzen vorausschauend abfangen, damit nichts übersteuert */
function limit([l, r]: Stereo, ceiling: number): void {
  const look = Math.round(RATE * 0.004), n = l.length, need = new Float32Array(n).fill(1);
  for (let i = 0; i < n; i++) {
    // Auch Spitzen zwischen den Werten (True Peak) abschätzen
    let p = 0;
    for (const x of [l, r]) { const a = x[i - 1] ?? 0, b = x[i], c = x[i + 1] ?? 0, d = x[i + 2] ?? 0; p = Math.max(p, Math.abs(b), Math.abs((-a + 9 * b + 9 * c - d) / 16)); }
    if (p > ceiling) need[i] = ceiling / p;
  }
  // Gleitendes Minimum über die Vorschau, danach geglättet
  const min = new Float32Array(n), q: number[] = []; let head = 0;
  for (let i = 0; i < n + look; i++) {
    if (i < n) { while (q.length > head && need[q[q.length - 1]] >= need[i]) q.pop(); q.push(i); }
    const at = i - look;
    if (at >= 0) { while (q[head] < at - look) head++; min[at] = need[q[head]]; }
  }
  const rel = 1 - Math.exp(-1 / (0.09 * RATE)); let env = 1, sum = 0; const hist = new Float32Array(look).fill(1); sum = look;
  const g = new Float32Array(n);
  for (let i = 0; i < n; i++) { env = min[i] < env ? min[i] : env + (min[i] - env) * rel; sum += env - hist[i % look]; hist[i % look] = env; g[i] = sum / look; }
  for (let i = 0; i < n; i++) { l[i] *= g[i]; r[i] *= g[i]; }
}

export const peakOf = (s: Stereo) => { let p = 0; for (const x of s) for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i])); return p; };

export function mix(hits: Hit[], o: MixOptions): Stereo {
  const body = Math.round(o.seconds * RATE), passes = o.loop ? 2 : 1, n = body * passes;
  const blank = (): Stereo => [new Float32Array(n), new Float32Array(n)];
  const dry = blank(), wet = blank(), ech = blank();
  // Pumpen: Verlauf aus allen Bassdrum-Schlägen
  const duck = new Float32Array(n).fill(1);
  if (o.pump) for (let p = 0; p < passes; p++) for (const h of hits) if (h.inst === "kick") {
    const s = p * body + Math.round(h.t * RATE), len = Math.round(0.2 * RATE);
    for (let i = 0; i < len && s + i < n; i++) if (s + i >= 0) { const x = i / len; duck[s + i] = Math.min(duck[s + i], 1 - o.pump * Math.min(1, h.vol * 1.6) * Math.min(1, i / 200) * (1 - x) ** 1.5); }
  }
  const byInst = new Map<InstrumentId, Hit[]>();
  for (const h of hits) byInst.set(h.inst, [...(byInst.get(h.inst) ?? []), h]);
  for (const [inst, list] of byInst) {
    const [seat, rev, del, cut] = SEAT[inst], bus = blank(), drum = isDrumId(inst), rel = RELEASE[inst] ?? 0.1, wide = inst === "pad" || inst === "strings";
    list.forEach((h, k) => {
      const longest = wide ? Math.ceil(h.len + rel * 5) : 4;
      // Flächen links und rechts verschieden, das macht sie breit
      for (const side of wide ? [-1, 1] : [0]) {
        const s = sound(inst, h.note, wide ? side + 2 : k % 3, longest), pan = wide ? side * 0.8 : Math.max(-1, Math.min(1, h.pan ?? seat)), a = ((pan + 1) * Math.PI) / 4, gl = Math.cos(a) * h.vol, gr = Math.sin(a) * h.vol;
        const hold = Math.round(h.len * RATE), step = Math.exp(-1 / (rel * RATE));
        for (let p = 0; p < passes; p++) {
          const start = p * body + Math.round(h.t * RATE);
          let e = 1;
          for (let i = 0; i < s.length; i++) {
            if (!drum && i > hold) { e *= step; if (e < 0.0004) break; }
            const at = start + i;
            if (at < 0) continue;
            if (at >= n) break;
            bus[0][at] += s[i] * gl * e; bus[1][at] += s[i] * gr * e;
          }
        }
      }
    });
    if (process.env.BALANCE) console.log(`   ${inst.padEnd(9)} ${loudness(bus).toFixed(1)}`);
    for (let c = 0; c < 2; c++) {
      const x = filter(bus[c], highpass(cut)), d = PUMPED.includes(inst) && o.pump;
      for (let i = 0; i < n; i++) { const v = d ? x[i] * duck[i] : x[i]; dry[c][i] += v; wet[c][i] += v * rev; ech[c][i] += v * del; }
    }
  }
  const e = echo(ech, o.beat);
  for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++) wet[c][i] += e[c][i] * 0.25;
  const r = reverb(wet), out = dry;
  for (let c = 0; c < 2; c++) {
    for (let i = 0; i < n; i++) out[c][i] += r[c][i] * 1.1 + e[c][i];
    filter(out[c], highpass(27));
    filter(out[c], peaking(420, -2.5, 0.7));
    filter(out[c], shelf(4500, 3.5, true));
    if (o.voiceDip) filter(out[c], peaking(2200, -o.voiceDip, 0.6));
  }
  // Sanfter Kompressor über alles, danach etwas Sättigung
  const first = 10 ** ((-16 - loudness(out)) / 20), up = 1 - Math.exp(-1 / (0.012 * RATE)), down = 1 - Math.exp(-1 / (0.16 * RATE));
  let env = 0;
  for (let i = 0; i < n; i++) {
    const a = out[0][i] * first, b = out[1][i] * first, p = (a * a + b * b) / 2;
    env += (p - env) * (p > env ? up : down);
    const db = 10 * Math.log10(env + 1e-12), g = db > -17 ? 10 ** (((-17 - db) * 0.4) / 20) : 1;
    out[0][i] = Math.tanh(a * g * 0.9) / 0.9; out[1][i] = Math.tanh(b * g * 0.9) / 0.9;
  }
  if (o.fade) { const f = Math.round(o.fade * RATE); for (let c = 0; c < 2; c++) for (let i = 0; i < f; i++) out[c][n - 1 - i] *= Math.sin((i / f) * Math.PI / 2) ** 2; }
  for (let round = 0; round < 3; round++) {
    const k = 10 ** ((o.lufs - loudness(out)) / 20);
    for (const x of out) for (let i = 0; i < n; i++) x[i] *= k;
    limit(out, 0.86);
  }
  return o.loop ? [out[0].slice(body), out[1].slice(body)] : out;
}

/** 24-Bit-WAV, bei Loops mit Loop-Marken (smpl) für Schnittprogramme und Sampler */
export function wav([l, r]: Stereo, loop: boolean): Buffer {
  const n = l.length, data = n * 6, smpl = loop ? 68 : 0, b = Buffer.alloc(44 + data + smpl);
  b.write("RIFF", 0); b.writeUInt32LE(36 + data + smpl, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 6, 28); b.writeUInt16LE(6, 32); b.writeUInt16LE(24, 34); b.write("data", 36); b.writeUInt32LE(data, 40);
  let p = 44;
  for (let i = 0; i < n; i++) for (const x of [l[i], r[i]]) { b.writeIntLE(Math.round(Math.max(-1, Math.min(1, x)) * 8388607), p, 3); p += 3; }
  if (loop) { b.write("smpl", p); b.writeUInt32LE(60, p + 4); b.writeUInt32LE(Math.round(1e9 / RATE), p + 16); b.writeUInt32LE(60, p + 20); b.writeUInt32LE(1, p + 36); b.writeUInt32LE(n - 1, p + 56); }
  return b;
}
