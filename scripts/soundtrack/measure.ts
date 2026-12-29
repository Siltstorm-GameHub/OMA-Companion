// Misst die gerenderten Stücke nach: Klangbalance je Oktave, Lautheit im Verlauf, Loop-Übergang, Mono-Tauglichkeit.
import { readdirSync, readFileSync } from "node:fs";
import { loudness, RATE, type Stereo } from "./mixer";

function read(file: string): Stereo {
  const b = readFileSync(file), n = b.readUInt32LE(40) / 6, l = new Float32Array(n), r = new Float32Array(n);
  for (let i = 0; i < n; i++) { l[i] = b.readIntLE(44 + i * 6, 3) / 8388608; r[i] = b.readIntLE(47 + i * 6, 3) / 8388608; }
  return [l, r];
}
/** Energie je Oktave über Bandpässe */
function octaves(x: Float32Array): string {
  const all: number[] = [];
  for (const f of [40, 80, 160, 320, 640, 1280, 2560, 5120, 10240]) {
    const w = (2 * Math.PI * f) / RATE, a = Math.sin(w) / (2 * 1.41), c = Math.cos(w), a0 = 1 + a;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, e = 0;
    for (let i = 0; i < x.length; i++) { const y = (a * x[i] - a * x2 + 2 * c * y1 - (1 - a) * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; e += y * y; }
    all.push(10 * Math.log10(e / x.length));
  }
  const top = Math.max(...all);
  return all.map((v) => (v - top).toFixed(0).padStart(4)).join("");
}
const only = process.argv[2] ?? "";
console.log("Oktaven ab 40 Hz (dB unter der lautesten), Lautheit je Achtel, Sprung am Übergang, Korrelation links/rechts");
for (const f of readdirSync("soundtrack/wav").filter((f) => f.endsWith(".wav") && f.includes(only)).sort()) {
  const s = read(`soundtrack/wav/${f}`), [l, r] = s, n = l.length, mono = l.map((v, i) => (v + r[i]) / 2);
  const parts = Array.from({ length: 8 }, (_, k) => loudness([l.slice((k * n) / 8, ((k + 1) * n) / 8), r.slice((k * n) / 8, ((k + 1) * n) / 8)]).toFixed(0)).join(" ");
  let lr = 0, ll = 0, rr = 0, diff = 0;
  for (let i = 0; i < n; i++) { lr += l[i] * r[i]; ll += l[i] ** 2; rr += r[i] ** 2; }
  for (let i = 1; i < 4000; i++) diff = Math.max(diff, Math.abs(l[i] - l[i - 1]), Math.abs(l[n - i] - l[n - i - 1]));
  console.log(f.replace(".wav", "").padEnd(28), octaves(mono), " |", parts, "|", f.includes("loop") ? `${(Math.abs(l[0] - l[n - 1]) / diff).toFixed(2)}` : `Ende ${Math.max(...l.slice(-200).map(Math.abs)).toFixed(4)}`, "|", (lr / Math.sqrt(ll * rr)).toFixed(2));
}
