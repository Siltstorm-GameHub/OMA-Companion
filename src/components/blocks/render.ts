// ============================================
// OMA Blocks — Canvas-Zeichnen (Spielfeld, „Halten“, Vorschau, Gegner-Minifelder)
// ============================================

import {
  BlocksEngine, GARBAGE_CELL, HEIGHT, PIECES, PREVIEW_COUNT, SHAPES, VISIBLE_ROWS, VISIBLE_TOP, WIDTH, type PieceType,
} from "@/lib/blocks/engine";

/** Farben je Zell-Code (Index 0 = leer). Eigene OMA-Palette. */
export const CELL_COLORS = ["", "#2dd4bf", "#fbbf24", "#c084fc", "#4ade80", "#fb7185", "#60a5fa", "#fb923c", "#64748b"];

const BG = "#0d0822";
const GRID = "rgba(255,255,255,0.055)";
const FRAME = "#c4a8ff";

/** Aufteilung um das Feld, in Zellen: links „Halten“, rechts „Nächste“ (je `side` breit), dazwischen `gap`. */
export interface FieldLayout { side: number; gap: number }
/** Schmal: fast die ganze Handybreite gehört dem Feld. Breit: wenn die Höhe die Größe bestimmt. */
export const SLIM: FieldLayout = { side: 2.1, gap: 0.3 };
export const ROOMY: FieldLayout = { side: 4, gap: 0.6 };
export const layoutCols = (l: FieldLayout): number => WIDTH + 2 * (l.side + l.gap);
export const boardLeft = (l: FieldLayout): number => l.side + l.gap;
/** Über dem Feld erscheinen neue Steine: zwei Reihen Platz */
export const BOARD_TOP = 2.15;
export const LAYOUT_ROWS = VISIBLE_ROWS + BOARD_TOP + 0.15;
/** Kästen neben dem Feld (in Zellen, ab Oberkante des Feldes): Beschriftung, dann die Steine */
export const BOX_LABEL = 1.05;
const miniSize = (l: FieldLayout) => l.side * 0.21;
export const holdHeight = (l: FieldLayout): number => BOX_LABEL + miniSize(l) * 2.7;
export const nextHeight = (l: FieldLayout): number => BOX_LABEL + miniSize(l) * 3 * PREVIEW_COUNT;

export const BAR_MS = 260;
export const SHARD_MS = 800;
/** Splitter einer geräumten Reihe, Ort und Tempo in Zellen */
export interface Shard { x: number; y: number; vx: number; vy: number; turn: number; spin: number; size: number; color: string; age: number }

// Steine einmal je Farbe und Größe malen, danach nur noch kopieren (200 Verläufe pro Bild wären am Handy zu viel)
const stones = new Map<string, HTMLCanvasElement>();
function stone(color: string, size: number): HTMLCanvasElement {
  const px = Math.max(2, Math.round(size)), key = `${color}${px}`, known = stones.get(key);
  if (known) return known;
  if (stones.size > 120) stones.clear();
  const c = document.createElement("canvas"), ctx = c.getContext("2d");
  c.width = c.height = px;
  if (ctx) {
    const m = px * 0.04, w = px - 2 * m, shade = ctx.createLinearGradient(0, 0, 0, px);
    shade.addColorStop(0, "rgba(255,255,255,0.18)"); shade.addColorStop(0.5, "rgba(255,255,255,0)"); shade.addColorStop(1, "rgba(0,0,0,0.38)");
    for (const fill of [color, shade]) { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(m, m, w, w, px * 0.2); ctx.fill(); }
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.beginPath(); ctx.roundRect(px * 0.16, px * 0.13, px * 0.68, px * 0.2, px * 0.1); ctx.fill();
  }
  stones.set(key, c);
  return c;
}

function drawCell(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string, alpha = 1): void {
  ctx.globalAlpha = alpha;
  ctx.drawImage(stone(color, s), x, y, s, s);
  ctx.globalAlpha = 1;
}

function drawMiniPiece(ctx: CanvasRenderingContext2D, type: PieceType, cx: number, cy: number, s: number, dim = false): void {
  const cells = SHAPES[type][0];
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const w = Math.max(...xs) - Math.min(...xs) + 1;
  const h = Math.max(...ys) - Math.min(...ys) + 1;
  const ox = cx - (w * s) / 2 - Math.min(...xs) * s;
  const oy = cy - (h * s) / 2 - Math.min(...ys) * s;
  const color = CELL_COLORS[PIECES.indexOf(type) + 1];
  for (const [x, y] of cells) drawCell(ctx, ox + x * s, oy + y * s, s, color, dim ? 0.35 : 1);
}

export interface DrawOptions {
  /** Kantenlänge einer Zelle in Canvas-Pixeln. */
  cell: number;
  layout: FieldLayout;
  ghost: boolean;
  bars: { y: number; age: number }[];
  shards: Shard[];
}

