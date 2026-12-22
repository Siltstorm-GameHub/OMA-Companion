import { arcGlow, blob, mixHex, polar, rgba, segGlow, type Light, type LightField } from "./lights";
import { drawSpecialLines, isSpecial, specialField, type SpecialKey } from "./specials";

/**
 * Die OMA-Motive aus den Downloads — ohne Schriftzug und Logo, dafür mit festen Plätzen für Profilbild und
 * Name und mit frei wählbaren Leuchtfarben. Maße wie im Generator: `k` = kürzere Seite / 2160.
 */
export type BaseMotifKey = "ring-a" | "hexagon" | "ring-c" | "slashes" | "aurora" | "dots";
/** Alle Motive einschließlich Saison, Jubiläum und Sieg (specials.ts) */
export type MotifKey = BaseMotifKey | SpecialKey;

export const MOTIFS: { key: BaseMotifKey; label: string }[] = [
  { key: "ring-a", label: "Ring" },
  { key: "hexagon", label: "Hexagon" },
  { key: "ring-c", label: "Halbring" },
  { key: "slashes", label: "Slashes" },
  { key: "aurora", label: "Aurora" },
  { key: "dots", label: "Punkte" },
];

export type ColorPair = { a: string; b: string };
export const COLOR_PAIRS: (ColorPair & { key: string; label: string })[] = [
  { key: "oma", label: "OMA", a: "#2dd4bf", b: "#e0475a" },
  { key: "royal", label: "Gold & Violett", a: "#fbbf24", b: "#8b5cf6" },
  { key: "synth", label: "Blau & Pink", a: "#38bdf8", b: "#ec4899" },
  { key: "forest", label: "Grün & Gold", a: "#34d399", b: "#f59e0b" },
  { key: "ember", label: "Orange & Rot", a: "#fb923c", b: "#ef4444" },
  { key: "ice", label: "Eis & Blau", a: "#a5f3fc", b: "#3b82f6" },
];

const same = (x: string, y: string) => x.toLowerCase() === y.toLowerCase();
/** Leuchtfarbe → passender dunkler Grundton. Die OMA-Farben behalten exakt ihre Töne aus den Downloads. */
function tones({ a, b }: ColorPair) {
  const A = same(a, "#2dd4bf") ? "#1f9a96" : mixHex(a, "#000000", 0.32);
  const B = same(b, "#e0475a") ? "#9b2230" : mixHex(b, "#000000", 0.36);
  const mid = same(a, "#2dd4bf") && same(b, "#e0475a") ? "#4a2f8f" : mixHex(mixHex(a, b, 0.5), "#000000", 0.35);
  return { A, AH: a, B, BH: b, MID: mid };
}

type Ctx = CanvasRenderingContext2D;

function arcLine(ctx: Ctx, cx: number, cy: number, r: number, a0: number, a1: number, color: string, w: number, op = 1) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, (a0 * Math.PI) / 180, (a1 * Math.PI) / 180);
  ctx.strokeStyle = rgba(color, op);
  ctx.lineWidth = w;
  ctx.lineCap = "round";
  ctx.stroke();
}
export const hexPoints = (cx: number, cy: number, r: number) =>
  Array.from({ length: 6 }, (_, i) => polar(cx, cy, r, -90 + i * 60));

const BASE = { bg0: [7, 7, 12] as [number, number, number], bg1: [18, 18, 28] as [number, number, number], bgAt: [0.5, 0.47] as [number, number] };

/** Geometrie, die Motiv und Plätze gemeinsam brauchen (in Bildpunkten) */
export function ringCGeometry(w: number, h: number) {
  const k = Math.min(w, h) / 2160, r = 1250 * k, p = h > w;
  return { r, cx: p ? w * 1.02 : w - r * 0.35, cy: p ? h * 0.64 : h / 2 };
}
export const hexCenterY = (w: number, h: number) => h * (h > w ? 0.5 : 0.47);

function slashGroup(w: number, h: number, k: number, x0: number, y0: number, flip: 1 | -1) {
  return Array.from({ length: 9 }, (_, i) => {
    const x = x0 + i * 70 * k * flip, len = (900 + ((i * 337) % 700)) * k, y = y0 + (((i * 211) % 500) - 250) * k;
    const width = (6 + (i % 3) * 5) * k, op = 0.25 + ((i * 7) % 6) / 10, dx = (len * 0.574) / 2, dy = (len * 0.819) / 2;
    return { x0: x - dx, y0: y + dy, x1: x + dx, y1: y - dy, width, op };
  });
}

