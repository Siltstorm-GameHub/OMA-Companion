// ============================================
// OMAgeddon — Laufrichtung aus Tastatur, Gamepad und Touch
// ============================================
// Liefert immer eine von 64 Richtungen (1–64) oder 0 für Stehen. Es gibt nur ein Tempo, damit Tastatur und
// Stick gleich stark sind.

import { DIRS } from "@/lib/omageddon/math";

const KEYS: Record<string, [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const STICK_RADIUS = 56;

export interface StickView { x: number; y: number; dx: number; dy: number }

export function toDir(x: number, y: number, dead: number): number {
  if (Math.hypot(x, y) < dead) return 0;
  return ((Math.round((Math.atan2(y, x) / (2 * Math.PI)) * DIRS) + DIRS) % DIRS) + 1;
}

export class MoveInput {
  private held = new Set<string>();
  private stick: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  private off: (() => void)[] = [];

  constructor(private area: HTMLElement, private onStick: (s: StickView | null) => void, /** Läuft gerade eine Welle? */ private active: () => boolean) {
    const on = <K extends keyof WindowEventMap>(t: EventTarget, type: K, fn: (e: WindowEventMap[K]) => void) => {
      t.addEventListener(type, fn as EventListener, { passive: false });
      this.off.push(() => t.removeEventListener(type, fn as EventListener));
    };
    on(window, "keydown", (e) => {
      // Beim Schreiben (Feedback) gehören die Tasten dem Textfeld
      if (!KEYS[e.code] || e.ctrlKey || e.metaKey || e.target instanceof HTMLTextAreaElement) return;
      this.held.add(e.code);
      // In Menüs gehören die Pfeiltasten Reglern und Scrollen
      if (this.active()) e.preventDefault();
    });
    on(window, "keyup", (e) => { this.held.delete(e.code); });
    on(window, "blur", () => this.reset());
    on(area, "pointerdown", (e) => {
      if (e.pointerType === "mouse" || this.stick) return;
      const r = area.getBoundingClientRect();
      this.stick = { id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top, dx: 0, dy: 0 };
      this.onStick({ ...this.stick });
    });
    on(window, "pointermove", (e) => {
      const s = this.stick;
      if (!s || e.pointerId !== s.id) return;
      const r = this.area.getBoundingClientRect();
      let dx = e.clientX - r.left - s.x, dy = e.clientY - r.top - s.y;
      const d = Math.hypot(dx, dy);
      if (d > STICK_RADIUS) {
        // Der Stick wandert mit, damit Richtungswechsel sofort greifen
        s.x += dx * (1 - STICK_RADIUS / d);
        s.y += dy * (1 - STICK_RADIUS / d);
        dx *= STICK_RADIUS / d;
        dy *= STICK_RADIUS / d;
      }
      s.dx = dx;
      s.dy = dy;
      this.onStick({ ...s });
    });
    const end = (e: PointerEvent) => {
      if (this.stick?.id !== e.pointerId) return;
      this.stick = null;
      this.onStick(null);
    };
    on(window, "pointerup", end);
    on(window, "pointercancel", end);
  }

  reset(): void {
    this.held.clear();
    if (this.stick) this.onStick(null);
    this.stick = null;
  }

  dir(): number {
    if (this.stick) return toDir(this.stick.dx, this.stick.dy, 10);
    let x = 0, y = 0;
    for (const k of this.held) { x += KEYS[k][0]; y += KEYS[k][1]; }
    if (x || y) return toDir(Math.sign(x), Math.sign(y), 0.1);
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad) continue;
      const d = toDir(pad.axes[0] ?? 0, pad.axes[1] ?? 0, 0.28);
      if (d) return d;
      const b = (i: number) => (pad.buttons[i]?.pressed ? 1 : 0);
      const px = b(15) - b(14), py = b(13) - b(12);
      if (px || py) return toDir(px, py, 0.1);
    }
    return 0;
  }

  destroy(): void {
    this.off.forEach((f) => f());
  }
}
