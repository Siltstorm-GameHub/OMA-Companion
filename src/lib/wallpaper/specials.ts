import type { SeasonKey } from "@/lib/cosmetics/catalog";
import { blob, mixHex, polar, rgba, type Light, type LightField } from "./lights";
import type { ColorPair } from "./motifs";

/**
 * Motive für besondere Anlässe: die Saisons (dieselben Zeiträume wie im Shop), das OMA-Jubiläum und das
 * Sieger-Motiv. In der Mitte steht überall dieselbe Fläche für Bild und Name frei (`specialCenter`).
 */
export type SpecialKey = SeasonKey | "anniversary" | "victory";

export const SPECIALS: Record<SpecialKey, { label: string; colors: ColorPair }> = {
  winter: { label: "Winter", colors: { a: "#a5e3ff", b: "#6d8dff" } },
  valentine: { label: "Valentinstag", colors: { a: "#ff7aa8", b: "#ff3d5e" } },
  spring: { label: "Frühling", colors: { a: "#ffb3d1", b: "#8be28b" } },
  easter: { label: "Ostern", colors: { a: "#fde68a", b: "#c4a5ff" } },
  summer: { label: "Sommer", colors: { a: "#ffb347", b: "#ff4f87" } },
  autumn: { label: "Herbst", colors: { a: "#ffa23a", b: "#d9482b" } },
  halloween: { label: "Halloween", colors: { a: "#ff9a3c", b: "#8b5cf6" } },
  christmas: { label: "Weihnachten", colors: { a: "#ffd166", b: "#e0384f" } },
  newyear: { label: "Silvester", colors: { a: "#ffd86b", b: "#6bb8ff" } },
  anniversary: { label: "Jubiläum", colors: { a: "#ffd166", b: "#2dd4bf" } },
  victory: { label: "Sieg", colors: { a: "#ffd166", b: "#f59e0b" } },
};
export const isSpecial = (k: string): k is SpecialKey => k in SPECIALS;

/** Mittelpunkt für Bild, Mond, Sonne, Herz und Lorbeerkranz */
export const specialCenter = (w: number, h: number, key?: SpecialKey) => ({ x: w / 2, y: h * (h > w ? 0.42 : key === "victory" ? 0.355 : 0.4) });
/** Motive, bei denen in der Mitte etwas steht, in das der Name allein hineinpassen muss */
export const hasDisc = (k: SpecialKey) => k === "valentine" || k === "summer" || k === "halloween" || k === "victory";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
/** Wiederholbarer Zufall 0…1: Vorschau und Download sehen gleich aus */
const rnd = (i: number, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453; return v - Math.floor(v); };