export function motifField(key: MotifKey, w: number, h: number, colors: ColorPair): LightField {
  if (isSpecial(key)) return specialField(key, w, h, colors);
  const k = Math.min(w, h) / 2160, p = h > w, cx = w / 2, cy = h / 2;
  const { A, AH, B, BH, MID } = tones(colors);
  const lights: Light[] = [];
  switch (key) {
    case "ring-a": {
      const r = 720 * k;
      lights.push(
        blob(cx - r * 0.75, cy, r * 1.25, r * 1.25, A, 0.2), blob(cx + r * 0.75, cy, r * 1.25, r * 1.25, B, 0.22),
        arcGlow(cx, cy, r, 98, 262, 46 * k, AH, 0.62), arcGlow(cx, cy, r, 278, 442, 46 * k, BH, 0.62));
      break;
    }
    case "dots": {
      const r = 720 * k;
      lights.push(
        blob(cx - r * 0.8, cy, r * 1.2, r * 1.2, A, 0.14), blob(cx + r * 0.8, cy, r * 1.2, r * 1.2, B, 0.16),
        arcGlow(cx, cy, r, 97, 263, 60 * k, AH, 0.26), arcGlow(cx, cy, r, 277, 443, 60 * k, BH, 0.26));
      break;
    }
    case "ring-c": {
      const g = ringCGeometry(w, h), r = g.r;
      lights.push(
        blob(g.cx - r * 0.6, g.cy + r * 0.6, r * 0.95, r * 0.85, A, 0.27), blob(g.cx - r * 0.6, g.cy - r * 0.6, r * 0.95, r * 0.85, B, 0.3),
        arcGlow(g.cx, g.cy, r, 95, 172, 74 * k, AH, 0.66), arcGlow(g.cx, g.cy, r, 188, 265, 74 * k, BH, 0.66),
        arcGlow(g.cx, g.cy, r * 0.86, 115, 168, 22 * k, A, 0.3), arcGlow(g.cx, g.cy, r * 0.86, 192, 245, 22 * k, B, 0.35));
      break;
    }
    case "hexagon": {
      const y = hexCenterY(w, h), pts = hexPoints(cx, y, 560 * k);
      lights.push(
        blob(cx, y, 620 * k, 620 * k, B, 0.3), blob(cx - 1150 * k, y + 500 * k, 1300 * k, 1000 * k, A, 0.13),
        blob(cx + 1150 * k, y - 500 * k, 1300 * k, 1000 * k, A, 0.1),
        ...pts.map((q, i) => segGlow(...q, ...pts[(i + 1) % 6], 30 * k, BH, 0.42)));
      break;
    }
    case "slashes": {
      for (const [lo, hi, x0, y0, flip] of [
        [A, AH, w * 0.12, h * (p ? 0.2 : 0.5), 1], [B, BH, w * 0.88, h * (p ? 0.8 : 0.5), -1],
      ] as [string, string, number, number, 1 | -1][]) {
        lights.push(blob(x0 + 280 * k * flip, y0, 800 * k, 1000 * k, lo, 0.2));
        for (const s of slashGroup(w, h, k, x0, y0, flip)) if (s.op > 0.4) lights.push(segGlow(s.x0, s.y0, s.x1, s.y1, s.width * 2.2, hi, s.op * 0.32));
      }
      break;
    }
    case "aurora":
      lights.push(
        blob(w * 0.14, h * 0.06, 1500 * k, 1000 * k, A, 0.5), blob(w * 0.6, h * 0.2, 900 * k, 520 * k, AH, 0.13),
        blob(w * 0.86, h * 0.98, 1500 * k, 1000 * k, B, 0.56), blob(w * 0.68, h * 0.62, 900 * k, 560 * k, BH, 0.07),
        blob(w * 0.36, h * 0.72, 1300 * k, 760 * k, MID, 0.16));
      break;
  }
  return { ...BASE, lights, warp: key === "aurora" };
}

