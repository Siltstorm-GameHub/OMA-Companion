// ============================================
// OMAgeddon — Zufall und Winkel, auf jedem Gerät bitgleich
// ============================================
// Läufe müssen sich exakt wiederholen lassen (Browser zeichnet auf, Server spielt später nach).
// Math.sin/cos/atan2/hypot/pow dürfen je nach Browser in der letzten Stelle abweichen und sind in der
// Spiellogik deshalb tabu. Erlaubt sind + - * / und Math.sqrt (von IEEE 754 exakt vorgeschrieben).

/** Zufallszahlen aus einem Startwert (mulberry32). */
export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0;
  }
  /** 0 (inklusive) bis 1 (exklusive) */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** Ganzzahl 0 … n-1 */
  int(n: number): number {
    return Math.floor(this.next() * n);
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }
}

/** Anzahl der Richtungen in den Tabellen (0 = rechts, im Uhrzeigersinn, da y nach unten zeigt). */
export const DIRS = 64;

function taylorSin(x: number): number {
  let term = x;
  let sum = x;
  for (let n = 1; n < 14; n++) {
    term = (-term * x * x) / (2 * n * (2 * n + 1));
    sum += term;
  }
  return sum;
}

const PI = 3.141592653589793;
export const DIR_X: number[] = [];
export const DIR_Y: number[] = [];
for (let i = 0; i < DIRS; i++) {
  const a = ((i > DIRS / 2 ? i - DIRS : i) * 2 * PI) / DIRS;
  DIR_Y.push(taylorSin(a));
  const c = a + PI / 2;
  DIR_X.push(taylorSin(c > PI ? c - 2 * PI : c));
}

export const dist = (x: number, y: number): number => Math.sqrt(x * x + y * y);
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