export function specialField(key: SpecialKey, w: number, h: number, { a, b }: ColorPair): LightField {
  const u = Math.min(w, h) / 1000, c = specialCenter(w, h, key);
  const da = mixHex(a, "#000000", 0.3), db = mixHex(b, "#000000", 0.3);
  const B = (x: number, y: number, rx: number, ry: number, col: string, op: number) => blob(x, y, rx * u, ry * u, col, op);
  let lights: Light[];
  let bg0: LightField["bg0"] = [7, 7, 12], bg1: LightField["bg1"] = [18, 18, 28];
  switch (key) {
    case "winter":
      bg0 = [5, 9, 18]; bg1 = [16, 28, 50];
      lights = [B(w * 0.2, h * 0.1, 900, 500, b, 0.28), B(w * 0.8, h * 0.18, 800, 420, a, 0.16), B(w / 2, h, 1500, 380, db, 0.35)];
      break;
    case "christmas":
      bg0 = [6, 12, 14]; bg1 = [16, 32, 34];
      lights = [B(c.x, c.y, 620, 520, a, 0.17), B(w * 0.05, h * 0.6, 700, 700, db, 0.4), B(w * 0.95, h * 0.6, 700, 700, "#157a4a", 0.35)];
      break;
    case "newyear":
      bg0 = [5, 6, 16]; bg1 = [16, 18, 44];
      lights = [B(w * 0.2, h * 0.25, 620, 520, db, 0.35), B(w * 0.82, h * 0.22, 620, 520, da, 0.28), B(w / 2, h, 1600, 260, a, 0.2)];
      break;
    case "halloween":
      bg0 = [9, 6, 16]; bg1 = [28, 18, 44];
      lights = [B(c.x, c.y, 760, 640, a, 0.3), B(w * 0.05, h * 0.9, 900, 600, db, 0.45), B(w * 0.95, h * 0.9, 900, 600, db, 0.45)];
      break;
    case "summer":
      bg0 = [18, 8, 30]; bg1 = [44, 18, 56];
      lights = [B(c.x, c.y, 900, 560, b, 0.5), B(c.x, h * 0.66, 1800, 150, a, 0.4), B(w / 2, h, 1500, 320, db, 0.35)];
      break;
    case "autumn":
      bg0 = [14, 8, 7]; bg1 = [36, 20, 16];
      lights = [B(w * 0.1, h * 0.05, 1100, 800, da, 0.42), B(w * 0.92, h * 0.95, 1100, 800, db, 0.45), B(c.x, c.y, 600, 500, a, 0.1)];
      break;
    case "victory":
    case "anniversary":
      bg0 = [9, 8, 9]; bg1 = [30, 24, 18];
      lights = [B(c.x, c.y, 760, 640, da, 0.42), B(w * 0.5, h * 1.05, 1500, 420, db, 0.28), B(w * 0.1, h * 0.05, 700, 500, db, 0.18), B(w * 0.9, h * 0.05, 700, 500, da, 0.18)];
      break;
    default:
      lights = [B(w * 0.1, h * 0.1, 1100, 800, da, 0.4), B(w * 0.92, h * 0.95, 1100, 800, db, 0.4), B(c.x, c.y, 700, 560, b, 0.1)];
  }
  return { bg0, bg1, bgAt: [0.5, 0.42], lights };
}

// ── Formen (jeweils um 0/0, Größe r) ────────────────────────────────────────

