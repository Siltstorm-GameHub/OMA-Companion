import { cardLayout, SHARE_FORMATS, type ShareFormat } from "@/lib/share-card/kinds";
import { journeyState, raceState, type RaceData } from "@/lib/share-card/series-race";
import { formatDecimal } from "@/lib/format-number";
import { CARD_FONT } from "./slide-canvas";

/**
 * Zeichnet das Platzierungs-Rennen (drawRace) und den eigenen Weg (drawJourney) auf einen Canvas — für die
 * Live-Vorschau und die Aufnahme (ReelPanel). Rahmen mit Kopf und Fuß kommt als fertiges Bild vom Server (?p=leer),
 * die Schrift ist die der Bildkarten: So geht die Animation nahtlos in die Folien über.
 */

export interface RaceImages { avatars: (HTMLImageElement | null)[] }

const load = (src: string | null) => new Promise<HTMLImageElement | null>(resolve => {
  if (!src) { resolve(null); return; }
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});

export async function loadRaceImages(data: RaceData): Promise<RaceImages> {
  return { avatars: await Promise.all(data.people.map(p => load(p.avatar))) };
}

const MEDALS = ["#fbbf24", "#d1d5db", "#d97706"];
const DIM = "rgba(255,255,255,0.6)";
const PAD = 80;

function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w), h, Math.min(r, Math.max(0, w) / 2));
}

/** Text, bei Bedarf mit … gekürzt */
function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, max: number) {
  let t = s;
  while (t.length > 2 && ctx.measureText(t).width > max) t = `${t.slice(0, -2).trimEnd()}…`;
  ctx.fillText(t, x, y);
}

/** Rahmen in voller Größe, der Inhalt im Layout der Karte (bei „short“ verkleinert) */
function onCard(ctx: CanvasRenderingContext2D, base: HTMLImageElement | null, format: ShareFormat, draw: (inner: "story" | "post") => void) {
  const { width, height } = SHARE_FORMATS[format], layout = cardLayout(format);
  ctx.globalAlpha = 1;
  if (base) ctx.drawImage(base, 0, 0, width, height);
  else { ctx.fillStyle = "#0f0d1c"; ctx.fillRect(0, 0, width, height); }
  ctx.save();
  ctx.transform(layout.scale, 0, 0, layout.scale, layout.x, layout.y);
  draw(layout.format);
  ctx.restore();
}

export const drawRace = (ctx: CanvasRenderingContext2D, data: RaceData, images: RaceImages, base: HTMLImageElement | null, format: ShareFormat, t: number) =>
  onCard(ctx, base, format, inner => race(ctx, data, images, inner, t));
export const drawJourney = (ctx: CanvasRenderingContext2D, data: RaceData, images: RaceImages, base: HTMLImageElement | null, format: ShareFormat, t: number) =>
  onCard(ctx, base, format, inner => journey(ctx, data, images, inner, t));

type SetFont = (size: number, weight?: number) => void;

/** Titel und Zeitleiste; liefert den freien Bereich darunter */
function drawFrame(ctx: CanvasRenderingContext2D, data: RaceData, format: "story" | "post", step: number): { top: number; bottom: number; font: SetFont } {
  const f = SHARE_FORMATS[format];
  const story = format === "story";
  const { width: W, height: H } = f;
  const font: SetFont = (size, weight = 700) => { ctx.font = `${weight} ${size}px ${CARD_FONT}`; };

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  let y = f.safeTop + (story ? 10 : 0) + 84 + (story ? 92 : 78);
  // Lange Namen erst verkleinern, dann kürzen
  let titleSize = story ? 66 : 58;
  font(titleSize, 800);
  while (titleSize > 40 && ctx.measureText(data.title).width > W - 2 * PAD) font(titleSize -= 2, 800);
  ctx.fillStyle = "#fff"; text(ctx, data.title, PAD, y, W - 2 * PAD);
  y += story ? 54 : 48;
  // Rechts steht, was die Zahlen bedeuten
  ctx.textAlign = "right"; ctx.fillStyle = DIM; font(28, 600);
  text(ctx, data.unit, W - PAD, y, 260);
  const unitW = Math.min(260, ctx.measureText(data.unit).width);
  ctx.textAlign = "left"; font(32, 600);
  text(ctx, `${data.subtitle}  ·  ${data.steps[step].label}`, PAD, y, W - 2 * PAD - unitW - 30);

  // Zeitleiste: ein Abschnitt je Termin bzw. Match
  y += 30;
  const n = data.steps.length, gap = n > 30 ? 2 : 6, seg = (W - 2 * PAD - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i <= step ? data.accent : "rgba(255,255,255,0.14)";
    box(ctx, PAD + i * (seg + gap), y, seg, 10, 5); ctx.fill();
  }
  y += story ? 52 : 40;

  // Fuß wie in frame.tsx: QR-Code, Innenabstand und Rand
  const bottom = H - f.safeBottom - (story ? 20 + 242 : 202);
  return { top: y, bottom, font };
}

