// ============================================
// OMAgeddon — Levelaufstieg: was eine Verbesserung in diesem Lauf wirklich bringt
// ============================================

import { SET_FX, SETS, STAT_INFO, WEAPONS, type StatKey } from "./data";
import { regenPerSecond, softened, type OmageddonEngine } from "./engine";

const num = (n: number) => n.toLocaleString("de-DE");
const MELEE = ["needles", "pan", "spray"];

/** So oft wird im laufenden Lauf noch Rente ausgezahlt. Nach der letzten Welle gibt es keine mehr */
const paydaysLeft = (g: OmageddonEngine): number => Math.max(0, g.scenario.waves.length - 1 - g.wave);

/** Ein Satz mit Zahlen aus diesem Lauf, sonst die allgemeine Erklärung */
export function upgradeHelp(g: OmageddonEngine, stat: StatKey, value: number): string {
  const now = g.stats[stat], then = now + value, { help } = STAT_INFO[stat];
  switch (stat) {
    case "regen": {
      const perMinute = (v: number) => Math.round(regenPerSecond(v) * 60);
      return `Heilt dann ${perMinute(then)} statt ${perMinute(now)} Leben pro Minute.`;
    }
    case "armor": {
      const less = (v: number) => Math.round((1 - softened(1, v)) * 100);
      return now >= 0 ? `Treffer tun dann ${less(then)} % ${now > 0 ? `statt ${less(now)} % ` : ""}weniger weh.` : "Treffer tun dir dann weniger weh.";
    }
    case "damage": {
      const hit = (base: number, v: number) => Math.max(1, Math.round(base * Math.max(0.1, 1 + v / 100)));
      const best = g.weapons.map((w) => ({ name: WEAPONS[w.id].name, base: WEAPONS[w.id].damage[w.tier - 1] })).sort((a, b) => b.base - a.base)[0];
      return best && hit(best.base, then) > hit(best.base, now) ? `Alle Waffen treffen härter, ${best.name} zum Beispiel mit ${hit(best.base, then)} statt ${hit(best.base, now)}.` : help;
    }
    case "attackSpeed": {
      const rate = (v: number) => Math.max(0.3, 1 + v / 100);
      return `Alle Waffen greifen etwa ${Math.round((rate(then) / rate(now) - 1) * 100)} % öfter an als jetzt.`;
    }
    case "crit": {
      if (then <= 0) return help;
      const factor = g.fullSet(SETS.find((s) => s.id === "lesen")!.id) ? `${num(SET_FX.crit)}-fachen` : "doppelten";
      return `Dann macht etwa jeder ${Math.max(1, Math.round(100 / then))}. Treffer ${factor} Schaden.`;
    }
    case "range": {
      const melee = g.weapons.filter((w) => MELEE.includes(w.id)).length;
      return melee === 0 ? "Alle deine Waffen treffen weiter weg." : melee === g.weapons.length ? `Deine Waffen sind alle für die Nähe und nutzen nur die Hälfte, also +${num(value / 2)}.` : help;
    }
    case "pension": {
      const gain = Math.max(0, then) - Math.max(0, now), days = paydaysLeft(g);
      if (g.endless) return `Nach jeder Welle bekommst du ${gain} Münzen mehr.`;
      return days > 0 ? `Bringt dir bis zum Ende noch ${gain * days} Münzen.` : "Bringt dir nichts mehr: Bis zum Ende wird keine Rente mehr ausgezahlt.";
    }
    default: return help;
  }
}