function at(ctx: Ctx, x: number, y: number, rot: number, draw: () => void) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  draw();
  ctx.restore();
}
function heartPath(ctx: Ctx, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.95);
  ctx.bezierCurveTo(-r * 1.55, -r * 0.05, -r * 0.85, -r * 1.15, 0, -r * 0.42);
  ctx.bezierCurveTo(r * 0.85, -r * 1.15, r * 1.55, -r * 0.05, 0, r * 0.95);
  ctx.closePath();
}
function snowflake(ctx: Ctx, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const [x, y] = polar(0, 0, r, i * 60);
    ctx.moveTo(0, 0); ctx.lineTo(x, y);
    for (const k of [0.45, 0.72]) for (const s of [-1, 1]) {
      const [bx, by] = polar(0, 0, r * k, i * 60), [ex, ey] = polar(bx, by, r * 0.24, i * 60 + s * 55);
      ctx.moveTo(bx, by); ctx.lineTo(ex, ey);
    }
  }
  ctx.stroke();
}
function leaf(ctx: Ctx, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.bezierCurveTo(r * 0.85, -r * 0.5, r * 0.7, r * 0.5, 0, r * 0.8);
  ctx.bezierCurveTo(-r * 0.7, r * 0.5, -r * 0.85, -r * 0.5, 0, -r);
  ctx.fill();
  ctx.strokeStyle = "rgba(20,8,4,0.35)";
  ctx.lineWidth = r * 0.07;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.75); ctx.lineTo(0, r * 1.15);
  for (const k of [-0.3, 0.05, 0.4]) { ctx.moveTo(0, r * k); ctx.lineTo(r * 0.36, r * (k - 0.26)); ctx.moveTo(0, r * k); ctx.lineTo(-r * 0.36, r * (k - 0.26)); }
  ctx.stroke();
}
function blossom(ctx: Ctx, r: number, petal: string, core: string) {
  ctx.fillStyle = petal;
  for (let i = 0; i < 5; i++) at(ctx, 0, 0, (i * TAU) / 5, () => { ctx.beginPath(); ctx.ellipse(0, -r * 0.58, r * 0.36, r * 0.5, 0, 0, TAU); ctx.fill(); });
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, TAU); ctx.fill();
}
function bat(ctx: Ctx, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.12);
  ctx.lineTo(r * 0.09, -r * 0.3); ctx.lineTo(r * 0.15, -r * 0.1);
  ctx.quadraticCurveTo(r * 0.45, -r * 0.5, r, -r * 0.42);
  ctx.quadraticCurveTo(r * 0.82, -r * 0.1, r * 0.8, r * 0.12);
  ctx.quadraticCurveTo(r * 0.6, -r * 0.05, r * 0.46, r * 0.2);
  ctx.quadraticCurveTo(r * 0.3, r * 0.02, 0, r * 0.36);
  ctx.quadraticCurveTo(-r * 0.3, r * 0.02, -r * 0.46, r * 0.2);
  ctx.quadraticCurveTo(-r * 0.6, -r * 0.05, -r * 0.8, r * 0.12);
  ctx.quadraticCurveTo(-r * 0.82, -r * 0.1, -r, -r * 0.42);
  ctx.quadraticCurveTo(-r * 0.45, -r * 0.5, -r * 0.15, -r * 0.1);
  ctx.lineTo(-r * 0.09, -r * 0.3);
  ctx.closePath();
  ctx.fill();
}
function pumpkin(ctx: Ctx, r: number, glow: string) {
  for (const [dx, k] of [[-0.55, 0.62], [0.55, 0.62], [-0.28, 0.7], [0.28, 0.7], [0, 0.66]]) {
    const g = ctx.createRadialGradient(dx * r, -r * 0.2, 0, dx * r, 0, r);
    g.addColorStop(0, "#d9691c"); g.addColorStop(1, "#6b2708");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(dx * r, 0, r * k * 0.72, r * 0.72, 0, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = "#3c5a24";
  ctx.beginPath(); ctx.moveTo(-r * 0.09, -r * 0.62); ctx.lineTo(-r * 0.02, -r * 1); ctx.lineTo(r * 0.16, -r * 0.98); ctx.lineTo(r * 0.1, -r * 0.62); ctx.fill();
  ctx.fillStyle = mixHex(glow, "#fff3b0", 0.5);
  ctx.shadowColor = glow;
  ctx.shadowBlur = r * 0.5;
  ctx.beginPath();
  for (const s of [-1, 1]) { ctx.moveTo(s * r * 0.5, -r * 0.02); ctx.lineTo(s * r * 0.32, -r * 0.34); ctx.lineTo(s * r * 0.14, -r * 0.02); }
  ctx.moveTo(-r * 0.55, r * 0.14); ctx.lineTo(-r * 0.3, r * 0.26); ctx.lineTo(-r * 0.18, r * 0.16); ctx.lineTo(0, r * 0.28); ctx.lineTo(r * 0.18, r * 0.16);
  ctx.lineTo(r * 0.3, r * 0.26); ctx.lineTo(r * 0.55, r * 0.14); ctx.quadraticCurveTo(0, r * 0.78, -r * 0.55, r * 0.14);
  ctx.fill();
}
function egg(ctx: Ctx, r: number, base: string, deco: string, i: number) {
  const path = () => { ctx.beginPath(); ctx.moveTo(0, -r); ctx.bezierCurveTo(r * 0.62, -r, r * 0.86, r * 0.75, 0, r * 0.78); ctx.bezierCurveTo(-r * 0.86, r * 0.75, -r * 0.62, -r, 0, -r); };
  path(); ctx.fillStyle = base; ctx.fill();
  path(); ctx.clip();
  ctx.strokeStyle = ctx.fillStyle = deco;
  ctx.lineWidth = r * 0.1;
  if (i % 3 === 0) for (const y of [-0.35, 0, 0.35]) {
    ctx.beginPath();
    for (let k = -6; k <= 6; k++) ctx.lineTo(k * r * 0.16, r * (y + (k % 2 ? 0.08 : -0.08)));
    ctx.stroke();
  } else if (i % 3 === 1) for (let k = 0; k < 14; k++) { ctx.beginPath(); ctx.arc(r * (((k * 5) % 7) * 0.24 - 0.7), r * (Math.floor(k / 3) * 0.32 - 0.7), r * 0.08, 0, TAU); ctx.fill(); }
  else for (const y of [-0.3, 0.2]) { ctx.beginPath(); ctx.moveTo(-r, r * y); ctx.lineTo(r, r * (y + 0.12)); ctx.stroke(); }
  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.4, 0, 0, 0, r * 1.1);
  g.addColorStop(0, "rgba(255,255,255,0.35)"); g.addColorStop(0.5, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(10,4,20,0.5)");
  ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2);
}
function firework(ctx: Ctx, r: number, color: string, i: number) {
  const n = 22 + (i % 3) * 6;
  ctx.lineCap = "round";
  for (const [k, op] of [[1, 0.85], [0.62, 0.6]]) for (let j = 0; j < n; j++) {
    const t = (j / n) * TAU + k, end = r * k * (0.88 + rnd(j, i) * 0.16);
    const g = ctx.createLinearGradient(Math.cos(t) * end * 0.25, Math.sin(t) * end * 0.25, Math.cos(t) * end, Math.sin(t) * end);
    g.addColorStop(0, rgba(color, 0)); g.addColorStop(1, rgba(mixHex(color, "#ffffff", 0.25), op));
    ctx.strokeStyle = g;
    ctx.lineWidth = r * 0.013;
    ctx.beginPath(); ctx.moveTo(Math.cos(t) * end * 0.25, Math.sin(t) * end * 0.25); ctx.lineTo(Math.cos(t) * end, Math.sin(t) * end); ctx.stroke();
    ctx.fillStyle = rgba(mixHex(color, "#ffffff", 0.6), op);
    ctx.beginPath(); ctx.arc(Math.cos(t) * end, Math.sin(t) * end, r * 0.017, 0, TAU); ctx.fill();
  }
}
/** Hügel bzw. Bergkette am unteren Rand */
function ridge(ctx: Ctx, w: number, h: number, base: number, amp: number, step: number, seed: number, fill: string, sharp: boolean) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-step, h);
  let px = -step, py = base;
  ctx.lineTo(px, py);
  for (let i = 1; px < w + step; i++) {
    const x = -step + i * step, y = base - (i % 2 ? 1 : 0.15) * amp * (0.5 + rnd(i, seed) * 0.6);
    if (sharp) ctx.lineTo(x, y);
    else ctx.bezierCurveTo((px + x) / 2, py, (px + x) / 2, y, x, y);
    px = x; py = y;
  }
  ctx.lineTo(w + step, h);
  ctx.closePath();
  ctx.fill();
}
function firs(ctx: Ctx, w: number, h: number, u: number, size: number, step: number, seed: number, fill: string) {
  ctx.fillStyle = fill;
  for (let i = 0, x = -step / 2; x < w + step; x += step * (0.7 + rnd(i, seed) * 0.6), i++) {
    const s = size * u * (0.65 + rnd(i, seed + 1) * 0.6);
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const top = h - s + (s * k) / 4.6, half = s * (0.13 + k * 0.075);
      ctx.moveTo(x, top); ctx.lineTo(x + half, top + s * 0.36); ctx.lineTo(x - half, top + s * 0.36);
    }
    ctx.fill();
  }
}
/** Lose verteilte Teilchen; die Mitte (Bild und Name) bleibt frei. */
function scatter(w: number, h: number, u: number, density: number, clear: number, draw: (x: number, y: number, i: number, far: number) => void) {
  const c = specialCenter(w, h), n = Math.round(((w * h) / (u * u) / 1e6) * density);
  for (let i = 0; i < n; i++) {
    const x = rnd(i, 1) * w, y = rnd(i, 2) * h, dx = (x - c.x) / 1.15, dy = y - c.y - 80 * u, d = Math.hypot(dx, dy) / u;
    if (d > clear) draw(x, y, i, Math.min(1, (d - clear) / 260));
  }
}
function confetti(ctx: Ctx, w: number, h: number, u: number, colors: string[], density: number) {
  scatter(w, h, u, density, 400, (x, y, i, far) => at(ctx, x, y, rnd(i, 3) * TAU, () => {
    const s = (7 + rnd(i, 4) * 11) * u;
    ctx.fillStyle = rgba(colors[i % colors.length], (0.35 + rnd(i, 5) * 0.55) * far);
    if (i % 4 === 0) { ctx.beginPath(); ctx.arc(0, 0, s * 0.45, 0, TAU); ctx.fill(); } else ctx.fillRect(-s / 2, -s / 5, s, s / 2.5);
  }));
}

