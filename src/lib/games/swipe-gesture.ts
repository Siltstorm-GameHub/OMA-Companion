/**
 * GameSwipe: aus der Fingerbewegung wird eine Entscheidung — rein, ohne DOM (Tests: swipe-gesture.test.ts).
 * Rechts = Am Start, links = Nicht meins, hoch = Würde ich holen.
 */

import type { SwipeStatus } from "./swipe";

/** Ab diesem Weg (px) zählt Loslassen als Entscheidung */
export const SWIPE_DISTANCE = 100;
/** Kurzer, schneller Wisch: so schnell (px/ms) und mindestens so weit (px) */
export const FLICK_SPEED = 0.3;
export const FLICK_DISTANCE = 30;
/** Dauert die ganze Bewegung höchstens so lange (ms), zählt sie auch auf langsamen Geräten mit ruckeligen Messwerten */
export const FLICK_TIME = 300;
/** Geschwindigkeit wird über die letzten Millisekunden vor dem Loslassen gemessen */
const SPEED_WINDOW = 100;

export interface DragSample { x: number; y: number; t: number }

/** Wohin gezogen wird und wie weit (0–1, 1 = Loslassen zählt). Kleine Wackler und Ziehen nach unten zählen nicht. */
export function dragProgress(dx: number, dy: number): { status: SwipeStatus; progress: number } | null {
  const up = dy < 0 && Math.abs(dy) > Math.abs(dx);
  if (!up && Math.abs(dy) > Math.abs(dx)) return null;
  const way = up ? -dy : Math.abs(dx);
  if (way < 8) return null;
  return { status: up ? "wish" : dx > 0 ? "in" : "out", progress: Math.min(1, way / SWIPE_DISTANCE) };
}

/** Entscheidung beim Loslassen: weit genug gezogen oder kurz und schnell in dieselbe Richtung gewischt. */
export function releaseDecision(samples: readonly DragSample[], now: number): SwipeStatus | null {
  if (samples.length < 2) return null;
  const first = samples[0];
  const last = samples[samples.length - 1];
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const drag = dragProgress(dx, dy);
  if (!drag) return null;
  if (drag.progress >= 1) return drag.status;
  // Schnell? Nur, was kurz vor dem Loslassen passiert ist — wer anhält oder zurückzieht, entscheidet nichts
  const from = samples.find(s => now - s.t <= SPEED_WINDOW);
  if (!from || from === last) return null;
  const dt = Math.max(1, now - from.t);
  const way = drag.status === "wish" ? -dy : Math.abs(dx);
  const speed = drag.status === "wish" ? (from.y - last.y) / dt : ((last.x - from.x) * Math.sign(dx)) / dt;
  const quick = now - first.t <= FLICK_TIME && speed > 0;
  return way >= FLICK_DISTANCE && (speed >= FLICK_SPEED || quick) ? drag.status : null;
}