function race(ctx: CanvasRenderingContext2D, data: RaceData, images: RaceImages, format: "story" | "post", t: number) {
  const { width: W } = SHARE_FORMATS[format];
  const story = format === "story";
  const visible = story ? 8 : 6;
  const st = raceState(data, t, visible);
  const { top: y, bottom, font } = drawFrame(ctx, data, format, st.step);

  const rowH = (bottom - (story ? 34 : 26) - y) / visible;
  const h = rowH - 12, av = Math.min(h - 14, 84);
  // Ist weniger besser, hat der kleinste Wert den längsten Balken
  const share = (v: number) => Math.min(1, Math.max(0, data.low ? (v > 0 ? st.min / v : 1) : v / st.max));
  // Wer aufsteigt, zieht vorn vorbei
  for (const it of [...st.items].sort((a, b) => b.slot - a.slot)) {
    const p = data.people[it.p];
    const ry = y + it.slot * rowH;
    const win = st.outro && data.finished && it.rank === 1;
    ctx.globalAlpha = it.alpha;
    box(ctx, PAD, ry, W - 2 * PAD, h, 24); ctx.fillStyle = "#171527"; ctx.fill();
    ctx.save(); box(ctx, PAD, ry, W - 2 * PAD, h, 24); ctx.clip();
    ctx.fillStyle = win ? "rgba(251,191,36,0.34)" : p.me ? "rgba(45,212,191,0.34)" : alpha(data.accent, 0.24);
    ctx.fillRect(PAD, ry, (W - 2 * PAD) * share(it.points), h);
    ctx.restore();
    if (win || p.me) { box(ctx, PAD, ry, W - 2 * PAD, h, 24); ctx.strokeStyle = win ? "#fbbf24" : "rgba(45,212,191,0.7)"; ctx.lineWidth = 3; ctx.stroke(); }

    const mid = ry + h / 2, medal = MEDALS[it.rank - 1] ?? DIM;
    ctx.textAlign = "center"; ctx.fillStyle = medal; font(it.rank > 99 ? 28 : 40, 800); ctx.fillText(String(it.rank), PAD + 50, mid + 14);
    const ax = PAD + 100 + av / 2;
    ctx.save();
    ctx.beginPath(); ctx.arc(ax, mid, av / 2, 0, Math.PI * 2); ctx.clip();
    const img = images.avatars[it.p];
    if (img) ctx.drawImage(img, ax - av / 2, mid - av / 2, av, av);
    else { ctx.fillStyle = "#2b2840"; ctx.fillRect(ax - av / 2, mid - av / 2, av, av); ctx.fillStyle = "#fff"; font(av * 0.42, 800); ctx.fillText(p.name.slice(0, 1).toUpperCase(), ax, mid + av * 0.15); }
    ctx.restore();
    ctx.beginPath(); ctx.arc(ax, mid, av / 2, 0, Math.PI * 2); ctx.strokeStyle = medal; ctx.lineWidth = 4; ctx.stroke();

    // Punkte und gewonnene/verlorene Plätze rechts
    ctx.textAlign = "right"; ctx.fillStyle = "#fff"; font(36, 800);
    const pts = st.moving ? String(Math.round(it.points)) : formatDecimal(it.points);
    ctx.fillText(pts, W - PAD - 28, mid + 13);
    const ptsW = ctx.measureText(pts).width;
    let right = W - PAD - 28 - ptsW - 24;
    if (it.delta && !st.outro) {
      font(28); ctx.fillStyle = it.delta > 0 ? "#4ade80" : "#fca5a5";
      const d = `${it.delta > 0 ? "▲" : "▼"} ${Math.abs(it.delta)}`;
      ctx.fillText(d, right, mid + 10); right -= ctx.measureText(d).width + 20;
    }
    ctx.textAlign = "left"; ctx.fillStyle = "#fff"; font(36);
    const nx = PAD + 100 + av + 24;
    text(ctx, p.name, nx, mid + 13, right - nx);
    ctx.globalAlpha = 1;
  }
}

