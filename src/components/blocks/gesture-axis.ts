// ============================================
// OMA Blocks — Richtungserkennung der Wischgesten
// ============================================
// Beim schnellen Wisch nach unten driftet der Daumen fast immer etwas zur Seite. Damit das den Stein
// nicht verschiebt, hat jede Geste eine Richtung: "x" = schieben, "y" = fallen lassen/halten. Seitliche
// Wege zählen nur in "x". Beide Wechsel sind in derselben Berührung möglich: erst hinschieben, dann nach
// unten wischen — oder beim Soft Drop noch lenken. Rein, ohne DOM (Test: gesture-axis.test.ts).

/** Ab diesem Weg (px) steht die erste Richtung fest. */
const SLOP_PX = 8;
/** Zeitfenster (ms), aus dem die aktuelle Richtung bestimmt wird. */
const WINDOW_MS = 80;
/** So weit (px) muss es im Zeitfenster in die neue Richtung gehen, damit sie wechselt. */
const SWITCH_PX = 10;
/** Ein einzelnes Stück Weg, das so weit (px) und überwiegend senkrecht geht, schiebt nie. */
const STEEP_PX = 6;
/** So lange (ms) nach schneller Abwärtsbewegung bleibt es bei "y" (der Daumen hakt am Ende oft seitlich weg). */
const FLICK_HOLD_MS = 120;
/** Anteil der Wisch-Geschwindigkeit, ab dem eine senkrechte Bewegung als schnell gilt. */
const FAST_SHARE = 0.6;

interface Point {
  t: number;
  x: number;
  y: number;
}

export class DragTracker {
  private axis: "none" | "x" | "y" = "none";
  private anchorX: number;
  private last: Point;
  private recent: Point[];
  private fastUntil = 0;

  constructor(private start: Point) {
    this.anchorX = start.x;
    this.last = start;
    this.recent = [start];
  }

  /** Verarbeitet eine Bewegung und liefert, um wie viele Felder geschoben wird (negativ = links). */
  move(p: Point, step: number, flick: number): number {
    const segX = p.x - this.last.x;
    const segY = p.y - this.last.y;
    this.last = p;
    this.recent.push(p);
    while (this.recent.length > 2 && p.t - this.recent[0].t > WINDOW_MS) this.recent.shift();
    const dx = Math.abs(p.x - this.recent[0].x);
    const dy = Math.abs(p.y - this.recent[0].y);
    if (dy > dx && dy / Math.max(1, p.t - this.recent[0].t) > flick * FAST_SHARE) this.fastUntil = p.t + FLICK_HOLD_MS;

    if (this.axis === "none") {
      const totalX = Math.abs(p.x - this.start.x);
      const totalY = Math.abs(p.y - this.start.y);
      if (Math.hypot(totalX, totalY) < SLOP_PX) return 0;
      this.axis = totalX >= totalY ? "x" : "y";
    } else if (this.axis === "x") {
      if (dy >= SWITCH_PX && dy > dx * 1.2) this.axis = "y";
    } else if (p.t >= this.fastUntil && dx >= SWITCH_PX && dx > dy * 1.5) {
      this.axis = "x";
    }

    // Abdriften verfällt, statt später doch noch als Schritt zu zählen
    if (this.axis === "y") {
      this.anchorX = p.x;
      return 0;
    }
    if (Math.abs(segY) >= STEEP_PX && Math.abs(segY) > Math.abs(segX)) {
      this.anchorX += segX;
      return 0;
    }

    const cells = Math.trunc((p.x - this.anchorX) / step);
    this.anchorX += cells * step;
    return cells;
  }
}
