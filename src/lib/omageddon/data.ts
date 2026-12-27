// ============================================
// OMAgeddon — Spielwerte (Waffen, Gegner, Wellen, Items)
// ============================================
// Alle Zahlen zum Balancing stehen hier. Zeiten in Ticks (60 pro Sekunde), Strecken in Welt-Einheiten.

export const FPS = 60;
export const ARENA_W = 1500;
export const ARENA_H = 1100;
export const MAX_ENEMIES = 200;
export const MAX_WEAPONS = 6;
export const MAX_TIER = 3;

// ── Werte der Figur ──

export type StatKey = "maxHp" | "regen" | "armor" | "damage" | "attackSpeed" | "crit" | "range" | "speed" | "pickup" | "pension";
export type Stats = Record<StatKey, number>;

export const BASE_STATS: Stats = {
  maxHp: 15, regen: 0, armor: 0, damage: 0, attackSpeed: 0, crit: 3, range: 0, speed: 0, pickup: 0, pension: 0,
};

export const STAT_INFO: Record<StatKey, { label: string; unit: string }> = {
  maxHp: { label: "Leben", unit: "" },
  regen: { label: "Erholung", unit: "" },
  armor: { label: "Rüstung", unit: "" },
  damage: { label: "Schaden", unit: " %" },
  attackSpeed: { label: "Angriffstempo", unit: " %" },
  crit: { label: "Volltreffer", unit: " %" },
  range: { label: "Reichweite", unit: "" },
  speed: { label: "Lauftempo", unit: " %" },
  pickup: { label: "Sammelradius", unit: " %" },
  pension: { label: "Rente", unit: "" },
};

// ── Figuren ──

export type HeroId = "oma" | "hilde" | "rosi" | "gerda" | "heinz";

export interface HeroDef {
  name: string;
  text: string;
  /** Besonderheit, die nur diese Figur hat (umgesetzt in engine.ts, Zahlen unten) */
  trait?: string;
  /** Abweichung von BASE_STATS. Immer Stärken und Schwächen, damit keine Figur einfach besser ist. */
  stats: Partial<Stats>;
  /** Muss erst freigeschaltet werden (siehe unlocks.ts) */
  locked?: boolean;
}

export const HEROES: Record<HeroId, HeroDef> = {
  oma: { name: "Mini-Oma", text: "Ausgewogen, ohne Schwächen.", stats: {} },
  hilde: {
    name: "Hilde", text: "Die Köchin hält viel aus, ist aber langsam.", trait: "Besiegte Gegner lassen manchmal Suppe fallen, die heilt.",
    stats: { maxHp: 5, armor: 1, speed: -8, attackSpeed: -8 }, locked: true,
  },
  rosi: {
    name: "Rosi", text: "Die Rennfahrerin ist flink, hält aber wenig aus.", trait: "Wer mit ihr länger geradeaus läuft, rammt Gegner aus dem Weg.",
    stats: { maxHp: -3, damage: -8, speed: 8 }, locked: true,
  },
  gerda: {
    name: "Gerda", text: "Der Kartenhai spielt auf Risiko: Ihr Schaden schwankt stark.", trait: "Mischt in jedem Laden einmal gratis neu.",
    stats: { maxHp: -2, crit: 6 }, locked: true,
  },
  heinz: {
    name: "Heinz", text: "Der Bastler trifft selbst schwächer.", trait: "Stellt beim Laufen kleine Geschütze auf, höchstens drei auf einmal.",
    stats: { damage: -30 }, locked: true,
  },
};
export const HERO_IDS = Object.keys(HEROES) as HeroId[];

/** Hilde: Chance auf Suppe je besiegtem Gegner und geheiltes Leben */
export const SOUP = { chance: 0.09, heal: 3 };
/** Rosi: Ticks geradeaus bis zur vollen Fahrt, Tempo dabei und was ein Rammstoß an Schwung kostet */
export const RUSH = { full: 40, max: 70, speed: 1.2, cost: 8, sharpTurn: 12, damage: 10, damagePerWave: 6, knockback: 13 };
/** Gerda: Schaden je Angriff zwischen low und high, im Schnitt wie bei allen */
export const GAMBLE = { low: 0.4, high: 1.6 };
/** Heinz: Geschütze (Zeiten in Ticks) */
export const TURRET = { max: 3, first: 30, every: 480, range: 300, cooldown: 60, damage: 2, damagePerWave: 1, knockback: 3 };

