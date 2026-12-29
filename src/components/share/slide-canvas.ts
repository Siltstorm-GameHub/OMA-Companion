import { BRAND } from "@/lib/brand";
import { cardLayout, type CardLayout, type ShareFormat } from "@/lib/share-card/kinds";
import { countText, findBoxes, revealAt, type RevealBox } from "@/lib/share-card/slide-reveal";

/** Schrift der Bildkarten (lib/share-card/frame.tsx): dieselbe Datei, mit der die Bilder auf dem Server entstehen */
export const CARD_FONT = "\"OMA Karte\", sans-serif";
let font: Promise<void> | null = null;
export function loadCardFont(): Promise<void> {
  // Ein Schnitt für alle Stärken, wie auf den Bildern; sonst macht der Browser die Schrift künstlich fett
  font ??= new FontFace("OMA Karte", "url(/fonts/stories/geist.ttf)", { weight: "100 900" }).load()
    .then(f => { document.fonts.add(f); }).catch(() => { font = null; });
  return font;
}

/** Eine Folie, deren Kästen nacheinander erscheinen */
export interface Reveal {
  /** Folie ohne die Kästen */
  start: HTMLCanvasElement;
  /** Kästen im Layout der Karte; layout legt sie aufs Bild */
  boxes: RevealBox[];
  layout: CardLayout;
  /** Zahl je Kachel; leer, wenn die Folie keine Zahlenkacheln hat */
  values: string[];
}

/** Kasten in ganzen Bildpunkten auf dem fertigen Bild; verkleinert mit etwas Luft, weil Satori die Ränder dann bis zu 3 Punkte weiter außen zeichnet */
function onImage(b: RevealBox, { scale, x, y }: CardLayout) {
  const air = scale === 1 ? 0 : 4;
  const left = Math.floor(x + b.x * scale) - air, top = Math.floor(y + b.y * scale) - air;
  return [left, top, Math.ceil(x + (b.x + b.w) * scale) + air - left, Math.ceil(y + (b.y + b.h) * scale) + air - top] as const;
}

export function prepareReveal(slide: HTMLImageElement, base: HTMLImageElement, values: string[], format: ShareFormat): Reveal | null {
  const w = slide.naturalWidth, h = slide.naturalHeight;
  if (!w || base.naturalWidth !== w || base.naturalHeight !== h) return null;
  const start = document.createElement("canvas");
  start.width = w; start.height = h;
  const ctx = start.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  // Gesucht wird im Layout der Karte, also mit herausgerechneter Verkleinerung
  const layout = cardLayout(format);
  const pixels = (img: HTMLImageElement) => {
    ctx.setTransform(1 / layout.scale, 0, 0, 1 / layout.scale, -layout.x / layout.scale, -layout.y / layout.scale);
    ctx.drawImage(img, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    return ctx.getImageData(0, 0, w, h).data;
  };
  const empty = pixels(base);
  const boxes = findBoxes(pixels(slide), empty, w, h);
  if (boxes.length === 0) return null;
  ctx.drawImage(slide, 0, 0);
  for (const b of boxes) { const r = onImage(b, layout); ctx.drawImage(base, ...r, ...r); }
  return { start, boxes, values, layout };
}

export function drawReveal(ctx: CanvasRenderingContext2D, slide: HTMLImageElement, base: HTMLImageElement, r: Reveal, t: number, seconds: number, alpha: number) {
  const states = r.boxes.map((_, i) => revealAt(t, i, r.boxes.length, seconds));
  const counting = states.map((s, i) => (s.count < 1 && r.values[i] ? countText(r.values[i], s.count) : null));
  ctx.globalAlpha = alpha;
  if (states.every(s => s.show >= 1) && counting.every(c => c === null)) { ctx.drawImage(slide, 0, 0); ctx.globalAlpha = 1; return; }
  ctx.drawImage(r.start, 0, 0);
  r.boxes.forEach((b, i) => {
    const { show } = states[i];
    if (show <= 0) return;
    const [bx, by, bw, bh] = onImage(b, r.layout), s = r.layout.scale;
    const dy = (1 - show) * 36;
    ctx.globalAlpha = alpha * show;
    ctx.drawImage(slide, bx, by, bw, bh, bx, by + dy, bw, bh);
    const text = counting[i];
    if (text === null) return;
    // Zahl der Kachel (StatTile in frame.tsx) überdecken und mit dem Zwischenstand neu schreiben
    const x = r.layout.x + (Math.max(b.x, b.x === 540 ? 550 : 0) + 30) * s, y = r.layout.y + (b.y + 28) * s + dy;
    const zone = [x - 4, y - 8 * s, bx + bw - x - 24 * s, 80 * s] as const;
    ctx.drawImage(base, zone[0], zone[1] - dy, zone[2], zone[3], ...zone);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fillRect(...zone);
    ctx.fillStyle = BRAND.tealLight; ctx.font = `${64 * s}px ${CARD_FONT}`; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    const m = ctx.measureText(text);
    ctx.fillText(text, x, y + (64 * s + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2);
  });
  ctx.globalAlpha = 1;
}
