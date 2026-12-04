import { getWanderpokal } from "@/lib/wanderpocal";

/**
 * Wanderpokal-Emblem als eigenständiger SVG-Text — dieselbe Medaille wie
 * components/WanderpokalEmblem.tsx (ohne Namensband), aber ohne React und mit dem Spielart-Icon
 * als eingebetteter data-URI. Für Bildkarten: sharp rastert den Text zu PNG, weil Satori die
 * verschachtelten Bilder im SVG nicht nachlädt. Bewusst ohne Schrift im SVG — beim Rastern auf dem
 * Server hängt Text von installierten Schriften ab; den Pokalnamen setzen die Karten selbst.
 * Änderungen an der Zeichnung bitte in beiden Dateien nachziehen.
 */
export function wanderpokalEmblemSvg(trophy: string, iconDataUri: string | null, opts: { vacant?: boolean; size?: number } = {}): string | null {
  const def = getWanderpokal(trophy);
  if (!def) return null;
  const size = opts.size ?? 400;
  const id = `wpe-${def.key}`;
  const filter = opts.vacant ? ` filter="url(#${id}-gray)" opacity="0.5"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 100" width="${size}" height="${size}">
<defs>
  <linearGradient id="${id}-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fef3c7"/><stop offset="0.45" stop-color="#fbbf24"/><stop offset="1" stop-color="#b45309"/></linearGradient>
  <radialGradient id="${id}-face" cx="0.5" cy="0.35" r="0.75"><stop offset="0" stop-color="${def.color}" stop-opacity="0.95"/><stop offset="1" stop-color="#0b0b14"/></radialGradient>
  <filter id="${id}-gray"><feColorMatrix type="saturate" values="0"/></filter>
</defs>
<g${filter}>
  <path d="M30 20 L36 6 L43 15 L50 3 L57 15 L64 6 L70 20 Z" fill="url(#${id}-gold)" stroke="#78350f" stroke-width="1.2" stroke-linejoin="round"/>
  <circle cx="50" cy="56" r="40" fill="url(#${id}-gold)" stroke="#78350f" stroke-width="1.5"/>
  <circle cx="50" cy="56" r="33" fill="#0b0b14"/>
  <circle cx="50" cy="56" r="31" fill="url(#${id}-face)"/>
  <circle cx="50" cy="56" r="31" fill="none" stroke="#fde68a" stroke-opacity="0.35" stroke-width="0.8" stroke-dasharray="2 3"/>
  ${iconDataUri ? `<image href="${iconDataUri}" xlink:href="${iconDataUri}" x="30" y="36" width="40" height="40" preserveAspectRatio="xMidYMid meet"/>` : ""}
  <path d="M22 44 A30 30 0 0 1 46 22" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="2.5" stroke-linecap="round"/>
</g>
</svg>`;
}
