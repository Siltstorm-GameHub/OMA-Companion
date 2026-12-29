// ============================================
// OMAgeddon — Zeichnungen für das Leben in den Räumen
// ============================================
// Reine Zierde (ambience.ts bewegt sie). Bewusst gedämpft, damit Gegner, Schüsse und Münzen hervorstechen.

import { FLYING, HOUSE_LITTER, PIGEON_SPRITES, TRIP_LITTER, viewLot } from "./props";
import { rect, sprite } from "./svg";
import { WALL_SPRITES } from "./walls";

/** Nur für Orte aus Kapitel 1 */
export const TRIP_DECOR = {
  viewLot, ...TRIP_LITTER, ...PIGEON_SPRITES,
  neon: sprite(rect(-104, -34, 208, 68, 14, "#12101c", 'stroke="#3a3048" stroke-width="5"')
    + `<g font-family="Arial,sans-serif" font-weight="700" text-anchor="middle" stroke-linejoin="round"><text x="0" y="-3" font-size="25" fill="#ffe0f0" stroke="#ff5aa0" stroke-width="1.5">RASTSTÄTTE</text><text x="0" y="22" font-size="19" fill="#d8fff8" stroke="#4fe0c8" stroke-width="1.5">24 h geöffnet</text></g>`, [-108, -38, 216, 76], 1),
};

// ── Omas Haus ──

export const HOUSE_DECOR = {
  ...WALL_SPRITES,
  // Auch der Kurpark hat Blätter
  ...HOUSE_LITTER, ...FLYING,
};
