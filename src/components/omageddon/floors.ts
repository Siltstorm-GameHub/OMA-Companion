// ============================================
// OMAgeddon — Baustoffe für die Böden: Rasen, Kies, Dielen, Fliesen, Gewebe und Pfützen
// ============================================
// Feine Strukturen liegen als Kachel (pattern) oder Vorlage (use) in den defs: So bleiben die Bilder klein, obwohl der
// ganze Boden davon bedeckt ist. Gezeichnet wird jeder Boden nur einmal, im Spiel ist er danach ein fertiges Bild.

import { circle, ellipse, range, rect, shade } from "./svg";

export type Rnd = () => number;
const f1 = (v: number) => +v.toFixed(1);
const stroke = (d: string, c: string, w: number, x = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${x}/>`;
const tile = (id: string, w: number, h: number, body: string, x = "") => `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse" ${x}>${body}</pattern>`;
/** Ganze Fläche mit einer Kachel belegen */
export const cover = (id: string, w: number, h: number, x = 0, y = 0, a = "") => rect(x, y, w, h, 0, `url(#${id})`, a);

/** Geschlossene weiche Kurve durch alle Punkte */
function curve(p: number[][]): string {
  const n = p.length, at = (i: number) => p[(i + n) % n];
  return `M${f1(p[0][0])} ${f1(p[0][1])}` + p.map((_, i) => {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return `C${f1(b[0] + (c[0] - a[0]) / 6)} ${f1(b[1] + (c[1] - a[1]) / 6)} ${f1(c[0] - (d[0] - b[0]) / 6)} ${f1(c[1] - (d[1] - b[1]) / 6)} ${f1(c[0])} ${f1(c[1])}`;
  }).join("") + "Z";
}

/** Weiche, unregelmäßige Form um x/y. Gleicher `seed` = gleiche Form */
export function blob(x: number, y: number, rx: number, ry: number, seed: number, wobble = 0.1, n = 14): string {
  return curve(range(n).map((i) => {
    const t = (i / n) * Math.PI * 2, k = 1 + wobble * (0.5 * Math.sin(2 * t + seed * 1.7) + 0.6 * Math.sin(3 * t + seed * 3.1) + 0.45 * Math.sin(5 * t + seed * 5.3));
    return [x + Math.cos(t) * rx * k, y + Math.sin(t) * ry * k];
  }));
}

// ── Rasen und Kies ──

/** Dichte Halme in mehreren Tönen, zwei gedrehte Lagen übereinander, damit sich nichts sichtbar wiederholt */
export function lawn(w: number, h: number, rnd: Rnd, tones: string[], len = 13, count = 230): string {
  const size = 230;
  const blades = tones.map((c, t) => {
    let d = "";
    for (let i = 0; i < count / tones.length; i++) {
      const x = rnd() * size, y = rnd() * size, k = len * (0.6 + rnd() * 0.7), lean = (rnd() - 0.5) * k * 0.9;
      // Was über den Rand ragt, kommt auf der anderen Seite wieder herein
      for (const dy of y < len * 1.4 ? [0, size] : [0]) for (const dx of x < 9 ? [0, size] : x > size - 9 ? [0, -size] : [0]) d += `M${(x + dx).toFixed()} ${(y + dy).toFixed()}q${f1(lean * 0.2)} ${f1(-k * 0.6)} ${f1(lean)} ${f1(-k)}`;
    }
    return stroke(d, c, t === 0 ? 3 : 2.1, 'stroke-linecap="round"');
  }).join("");
  return `<defs><g id="blades">${blades}</g>${tile("lawnA", size, size, '<use href="#blades"/>')}${tile("lawnB", size, size, '<use href="#blades"/>', 'patternTransform="translate(90 40) rotate(9) scale(1.27)"')}</defs>` + cover("lawnA", w, h) + cover("lawnB", w, h, 0, 0, 'opacity=".75"');
}

/** Kleeblätter in Grüppchen */
export function clover(w: number, h: number, rnd: Rnd, groups: number): string {
  let s = `<defs><g id="klee">${range(3).map((i) => { const a = (i / 3) * Math.PI * 2 - 1.57; return ellipse(f1(Math.cos(a) * 4.2), f1(Math.sin(a) * 4), 3.8, 3.5, "#3f7f4c", 'stroke="#16301f" stroke-width="1.2"'); }).join("")}<path d="M0 0L0 -5M0 0L4 2M0 0L-4 2" stroke="#8fc98a" stroke-width=".9" opacity=".8"/></g></defs><g opacity=".85">`;
  for (let i = 0; i < groups; i++) {
    const x = rnd() * w, y = rnd() * h;
    for (let k = 0; k < 7; k++) s += `<use href="#klee" transform="translate(${(x + (rnd() - 0.5) * 60).toFixed()} ${(y + (rnd() - 0.5) * 38).toFixed()}) rotate(${(rnd() * 120).toFixed()}) scale(${(0.7 + rnd() * 0.5).toFixed(2)})"/>`;
  }
  return s + "</g>";
}

/** Gänseblümchen */
export function daisies(w: number, h: number, rnd: Rnd, count: number): string {
  let s = `<defs><g id="daisy">${ellipse(1, 3, 7, 4, "#0c1a12", 'opacity=".5"')}${range(8).map((i) => `<ellipse rx="1.9" ry="4" cy="-4.4" fill="#dfe6f2" transform="rotate(${i * 45})"/>`).join("")}${circle(0, 0, 2.6, "#f0b93a")}</g></defs><g opacity=".78">`;
  for (let i = 0; i < count; i++) s += `<use href="#daisy" transform="translate(${(rnd() * w).toFixed()} ${(rnd() * h).toFixed()}) scale(${(0.75 + rnd() * 0.45).toFixed(2)})"/>`;
  return s + "</g>";
}

/** Naturstein im Gras: Kante, Oberfläche mit Rissen, Moos am Rand */
export function flagstone(x: number, y: number, rx: number, ry: number, seed: number): string {
  const top = blob(x, y, rx, ry, seed, 0.13, 9), base = ["#56616f", "#4d5866", "#5c6470", "#505f68"][seed % 4], id = `fs${seed}`;
  const bit = (n: number) => { const v = Math.sin(seed * 12.9 + n * 78.2) * 43758.5; return v - Math.floor(v); };
  return `<path d="${blob(x, y + 7, rx + 2, ry + 2, seed, 0.13, 9)}" fill="#0a140f"/><path d="${blob(x, y + 4, rx, ry, seed, 0.13, 9)}" fill="${shade(base, 0.55)}"/><path d="${top}" fill="${base}"/><clipPath id="${id}"><path d="${top}"/></clipPath><g clip-path="url(#${id})">`
    + `<path d="${blob(x - 7, y - 7, rx * 0.72, ry * 0.62, seed + 3, 0.2, 9)}" fill="${shade(base, 1.18)}" opacity=".55"/><path d="${blob(x + rx * 0.4, y + ry * 0.35, rx * 0.4, ry * 0.32, seed + 5, 0.2, 9)}" fill="${shade(base, 0.8)}" opacity=".5"/>`
    + range(16).map((i) => circle(f1(x + (bit(i) - 0.5) * rx * 1.7), f1(y + (bit(i + 30) - 0.5) * ry * 1.7), f1(0.9 + bit(i + 60) * 1.4), i % 3 ? shade(base, 0.62) : shade(base, 1.45), 'opacity=".7"')).join("")
    + (seed % 3 ? "" : stroke(`M${f1(x - rx * 0.6 + bit(1) * rx)} ${f1(y - ry)}l${f1(6 + bit(2) * 10)} ${f1(ry * 0.6)}l${f1(-9 + bit(3) * 6)} ${f1(ry * 0.4)}l${f1(28 * bit(4) - 14)} ${f1(ry * 0.6)}l${f1(8 - 16 * bit(5))} ${f1(ry * 0.6)}`, shade(base, 0.45), 1.8))
    + range(3).map((i) => { const a = bit(i + 9) * 6.28; return `<path d="${blob(f1(x + Math.cos(a) * rx * 0.95), f1(y + Math.sin(a) * ry * 0.95), 13, 8, seed + i, 0.3, 8)}" fill="#3d6b3c" opacity=".85"/>`; }).join("")
    + `</g>` + stroke(top, shade(base, 1.5), 1.4, 'opacity=".45"');
}

/** Kies als Kachel „gravel“: Steinchen in vier Tönen mit Schatten */
export function gravelDefs(rnd: Rnd): string {
  const size = 150;
  let s = rect(0, 0, size, size, 0, "#454339");
  for (let i = 0; i < 260; i++) {
    const x = 4 + rnd() * (size - 8), y = 4 + rnd() * (size - 8), r = 1.6 + rnd() * 2.2, c = ["#5f5b4d", "#6f6a59", "#524f45", "#7d7764"][i % 4];
    s += ellipse(f1(x + 0.7), f1(y + 1.1), f1(r), f1(r * 0.8), "#26251f") + ellipse(f1(x), f1(y), f1(r), f1(r * 0.8), c);
  }
  return tile("gravel", size, size, s);
}

// ── Holz ──

/** Dielen: Maserung aus acht Vorlagen, manche mit Astloch, dazu Nägel an den Stößen */
export function planks(w: number, h: number, rnd: Rnd, o: { len: number; high: number; shift: number[]; tones: string[]; grain: string; light: string }): string {
  const { len, high, grain, light } = o, n = 8;
  let defs = "";
  for (let v = 0; v < n; v++) {
    const knot = v % 2 === 0 ? { x: 50 + rnd() * (len - 100), y: high * (0.32 + rnd() * 0.36), r: 4.5 + rnd() * 3 } : null, phase = rnd() * 6, lines = 9;
    let thin = "", thick = "";
    for (let i = 0; i < lines; i++) {
      const y0 = ((i + 0.7) / (lines + 0.4)) * high, side = knot && y0 < knot.y ? -1 : 1;
      let d = "";
      for (let x = 5 + rnd() * 16; x < len - 6; x += 17) {
        const away = knot ? side * knot.r * 1.5 * Math.exp(-(((x - knot.x) / 30) ** 2)) * Math.max(0, 1.25 - Math.abs(y0 - knot.y) / (high * 0.5)) : 0;
        const y = Math.max(3, Math.min(high - 4, y0 + away + Math.sin(x / 47 + phase + i * 0.35) * 1.7));
        d += `${d ? "L" : "M"}${x.toFixed()} ${f1(y)}`;
      }
      if (i % 3 === 1) thick += d; else thin += d;
    }
    defs += `<g id="gr${v}">${stroke(thin, grain, 1.2, 'opacity=".75"')}${stroke(thick, grain, 2.3, 'opacity=".55"')}`
      + (knot ? ellipse(f1(knot.x), f1(knot.y), f1(knot.r * 1.7), f1(knot.r), grain, 'opacity=".8"') + ellipse(f1(knot.x), f1(knot.y), f1(knot.r), f1(knot.r * 0.55), shade(grain, 0.5)) + stroke(`M${f1(knot.x - knot.r * 1.7)} ${f1(knot.y)}a${f1(knot.r * 1.7)} ${f1(knot.r)} 0 0 1 ${f1(knot.r * 3.4)} 0`, light, 0.9, 'opacity=".4"') : "") + "</g>";
  }
  const nail = (x: number, y: number) => circle(x, y, 2.5, "#120c10") + circle(x - 0.5, y - 0.6, 1.5, "#8a8490", 'opacity=".75"');
  // Stoß: je zwei Nägel links und rechts, oben eine helle, unten eine dunkle Kante
  defs += `<g id="edge">${stroke(`M4 2.6H${len - 5}`, light, 1.5, 'opacity=".5"')}${stroke(`M3 ${high - 3.4}H${len - 4}`, "#0d080b", 2.4, 'opacity=".45"')}${nail(9, 12)}${nail(9, high - 13)}${nail(len - 10, 12)}${nail(len - 10, high - 13)}</g>`;
  let s = `<defs>${defs}</defs>` + rect(0, 0, w, h, 0, "#120c12");
  for (let y = 0, row = 0; y < h; y += high, row++) for (let x = -o.shift[row % o.shift.length]; x < w; x += len) {
    const flip = rnd() < 0.5, c = shade(o.tones[Math.floor(rnd() * o.tones.length)], 0.92 + rnd() * 0.18);
    s += rect(x + 1.2, y + 1.2, len - 2.4, high - 2.4, 2.5, c) + `<use href="#gr${Math.floor(rnd() * n)}" transform="${flip ? `translate(${x + len} ${y}) scale(-1 1)` : `translate(${x} ${y})`}"/><use href="#edge" x="${x}" y="${y}"/>`;
  }
  return s;
}

// ── Fliesen und Beton ──

/** Zackiger Riss mit Abzweigung */
export function crack(x: number, y: number, len: number, rnd: Rnd, c: string, light: string): string {
  let d = `M${x.toFixed()} ${y.toFixed()}`, a = rnd() * 6.28, px = x, py = y, side = "";
  for (let i = 0; i < 6; i++) {
    a += (rnd() - 0.5) * 1.5;
    px += Math.cos(a) * len / 6; py += Math.sin(a) * len / 6;
    d += `L${f1(px)} ${f1(py)}`;
    if (i === 2 || (i === 4 && rnd() < 0.5)) { const b = a + (rnd() < 0.5 ? 0.9 : -0.9); side += `M${f1(px)} ${f1(py)}l${f1(Math.cos(b) * len * 0.16)} ${f1(Math.sin(b) * len * 0.16)}l${f1(Math.cos(b + 0.5) * len * 0.1)} ${f1(Math.sin(b + 0.5) * len * 0.1)}`; }
  }
  return stroke(d + side, light, 1.4, 'transform="translate(1.4 1.6)" opacity=".35"') + stroke(d, c, 2.5, 'stroke-linejoin="round"') + stroke(side, c, 1.5);
}

/** Fliesen mit Fuge, gewölbter Kante und Glanz. `motif`: Verzierung auf jeder zweiten */
export function tiles(w: number, h: number, rnd: Rnd, o: { size: number; dark: string; bright: string; grout: string; shine: string; motif?: string }): string {
  const k = o.size, g = 3.5;
  const gloss = `<linearGradient id="gloss" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${o.shine}" stop-opacity=".2"/><stop offset=".38" stop-color="${o.shine}" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient>`;
  const relief = rect(g, g, k - 2 * g, k - 2 * g, 5, "url(#gloss)") + stroke(`M${g + 1.5} ${k - g - 5}V${g + 5}q0 -3.5 3.5 -3.5H${k - g - 5}`, o.shine, 1.8, 'opacity=".38" stroke-linecap="round"') + stroke(`M${k - g - 1.5} ${g + 6}V${k - g - 5}q0 3.5 -3.5 3.5H${g + 6}`, "#000", 2.6, 'opacity=".42" stroke-linecap="round"')
    + `<path d="M${k * 0.16} ${k * 0.44}L${k * 0.44} ${k * 0.16}h${k * 0.1}L${k * 0.16} ${k * 0.54}Z" fill="${o.shine}" opacity=".07"/>`;
  let s = `<defs>${gloss}${tile("relief", k, k, relief)}${tile("mortar", 40, 40, range(34).map((i) => circle((i * 17) % 40, (i * 29) % 40, 0.9, i % 2 ? "#000" : o.shine, 'opacity=".22"')).join(""))}${o.motif ? `<g id="motif">${o.motif}</g>` : ""}</defs>` + rect(0, 0, w, h, 0, o.grout) + cover("mortar", w, h);
  let flaws = "";
  for (let y = 0; y < h / k; y++) for (let x = 0; x < w / k; x++) {
    const odd = (x + y) % 2 === 1, px = x * k, py = y * k;
    s += rect(px + g, py + g, k - 2 * g, k - 2 * g, 5, shade(odd ? o.bright : o.dark, 0.88 + rnd() * 0.22)) + (odd && o.motif ? `<use href="#motif" x="${px + k / 2}" y="${py + k / 2}"/>` : "");
    const luck = rnd();
    if (luck < 0.05) flaws += crack(px + k * 0.3 + rnd() * k * 0.4, py + k * 0.25, k * 0.55, rnd, "#080a12", o.shine);
  }
  return s + cover("relief", w, h) + flaws;
}

/** Betonplatten: körnig, mit Kanten, Poren, Rissen und Rändern alter Flecken */
export function concrete(w: number, h: number, rnd: Rnd, k: number, tones: string[]): string {
  const size = 130;
  let grit = "";
  for (let i = 0; i < 190; i++) grit += circle(f1(2 + rnd() * (size - 4)), f1(2 + rnd() * (size - 4)), f1(0.6 + rnd() * 1.2), i % 3 ? "#0c0e18" : "#8a94b8", 'opacity=".34"');
  let s = `<defs>${tile("grit", size, size, grit)}</defs>` + rect(0, 0, w, h, 0, "#0f121d"), flaws = "";
  for (let y = 0; y < h / k; y++) for (let x = 0; x < w / k; x++) {
    const px = x * k, py = y * k;
    s += rect(px + 2.5, py + 2.5, k - 5, k - 5, 4, shade(tones[Math.floor(rnd() * tones.length)], 0.92 + rnd() * 0.18)) + `<path d="${blob(px + k * (0.3 + rnd() * 0.4), py + k * (0.3 + rnd() * 0.4), k * 0.3, k * 0.22, Math.floor(rnd() * 50), 0.3, 9)}" fill="${rnd() < 0.5 ? "#7f8ab0" : "#05070f"}" opacity=".07"/>`
      + stroke(`M${px + 4} ${py + k - 7}V${py + 4}H${px + k - 7}`, "#8a94bc", 1.6, 'opacity=".26"') + stroke(`M${px + k - 4} ${py + 7}V${py + k - 4}H${px + 7}`, "#000", 2.4, 'opacity=".4"');
    if (rnd() < 0.24) flaws += crack(px + k * (0.25 + rnd() * 0.5), py + k * 0.2, k * (0.5 + rnd() * 0.35), rnd, "#080a13", "#9aa6d0");
  }
  return s + flaws + cover("grit", w, h);
}

// ── Stoff ──

/** Gewebe, das über jedes Muster gelegt wird: versetzte Stiche mit dunklen Lücken und hellem Rücken, Kachel „weave“ */
export function weaveDefs(rnd: Rnd, id = "weave", stitch = 10, thread = 3.4): string {
  const cols = 8, rows = 18, w = cols * stitch, h = rows * thread;
  let gaps = "", light = "", tint = "";
  for (let y = 0; y < rows; y++) {
    gaps += `M0 ${f1(y * thread)}H${w}`;
    for (let x = 0; x < cols; x++) {
      const px = x * stitch + ((y % 3) * stitch) / 3;
      gaps += `M${f1(px)} ${f1(y * thread)}v${thread}`;
      light += `M${f1(px + 2)} ${f1((y + 0.42) * thread)}h${f1(stitch - 4)}`;
      const v = rnd();
      if (v < 0.3 || v > 0.7) tint += rect(f1(px), f1(y * thread), px + stitch > w ? f1(w - px) : stitch, thread, 0, v < 0.3 ? "#000" : "#fff", `opacity="${v < 0.3 ? 0.15 : 0.06}"`);
    }
  }
  return tile(id, w, f1(h), tint + stroke(gaps, "#07040c", 0.9, 'opacity=".55"') + stroke(light, "#fff", 0.9, 'opacity=".17"'));
}
/** Gedrehte Kordel entlang einer Linie */
export const braid = (d: string, w: number, dark: string, light: string) => stroke(d, "#0f0812", w * 1.6) + stroke(d, dark, w, `stroke-dasharray="${f1(w * 1.3)} ${f1(w * 0.3)}"`) + stroke(d, light, f1(w * 0.32), `stroke-dasharray="${f1(w * 0.75)} ${f1(w * 0.85)}" opacity=".8"`);

// ── Pfützen ──

/**
 * Eine Lache, rund 97 breit und 61 hoch wie die Fläche, auf der man rutscht (renderer.ts). Flach statt gewölbt: dunkler
 * Saum, Spiegelung vom Fenster, ein paar Spritzer daneben.
 */
export function puddle(seed: number, c: { deep: string; mid: string; rim: string; shine: string; wet: string }): string {
  const id = `pu${seed}`, bit = (n: number) => { const v = Math.sin(seed * 7.7 + n * 51.3) * 43758.5; return v - Math.floor(v); };
  // Runde Grundform, dazu links und rechts je ein breiter und dazwischen ein, zwei schmale Ausläufer
  const turn = bit(1) * 6.28, arms = [[bit(2) - 0.5, 0.13, 0.5], [2.64 + bit(3), 0.13, 0.5], [1.1 + bit(4) * 0.9, 0.1 + bit(5) * 0.1, 0.27], [4.2 + bit(6) * 1.1, 0.04 + bit(7) * 0.16, 0.24]];
  const shape = (grow: number) => curve(range(48).map((i) => {
    const t = (i / 48) * Math.PI * 2, wave = 0.035 * Math.sin(3 * t + turn) + 0.022 * Math.sin(5 * t + turn * 2) + 0.012 * Math.sin(8 * t + turn * 3);
    const k = arms.reduce((sum, [a, far, wide]) => sum + far * Math.exp(-((Math.atan2(Math.sin(t - a), Math.cos(t - a)) / wide) ** 2)), 0.89 + wave);
    return [Math.cos(t) * (94 * k + grow), Math.sin(t) * (61 * k + grow)];
  }));
  const gx = -62 + bit(12) * 60, gy = -12 + bit(13) * 14;
  const glare = (x: number, y: number, w: number, h: number, a: number) => `<path d="M${f1(x)} ${f1(y)}l${w} ${-h * 0.55}l${-h * 0.42} ${h}l${-w} ${h * 0.55}Z" fill="${c.shine}" opacity="${a}" filter="url(#soft)"/>`;
  const drops = range(5).map((i) => { const a = turn + 0.7 + i * 1.15 + bit(i + 20) * 0.5, r = 1.8 + bit(i + 30) * 3; return ellipse(f1(Math.cos(a) * 108), f1(Math.sin(a) * 74), f1(r * 1.25), f1(r * 0.85), c.mid) + ellipse(f1(Math.cos(a) * 108 - r * 0.35), f1(Math.sin(a) * 74 - r * 0.25), f1(r * 0.35), f1(r * 0.22), c.shine, 'opacity=".6"'); }).join("");
  const soft = (n: string, d: number) => `<filter id="${n}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${d}"/></filter>`;
  // Die Ränder entstehen aus Masken: außen hell, innen ausgespart, so bleibt die Kante überall gleich fein
  return soft("soft", 2) + soft("wide", 6) + `<mask id="${id}r" maskUnits="userSpaceOnUse" x="-130" y="-100" width="260" height="200"><path d="${shape(0)}" fill="#fff"/><path d="${shape(-1.8)}" fill="#000"/></mask><mask id="${id}l" maskUnits="userSpaceOnUse" x="-130" y="-100" width="260" height="200"><path d="${shape(0)}" fill="#fff"/><path d="${shape(0)}" fill="#000" transform="translate(1.6 2.2)"/></mask>`
    // Der Boden rundherum ist feucht
    + `<path d="${shape(5)}" fill="${c.wet}" opacity=".4" filter="url(#wide)"/>` + drops
    + `<clipPath id="${id}"><path d="${shape(0)}"/></clipPath><g clip-path="url(#${id})">${rect(-130, -100, 260, 200, 0, "url(#pool)")}`
    + `<path d="${blob(20, 12, 58, 28, seed + 4, 0.22, 11)}" fill="${c.deep}" opacity=".3" filter="url(#wide)"/>`
    // Fenster mit Sprosse spiegelt sich
    + glare(gx, gy, 24, 40, 0.24) + glare(gx + 30, gy - 15, 24, 40, 0.18) + ellipse(f1(gx + 78), 26, 30, 7, c.shine, 'opacity=".1" filter="url(#soft)"') + "</g>"
    + `<g mask="url(#${id}r)">${rect(-130, -100, 260, 200, 0, c.rim, 'opacity=".3"')}</g><g mask="url(#${id}l)">${rect(-130, -100, 260, 200, 0, c.shine, 'opacity=".5"')}</g>`;
}
