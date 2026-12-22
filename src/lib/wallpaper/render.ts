import { getCosmeticOf } from "@/lib/cosmetics/catalog";
import {
  TEAM_CELL_W, gradientStops, photoFillsBackground, resolveDim, resolveFrame, resolveLayout, resolveShape, teamArea, teamCellH, teamGrid,
  type Box, type ElementKey, type FontKey, type PhotoShape, type TextPlacement, type WallpaperDesign,
} from "./design";
import { drawLightField, mixHex, rgba } from "./lights";
import { drawMotifLines, drawStandardLines, hexPoints, motifField, standardField } from "./motifs";

/**
 * Zeichnet ein Wallpaper auf ein Canvas — komplett im Browser, Bilder verlassen das Gerät nicht.
 * Zwei Ebenen, damit das Verschieben flüssig bleibt: `drawBackdrop` (Hintergrund) und `drawElements`
 * (Bild, Name, Logo; liefert deren Umrisse für die Auswahl in der Vorschau).
 */
type Ctx = CanvasRenderingContext2D;
export type Img = HTMLImageElement;

export type WallpaperImages = {
  photo: Img | null;
  logo: Img | null;
  scene: Img | null;
  /** Embleme der Wanderpokale nach Schlüssel */
  trophies: Record<string, Img>;
  /** Mitglieder des gewählten Teams (Bild null = keins vorhanden oder noch nicht geladen) */
  members: { name: string; photo: Img | null }[];
};
export type WallpaperTeam = { id: string; name: string; members: { name: string; avatar: string | null }[] };
export type WallpaperWin = { id: string; label: string; title: string; detail: string; trophy: string | null };
/** Angaben aus dem Profil; angezeigt wird nur, was im Design eingeschaltet ist. */
export type WallpaperProfile = {
  rank: number | null;
  title: string | null;
  teams: WallpaperTeam[];
  wins: WallpaperWin[];
  trophies: { key: string; title: string; icon: string }[];
  frame: string | null;
  aura: string | null;
  nameColor: string | null;
};
export type FontFamilies = { display: string; sans: string };

const INK = "#0B1120";
const PAPER = "#F7F7F5";
const TAU = Math.PI * 2;

// ── Hintergrund ─────────────────────────────────────────────────────────────

function drawCover(ctx: Ctx, img: Img, x: number, y: number, w: number, h: number, zoom = 1, ox = 0, oy = 0) {
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const scale = Math.max(w / iw, h / ih) * zoom;
  const sw = w / scale, sh = h / scale;
  ctx.drawImage(img, ((iw - sw) / 2) * (1 + ox), ((ih - sh) / 2) * (1 + oy), sw, sh, x, y, w, h);
}

/** Weichzeichnen per Verkleinern und Hochskalieren (geht auch ohne ctx.filter, z. B. Safari). */
function drawBlurredCover(ctx: Ctx, img: Img, w: number, h: number) {
  const small = document.createElement("canvas");
  const s = 80 / Math.max(w, h);
  small.width = Math.max(8, Math.round(w * s));
  small.height = Math.max(8, Math.round(h * s));
  const sctx = small.getContext("2d")!;
  sctx.imageSmoothingQuality = "high";
  drawCover(sctx, img, 0, 0, small.width, small.height, 1.15);
  ctx.drawImage(small, 0, 0, w, h);
}

