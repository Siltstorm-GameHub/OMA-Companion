/** Geschätzte Zeilenzahl bei Umbruch an Leerzeichen */
export function countLines(text: string, width: number, size: number, em: number): number {
  const perLine = width / (size * em);
  let lines = 1, used = 0;
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const need = used === 0 ? w.length : used + 1 + w.length;
    if (used > 0 && need > perLine) { lines++; used = w.length; } else used = need;
  }
  return lines;
}

/**
 * Schriftgröße, bei der ein Text sicher in eine Fläche passt. Satori kann Text nicht selbst einpassen, und Admins
 * schreiben eigene Überschriften — darum wird der Umbruch mit der mittleren Zeichenbreite der Schrift geschätzt.
 */
export function fitText(text: string, o: { width: number; max: number; min?: number; lines: number; em: number }): number {
  const words = text.split(/\s+/).filter(Boolean);
  const min = o.min ?? 20;
  for (let size = o.max; size > min; size -= 2) {
    const perLine = o.width / (size * o.em);
    if (words.some(w => w.length > perLine)) continue;
    if (countLines(text, o.width, size, o.em) <= o.lines) return size;
  }
  return min;
}