/** Eigener Weg: großer Platz oben, darunter die Linie der eigenen Platzierungen */
function journey(ctx: CanvasRenderingContext2D, data: RaceData, images: RaceImages, format: "story" | "post", t: number) {
  const st = journeyState(data, t);
  if (!st) return;
  const { width: W } = SHARE_FORMATS[format];
  const story = format === "story";
  const TEAL = "#2dd4bf";
  const me = data.people.findIndex(p => p.me);
  const { top, bottom, font } = drawFrame(ctx, data, format, st.step);

  // Person und Platz
  const cardH = story ? 260 : 210, av = cardH - 70;
  box(ctx, PAD, top, W - 2 * PAD, cardH, 32); ctx.fillStyle = "#171527"; ctx.fill();
  ctx.strokeStyle = "rgba(45,212,191,0.6)"; ctx.lineWidth = 3; ctx.stroke();
  const ax = PAD + 35 + av / 2, mid = top + cardH / 2;
  ctx.save(); ctx.beginPath(); ctx.arc(ax, mid, av / 2, 0, Math.PI * 2); ctx.clip();
  const img = images.avatars[me];
  if (img) ctx.drawImage(img, ax - av / 2, mid - av / 2, av, av);
  else { ctx.fillStyle = "#2b2840"; ctx.fillRect(ax - av / 2, mid - av / 2, av, av); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; font(av * 0.42, 800); ctx.fillText(data.people[me].name.slice(0, 1).toUpperCase(), ax, mid + av * 0.15); }
  ctx.restore();
  ctx.beginPath(); ctx.arc(ax, mid, av / 2, 0, Math.PI * 2); ctx.strokeStyle = TEAL; ctx.lineWidth = 6; ctx.stroke();

  const right = W - PAD - 40;
  ctx.textAlign = "right"; ctx.fillStyle = (st.rank && MEDALS[st.rank - 1]) || "#fff"; font(story ? 130 : 110, 800);
  const place = st.rank ? `${st.rank}.` : "–";
  ctx.fillText(place, right, mid + (story ? 30 : 24));
  const placeW = Math.max(150, ctx.measureText(place).width);
  ctx.fillStyle = DIM; font(26, 600); ctx.fillText(st.rank ? `von ${st.total}` : "noch nicht dabei", right, mid + (story ? 84 : 72));
  ctx.textAlign = "left";
  const nx = ax + av / 2 + 30, nw = right - placeW - 40 - nx;
  ctx.fillStyle = "#fff"; font(46, 800); text(ctx, data.people[me].name, nx, mid - 12, nw);
  const moved = st.delta && !st.outro ? `${st.delta > 0 ? "▲" : "▼"} ${Math.abs(st.delta)}` : "";
  ctx.fillStyle = DIM; font(32, 600);
  const pts = `${st.pos % 1 && !data.low ? Math.round(st.points) : formatDecimal(st.points)} ${data.unit}`;
  if (st.rank) text(ctx, pts, nx, mid + 42, nw - (moved ? 100 : 0));
  if (moved && st.delta) {
    const x = nx + Math.min(nw - 100, ctx.measureText(pts).width) + 24;
    ctx.fillStyle = st.delta > 0 ? "#4ade80" : "#fca5a5"; font(30); ctx.fillText(moved, x, mid + 42);
  }

  // Linie: oben Platz 1. Die Skala reicht bis zum schlechtesten eigenen Platz
  const known = st.ranks.filter((r): r is number => r !== null);
  const worst = Math.max(3, ...known);
  const cx = PAD + 74, cw = W - PAD - 40 - cx;
  const cy = top + cardH + (story ? 70 : 54), ch = bottom - (story ? 80 : 60) - cy;
  const X = (i: number) => cx + (st.ranks.length < 2 ? 0 : (cw * i) / (st.ranks.length - 1));
  const Y = (r: number) => cy + (ch * (r - 1)) / (worst - 1);
  const every = Math.ceil(worst / (story ? 8 : 6));
  ctx.textAlign = "right"; font(26, 700);
  for (let r = 1; r <= worst; r += every) {
    ctx.strokeStyle = r === 1 ? "rgba(251,191,36,0.45)" : "rgba(255,255,255,0.10)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, Y(r)); ctx.lineTo(cx + cw, Y(r)); ctx.stroke();
    ctx.fillStyle = r === 1 ? "#fbbf24" : DIM; ctx.fillText(`${r}.`, cx - 22, Y(r) + 9);
  }
  const points: { x: number; y: number; rank: number; at: number }[] = [];
  st.ranks.forEach((r, i) => { if (r !== null) points.push({ x: X(i), y: Y(r), rank: r, at: i }); });
  const done = points.filter(p => p.at <= st.pos);
  let tip = done[done.length - 1];
  const next = points[done.length];
  ctx.strokeStyle = TEAL; ctx.lineWidth = 10; ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.beginPath();
  done.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  if (tip && next) {
    const k = (st.pos - tip.at) / (next.at - tip.at);
    tip = { ...tip, x: tip.x + (next.x - tip.x) * k, y: tip.y + (next.y - tip.y) * k };
    ctx.lineTo(tip.x, tip.y);
  }
  ctx.stroke();
  const dot = (x: number, y: number, r: number, color: string) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = "#0f0d1c"; ctx.lineWidth = 4; ctx.stroke();
  };
  if (points.length <= 20) for (const p of done) dot(p.x, p.y, 11, MEDALS[p.rank - 1] ?? TEAL);
  if (tip) dot(tip.x, tip.y, 20, st.outro ? MEDALS[tip.rank - 1] ?? TEAL : TEAL);
  ctx.textAlign = "left";
}