/** Auswahl beim Levelaufstieg */
export const UPGRADES: { stat: StatKey; value: number }[] = [
  { stat: "maxHp", value: 3 },
  { stat: "regen", value: 2 },
  { stat: "armor", value: 1 },
  { stat: "damage", value: 8 },
  { stat: "attackSpeed", value: 7 },
  { stat: "crit", value: 5 },
  { stat: "range", value: 25 },
  { stat: "speed", value: 4 },
  { stat: "pension", value: 5 },
];

// ── Waffen ──

export type WeaponId = "needles" | "cane" | "yarn" | "pan" | "teeth" | "spray";

export interface WeaponDef {
  name: string;
  text: string;
  price: number;
  /** je Stufe 1–3 */
  damage: [number, number, number];
  cooldown: [number, number, number];
  range: number;
  knockback: number;
  /** Laser: so viele Gegner durchschlägt der Strahl */
  pierce?: [number, number, number];
  /** Granate: Explosionsradius */
  radius?: [number, number, number];
  /** Granate: so viele kleine Knäuel springen aus der Explosion */
  split?: [number, number, number];
  /** Muss erst freigeschaltet werden (siehe unlocks.ts) */
  locked?: boolean;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  needles: {
    name: "Stricknadeln", text: "Sticht schnell zu und trifft alles auf kurzer Strecke.",
    price: 16, damage: [8, 15, 25], cooldown: [37, 33, 28], range: 180, knockback: 5,
  },
  cane: {
    name: "Gehstock-Laser", text: "Schießt weit und durchschlägt mehrere Gegner.",
    price: 20, damage: [7, 14, 24], cooldown: [57, 52, 46], range: 430, knockback: 2.5, pierce: [2, 3, 5],
  },
  yarn: {
    name: "Wollknäuel-Granate", text: "Zielt auf die dichteste Gruppe, wickelt Gegner ein und zerplatzt in kleine Knäuel.",
    price: 22, damage: [7, 12, 20], cooldown: [82, 75, 66], range: 380, knockback: 7, radius: [82, 94, 110], split: [2, 3, 4],
  },
  pan: {
    name: "Bratpfanne", text: "Fegt alles vor sich weg und schlägt gegnerische Schüsse aus der Luft.",
    price: 18, damage: [14, 26, 43], cooldown: [48, 43, 37], range: 165, knockback: 13, locked: true,
  },
  teeth: {
    name: "Gebiss-Bumerang", text: "Beißt sich durch die Menge und kommt zurück. Trifft auf beiden Wegen.",
    price: 21, damage: [6, 11, 19], cooldown: [90, 82, 72], range: 330, knockback: 3, locked: true,
  },
  spray: {
    name: "Haarspray", text: "Sprüht ununterbrochen und trifft alles in der Wolke.",
    price: 22, damage: [3, 5, 9], cooldown: [20, 18, 16], range: 205, knockback: 1.2, locked: true,
  },
};
export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];

// ── Gegner ──

export type EnemyKind = "bug" | "glitch" | "snail" | "boss";

export interface EnemyDef {
  name: string;
  radius: number;
  hp: number;
  hpPerWave: number;
  speed: number;
  damage: number;
  coins: number;
  /** 1 = voller Rückstoß, 0 = keiner */
  push: number;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  bug: { name: "Bug", radius: 22, hp: 6, hpPerWave: 3, speed: 1.95, damage: 2, coins: 1, push: 1 },
  glitch: { name: "Glitch", radius: 24, hp: 9, hpPerWave: 5, speed: 1.45, damage: 2, coins: 2, push: 0.8 },
  snail: { name: "Lag-Schnecke", radius: 28, hp: 20, hpPerWave: 10, speed: 0.95, damage: 4, coins: 3, push: 0.3 },
  boss: { name: "Der Absturz", radius: 74, hp: 1500, hpPerWave: 0, speed: 1.25, damage: 6, coins: 0, push: 0 },
};

/** Schuss des Glitches */
export const SHOT_SPEED = 3.6;
export const SHOT_RADIUS = 10;
export const PUDDLE_RADIUS = 38;
export const PUDDLE_LIFE = 260;
export const PUDDLE_SLOW = 0.55;
/** Von Wolle eingewickelte Gegner: Dauer in Ticks und Resttempo */
export const TANGLE_TICKS = 80;
export const TANGLE_SLOW = 0.45;