function vignette(ctx: Ctx, w: number, h: number, a: number) {
  const r = Math.hypot(w, h) / 2;
  const g = ctx.createRadialGradient(w / 2, h / 2, r * 0.35, w / 2, h / 2, r);
  g.addColorStop(0, "rgba(5,8,15,0)");
  g.addColorStop(1, `rgba(5,8,15,${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function placeholder(ctx: Ctx, x: number, y: number, w: number, h: number, accent: string) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, mixHex(accent, INK, 0.35));
  g.addColorStop(1, "#1E293B");
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

function drawSplit(ctx: Ctx, d: WallpaperDesign, photo: Img | null, w: number, h: number, u: number) {
  const p = h > w, slant = 160 * u, edge = p ? h * 0.55 : w * 0.52;
  ctx.save();
  ctx.beginPath();
  if (p) { ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w, edge - slant); ctx.lineTo(0, edge + slant); }
  else { ctx.moveTo(0, 0); ctx.lineTo(edge + slant, 0); ctx.lineTo(edge - slant, h); ctx.lineTo(0, h); }
  ctx.closePath();
  ctx.clip();
  const pw = p ? w : edge + slant, ph = p ? edge + slant : h;
  if (photo) drawCover(ctx, photo, 0, 0, pw, ph, d.zoom, d.offsetX, d.offsetY);
  else placeholder(ctx, 0, 0, pw, ph, d.colors.a);
  const shade = p ? ctx.createLinearGradient(0, 0, 0, h * 0.7) : ctx.createLinearGradient(0, 0, w * 0.6, 0);
  shade.addColorStop(0, "rgba(5,8,15,0)");
  shade.addColorStop(1, "rgba(5,8,15,0.45)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  ctx.save();
  const g = p ? ctx.createLinearGradient(0, 0, w, 0) : ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.25, d.colors.a);
  g.addColorStop(0.75, d.colors.b);
  ctx.strokeStyle = g;
  ctx.shadowColor = rgba(mixHex(d.colors.a, d.colors.b, 0.5), 0.8);
  ctx.shadowBlur = 40 * u;
  ctx.lineWidth = 14 * u;
  ctx.beginPath();
  if (p) { ctx.moveTo(0, edge + slant + 30 * u); ctx.lineTo(w, edge - slant + 30 * u); }
  else { ctx.moveTo(edge + slant + 30 * u, 0); ctx.lineTo(edge - slant + 30 * u, h); }
  ctx.stroke();
  ctx.restore();
}

function drawMosaic(ctx: Ctx, d: WallpaperDesign, photo: Img | null, w: number, h: number, u: number) {
  const tile = 150 * u, step = tile + 36 * u, span = Math.hypot(w, h) / 2 + step;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-Math.PI / 12);
  for (let y = -span, row = 0; y < span; y += step, row++) for (let x = -span + (row % 2 ? step / 2 : 0); x < span; x += step) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, tile / 2, 0, TAU);
    ctx.clip();
    ctx.globalAlpha = 0.5;
    if (photo) drawCover(ctx, photo, x - tile / 2, y - tile / 2, tile, tile, d.zoom, d.offsetX, d.offsetY);
    else placeholder(ctx, x - tile / 2, y - tile / 2, tile, tile, d.colors.a);
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = rgba(d.colors.a, 0.14);
  ctx.fillRect(0, 0, w, h);
  const c = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.min(w, h) * 0.75);
  c.addColorStop(0, "rgba(5,8,15,0.92)");
  c.addColorStop(0.55, "rgba(5,8,15,0.7)");
  c.addColorStop(1, "rgba(5,8,15,0.15)");
  ctx.fillStyle = c;
  ctx.fillRect(0, 0, w, h);
}

export function drawBackdrop(ctx: Ctx, w: number, h: number, d: WallpaperDesign, im: Pick<WallpaperImages, "photo" | "scene">) {
  const u = Math.min(w, h) / 1000, bg = d.background;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (bg.kind === "motif") {
    drawLightField(ctx, w, h, motifField(bg.key, w, h, d.colors));
    drawMotifLines(ctx, bg.key, w, h, d.colors);
  } else if (bg.kind === "scene" && im.scene) {
    drawCover(ctx, im.scene, 0, 0, w, h);
  } else if (bg.kind === "photo" && im.photo) {
    drawBlurredCover(ctx, im.photo, w, h);
  } else {
    drawLightField(ctx, w, h, standardField(w, h, d.colors));
    drawStandardLines(ctx, w, h);
  }
  if (d.layout === "split") drawSplit(ctx, d, im.photo, w, h, u);
  if (d.layout === "mosaic") drawMosaic(ctx, d, im.photo, w, h, u);
  const dim = resolveDim(d);
  if (dim > 0) { ctx.fillStyle = `rgba(5,8,15,${dim})`; ctx.fillRect(0, 0, w, h); }
  if (bg.kind !== "motif" && d.layout !== "signature" && d.layout !== "split") vignette(ctx, w, h, 0.5);
  ctx.restore();
}

// ── Profilbild ──────────────────────────────────────────────────────────────

function shapePath(ctx: Ctx, shape: PhotoShape, cx: number, cy: number, r: number) {
  ctx.beginPath();
  if (shape === "hex") {
    hexPoints(cx, cy, r).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  } else if (shape === "rounded") {
    const k = r * 0.24, x0 = cx - r, y0 = cy - r, x1 = cx + r, y1 = cy + r;
    ctx.moveTo(x0 + k, y0);
    ctx.arcTo(x1, y0, x1, y1, k); ctx.arcTo(x1, y1, x0, y1, k); ctx.arcTo(x0, y1, x0, y0, k); ctx.arcTo(x0, y0, x1, y0, k);
    ctx.closePath();
  } else ctx.arc(cx, cy, r, 0, TAU);
}

/** Aura aus dem Shop als Standbild: derselbe Effekt außerhalb des Rahmens, nur ohne Bewegung. */
function drawAura(ctx: Ctx, id: string, shape: PhotoShape, cx: number, cy: number, r: number) {
  const a = getCosmeticOf(id, "aura");
  if (!a) return;
  const c2 = a.color2 ?? a.color;
  ctx.save();
  const halo = (color: string, reach: number, alpha: number) => {
    const g = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r * reach);
    g.addColorStop(0, rgba(color, alpha));
    g.addColorStop(0.45, rgba(color, alpha * 0.35));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * reach, 0, TAU);
    ctx.fill();
  };
  switch (a.kind) {
    case "glow": halo(a.color, 1.6, 0.7); break;
    case "pulse": halo(a.color, 1.75, 0.85); break;
    case "ripple":
      halo(a.color, 1.4, 0.35);
      [1.2, 1.36, 1.54].forEach((k, i) => {
        shapePath(ctx, shape, cx, cy, r * k);
        ctx.strokeStyle = rgba(a.color, 0.65 - i * 0.2);
        ctx.lineWidth = r * 0.022;
        ctx.stroke();
      });
      break;
    case "orbit":
      halo(a.color, 1.35, 0.3);
      ctx.strokeStyle = rgba(a.color, 0.4);
      ctx.lineWidth = r * 0.012;
      ctx.beginPath(); ctx.arc(cx, cy, r * 1.28, 0, TAU); ctx.stroke();
      [[-0.6, a.color], [Math.PI - 0.6, c2]].forEach(([t, color]) => {
        ctx.fillStyle = ctx.shadowColor = color as string;
        ctx.shadowBlur = r * 0.16;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(t as number) * r * 1.28, cy + Math.sin(t as number) * r * 1.28, r * 0.06, 0, TAU);
        ctx.fill();
      });
      break;
    case "sparkle":
      halo(a.color, 1.4, 0.3);
      for (let i = 0; i < 26; i++) {
        const t = i * 2.39996, k = r * (1.16 + ((i * 37) % 40) / 100), s = r * (0.018 + ((i * 13) % 5) / 130);
        const x = cx + Math.cos(t) * k, y = cy + Math.sin(t) * k;
        ctx.fillStyle = ctx.shadowColor = i % 2 ? a.color : c2;
        ctx.shadowBlur = s * 3;
        ctx.beginPath();
        for (let j = 0; j < 8; j++) {
          const q = (j * Math.PI) / 4, e = j % 2 ? s * 0.35 : s * 1.5;
          ctx.lineTo(x + Math.cos(q) * e, y + Math.sin(q) * e);
        }
        ctx.fill();
      }
      break;
    case "flame":
      halo(a.color, 1.7, 0.7);
      ctx.shadowColor = a.color;
      ctx.shadowBlur = r * 0.12;
      for (const [reach, color, alpha] of [[1.34, a.color, 0.75], [1.2, c2, 0.8]] as const) {
        ctx.beginPath();
        for (let i = 0; i <= 180; i++) {
          const t = (i / 180) * TAU, wave = Math.abs(Math.sin(t * 9 + Math.sin(t * 3))) * (0.6 + 0.4 * Math.sin(t * 4 + 1));
          const k = r * (1.02 + (reach - 1.02) * (0.35 + 0.65 * Math.max(0, wave)));
          ctx.lineTo(cx + Math.cos(t) * k, cy + Math.sin(t) * k);
        }
        ctx.closePath();
        ctx.fillStyle = rgba(color, alpha);
        ctx.fill();
      }
      break;
  }
  ctx.restore();
}

function drawPhoto(ctx: Ctx, d: WallpaperDesign, img: Img | null, prof: WallpaperProfile, cx: number, cy: number, size: number): Box {
  const shape = resolveShape(d), frame = resolveFrame(d), { a, b } = d.colors;
  if (shape === "free" && img) {
    // Freigestelltes Bild ohne Beschnitt; die Rahmen wirken als Leuchten um die Kontur
    const k = (size * d.zoom) / Math.max(img.naturalWidth, img.naturalHeight);
    const w = img.naturalWidth * k, h = img.naturalHeight * k;
    ctx.save();
    const glow = frame === "none" ? null : frame === "split" ? [a, b] : [a];
    for (const [i, color] of (glow ?? ["#000000"]).entries()) {
      ctx.shadowColor = rgba(color, glow ? 0.9 : 0.5);
      ctx.shadowBlur = size * 0.09;
      if (glow && glow.length > 1) ctx.shadowOffsetX = (i ? 1 : -1) * size * 0.03;
      ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
    }
    ctx.restore();
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }

  const r = size / 2, lw = Math.max(1, size * 0.016);
  if (d.aura && prof.aura) drawAura(ctx, prof.aura, shape, cx, cy, r);

  ctx.save();
  if (frame === "none" || frame === "line") {
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = size * 0.1;
  }
  shapePath(ctx, shape, cx, cy, r);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.restore();

  ctx.save();
  shapePath(ctx, shape, cx, cy, r);
  ctx.clip();
  if (img) drawCover(ctx, img, cx - r, cy - r, size, size, d.zoom, d.offsetX, d.offsetY);
  else placeholder(ctx, cx - r, cy - r, size, size, a);
  ctx.restore();

  const ring = (at: number, width: number, stroke: string | CanvasGradient, glow = 0, glowColor = "") => {
    shapePath(ctx, shape, cx, cy, at);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.shadowBlur = glow;
    ctx.shadowColor = glowColor;
    ctx.stroke();
  };
  ctx.save();
  const shop = frame === "shop" ? getCosmeticOf(prof.frame, "frame") : undefined;
  if (frame === "line") ring(r, lw, a);
  else if (frame === "neon") {
    ring(r + lw * 1.4, lw * 1.8, a, size * 0.16, rgba(a, 0.9));
    ring(r + lw * 1.4, lw * 1.8, a, size * 0.05, a);
    ring(r + lw * 1.4, lw * 0.6, mixHex(a, "#ffffff", 0.65));
  } else if (frame === "split") {
    for (const [left, color] of [[true, a], [false, b]] as const) {
      const far = size * 2;
      const half = (gap: number) => {
        ctx.beginPath();
        ctx.rect(left ? cx - far : cx + gap, cy - far, far - gap, far * 2);
        ctx.clip();
      };
      // Nur das Leuchten, ohne Lücke: Die Linie selbst liegt außerhalb des Bilds, ihr Schatten an der richtigen Stelle
      ctx.save();
      half(0);
      const away = ctx.canvas.width * 2;
      ctx.translate(-away, 0);
      ctx.shadowOffsetX = away;
      ring(r + lw * 2.6, lw * 1.7, color, size * 0.13, rgba(color, 0.9));
      ctx.restore();
      ctx.save();
      half(size * 0.045);
      ring(r + lw * 2.6, lw * 1.7, color);
      ctx.restore();
    }
  } else if (shop) {
    const [dark, light, base] = shop.colors, at = r + lw * 1.6;
    let paint: CanvasGradient;
    if (typeof ctx.createConicGradient === "function") {
      paint = ctx.createConicGradient(-Math.PI / 4, cx, cy);
      [dark, base, light, base, dark, base, light, base, dark].forEach((c, i) => paint.addColorStop(i / 8, c));
    } else {
      paint = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      [dark, light, base].forEach((c, i) => paint.addColorStop(i / 2, c));
    }
    if (shop.glow) ring(at, lw * 3.4, paint, size * 0.008 * shop.glow, rgba(base, 0.85));
    ring(at, lw * 3.4, paint);
  }
  ctx.restore();
  const half = shape === "hex" ? r * 0.866 : r;
  return { x: cx - half, y: cy - r, w: half * 2, h: size };
}

/** Alle Mitglieder eines Teams im Raster; Rahmen, Form und Farben wie beim einzelnen Bild. */
function drawTeam(ctx: Ctx, d: WallpaperDesign, im: WallpaperImages, prof: WallpaperProfile, fonts: FontFamilies, cx: number, cy: number, size: number, w: number, h: number): Box {
  const u = Math.min(w, h) / 1000, names = !!d.team?.showNames, n = Math.max(1, im.members.length);
  const area = teamArea(w / u, h / u), { cols, rows } = teamGrid(n, area.maxW, area.maxH, names);
  const cellW = size * TEAM_CELL_W, cellH = size * teamCellH(names), height = rows * cellH;
  const solo = { ...d, zoom: 1, offsetX: 0, offsetY: 0, aura: false, frame: d.frame === "shop" ? "line" as const : d.frame };
  im.members.forEach((m, i) => {
    const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols);
    const x = cx + ((i % cols) - (inRow - 1) / 2) * cellW, y = cy - height / 2 + row * cellH + size * 0.56;
    drawPhoto(ctx, solo, m.photo, prof, x, y, size);
    ctx.save();
    ctx.textAlign = "center";
    if (!m.photo) {
      ctx.fillStyle = "rgba(247,247,245,0.85)";
      ctx.font = `700 ${size * 0.42}px ${fonts.sans}`;
      ctx.fillText([...m.name.trim()][0]?.toLocaleUpperCase("de") ?? "?", x, y + size * 0.15);
    }
    if (names) {
      // Lange Namen lieber kürzen als unlesbar klein zeigen
      const min = size * 0.13, chars = [...m.name];
      let label = m.name, s = fitFont(ctx, label, 700, fonts.sans, size * 0.17, cellW * 0.94);
      if (s < min) {
        s = min;
        ctx.font = `700 ${s}px ${fonts.sans}`;
        while (chars.length > 1 && ctx.measureText(label).width > cellW * 0.94) { chars.pop(); label = `${chars.join("")}…`; }
      }
      ctx.fillStyle = PAPER;
      ctx.shadowColor = "rgba(0,0,0,0.6)";
      ctx.shadowBlur = s * 0.4;
      ctx.fillText(label, x, y + size * 0.6 + s);
    }
    ctx.restore();
  });
  const width = Math.min(cols, n) * cellW - (cellW - size);
  return { x: cx - width / 2, y: cy - height / 2, w: width, h: height };
}

// ── Name ────────────────────────────────────────────────────────────────────

const FONT_STACK: Record<FontKey, (f: FontFamilies) => { family: string; weight: number; slant?: number }> = {
  modern: (f) => ({ family: f.display, weight: 700 }),
  clean: (f) => ({ family: f.sans, weight: 700 }),
  sport: (f) => ({ family: f.sans, weight: 800, slant: -0.2 }),
  scifi: (f) => ({ family: `"OMA Orbitron", ${f.sans}`, weight: 900 }),
  arcade: (f) => ({ family: `"OMA Press Start", ${f.sans}`, weight: 400 }),
  stencil: (f) => ({ family: `"OMA Black Ops", ${f.sans}`, weight: 400 }),
  classic: (f) => ({ family: `"OMA Cinzel", Georgia, ${f.sans}`, weight: 900 }),
  terminal: (f) => ({ family: `"OMA Tech Mono", Consolas, ${f.sans}`, weight: 400 }),
};

/** Schriften, die nur das Studio braucht (public/fonts/wallpaper, OFL): erst hier geladen, nicht in der ganzen App. */
const STUDIO_FONTS = [
  ["OMA Orbitron", "orbitron", "900"], ["OMA Press Start", "press-start-2p", "400"], ["OMA Black Ops", "black-ops-one", "400"],
  ["OMA Cinzel", "cinzel", "900"], ["OMA Tech Mono", "share-tech-mono", "400"],
] as const;
export async function loadStudioFonts(): Promise<void> {
  await Promise.all(STUDIO_FONTS.map(async ([family, file, weight]) => {
    if ([...document.fonts].some((f) => f.family.replace(/"/g, "") === family)) return;
    // Fehlt eine Datei, nimmt das Canvas die Ersatzschrift
    try { document.fonts.add(await new FontFace(family, `url(/fonts/wallpaper/${file}.woff2)`, { weight }).load()); } catch { /* siehe oben */ }
  }));
}

/** Größte Schrift bis `max`, mit der der Text in `maxW` passt (setzt ctx.font). */
function fitFont(ctx: Ctx, text: string, weight: number, family: string, max: number, maxW: number): number {
  ctx.font = `${weight} ${max}px ${family}`;
  const w = ctx.measureText(text).width;
  const size = w > maxW ? Math.max(8, (max * maxW) / w) : max;
  ctx.font = `${weight} ${size}px ${family}`;
  return size;
}

type Segment = { text: string; color: string };
/** Gesperrte Zeile aus farbigen Teilen; Zeichen einzeln, weil letterSpacing nicht überall geht. */
function spacedWidth(ctx: Ctx, text: string, spacing: number) {
  return [...text].reduce((s, c) => s + ctx.measureText(c).width + spacing, -spacing);
}
function drawSpaced(ctx: Ctx, segs: Segment[], x: number, y: number, spacing: number) {
  let at = x;
  for (const s of segs) for (const c of s.text) {
    ctx.fillStyle = s.color;
    ctx.fillText(c, at, y);
    at += ctx.measureText(c).width + spacing;
  }
}

function nameLine(d: WallpaperDesign) { return d.uppercase ? d.name.trim().toLocaleUpperCase("de") : d.name.trim(); }

function infoSegments(d: WallpaperDesign, prof: WallpaperProfile): Segment[] {
  const soft = "rgba(247,247,245,0.78)";
  if (d.win) return d.win.detail ? [{ text: d.win.detail, color: soft }] : [];
  if (d.team) return [];
  const parts: Segment[] = [];
  if (d.infos.rank && prof.rank) parts.push({ text: `Rang ${prof.rank}`, color: soft });
  const title = d.infos.title ? getCosmeticOf(prof.title, "title") : undefined;
  if (title) parts.push({ text: title.text, color: title.color });
  if (d.infos.team) for (const t of prof.teams) parts.push({ text: t.name, color: soft });
  return parts.flatMap((p, i) => (i ? [{ text: "  ·  ", color: "rgba(247,247,245,0.4)" }, p] : [p]));
}

function drawName(ctx: Ctx, d: WallpaperDesign, prof: WallpaperProfile, text: string, x: number, y: number, width: number, size: number, slant: number) {
  const { a, b } = d.colors, color = d.textColor;
  ctx.save();
  if (slant) { ctx.transform(1, 0, slant, 1, -slant * y, 0); }
  const gradient = (stops: string[]) => {
    const g = ctx.createLinearGradient(x, 0, x + width, 0);
    stops.forEach((c, i) => g.addColorStop(stops.length > 1 ? i / (stops.length - 1) : 0, c));
    return g;
  };
  const shop = d.textStyle === "shop" ? getCosmeticOf(prof.nameColor, "nameColor") : undefined;
  if (d.textStyle === "neon") {
    const tube = color.toUpperCase() === PAPER.toUpperCase() ? a : color;
    ctx.fillStyle = mixHex(tube, "#ffffff", 0.75);
    ctx.shadowColor = tube;
    for (const blur of [0.55, 0.28, 0.1]) { ctx.shadowBlur = size * blur; ctx.fillText(text, x, y); }
  } else if (d.textStyle === "outline") {
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(1, size * 0.028);
    ctx.strokeStyle = color;
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = size * 0.15;
    ctx.strokeText(text, x, y);
  } else {
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = size * 0.2;
    ctx.fillStyle = d.textStyle === "gradient" ? gradient([a, b])
      : shop ? (shop.gradient ? gradient(gradientStops(shop.gradient)) : shop.color) : color;
    ctx.fillText(text, x, y);
  }
  ctx.restore();
}

function drawText(ctx: Ctx, d: WallpaperDesign, prof: WallpaperProfile, trophyImages: Record<string, Img>, fonts: FontFamilies, t: TextPlacement, u: number): Box | undefined {
  const font = FONT_STACK[d.font](fonts), name = nameLine(d);
  const minor = Math.max(t.size * 0.24, 17 * u);
  type Row = { h: number; w: number; gap: number; draw: (x: number, top: number) => void };
  const rows: Row[] = [];

  const spaced = (segs: Segment[], base: number, k: number, gap: number) => {
    const text = segs.map((s) => s.text).join("");
    let size = base;
    ctx.font = `700 ${size}px ${fonts.sans}`;
    const full = spacedWidth(ctx, text, size * k);
    if (full > t.maxW) size *= t.maxW / full;
    ctx.font = `700 ${size}px ${fonts.sans}`;
    rows.push({ h: size, w: spacedWidth(ctx, text, size * k), gap, draw: (x, top) => {
      ctx.font = `700 ${size}px ${fonts.sans}`;
      ctx.shadowColor = "rgba(0,0,0,0.55)";
      ctx.shadowBlur = size * 0.4;
      drawSpaced(ctx, segs, x, top + size * 0.82, size * k);
      ctx.shadowBlur = 0;
    } });
  };
  const keys = d.win ? (d.win.trophy ? [d.win.trophy] : []) : d.infos.trophies && !d.team ? prof.trophies.map((t) => t.key) : [];
  const trophies = keys.map((k) => trophyImages[k]).filter((x) => !!x);
  if (d.win) spaced([{ text: d.win.label.toLocaleUpperCase("de"), color: d.colors.a }], minor * 1.05, 0.42, 0);
  if (name) {
    const size = fitFont(ctx, name, font.weight, font.family, t.size, t.maxW);
    const w = ctx.measureText(name).width;
    rows.push({ h: size * 0.94, w, gap: minor * 0.8, draw: (x, top) => {
      ctx.font = `${font.weight} ${size}px ${font.family}`;
      drawName(ctx, d, prof, name, x, top + size * 0.76, w, size, font.slant ?? 0);
    } });
  }
  if (d.subtitle.trim()) spaced([{ text: d.subtitle.trim().toLocaleUpperCase("de"), color: d.win ? PAPER : d.colors.a }], minor, 0.32, minor * 0.45);
  const info = infoSegments(d, prof);
  if (info.length) spaced(info, minor * 0.92, 0.04, minor * 0.6);
  if (trophies.length) {
    const gap = minor * 0.4, n = trophies.length;
    const s = Math.min(minor * (d.win ? 3.2 : 2.6), (t.maxW - gap * (n - 1)) / n);
    rows.push({ h: s, w: n * s + (n - 1) * gap, gap: minor * 0.7, draw: (x, top) => trophies.forEach((img, i) => ctx.drawImage(img, x + i * (s + gap), top, s, s)) });
  }
  if (!rows.length) return undefined;

  rows[0].gap = 0;
  const w = Math.max(...rows.map((r) => r.w)), h = rows.reduce((s, r) => s + r.gap + r.h, 0);
  const top = t.anchor === "top" ? t.y : t.y - h / 2;
  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  let y = top;
  for (const r of rows) {
    y += r.gap;
    r.draw(t.align === "center" ? t.x - r.w / 2 : t.x, y);
    y += r.h;
  }
  ctx.restore();
  return { x: t.align === "center" ? t.x - w / 2 : t.x, y: top, w, h };
}

export type ElementBoxes = Partial<Record<ElementKey, Box>>;

export function drawElements(
  ctx: Ctx, w: number, h: number, d: WallpaperDesign, im: WallpaperImages, prof: WallpaperProfile, fonts: FontFamilies,
): ElementBoxes {
  const u = Math.min(w, h) / 1000, at = resolveLayout(d, w, h), boxes: ElementBoxes = {};
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (d.showLogo && im.logo) {
    const { x, y, size } = at.logo;
    ctx.globalAlpha = 0.95;
    ctx.drawImage(im.logo, x - size / 2, y - size / 2, size, size);
    ctx.globalAlpha = 1;
    boxes.logo = { x: x - size / 2, y: y - size / 2, w: size, h: size };
  }
  if (d.team) {
    if (d.showPhoto) boxes.photo = drawTeam(ctx, d, im, prof, fonts, at.photo.x, at.photo.y, at.photo.size, w, h);
  } else if (d.showPhoto && !photoFillsBackground(d.layout)) boxes.photo = drawPhoto(ctx, d, im.photo, prof, at.photo.x, at.photo.y, at.photo.size);
  if (d.showName) boxes.text = drawText(ctx, d, prof, im.trophies, fonts, at.text, u);
  ctx.restore();
  return boxes;
}
