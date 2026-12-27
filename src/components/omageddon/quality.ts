// ============================================
// OMAgeddon — Grafik an schwächere Geräte anpassen
// ============================================
// Ruckelt es eine Weile, geht es eine Stufe herunter (weniger Bildpunkte, weniger Effekte). Hilft das nicht, etwa weil
// der Stromsparmodus die Bildrate begrenzt, kommt die bessere Grafik zurück.

/** Höchste Auflösung und Anteil der Effekte je Stufe */
export const QUALITY = [{ resolution: 2, effects: 1 }, { resolution: 1.5, effects: 0.6 }, { resolution: 1, effects: 0.35 }];
const SLOW_MS = 2000, TRIAL_MS = 3000;

export class Quality {
  level = 0;
  private limit = 45;
  private slow = 0;
  private trial = 0;
  private before = 0;

  /** Je Bild aufrufen. true = Stufe hat sich geändert */
  sample(fps: number, ms: number): boolean {
    if (this.trial > 0) {
      this.trial -= ms;
      if (this.trial > 0 || fps > this.before * 1.1) return false;
      this.level--;
      // Erst wieder versuchen, wenn es deutlich langsamer wird
      this.limit = this.before * 0.75;
      return true;
    }
    this.slow = fps < this.limit ? this.slow + ms : 0;
    if (this.slow < SLOW_MS || this.level >= QUALITY.length - 1) return false;
    this.level++;
    this.slow = 0;
    this.before = fps;
    this.trial = TRIAL_MS;
    return true;
  }
}