export interface WaveDef {
  seconds: number;
  /** Ticks zwischen zwei Gruppen (Anfang → Ende der Welle) */
  every: [number, number];
  /** Gruppengröße (Anfang → Ende der Welle) */
  size: [number, number];
  /** Gewichte */
  mix: Partial<Record<EnemyKind, number>>;
  boss?: boolean;
}

/**
 * Bei JEDER Änderung an Werten oder Spiellogik erhöhen (engine.ts, data.ts, math.ts): Der Server spielt Läufe nach
 * und kommt mit anderen Werten zu einem anderen Ergebnis. Offene Tabs mit alter Version werden so sauber abgewiesen.
 * Ein Test (verify.test.ts) schlägt an, wenn sich das Spiel ändert, die Version aber nicht.
 */
export const GAME_VERSION = 2;

export const WAVES: WaveDef[] = [
  { seconds: 25, every: [118, 84], size: [2, 3], mix: { bug: 1 } },
  { seconds: 30, every: [96, 66], size: [2, 4], mix: { bug: 5, glitch: 2 } },
  { seconds: 35, every: [82, 55], size: [3, 6], mix: { bug: 5, glitch: 3, snail: 1 } },
  { seconds: 40, every: [66, 40], size: [4, 7], mix: { bug: 6, glitch: 3, snail: 2 } },
  { seconds: 60, every: [80, 60], size: [4, 6], mix: { bug: 6, glitch: 2, snail: 1 }, boss: true },
];

// ── Items ──

export interface ItemDef {
  id: string;
  name: string;
  price: number;
  stats: Partial<Stats>;
  /** Muss erst freigeschaltet werden (siehe unlocks.ts) */
  locked?: boolean;
}

export const ITEMS: ItemDef[] = [
  { id: "suppe", name: "Hühnersuppe", price: 15, stats: { maxHp: 4, regen: 1 } },
  { id: "strickjacke", name: "Dicke Strickjacke", price: 18, stats: { armor: 2, speed: -3 } },
  { id: "kaffee", name: "Filterkaffee", price: 18, stats: { attackSpeed: 10 } },
  { id: "eierlikoer", name: "Eierlikör", price: 20, stats: { damage: 14, armor: -1 } },
  { id: "lesebrille", name: "Lesebrille", price: 15, stats: { crit: 6, range: 15 } },
  { id: "salbe", name: "Rheumasalbe", price: 14, stats: { regen: 3 } },
  { id: "struempfe", name: "Stützstrümpfe", price: 16, stats: { speed: 7 } },
  { id: "hoergeraet", name: "Hörgerät", price: 12, stats: { pickup: 35, range: 10 } },
  { id: "rente", name: "Rentenbescheid", price: 17, stats: { pension: 8 } },
  { id: "rollator", name: "Rollator", price: 22, stats: { maxHp: 8, armor: 1, speed: -5 } },
  { id: "haftcreme", name: "Haftcreme", price: 22, stats: { damage: 8, crit: 4 } },
  { id: "kreuzwort", name: "Kreuzworträtsel", price: 20, stats: { crit: 10, attackSpeed: -3 } },
  { id: "kittel", name: "Kittelschürze", price: 19, stats: { armor: 1, pickup: 30, pension: 3 }, locked: true },
  { id: "sparschwein", name: "Sparschwein", price: 24, stats: { pension: 14, speed: -2 }, locked: true },
  { id: "lupe", name: "Leselupe", price: 20, stats: { range: 45, crit: 4, speed: -3 }, locked: true },
  { id: "dauerwelle", name: "Frische Dauerwelle", price: 24, stats: { attackSpeed: 16, maxHp: -2 }, locked: true },
  { id: "kissen", name: "Sofakissen", price: 23, stats: { maxHp: 5, regen: 3, damage: -5 }, locked: true },
  { id: "gartenzwerg", name: "Gartenzwerg", price: 26, stats: { damage: 20, maxHp: -3 }, locked: true },
];
export const ITEM_BY_ID = new Map(ITEMS.map((i) => [i.id, i]));

/** Erfahrung bis zum nächsten Level */
export const xpNeeded = (level: number): number => (level + 3) * (level + 3) - 4;
