// ============================================
// OMAgeddon — Lauf auf dem Server nachspielen
// ============================================
// Der Browser schickt nur seine Eingaben. Punkte und Fortschritt errechnet der Server selbst aus dem Startwert,
// den er vergeben hat (Dauer: rund 0,2 s je Lauf, bis zur letzten Endlos-Welle mehrere Sekunden). Ohne Datenbank, damit es sich testen lässt.

import { ENDLESS, FPS, HERO_IDS, HEROES, SCENARIOS, WEAPON_IDS, WEAPONS, type GuestId, type HeroId, type ScenarioId, type WeaponId } from "./data";
import { replay, type OmageddonEngine } from "./engine";

/** Längstes Szenario: alle Wellen samt Endlos-Modus bis zur letzten möglichen */
export const MAX_FRAMES = Math.max(...Object.values(SCENARIOS).map(({ waves }) => waves.reduce((n, w) => n + w.seconds, 0) + (ENDLESS.maxWave - waves.length) * ENDLESS.bossSeconds)) * FPS;
/** Höchstens ein Richtungswechsel je Tick, dazu Laden und Levelauswahl */
export const MAX_INPUTS = MAX_FRAMES + 2000;
/** Spielraum für Uhren- und Netzwerkabweichungen */
const REALTIME_SLACK_MS = 5000;

/** Sind Figur und Startwaffe bekannt und für dieses Mitglied frei? */
export function isAllowedStart(hero: string, weapon: string, unlocked: string[]): boolean {
  if (!HERO_IDS.includes(hero as HeroId) || !WEAPON_IDS.includes(weapon as WeaponId)) return false;
  return (!HEROES[hero as HeroId].locked || unlocked.includes(hero)) && (!WEAPONS[weapon as WeaponId].locked || unlocked.includes(weapon));
}

export interface RunClaim {
  seed: number;
  hero: HeroId;
  weapon: WeaponId;
  unlocked: string[];
  danger: number;
  /** Ohne Angabe das Haus */
  scenario?: ScenarioId;
  guest?: GuestId;
  inputs: number[];
  frames: number;
  /** Zeit seit dem Start laut Server */
  elapsedMs: number;
}

/** Spielt den Lauf nach. null = ungültig: schneller als in Echtzeit, nicht zu Ende gespielt oder nicht nachvollziehbar. */
export function verifyRun(c: RunClaim): OmageddonEngine | null {
  if (c.frames > MAX_FRAMES || c.inputs.length > MAX_INPUTS) return null;
  if ((c.frames / FPS) * 1000 > c.elapsedMs + REALTIME_SLACK_MS) return null;
  const g = replay(c.seed, c.weapon, c.inputs, c.frames, { hero: c.hero, unlocked: c.unlocked, danger: c.danger, scenario: c.scenario, guest: c.guest });
  return g.frame === c.frames && (g.phase === "won" || g.phase === "lost") ? g : null;
}