/** Linien und Punkte des Motivs, scharf über dem Lichtfeld. */
export function drawMotifLines(ctx: Ctx, key: MotifKey, w: number, h: number, colors: ColorPair) {
  if (isSpecial(key)) { drawSpecialLines(ctx, key, w, h, colors); return; }
  const k = Math.min(w, h) / 2160, p = h > w, cx = w / 2, cy = h / 2;
  const { A, AH, B, BH } = tones(colors);
  ctx.save();
  switch (key) {
    case "ring-a":
      arcLine(ctx, cx, cy, 720 * k, 98, 262, AH, 14 * k);
      arcLine(ctx, cx, cy, 720 * k, 278, 442, BH, 14 * k);
      break;
    case "ring-c": {
      const g = ringCGeometry(w, h);
      arcLine(ctx, g.cx, g.cy, g.r, 95, 172, AH, 22 * k);
      arcLine(ctx, g.cx, g.cy, g.r, 188, 265, BH, 22 * k);
      arcLine(ctx, g.cx, g.cy, g.r * 0.86, 115, 168, A, 5 * k, 0.6);
      arcLine(ctx, g.cx, g.cy, g.r * 0.86, 192, 245, B, 5 * k, 0.75);
      break;
    }
    case "hexagon":
      ctx.lineJoin = "round";
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        hexPoints(cx, hexCenterY(w, h), (560 + i * 150) * k).forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.strokeStyle = i ? `rgba(255,255,255,${0.085 - i * 0.015})` : rgba(BH, 0.95);
        ctx.lineWidth = (i ? 3 : 6) * k;
        ctx.stroke();
      }
      break;
    case "slashes":
      ctx.lineCap = "round";
      for (const [lo, hi, x0, y0, flip] of [
        [A, AH, w * 0.12, h * (p ? 0.2 : 0.5), 1], [B, BH, w * 0.88, h * (p ? 0.8 : 0.5), -1],
      ] as [string, string, number, number, 1 | -1][]) for (const s of slashGroup(w, h, k, x0, y0, flip)) {
        ctx.beginPath();
        ctx.moveTo(s.x0, s.y0);
        ctx.lineTo(s.x1, s.y1);
        ctx.strokeStyle = rgba(s.op > 0.6 ? hi : lo, s.op);
        ctx.lineWidth = s.width;
        ctx.stroke();
      }
      break;
    case "dots": {
      const step = 54 * k, R = 720 * k, reach = Math.hypot(w, h) * 0.48;
      const dot = (x: number, y: number, r: number, fill: string) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
      for (let y = (cy + step / 2) % step; y < h; y += step) for (let x = cx % step; x < w; x += step) {
        const d = Math.hypot(x - cx, y - cy);
        if (Math.abs(d - R) < step * 1.6) continue;
        const t = Math.max(0, 1 - d / reach), fade = t * t * (3 - 2 * t);
        if (fade > 0.015) dot(x, y, 2.6 * k, `rgba(255,255,255,${0.15 * fade})`);
      }
      for (const row of [-1, 0, 1]) {
        const r = R + row * 26 * k, n = Math.round((2 * Math.PI * (720 + row * 26)) / 26);
        for (let i = 0; i < n; i++) {
          const deg = (i / n) * 360;
          if (Math.abs(deg - 90) < 7 || Math.abs(deg - 270) < 7) continue;
          const [x, y] = polar(cx, cy, r, deg);
          dot(x, y, (row ? 3.6 : 6) * k, rgba(deg > 90 && deg < 270 ? AH : BH, row ? 0.45 : 1));
        }
      }
      break;
    }
    case "aurora":
      break;
  }
  ctx.restore();
}

/** Der OMA-Standard: dunkles Blau mit zwei Lichtern in der ersten Farbe und feinem Raster. */
export function standardField(w: number, h: number, colors: ColorPair): LightField {
  const u = Math.min(w, h) / 1000;
  return {
    bg0: [5, 8, 15], bg1: [14, 22, 40], bgAt: [0.2, 0.2],
    lights: [blob(w * 0.18, h * 0.2, 560 * u, 560 * u, colors.a, 0.26), blob(w * 0.85, h * 0.9, 640 * u, 640 * u, colors.a, 0.19)],
  };
}
export function drawStandardLines(ctx: Ctx, w: number, h: number) {
  const u = Math.min(w, h) / 1000, step = 60 * u;
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.035)";
  ctx.lineWidth = Math.max(1, u);
  ctx.beginPath();
  for (let x = (w % step) / 2; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
  for (let y = (h % step) / 2; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
  ctx.stroke();
  ctx.restore();
}
