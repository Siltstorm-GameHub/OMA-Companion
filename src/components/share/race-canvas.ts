import { SHARE_FORMATS, type ShareFormat } from "@/lib/share-card/kinds";
import { raceState, type RaceData } from "@/lib/share-card/series-race";
import { formatDecimal } from "@/lib/format-number";

/**
 * Zeichnet das Platzierungs-Rennen einer Reihe auf einen Canvas — für die Live-Vorschau und die Aufnahme
 * (ReelPanel). Aufbau wie die Bildkarten (lib/share-card/frame.tsx): Kopf, Inhalt, Fuß mit QR-Code,
 * in Storys innerhalb der sicheren Zone.
 */

export interface RaceImages { logo: HTMLImageElement | null; qr: HTMLImageElement | null; avatars: (HTMLImageElement | null)[] }

const load = (src: string | null) => new Promise<HTMLImageElement | null>(resolve => {
  if (!src) { resolve(null); return; }
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});

export async function loadRaceImages(data: RaceData): Promise<RaceImages> {
  const [logo, qr, ...avatars] = await Promise.all([load("/brand/logo-256.png"), load(data.qr), ...data.people.map(p => load(p.avatar))]);
  return { logo, qr, avatars };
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

export function drawRace(ctx: CanvasRenderingContext2D, data: RaceData, images: RaceImages, format: ShareFormat, t: number, family: string) {
  const f = SHARE_FORMATS[format];
  const story = format === "story";
  const { width: W, height: H } = f;
  const font = (size: number, weight = 700) => { ctx.font = `${weight} ${size}px ${family}`; };
  const visible = story ? 8 : 6;
  const st = raceState(data, t, visible);

  ctx.globalAlpha = 1;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, "#06080f"); bg.addColorStop(0.55, "#0f0d1c"); bg.addColorStop(1, "#0c0a16");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(200, H * 0.45, 0, 200, H * 0.45, 620);
  glow.addColorStop(0, alpha(data.accent, 0.26)); glow.addColorStop(1, alpha(data.accent, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Kopf
  let y = f.safeTop + (story ? 10 : 0);
  if (images.logo) { ctx.save(); box(ctx, PAD, y, 84, 84, 20); ctx.clip(); ctx.drawImage(images.logo, PAD, y, 84, 84); ctx.restore(); }
  ctx.fillStyle = "#fff"; font(30, 800); ctx.fillText("OLD MASTERS ALLY", PAD + 106, y + 36);
  ctx.fillStyle = data.accent; font(26); ctx.fillText(st.outro && data.finished ? "ENDSTAND" : "DER WEG AN DIE SPITZE", PAD + 106, y + 72);
  y += 84 + (story ? 92 : 78);
  // Lange Namen erst verkleinern, dann kürzen
  let titleSize = story ? 66 : 58;
  font(titleSize, 800);
  while (titleSize > 40 && ctx.measureText(data.title).width > W - 2 * PAD) font(titleSize -= 2, 800);
  ctx.fillStyle = "#fff"; text(ctx, data.title, PAD, y, W - 2 * PAD);
  y += story ? 54 : 48;
  ctx.fillStyle = DIM; font(32, 600);
  text(ctx, `${data.subtitle}  ·  ${data.steps[st.step].label}`, PAD, y, W - 2 * PAD);

  // Zeitleiste: ein Abschnitt je Termin
  y += 30;
  const n = data.steps.length, gap = n > 30 ? 2 : 6, seg = (W - 2 * PAD - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i <= st.step ? data.accent : "rgba(255,255,255,0.14)";
    box(ctx, PAD + i * (seg + gap), y, seg, 10, 5); ctx.fill();
  }
  y += story ? 52 : 40;

  // Zeilen
  const footH = story ? 200 : 170;
  const footY = H - f.safeBottom - (story ? 20 : 0) - footH;
  const rowH = (footY - (story ? 34 : 26) - y) / visible;
  const h = rowH - 12, av = Math.min(h - 14, 84);
  // Wer aufsteigt, zieht vorn vorbei
  for (const it of [...st.items].sort((a, b) => b.slot - a.slot)) {
    const p = data.people[it.p];
    const ry = y + it.slot * rowH;
    const win = st.outro && data.finished && it.rank === 1;
    ctx.globalAlpha = it.alpha;
    box(ctx, PAD, ry, W - 2 * PAD, h, 24); ctx.fillStyle = "#171527"; ctx.fill();
    ctx.save(); box(ctx, PAD, ry, W - 2 * PAD, h, 24); ctx.clip();
    ctx.fillStyle = win ? "rgba(251,191,36,0.34)" : p.me ? "rgba(45,212,191,0.34)" : alpha(data.accent, 0.24);
    ctx.fillRect(PAD, ry, (W - 2 * PAD) * Math.max(0, it.points) / st.max, h);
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

  // Fuß
  box(ctx, PAD, footY, W - 2 * PAD, footH, 32); ctx.fillStyle = "#1a1828"; ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.10)"; ctx.lineWidth = 2; ctx.stroke();
  const q = footH - 40;
  if (images.qr) ctx.drawImage(images.qr, PAD + 20, footY + 20, q, q);
  const fx = PAD + (images.qr ? q + 52 : 32);
  const winners = data.steps[n - 1].rows.filter(r => r.rank === 1).map(r => data.people[r.p].name);
  ctx.fillStyle = "#fff"; font(36, 800);
  text(ctx, st.outro && data.finished && winners.length ? `Gewonnen: ${winners.join(" & ")}` : data.finished ? "Schau dir die Reihe an" : "Spiel beim nächsten Termin mit", fx, footY + footH / 2 - 4, W - PAD - 28 - fx);
  ctx.fillStyle = DIM; font(25, 500); text(ctx, data.link, fx, footY + footH / 2 + 40, W - PAD - 28 - fx);
}