/** Zeichnet Spielfeld, „Halten“, Vorschau und die Leiste mit wartenden Reihen. Die Kästen dahinter sind HTML (BlocksPlayfield). */
export function drawGame(ctx: CanvasRenderingContext2D, e: BlocksEngine, o: DrawOptions): void {
  const s = o.cell, l = o.layout;
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  const boardX = boardLeft(l) * s;
  const boardY = BOARD_TOP * s;
  const boardW = WIDTH * s;
  const boardH = VISIBLE_ROWS * s;

  // Feld-Hintergrund + Raster
  ctx.fillStyle = BG;
  ctx.beginPath();
  ctx.roundRect(boardX, boardY, boardW, boardH, s * 0.22);
  ctx.fill();
  ctx.strokeStyle = GRID;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 1; x < WIDTH; x++) {
    ctx.moveTo(boardX + x * s + 0.5, boardY);
    ctx.lineTo(boardX + x * s + 0.5, boardY + boardH);
  }
  for (let y = 1; y < VISIBLE_ROWS; y++) {
    ctx.moveTo(boardX, boardY + y * s + 0.5);
    ctx.lineTo(boardX + boardW, boardY + y * s + 0.5);
  }
  ctx.stroke();

  // Rahmen
  ctx.strokeStyle = FRAME;
  ctx.lineWidth = Math.max(1, s * 0.05);
  ctx.beginPath();
  ctx.roundRect(boardX, boardY, boardW, boardH, s * 0.22);
  ctx.stroke();

  // Liegende Blöcke (inkl. 2 Pufferzeilen über dem Feld)
  const firstRow = VISIBLE_TOP - 2;
  for (let y = firstRow; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const c = e.cell(x, y);
      if (!c) continue;
      drawCell(ctx, boardX + x * s, boardY + (y - VISIBLE_TOP) * s, s, CELL_COLORS[c], e.gameOver ? 0.45 : 1);
    }
  }

  // Landeplatz + aktiver Stein
  if (e.active && !e.gameOver) {
    const color = CELL_COLORS[PIECES.indexOf(e.active.type) + 1];
    if (o.ghost) {
      const gy = e.ghostY(), w = Math.max(1, s * 0.08);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = w;
      for (const [x, y] of e.activeCells({ ...e.active, y: gy })) {
        if (y < firstRow) continue;
        ctx.beginPath();
        ctx.roundRect(boardX + x * s + s * 0.1, boardY + (y - VISIBLE_TOP) * s + s * 0.1, s * 0.8, s * 0.8, s * 0.16);
        ctx.globalAlpha = 0.13;
        ctx.fill();
        ctx.globalAlpha = 0.85;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    for (const [x, y] of e.activeCells()) {
      if (y < firstRow) continue;
      drawCell(ctx, boardX + x * s, boardY + (y - VISIBLE_TOP) * s, s, color);
    }
  }

  // Geräumte Reihen: leuchten auf und ziehen sich zur Mitte zusammen, darüber fliegen die Splitter
  for (const b of o.bars) {
    const k = 1 - b.age / BAR_MS, h = s * 0.8 * k;
    ctx.globalAlpha = 0.9 * k;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.roundRect(boardX, boardY + (b.y - VISIBLE_TOP + 0.5) * s - h / 2, boardW, h, h / 2);
    ctx.fill();
  }
  for (const p of o.shards) {
    const r = p.size * s;
    ctx.save();
    ctx.globalAlpha = Math.min(1, 2.2 * (1 - p.age / SHARD_MS));
    ctx.translate(boardX + p.x * s, boardY + (p.y - VISIBLE_TOP) * s);
    ctx.rotate(p.turn);
    ctx.fillStyle = p.color;
    ctx.fillRect(-r / 2, -r / 2, r, r);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Wartende graue Reihen: rote Leiste links vom Feld
  const pending = e.pendingGarbageTotal;
  if (pending > 0) {
    const h = Math.min(VISIBLE_ROWS, pending) * s;
    ctx.fillStyle = "#ff4d5e";
    ctx.fillRect(boardX - 0.26 * s, boardY + boardH - h, 0.2 * s, h);
  }

  // Halten und Vorschau
  const m = miniSize(l) * s;
  if (e.hold) drawMiniPiece(ctx, e.hold, (l.side / 2) * s, boardY + BOX_LABEL * s + m * 1.2, m, e.holdUsed);
  const nextX = boardX + boardW + (l.gap + l.side / 2) * s;
  for (let i = 0; i < PREVIEW_COUNT && i < e.queue.length; i++) {
    drawMiniPiece(ctx, e.queue[i], nextX, boardY + BOX_LABEL * s + (i * 3 + 1.35) * m, i === 0 ? m : m * 0.85);
  }
}

/** Gegner-Minifeld aus dem 200-Zeichen-String (siehe encodeVisibleBoard). */
export function drawMiniBoard(ctx: CanvasRenderingContext2D, board: string | null, pendingGarbage: number, dead: boolean): void {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const s = Math.floor(Math.min(W / (WIDTH + 0.6), H / VISIBLE_ROWS));
  const ox = Math.floor((W - WIDTH * s) / 2);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = BG;
  ctx.fillRect(ox, 0, WIDTH * s, VISIBLE_ROWS * s);
  if (board) {
    for (let i = 0; i < board.length; i++) {
      const c = board.charCodeAt(i) - 48;
      if (!c) continue;
      const x = i % WIDTH;
      const y = Math.floor(i / WIDTH);
      if (s >= 14) {
        drawCell(ctx, ox + x * s, y * s, s, CELL_COLORS[c] ?? CELL_COLORS[GARBAGE_CELL], dead ? 0.35 : 1);
        continue;
      }
      ctx.globalAlpha = dead ? 0.35 : 1;
      ctx.fillStyle = CELL_COLORS[c] ?? CELL_COLORS[GARBAGE_CELL];
      ctx.fillRect(ox + x * s, y * s, s - 1, s - 1);
    }
    ctx.globalAlpha = 1;
  }
  if (pendingGarbage > 0) {
    const h = Math.min(VISIBLE_ROWS, pendingGarbage) * s;
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(Math.max(0, ox - Math.ceil(s * 0.5)), VISIBLE_ROWS * s - h, Math.max(2, Math.floor(s * 0.35)), h);
  }
  ctx.strokeStyle = "rgba(196,168,255,0.6)";
  ctx.lineWidth = 1;
  ctx.strokeRect(ox + 0.5, 0.5, WIDTH * s - 1, VISIBLE_ROWS * s - 1);
}
