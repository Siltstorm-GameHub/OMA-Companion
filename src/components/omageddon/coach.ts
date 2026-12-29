// ============================================
// OMAgeddon — Reisebus: was draußen vorbeizieht und drinnen herumrollt
// ============================================
// Reine Zierde, das Spiel weiß davon nichts. Die Streifen sind 800 breit und schließen nahtlos an sich selbst an.

import { VIEW_SPRITES } from "./props";
import { circle, ink, line, linear, rect, sprite } from "./svg";

export { LAMP_X, VIEW } from "./view";

export const COACH_SPRITES = {
  ...VIEW_SPRITES,
  busPost: sprite(rect(-24, -50, 48, 100, 4, "url(#post)", ink(5)) + line("M-12 -44V44", "#e8ecf8", 3, 'opacity=".5"') + circle(0, 0, 5, "#2a2f45"), [-28, -54, 56, 108], 1, linear("post", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#a8adc4"], [1, "#4a5070"]])),
};
/** Pfosten zwischen den Fenstern, passend zum Licht auf dem Boden (rooms.ts) */
export const POST_EVERY = 320, POST_FROM = -5;