/** Zeichnet alles, was über dem Lichtfeld liegt. */
export function drawSpecialLines(ctx: Ctx, key: SpecialKey, w: number, h: number, { a, b }: ColorPair) {
  const u = Math.min(w, h) / 1000, c = specialCenter(w, h, key);
  const snow = (density: number) => scatter(w, h, u, density, 60, (x, y, i, far) => {
    ctx.fillStyle = `rgba(255,255,255,${(0.2 + rnd(i, 3) * 0.5) * (0.35 + far * 0.65)})`;
    ctx.beginPath(); ctx.arc(x, y, (1.4 + rnd(i, 4) * 3.4) * u, 0, TAU); ctx.fill();
  });
  ctx.save();
  switch (key) {
    case "winter":
      ridge(ctx, w, h, h - 130 * u, 230 * u, 190 * u, 3, "rgba(70,100,150,0.22)", true);
      ridge(ctx, w, h, h - 50 * u, 170 * u, 150 * u, 8, "rgba(18,32,58,0.85)", true);
      ctx.lineCap = "round";
      scatter(w, h * 0.92, u, 16, 380, (x, y, i, far) => at(ctx, x, y, rnd(i, 3), () => {
        const r = (22 + rnd(i, 4) * 48) * u;
        ctx.strokeStyle = rgba(i % 3 ? a : "#ffffff", (0.18 + rnd(i, 5) * 0.42) * far);
        ctx.lineWidth = r * 0.075;
        snowflake(ctx, r);
      }));
      snow(110);
      break;
    case "christmas": {
      firs(ctx, w, h, u, 330, 150, 2, "rgba(20,58,52,0.6)");
      firs(ctx, w, h, u, 210, 105, 6, "#07130f");
      snow(130);
      // Lichterkette am oberen Rand
      const spans = Math.max(2, Math.round(w / u / 480)), sw = w / spans, sag = 70 * u, top = 16 * u;
      const y = (t: number) => top + sag * 4 * t * (1 - t);
      ctx.strokeStyle = "rgba(8,20,16,0.95)";
      ctx.lineWidth = 4 * u;
      ctx.beginPath();
      for (let s = 0; s < spans; s++) for (let k = 0; k <= 20; k++) ctx.lineTo((s + k / 20) * sw, y(k / 20));
      ctx.stroke();
      const bulbs = [a, b, "#34d399", "#6bb8ff"];
      for (let s = 0; s < spans; s++) for (let k = 0; k < 7; k++) {
        const t = (k + 0.5) / 7, col = bulbs[(s * 7 + k) % 4];
        ctx.fillStyle = mixHex(col, "#ffffff", 0.35);
        ctx.shadowColor = col; ctx.shadowBlur = 34 * u;
        ctx.beginPath(); ctx.ellipse((s + t) * sw, y(t) + 15 * u, 8 * u, 12 * u, 0, 0, TAU); ctx.fill(); ctx.fill();
      }
      break;
    }
    case "newyear": {
      const p = h > w, spots = p
        ? [[0.22, 0.14, 210], [0.78, 0.19, 240], [0.5, 0.06, 130], [0.14, 0.75, 130], [0.86, 0.71, 150]]
        : [[0.13, 0.26, 230], [0.87, 0.28, 250], [0.28, 0.12, 120], [0.72, 0.11, 130], [0.06, 0.64, 120], [0.95, 0.68, 110]];
      spots.forEach(([x, y, r], i) => at(ctx, x * w, y * h, i, () => firework(ctx, r * u, [a, b, "#ff7ab6"][i % 3], i)));
      // Stadt am Horizont
      for (const [layer, fill] of [[0, "rgba(26,30,66,0.8)"], [1, "#070812"]] as const) for (let i = 0, x = 0; x < w; i++) {
        const bw = (34 + rnd(i, layer + 6) * 62) * u, bh = (layer ? 40 : 90) * u + rnd(i, layer + 8) * 110 * u;
        ctx.fillStyle = fill; ctx.fillRect(x, h - bh, bw + 1, bh);
        if (layer) for (let k = 0; k < 9; k++) if (rnd(i * 9 + k, 11) > 0.55) {
          ctx.fillStyle = rgba(a, 0.5);
          ctx.fillRect(x + bw * (0.18 + (k % 3) * 0.27), h - bh + (14 + Math.floor(k / 3) * 22) * u, 5 * u, 8 * u);
        }
        x += bw;
      }
      break;
    }
    case "valentine":
      scatter(w, h, u, 25, 420, (x, y, i, far) => at(ctx, x, y, (rnd(i, 3) - 0.5) * 0.9, () => {
        const r = (12 + rnd(i, 4) * 40) * u;
        heartPath(ctx, r);
        if (i % 3) { ctx.fillStyle = rgba(i % 2 ? a : b, (0.12 + rnd(i, 5) * 0.32) * far); ctx.fill(); }
        else { ctx.strokeStyle = rgba(a, 0.55 * far); ctx.lineWidth = r * 0.09; ctx.stroke(); }
      }));
      at(ctx, c.x, c.y + 24 * u, 0, () => {
        heartPath(ctx, 345 * u);
        ctx.lineJoin = "round";
        ctx.strokeStyle = b; ctx.lineWidth = 12 * u; ctx.shadowColor = b; ctx.shadowBlur = 70 * u; ctx.stroke(); ctx.stroke();
        ctx.shadowBlur = 0; ctx.strokeStyle = mixHex(a, "#ffffff", 0.55); ctx.lineWidth = 4 * u; ctx.stroke();
      });
      break;
    case "spring":
      scatter(w, h, u, 26, 400, (x, y, i, far) => at(ctx, x, y, rnd(i, 3) * TAU, () => {
        const r = (16 + rnd(i, 4) * 42) * u;
        ctx.globalAlpha = (0.3 + rnd(i, 5) * 0.6) * far;
        if (i % 5 < 2) { ctx.fillStyle = rgba(b, 0.75); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.26, r * 0.62, 0, 0, TAU); ctx.fill(); }
        else blossom(ctx, r, a, "#fff0b8");
      }));
      scatter(w, h, u, 40, 330, (x, y, i, far) => at(ctx, x, y, rnd(i, 7) * TAU, () => { ctx.fillStyle = rgba(a, 0.4 * far); ctx.beginPath(); ctx.ellipse(0, 0, 4 * u, 8 * u, 0, 0, TAU); ctx.fill(); }));
      break;
    case "easter": {
      scatter(w, h * 0.8, u, 14, 420, (x, y, i, far) => at(ctx, x, y, rnd(i, 3) * TAU, () => { ctx.globalAlpha = 0.45 * far; blossom(ctx, (12 + rnd(i, 4) * 22) * u, i % 2 ? a : b, "#ffffff"); }));
      ridge(ctx, w, h, h - 40 * u, 55 * u, 260 * u, 4, "#12301c", false);
      const cols = [a, b, "#8be2c4", "#ff9ec4", "#8cc8ff"], n = Math.round(w / u / 105);
      for (let i = 0; i < n; i++) if (rnd(i, 21) > 0.2) at(ctx, ((i + 0.5) / n) * w, h - (62 + rnd(i, 22) * 26) * u, (rnd(i, 23) - 0.5) * 0.7, () => egg(ctx, (40 + rnd(i, 24) * 22) * u, cols[i % 5], cols[(i + 2) % 5], i));
      ctx.strokeStyle = "#1f5230"; ctx.lineCap = "round"; ctx.lineWidth = 4 * u;
      ctx.beginPath();
      for (let i = 0, x = 0; x < w; x += 9 * u, i++) { const l = (26 + rnd(i, 25) * 40) * u; ctx.moveTo(x, h + 4 * u); ctx.quadraticCurveTo(x, h - l * 0.6, x + (rnd(i, 26) - 0.5) * 34 * u, h - l); }
      ctx.stroke();
      break;
    }
    case "summer": {
      const r = 300 * u, sea = h * 0.66;
      const g = ctx.createLinearGradient(0, c.y - r, 0, c.y + r);
      g.addColorStop(0, mixHex(a, "#fff2a8", 0.35)); g.addColorStop(0.55, a); g.addColorStop(1, b);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, w, c.y + r * 0.2);
      for (let i = 0; i < 6; i++) ctx.rect(0, c.y + r * (0.2 + i * 0.14) + (5 + i * 3) * u, w, r * 0.14 - (5 + i * 3) * u);
      ctx.clip();
      ctx.shadowColor = b; ctx.shadowBlur = 90 * u;
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.fillStyle = "rgba(12,6,30,0.72)";
      ctx.fillRect(0, sea, w, h - sea);
      ctx.lineCap = "round";
      for (let i = 0; i < 90; i++) {
        const t = rnd(i, 3), y = sea + (h - sea) * t * t + 4 * u, spread = 1 - t * 0.35, off = (rnd(i, 4) - 0.5) * 2, len = (30 + rnd(i, 5) * 110) * u * (0.4 + t);
        ctx.strokeStyle = rgba(i % 3 ? a : b, (0.5 - Math.abs(off) * 0.4) * 0.8 + 0.05); ctx.lineWidth = (1.5 + t * 3) * u;
        const x = c.x + off * Math.min(w * 0.5, 900 * u) * spread;
        ctx.beginPath(); ctx.moveTo(x - len / 2, y); ctx.lineTo(x + len / 2, y); ctx.stroke();
      }
      // Palmen an den Seiten
      ctx.fillStyle = ctx.strokeStyle = "#0b0616";
      for (const s of [-1, 1]) at(ctx, s < 0 ? w * 0.04 : w * 0.96, h, 0, () => {
        const tx = -s * 70 * u, ty = -h * (h > w ? 0.3 : 0.62);
        ctx.lineWidth = 20 * u;
        ctx.beginPath(); ctx.moveTo(0, 20 * u); ctx.quadraticCurveTo(s * 40 * u, ty * 0.5, tx, ty); ctx.stroke();
        for (let i = 0; i < 8; i++) at(ctx, tx, ty, (-200 + i * 32) * (Math.PI / 180), () => {
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(110 * u, -62 * u, 215 * u, 34 * u); ctx.quadraticCurveTo(110 * u, -14 * u, 0, 12 * u); ctx.fill();
        });
      });
      break;
    }
    case "autumn":
      scatter(w, h, u, 34, 390, (x, y, i, far) => at(ctx, x, y, rnd(i, 3) * TAU, () => {
        ctx.globalAlpha = (0.35 + rnd(i, 5) * 0.65) * far;
        ctx.fillStyle = [a, b, "#e8c04a", "#a33a1e"][i % 4];
        leaf(ctx, (18 + rnd(i, 4) * 46) * u);
      }));
      break;
    case "halloween": {
      const r = 300 * u, g = ctx.createRadialGradient(c.x - r * 0.3, c.y - r * 0.3, 0, c.x, c.y, r);
      g.addColorStop(0, mixHex(a, "#fff1cf", 0.7)); g.addColorStop(1, mixHex(a, "#5a2a10", 0.25));
      ctx.save(); ctx.shadowColor = a; ctx.shadowBlur = 120 * u; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, TAU); ctx.fill(); ctx.restore();
      ctx.fillStyle = "#0b0714";
      for (let i = 0; i < 15; i++) {
        const side = i % 2 ? 1 : -1, d = (330 + rnd(i, 3) * Math.max(120, w / u / 2 - 380)) * u, x = c.x + side * d, y = h * (0.06 + rnd(i, 4) * 0.5);
        at(ctx, x, y, (rnd(i, 5) - 0.5) * 0.7, () => bat(ctx, (28 + rnd(i, 6) * 52) * u));
      }
      ridge(ctx, w, h, h - 70 * u, 95 * u, 240 * u, 5, "rgba(30,16,52,0.95)", false);
      ridge(ctx, w, h, h - 20 * u, 60 * u, 200 * u, 9, "#0a0612", false);
      const xs = h > w ? [0.14, 0.86] : [0.07, 0.17, 0.85, 0.94];
      xs.forEach((x, i) => at(ctx, x * w, h - (58 + (i % 2) * 14) * u, 0, () => pumpkin(ctx, (62 + (i % 2) * 24) * u, a)));
      break;
    }
    case "anniversary":
      confetti(ctx, w, h, u, [a, b, "#ffffff", "#e0475a"], 70);
      for (let i = 0; i < 90; i++) {
        const [x, y] = polar(c.x, c.y, (255 + (i % 3) * 13) * u, (i * 360) / 90);
        ctx.fillStyle = rgba(i % 2 ? a : mixHex(a, "#ffffff", 0.5), 0.5 + rnd(i, 3) * 0.5);
        ctx.beginPath(); ctx.arc(x, y, (2.5 + rnd(i, 4) * 4) * u, 0, TAU); ctx.fill();
      }
      break;
    case "victory": {
      // Strahlen, Konfetti und Lorbeerkranz
      const reach = Math.hypot(w, h);
      for (let i = 0; i < 18; i++) {
        const t = (i / 18) * TAU, g = ctx.createRadialGradient(c.x, c.y, 200 * u, c.x, c.y, reach * 0.55);
        g.addColorStop(0, rgba(a, 0.13)); g.addColorStop(1, rgba(a, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + Math.cos(t) * reach, c.y + Math.sin(t) * reach); ctx.lineTo(c.x + Math.cos(t + 0.17) * reach, c.y + Math.sin(t + 0.17) * reach); ctx.fill();
      }
      confetti(ctx, w, h, u, [a, b, "#fff3c4"], 45);
      for (const s of [-1, 1]) for (let i = 0; i < 13; i++) for (const side of [-1, 1]) {
        const deg = 90 + s * (14 + i * 11.2), [x, y] = polar(c.x, c.y, (268 + side * 17) * u, deg);
        at(ctx, x, y, ((deg + (s > 0 ? 180 : 0)) * Math.PI) / 180 + side * s * -0.5, () => {
          const l = (46 - i * 1.3) * u, g = ctx.createLinearGradient(0, -l, 0, l);
          g.addColorStop(0, mixHex(a, "#ffffff", 0.45)); g.addColorStop(1, mixHex(b, "#000000", 0.35));
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(0, -l); ctx.quadraticCurveTo(l * 0.52, 0, 0, l); ctx.quadraticCurveTo(-l * 0.52, 0, 0, -l); ctx.fill();
        });
      }
      break;
    }
  }
  ctx.restore();
}
