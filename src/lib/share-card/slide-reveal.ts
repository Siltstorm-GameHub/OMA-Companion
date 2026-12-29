/**
 * Bewegung in den Reel-Folien. Die Folien sind fertige Bilder vom Server; wo darin Kästen liegen, ergibt der
 * Vergleich mit demselben Rahmen ohne Inhalt (?p=leer). So bleibt das Layout allein in stats-cards.tsx.
 * Reine Rechenlogik; gezeichnet wird in components/share/slide-canvas.ts.
 */

/** Folien mit gleichmäßigen Kästen (Kacheln oder Listen) */
export const REVEAL_PAGES = ["infos", "dabei", "rangliste", "zahlen", "bestwerte", "ich", "momente", "sieger", "termine"];

export interface RevealBox { x: number; y: number; w: number; h: number }

/** Kästen von oben nach unten, links vor rechts. a und b sind RGBA-Pixel gleicher Größe. */
export function findBoxes(a: Uint8ClampedArray, b: Uint8ClampedArray, width: number, height: number): RevealBox[] {
  const differs = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 8;
  };
  const LEFT = 80, PROBE = 140, MIN = 60;
  // Am Rand auf drei Höhen gefüllt: ein Kasten, kein Text und kein rundes Profilbild
  const filled = (x: number, y: number, h: number) => [0.25, 0.5, 0.75].every(k => differs(x, Math.round(y + h * k)));
  const out: RevealBox[] = [];
  for (let y = 0, from = -1; y <= height; y++) {
    const on = y < height && differs(PROBE, y);
    if (on && from < 0) from = y;
    if (on || from < 0) continue;
    const h = y - from, top = from;
    from = -1;
    if (h < MIN || !filled(LEFT + 4, top, h) || !filled(520, top, h)) continue;
    const right = filled(width - LEFT - 6, top, h);
    if (right && [0.25, 0.5, 0.75].every(k => differs(539, Math.round(top + h * k)))) out.push({ x: LEFT, y: top, w: width - 2 * LEFT, h });
    else {
      out.push({ x: LEFT, y: top, w: 458, h });
      if (right) out.push({ x: 540, y: top, w: width - LEFT - 540, h });
    }
  }
  // Der Fuß mit dem QR-Code ist auf beiden Bildern gleich und taucht deshalb nie auf
  return out;
}

const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

/** Fortschritt des i-ten Kastens zum Zeitpunkt t: show = eingeblendet, count = hochgezählt (je 0–1) */
export function revealAt(t: number, i: number, boxes: number, seconds: number): { show: number; count: number } {
  // Spätestens nach der halben Folie ist alles da, damit Zeit zum Lesen bleibt
  const step = Math.min(0.28, (seconds * 0.5 - 0.6) / Math.max(1, boxes));
  const start = 0.25 + i * step;
  return { show: easeOut((t - start) / 0.35), count: easeOut((t - start) / 0.9) };
}

/** Zwischenstand einer Zahl beim Hochzählen; null = Text ohne eindeutige Zahl ("3:0", "1.") */
export function countText(value: string, k: number): string | null {
  const m = value.match(/^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?( ?[^\d.:]*)$/);
  if (!m) return null;
  const digits = m[2]?.length ?? 0;
  const n = Number(`${m[1].replace(/\./g, "")}.${m[2] ?? 0}`) * k;
  return n.toLocaleString("de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits }) + m[3];
}
