// ============================================
// OMAgeddon — Spielwerte (Waffen, Gegner, Wellen, Items)
// ============================================
// Alle Zahlen zum Balancing stehen hier. Zeiten in Ticks (60 pro Sekunde), Strecken in Welt-Einheiten.

import { Rng } from "./math";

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

/** `help` erklärt den Wert beim Levelaufstieg und im Laden */
export const STAT_INFO: Record<StatKey, { label: string; unit: string; help: string }> = {
  maxHp: { label: "Leben", unit: "", help: "So viel hältst du aus. Zu Beginn jeder Welle bist du wieder fit." },
  regen: { label: "Erholung", unit: "", help: "Heilt von selbst, je Punkt gut 5 Leben pro Minute." },
  armor: { label: "Rüstung", unit: "", help: "Der erste Punkt senkt Treffer um etwa 8 %, jeder weitere etwas weniger." },
  damage: { label: "Schaden", unit: " %", help: "Alle Waffen treffen härter." },
  attackSpeed: { label: "Angriffstempo", unit: " %", help: "Alle Waffen greifen öfter an." },
  crit: { label: "Volltreffer", unit: " %", help: "Chance auf doppelten Schaden." },
  range: { label: "Reichweite", unit: "", help: "Waffen treffen weiter weg. Nahkampfwaffen nutzen nur die Hälfte." },
  speed: { label: "Lauftempo", unit: " %", help: "Du läufst schneller und weichst leichter aus." },
  pickup: { label: "Sammelradius", unit: " %", help: "Münzen fliegen aus größerer Entfernung zu dir." },
  pension: { label: "Rente", unit: "", help: "So viele Münzen bekommst du nach jeder Welle extra." },
};

// ── Figuren ──

export type HeroId = "oma" | "hilde" | "rosi" | "gerda" | "erle" | "siltstorm" | "kleinholz";

export interface HeroDef {
  name: string;
  text: string;
  /** Besonderheit, die nur diese Figur hat (umgesetzt in engine.ts, Zahlen unten) */
  trait?: string;
  /** Abweichung von BASE_STATS. Immer Stärken und Schwächen, damit keine Figur einfach besser ist. */
  stats: Partial<Stats>;
  /** Muss erst freigeschaltet werden (siehe unlocks.ts) */
  locked?: boolean;
  /** Basiert auf einem echten User. Admins passen die Beschreibung in der Werkstatt an (hero-texts.ts) */
  user?: boolean;
}

/** Name im Satz: Die Altmeisterin ist ein Titel und braucht einen Artikel, die anderen sind Vornamen */
export const heroSubject = (id: HeroId): string => (id === "oma" ? "Die Altmeisterin" : HEROES[id].name);
/** Nach „mit“: „mit der Altmeisterin“ */
export const heroWith = (id: HeroId): string => (id === "oma" ? "der Altmeisterin" : HEROES[id].name);

export const HEROES: Record<HeroId, HeroDef> = {
  oma: { name: "Altmeisterin", text: "Ausgewogen, ohne Schwächen.", stats: {} },
  hilde: {
    name: "Hilde", text: "Die Köchin hält viel aus, ist aber langsam.", trait: "Besiegte Gegner lassen manchmal Suppe fallen, die heilt.",
    stats: { maxHp: 5, armor: 1, speed: -8, attackSpeed: -8 }, locked: true,
  },
  rosi: {
    name: "Rosi", text: "Die Rennfahrerin ist flink, hält aber wenig aus.", trait: "Wer mit ihr länger geradeaus läuft, rammt Gegner aus dem Weg.",
    stats: { maxHp: -2, damage: -4, speed: 8 }, locked: true,
  },
  gerda: {
    name: "Gerda", text: "Der Kartenhai spielt auf Risiko: Ihr Schaden schwankt stark.", trait: "Mischt am Küchentisch nach jeder Welle einmal gratis neu.",
    stats: { maxHp: -2, crit: 3 }, locked: true,
  },
  erle: {
    name: "Erle", text: "Der Organisator mit Techno im Blut. Seine Waffen reichen weniger weit.", trait: "Sein Bass stößt alle paar Sekunden alle Gegner um ihn herum weg.",
    stats: { range: -15 }, locked: true, user: true,
  },
  siltstorm: {
    name: "Siltstorm", text: "Der Nerd programmiert nebenbei und greift deshalb langsamer an.", trait: "Sein Programm friert alle paar Sekunden Gegner in der Nähe ein. Manchmal tut es gar nichts.",
    stats: { attackSpeed: -4 }, locked: true, user: true,
  },
  kleinholz: {
    name: "Kleinholz", text: "Der Schreiner streamt nebenbei und trifft selbst schwächer.", trait: "Zimmert beim Laufen kleine Geschütze, höchstens drei auf einmal.",
    stats: { damage: -22 }, locked: true, user: true,
  },
};
export const HERO_IDS = Object.keys(HEROES) as HeroId[];

/**
 * Hilde: Chance auf Suppe je besiegtem Gegner und geheiltes Leben. `pause`: So viele Ticks fällt danach keine neue, und mehr als `lying`
 * liegen nie herum. Sonst wächst die Heilung mit der Zahl der Gegner, und sie hätte in vollen Wellen immer volles Leben.
 */
export const SOUP = { chance: 0.09, heal: 3, pause: 180, lying: 3 };
/** Rosi: Ticks geradeaus bis zur vollen Fahrt, Tempo dabei und was ein Rammstoß an Schwung kostet */
export const RUSH = { full: 40, max: 70, speed: 1.2, cost: 8, sharpTurn: 12, damage: 10, damagePerWave: 6, knockback: 13 };
/** Gerda: Schaden je Angriff zwischen low und high, im Schnitt wie bei allen */
export const GAMBLE = { low: 0.4, high: 1.6 };
/** Erle: Bass-Schlag. Wartet, bis ein Gegner auf `near` heran ist, damit er nicht verpufft (Zeiten in Ticks) */
export const BASS = { first: 120, every: 210, near: 130, radius: 220, force: 27 };
/** Siltstorm: Programm, das Gegner einfriert. `fail`: Chance, dass es nichts tut. Endgegner sind immun */
export const PROGRAM = { first: 120, every: 290, near: 170, radius: 280, freeze: 120, fail: 0.25 };
/** Kleinholz: Geschütze (Zeiten in Ticks) */
export const TURRET = { max: 3, first: 30, every: 480, range: 300, cooldown: 60, damage: 3, damagePerWave: 1, knockback: 3 };

/** Auswahl beim Levelaufstieg */
export const UPGRADES: { stat: StatKey; value: number }[] = [
  { stat: "maxHp", value: 5 },
  { stat: "regen", value: 4 },
  { stat: "armor", value: 2 },
  { stat: "damage", value: 7 },
  { stat: "attackSpeed", value: 6 },
  { stat: "crit", value: 4 },
  { stat: "range", value: 20 },
  { stat: "speed", value: 6 },
  { stat: "pension", value: 3 },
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
    price: 20, damage: [8, 16, 27], cooldown: [57, 52, 46], range: 430, knockback: 2.5, pierce: [2, 3, 5],
  },
  yarn: {
    name: "Wollknäuel-Granate", text: "Zielt auf die dichteste Gruppe, wickelt Gegner ein und zerplatzt in kleine Knäuel.",
    price: 22, damage: [7, 12, 20], cooldown: [82, 75, 66], range: 380, knockback: 7, radius: [82, 94, 110], split: [2, 3, 4],
  },
  pan: {
    name: "Bratpfanne", text: "Fegt alles vor sich weg und schlägt gegnerische Schüsse aus der Luft.",
    price: 18, damage: [12, 23, 38], cooldown: [48, 43, 37], range: 165, knockback: 13, locked: true,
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

/** `helfi` ist ALLY. Die Kennung ist sein früherer Name und bleibt, weil sie in gespeicherten Läufen steht. */
export type EnemyKind = "bug" | "glitch" | "snail" | "vacuum" | "toaster" | "phone" | "speaker" | "mixer" | "helfi" | "boss" | "washer" | "sock"
  | "blanket" | "suitcase" | "gift" | "guide" | "barista" | "rabatto" | "sellout"
  | StoryKind;
/** Nur in Geschichten aus der Werkstatt, siehe STORY_KINDS */
export type StoryKind = "plug" | "headset" | "camper" | "update" | StoryBoss;
/** `wormpart`: ein Stück vom Körper des Holzwurms, gibt Treffer an den Kopf weiter */
export type StoryBoss = "server" | "worm" | "wormpart";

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
  /** Teilt die Gruppengröße: 3 = nur ein Drittel so viele auf einmal, 99 = immer nur einer */
  group: number;
  boss?: boolean;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  // Störungen: kriechen in jedem Szenario aus den Geräten
  bug: { name: "Bug", radius: 22, hp: 6, hpPerWave: 3, speed: 1.95, damage: 2, coins: 1, push: 1, group: 1 },
  glitch: { name: "Glitch", radius: 24, hp: 9, hpPerWave: 5, speed: 1.45, damage: 2, coins: 2, push: 0.8, group: 2 },
  snail: { name: "Schnecke", radius: 28, hp: 20, hpPerWave: 10, speed: 0.95, damage: 4, coins: 3, push: 0.3, group: 3 },
  // Haus („The Rise of ALLY“)
  vacuum: { name: "Saugroboter", radius: 27, hp: 14, hpPerWave: 7, speed: 1.2, damage: 3, coins: 2, push: 0.5, group: 3 },
  toaster: { name: "Toaster", radius: 26, hp: 12, hpPerWave: 6, speed: 1.2, damage: 3, coins: 2, push: 0.7, group: 3 },
  phone: { name: "Falscher Enkel", radius: 22, hp: 14, hpPerWave: 7, speed: 2.7, damage: 1, coins: 4, push: 0.7, group: 99 },
  speaker: { name: "Lautsprecher", radius: 26, hp: 24, hpPerWave: 11, speed: 0.9, damage: 2, coins: 5, push: 0.3, group: 99 },
  washer: { name: "Waschmaschine", radius: 38, hp: 52, hpPerWave: 24, speed: 0.72, damage: 4, coins: 7, push: 0.06, group: 99 },
  /** Kommt nur aus der Waschmaschine */
  sock: { name: "Socke", radius: 19, hp: 5, hpPerWave: 3, speed: 2.7, damage: 2, coins: 1, push: 1, group: 1 },
  mixer: { name: "Küchenwunder 3000", radius: 82, hp: 2600, hpPerWave: 0, speed: 1.1, damage: 4, coins: 0, push: 0, group: 1, boss: true },
  // Kaffeefahrt („Old Masters Origins“)
  blanket: { name: "Heizdecke", radius: 28, hp: 14, hpPerWave: 7, speed: 1.35, damage: 3, coins: 2, push: 0.8, group: 3 },
  suitcase: { name: "Rollkoffer", radius: 27, hp: 10, hpPerWave: 6, speed: 1.4, damage: 3, coins: 1, push: 0.12, group: 99 },
  gift: { name: "Gratis-Geschenk", radius: 25, hp: 22, hpPerWave: 10, speed: 1, damage: 6, coins: 5, push: 0.3, group: 99 },
  guide: { name: "Reiseleiter", radius: 26, hp: 24, hpPerWave: 11, speed: 1, damage: 2, coins: 5, push: 0.4, group: 99 },
  barista: { name: "Der Vollautomat", radius: 80, hp: 2000, hpPerWave: 0, speed: 1.05, damage: 3, coins: 0, push: 0, group: 1, boss: true },
  rabatto: { name: "RABATTO", radius: 74, hp: 18500, hpPerWave: 0, speed: 0.9, damage: 10, coins: 0, push: 0, group: 1, boss: true },
  /** Letzte Phase von RABATTO, übernimmt dessen restliches Leben */
  sellout: { name: "RABATTO: Alles muss raus!", radius: 76, hp: 1500, hpPerWave: 0, speed: 1.15, damage: 13, coins: 0, push: 0, group: 1, boss: true },
  helfi: { name: "ALLY", radius: 70, hp: 19500, hpPerWave: 0, speed: 0.9, damage: 5, coins: 0, push: 0, group: 1, boss: true },
  /** Letzte Phase von ALLY, übernimmt dessen restliches Leben */
  boss: { name: "Der Absturz", radius: 74, hp: 1500, hpPerWave: 0, speed: 1.25, damage: 6, coins: 0, push: 0, group: 1, boss: true },
  // LAN-Party: vorerst nur in Geschichten aus der Werkstatt (STORY_KINDS)
  plug: { name: "Kabelsalat", radius: 22, hp: 12, hpPerWave: 6, speed: 1.75, damage: 2, coins: 2, push: 0.6, group: 99 },
  headset: { name: "Offenes Mikro", radius: 26, hp: 22, hpPerWave: 10, speed: 1, damage: 3, coins: 5, push: 0.4, group: 99 },
  camper: { name: "Camper", radius: 34, hp: 18, hpPerWave: 9, speed: 0, damage: 5, coins: 5, push: 0, group: 99 },
  update: { name: "Update", radius: 27, hp: 28, hpPerWave: 13, speed: 0.95, damage: 2, coins: 6, push: 0.4, group: 99 },
  worm: { name: "Der Holzwurm", radius: 46, hp: 2100, hpPerWave: 0, speed: 2, damage: 4, coins: 0, push: 0, group: 1, boss: true },
  wormpart: { name: "Der Holzwurm", radius: 38, hp: 1, hpPerWave: 0, speed: 0, damage: 4, coins: 0, push: 0, group: 1, boss: true },
  server: { name: "Der alte Server", radius: 74, hp: 18500, hpPerWave: 0, speed: 0.85, damage: 9, coins: 0, push: 0, group: 1, boss: true },
};

/**
 * Gegner, die es nur in Geschichten aus der Werkstatt gibt, mit der Welle, für die sie gedacht sind. Endlos-Modus, Wochenlauf und
 * Kodex kennen sie nicht: Sonst änderte sich dort mitten im Monat die Rangliste.
 */
export const STORY_KINDS: Record<StoryKind, { from: number; text: string }> = {
  camper: { from: 3, text: "Sitzt im Zelt und lässt sich nur treffen, wenn er herausschaut. Dann zielt er und schießt." },
  headset: { from: 4, text: "Bellt ins Mikro. Der Schallring hat eine Lücke, durch die man hindurchmuss." },
  plug: { from: 5, text: "Zwei Stecker nehmen dich in die Zange. Das Kabel dazwischen tut weh, bis einer besiegt ist." },
  update: { from: 5, text: "Lädt einen Balken. Bei 100 % werden alle Gegner in der Nähe dauerhaft stärker." },
  worm: { from: 5, text: "Taucht unter dem Boden ab und bricht unter dir hervor, die Sägespäne verraten ihn. Am Kopf nimmt er den vollen Schaden, am Körper nur wenig. Später zerfällt er in zwei Würmer." },
  wormpart: { from: 99, text: "" },
  server: { from: 10, text: "Schickt ein Echo los, das deinen Weg nachläuft. Später zieht er dich an eine frühere Stelle zurück, und zum Schluss fallen Teile des Bodens aus." },
};
/** So viele davon sind höchstens gleichzeitig unterwegs, danach kommt stattdessen ein Bug */
export const AT_ONCE: Partial<Record<EnemyKind, number>> = { washer: 1, camper: 3, headset: 2, plug: 6, update: 1 };

/** Kabelsalat: Beide wollen `side` neben die Figur; nach `live` Ticks steht das Kabel unter Strom, nach einem Treffer ist es `off` Ticks aus. `max`: So lang ist es */
export const PLUG = { side: 125, live: 50, off: 100, max: 380 };
/**
 * Offenes Mikro: Schallring mit einer Lücke. `open`: Kosinus des halben Winkels der Lücke; `near`/`far`: So viele der 64 Richtungen
 * liegt sie neben der Figur, damit sie immer zu erreichen ist
 */
export const HEADSET = { every: 260, aim: 50, speed: 3.3, reach: 640, open: 0.74, near: 5, far: 11, width: 9 };
/** Camper: im Zelt, herausschauen und zielen, nach dem Schuss noch kurz draußen */
export const CAMPER = { hide: 150, aim: 62, stay: 75, range: 760, shot: 6.4 };
/** Update: Ticks bis 100 %; Gegner im Umkreis bekommen auf Dauer mehr Leben und Schaden */
export const UPDATE = { load: 540, range: 350, hp: 0.6, damage: 1.3, radius: 1.12 };

/**
 * Holzwurm: kriecht `crawl` Ticks, taucht ab, verfolgt die Figur unter dem Boden und bricht hervor, nachdem es dort `rise` Ticks
 * lang gebebt hat. `share`: So viel vom Schaden am Körper kommt an. `gap`: Ticks, die ein Stück hinter dem davor liegt.
 */
export const WORM = { parts: 7, gap: 23, turn: 0.05, sway: 0.6, crawl: 290, dig: 36, hunt: 150, chase: 3.6, rise: 56, radius: 100, share: 0.3, splitBelow: 0.45, splinters: 8 };
/**
 * Der alte Server: Echos laufen den Weg der Figur mit `delays` Ticks Verspätung nach. Ab `lagBelow` zieht er sie dorthin zurück, wo sie
 * vor `lagBack` Ticks war. Ab `dropBelow` fällt der Boden abwechselnd im Schachbrett aus, `spare` davon bleibt trotzdem heil.
 */
export const SERVER = {
  every: 135, aim: 40, near: 290, delays: [110, 205], echoLife: 430, echoWarn: 45, echoRadius: 36, lagBelow: 0.68, lagEvery: 330, lagWarn: 70, lagBack: 120,
  dropBelow: 0.36, dropEvery: 190, dropWarn: 80, dropHold: 95, cols: 6, rows: 4, spare: 0.2,
};

/** Heizdecke: Pause, Anlauf, Sprung geradeaus, liegt dann kurz am Boden. Getroffene Figuren sind eingewickelt und langsamer. */
export const BLANKET = { rest: 95, near: 150, range: 300, aim: 36, leap: 8.2, leapTime: 34, flat: 65, wrap: 85, wrapSlow: 0.6 };
/** Rollkoffer: eine Reihe quer durch den Raum, `gap` Bahnen bleiben frei */
export const SUITCASE = { lane: 76, gap: 2, aim: 50, roll: 4.4, pause: 300 };
/**
 * Gratis-Geschenk: liegt da. Kommt jemand näher als `near` oder ist es besiegt, springt ein Teufel heraus und knallt nach
 * `fuse` Ticks, auch auf Gegner. Andere Geschenke im Umkreis gehen nach `chain` Ticks mit hoch. Mit der Chance `treat` regnet es stattdessen Münzen.
 */
export const GIFT = { near: 130, fuse: 58, chain: 16, radius: 150, damage: 24, damagePerWave: 14, treat: 0.25, coins: 10, piles: 6 };
/** Glitch: flimmert, springt an eine Stelle rund um die Figur und schießt dort. `min`/`max`: Abstand zur Figur */
export const GLITCH = { every: 270, range: 620, flicker: 34, min: 250, max: 340, aim: 44 };
/** Waschmaschine: So viele Socken springen heraus. Socken wechseln alle `turn` Ticks die Richtung. */
export const WASHER = { socks: 3, turn: 34 };
/** Reiseleiter: hebt das Fähnchen, Gegner in der Nähe werden schneller */
export const GUIDE = { every: 270, aim: 45, range: 340, haste: 230, speed: 1.55 };
/** Der Vollautomat: laufen, Richtung ansagen, Dampf ablassen, heißen Kaffee verschütten. `open`: Kosinus des halben Winkels */
export const BARISTA = { walk: 130, aim: 68, steam: 42, range: 370, open: 0.92, cups: 3, cupEvery: 24, flight: 60, radius: 54, hot: 130, cool: 60, maxSpills: 12 };

/**
 * RABATTO: Preisschilder im Fächer, ab `wheelBelow` das Glücksrad, ab `selloutBelow` wandert das Kleingedruckte durch den Saal.
 * `slots`: So viele Wörter ist eine Zeile breit, `gap` davon fehlen. `printHurt`: So viel härter trifft die Zeile als RABATTO selbst.
 */
export const RABATTO = { every: 150, aim: 40, wheelBelow: 0.68, spin: 110, selloutBelow: 0.36, printEvery: 230, printSpeed: 1.9, printHeight: 14, printHurt: 1.5, slots: 10, gap: 2 };
/** Felder des Glücksrads */
export const PRIZES = ["Rollkoffer!", "Heizdecken!", "Geschenke!", "Trostpreis!"] as const;

/** Nach dem ersten Endgegner legen Gegner je Welle zusätzlich zu: Anteil Leben, Schaden */
export const LATE = { from: 5, hp: 0.15, damage: 0.95 };

/** Saugroboter: Pause, Zielen, Raserei bis zum Aufprall, Benommenheit (Ticks) */
export const VACUUM = { rest: 110, range: 430, aim: 42, rush: 7.4, maxRush: 110, stunned: 60 };
/** Toaster: zwei Toasts im Bogen */
export const TOASTER = { every: 190, range: 520, aim: 30, flight: 64, radius: 46 };
/** Falscher Enkel: Beute und Zeit bis zum Entkommen */
export const PHONE = { steal: 4, escape: 420 };
/** Lautsprecher: ruft Bugs */
export const SPEAKER = { every: 250, aim: 48, calls: 3 };
/** Küchenwunder 3000: laufen, ansaugen, schleudern */
export const MIXER = { walk: 130, suck: 120, pull: 1.7, throws: 4, throwEvery: 20, perThrow: 3, flight: 52, radius: 54 };
/** ALLY: Abstand der Angriffe, Lichtschranken, Lebensanteile der Phasen */
export const ALLY = { every: 165, aim: 40, fenceWarn: 65, fenceLife: 230, fenceWidth: 22, callBelow: 0.68, crashBelow: 0.36, angryBelow: 0.18 };
/** Der Absturz: Schüsse fliegen `fly` Ticks, bleiben `hold` Ticks in der Luft stehen und fliegen dann alle weiter */
export const CRASH = { fly: 64, hold: 60 };

// ── Schwierigkeit ──

export interface DangerDef {
  name: string;
  text: string;
  /** Faktoren auf Leben, Schaden, Gruppengröße und Tempo der Gegner. Aufschläge über 1 wachsen bis zur letzten Welle an. */
  hp: number; damage: number; size: number; speed: number;
  /** Faktor auf das Leben der Endgegner */
  boss: number;
  /** Chance, dass ein Gegner als verstärkter Gegner erscheint */
  elite: number;
  /** Faktor auf die Punkte */
  score: number;
  /** In der letzten Welle hilft der erste Endgegner des Szenarios mit */
  helper?: boolean;
}
/** Stufe 1–5. Ein Sieg schaltet die nächste frei. */
export const DANGERS: DangerDef[] = [
  { name: "Kaffeeklatsch", text: "Zum Reinkommen: weniger und schwächere Gegner.", hp: 1, damage: 0.92, size: 0.95, speed: 0.96, boss: 0.95, elite: 0, score: 1 },
  { name: "Hausputz", text: "Jetzt wird es ernst: mehr Gegner, die härter zuschlagen.", hp: 1.15, damage: 1.12, size: 1, speed: 1, boss: 1.25, elite: 0, score: 1.3 },
  { name: "Großeinkauf", text: "Verstärkte Gegner mischen mit. Sie sind größer, zäher und lassen mehr Münzen fallen.", hp: 1.42, damage: 1.36, size: 1.1, speed: 1.03, boss: 1.5, elite: 0.05, score: 1.6 },
  { name: "Schlussverkauf", text: "Alle haben es eilig: schnellere Gegner und mehr verstärkte.", hp: 1.62, damage: 1.48, size: 1.14, speed: 1.08, boss: 1.7, elite: 0.07, score: 2 },
  { name: "OMAgeddon", text: "Alles auf einmal, und im Finale bekommt der Endgegner Hilfe.", hp: 2.05, damage: 1.75, size: 1.24, speed: 1.12, boss: 1.85, elite: 0.09, score: 2.5, helper: true },
];
export const MAX_DANGER = DANGERS.length;
/** Verstärkte Gegner: Faktoren */
export const ELITE = { hp: 2.6, damage: 1.35, radius: 1.3, coins: 3 };
/** Leben des Küchenwunders als Helfer, Anteil von ALLYs Leben */
export const HELPER_HP = 0.22;

/** Schuss des Glitches */
export const SHOT_SPEED = 3.6;
export const SHOT_RADIUS = 10;
export const PUDDLE_RADIUS = 38;
export const PUDDLE_LIFE = 480;
export const PUDDLE_SLOW = 0.55;
/** Von Wolle eingewickelte Gegner: Dauer in Ticks und Resttempo */
export const TANGLE_TICKS = 80;
export const TANGLE_SLOW = 0.45;

// ── Räume ──

export type RoomId = "wohnzimmer" | "kueche" | "garten" | "keller" | "reisebus" | "raststaette" | "kurpark" | "verkaufssaal" | "lankeller" | "bolzplatz" | "schreinerei";
export type BlockKind = "bed" | "gnome" | "tv" | "seat" | "table" | "bench" | "fountain" | "stall" | "deer" | "desk" | "workbench" | "lumber";
/** Hindernis: hält Figuren und Schüsse auf, Endgegner nicht */
export interface Block {
  x: number; y: number; r: number; kind: BlockKind;
  /** Längliche Hindernisse: So weit reicht der Kern nach links/rechts bzw. oben/unten, `r` ist der Rand darum */
  hx?: number; hy?: number;
}
export interface RoomDef {
  name: string;
  /** „im Garten“ */
  where: string;
  hint: string;
  blocks: Block[];
  /** Rutschige Stellen (Ellipsen, Höhe = SLICK_FLAT × Breite) */
  slick: { x: number; y: number; r: number }[];
  /** Hier beginnt die Figur, ohne Angabe in der Mitte */
  start?: { x: number; y: number };
  /** Fährt: In Kurven rutscht nach einer Warnung alles zur Seite */
  curves?: boolean;
  /** Ab und zu fällt der Strom aus, dann ist nur die nähere Umgebung zu sehen */
  outages?: boolean;
  /** Ein riesiger Ball liegt im Raum */
  ball?: boolean;
  /** Förderbänder: Rechteck um die Mitte, `push` in Pixeln je Tick nach rechts (negativ: links) */
  belts?: Belt[];
}
export interface Belt { x: number; y: number; hx: number; hy: number; push: number }
/** Stromausfall im LAN-Keller (Ticks): erster, Abstand, Flackern vorher, Dauer. Ändert nur, was zu sehen ist */
export const OUTAGE = { first: 540, every: 780, warn: 75, hold: 270 };
/**
 * Ball auf dem Bolzplatz: Tempo nach einem Tritt, Rollwiderstand, Abprall. Ab `fast` überrollt er Gegner, jeden höchstens alle
 * `again` Ticks. Liegt er `still` Ticks, treibt ihn der Wind an. Tor: `goal` halbe Breite; Münzen gibt es nur `goals`-mal je Welle
 */
export const BALL = { radius: 60, kick: 9.5, drag: 0.988, bounce: 0.82, fast: 2.2, again: 28, damage: 12, damagePerWave: 8, knockback: 13, still: 260, wind: 5, goal: 120, back: 80, goals: 3, coins: 6 };
/** Kurven im Reisebus (Ticks): erste, Abstand, Warnung, Dauer; Schub in Pixeln je Tick, in Welle 1 sanfter, Endgegner rutschen weniger */
export const CURVE = { first: 420, every: 560, warn: 90, hold: 80, push: 2.6, gentle: 0.6, boss: 0.4 };
export const SLICK_FLAT = 0.72;
/** Halt auf rutschigem Boden: 1 = normal, 0 = keiner */
export const SLICK_GRIP = 0.05;

export const ROOMS: Record<RoomId, RoomDef> = {
  wohnzimmer: { name: "Wohnzimmer", where: "im Wohnzimmer", hint: "Viel Platz zum Laufen.", blocks: [], slick: [] },
  kueche: {
    name: "Küche", where: "in der Küche", hint: "Vorsicht, auf den Pfützen rutschst du!", blocks: [],
    slick: [{ x: 390, y: 320, r: 135 }, { x: 1110, y: 360, r: 145 }, { x: 560, y: 840, r: 150 }, { x: 1190, y: 850, r: 120 }],
  },
  garten: {
    name: "Garten", where: "im Garten", hint: "Beete und Zwerge halten Gegner und Schüsse auf.", slick: [],
    blocks: [
      { x: 410, y: 330, r: 66, kind: "bed" }, { x: 1090, y: 770, r: 66, kind: "bed" }, { x: 1080, y: 300, r: 28, kind: "gnome" }, { x: 420, y: 800, r: 28, kind: "gnome" },
      { x: 750, y: 230, r: 28, kind: "gnome" }, { x: 760, y: 890, r: 28, kind: "gnome" },
    ],
  },
  keller: {
    name: "Keller", where: "im Keller", hint: "Irgendwer hat hier alles verkabelt. Die Fernseher geben Deckung.", slick: [],
    blocks: [{ x: 340, y: 320, r: 46, kind: "tv" }, { x: 1160, y: 320, r: 46, kind: "tv" }, { x: 340, y: 800, r: 46, kind: "tv" }, { x: 1160, y: 800, r: 46, kind: "tv" }],
  },
  reisebus: {
    name: "Reisebus", where: "im Reisebus", hint: "Festhalten! In Kurven rutscht alles zur Seite, auch die Gegner.", slick: [], curves: true,
    // Doppelsitze links und rechts vom Gang, der Bus fährt nach rechts
    blocks: [270, 590, 910, 1230].flatMap((x) => [287.5, 812.5].map((y) => ({ x, y, r: 44, hy: 52.5, kind: "seat" as const }))),
  },
  raststaette: {
    name: "Raststätte", where: "in der Raststätte", hint: "Auf verschüttetem Kaffee rutschst du. Hinter den Stehtischen bist du vor Schüssen sicher.",
    blocks: [[440, 300], [1060, 300], [440, 800], [1060, 800], [750, 200], [750, 910]].map(([x, y]) => ({ x, y, r: 40, kind: "table" as const })),
    slick: [{ x: 240, y: 550, r: 130 }, { x: 1260, y: 550, r: 130 }, { x: 750, y: 355, r: 105 }, { x: 750, y: 760, r: 105 }],
  },
  kurpark: {
    name: "Kurpark", where: "im Kurpark", hint: "Der Brunnen steht im Weg, auch den Gegnern. Lauf im Kreis!", slick: [], start: { x: 750, y: 800 },
    blocks: [
      { x: 750, y: 550, r: 118, kind: "fountain" },
      // Greift nicht an, läuft nicht weg (story.ts)
      { x: 480, y: 300, r: 34, kind: "deer" },
      ...[[330, 270], [1170, 270], [330, 830], [1170, 830]].map(([x, y]) => ({ x, y, r: 26, hx: 58, kind: "bench" as const })),
    ],
  },
  verkaufssaal: {
    name: "Verkaufssaal", where: "im Verkaufssaal", hint: "Vorn ist RABATTOs Bühne. Die Verkaufstische geben Deckung.", slick: [], start: { x: 750, y: 640 },
    blocks: [[330, 420], [1170, 420], [330, 800], [1170, 800], [750, 880]].map(([x, y]) => ({ x, y, r: 38, hx: 72, kind: "stall" as const })),
  },
  // Vorerst nur in Geschichten aus der Werkstatt (STORY_ROOMS)
  lankeller: {
    name: "LAN-Keller", where: "im LAN-Keller", hint: "Ab und zu fällt der Strom aus. Dann siehst du nur noch, was direkt um dich herum ist.", slick: [], outages: true,
    blocks: [[390, 300], [1110, 300], [390, 800], [1110, 800]].map(([x, y]) => ({ x, y, r: 38, hx: 130, kind: "desk" as const })),
  },
  bolzplatz: { name: "Bolzplatz", where: "auf dem Bolzplatz", hint: "Lauf gegen den großen Ball: Er überrollt deine Gegner.", blocks: [], slick: [], start: { x: 750, y: 760 }, ball: true },
  schreinerei: {
    name: "Kleinholz’ Schreinerei", where: "in Kleinholz’ Schreinerei", hint: "Die Förderbänder schieben dich weiter, deine Gegner und die Münzen auch.", slick: [], start: { x: 750, y: 680 },
    blocks: [{ x: 750, y: 550, r: 36, hx: 100, kind: "workbench" }, { x: 260, y: 550, r: 40, hx: 40, kind: "lumber" }, { x: 1240, y: 550, r: 40, hx: 40, kind: "lumber" }],
    belts: [{ x: 750, y: 300, hx: 560, hy: 62, push: 2.1 }, { x: 750, y: 820, hx: 560, hy: 62, push: -2.1 }],
  },
};
/** Diese Räume gibt es nur in Geschichten aus der Werkstatt, nicht im Endlos-Modus */
export const STORY_ROOMS: RoomId[] = ["lankeller", "bolzplatz", "schreinerei"];

export interface WaveDef {
  seconds: number;
  /** Ticks zwischen zwei Gruppen (Anfang → Ende der Welle) */
  every: [number, number];
  /** Gruppengröße (Anfang → Ende der Welle) */
  size: [number, number];
  /** Gewichte */
  mix: Partial<Record<EnemyKind, number>>;
  room: RoomId;
  boss?: EnemyKind;
  /** Ansage vor der Welle */
  line?: string;
  /** Wer sie macht; ohne Angabe der Gegenspieler des Szenarios */
  by?: string;
}

/**
 * Bei JEDER Änderung an Werten oder Spiellogik erhöhen (engine.ts, data.ts, math.ts): Der Server spielt Läufe nach
 * und kommt mit anderen Werten zu einem anderen Ergebnis. Offene Tabs mit alter Version werden so sauber abgewiesen.
 * Ein Test (verify.test.ts) schlägt an, wenn sich das Spiel ändert, die Version aber nicht.
 */
export const GAME_VERSION = 18;

// ── Szenarien ──
// Ein Szenario ist eine Folge von Wellen mit Räumen und Gegnern, dazu der Gegenspieler mit seinen Sprüchen.
// Jedes ist eine Kampagne mit eigenen Stufen, einer Geschichte (story.ts) und einem festen Ende. Figuren, Waffen und
// Gegenstände gelten überall.

export type ScenarioId = "haus" | "kaffeefahrt";

export interface ScenarioDef {
  name: string;
  story: string;
  /** „entwurf“: nirgends zu sehen; „vorschau“: nur für Admins, ohne Freischaltung, bis ein Special-Ziel der Community es öffnet (lib/game-goals); „offen“: für alle */
  status: "entwurf" | "vorschau" | "offen";
  /** Frei nach einem Sieg in diesem Szenario; ohne Angabe von Anfang an */
  after?: ScenarioId;
  /** Ab der ersten ganzen Woche nach diesem Tag im Wochenlauf dabei. Nie einen vergangenen Tag eintragen, sonst wechselt der laufende. */
  weeklyFrom?: string;
  /** Wer die Ansagen macht */
  villain: string;
  /** Sprüche auf dem Startbildschirm */
  taunts: string[];
  /** Beschreibung der höchsten Stufe, auf der der erste Endgegner im Finale hilft */
  hardest: string;
  /** Endbildschirm: Endgegner besiegt, nur überstanden, was danach passiert */
  end: { beaten: string; survived: string; won: string };
  /** Sprüche des Gegenspielers im Endlos-Modus */
  endlessLines: string[];
  waves: WaveDef[];
}

export const SCENARIOS: Record<ScenarioId, ScenarioDef> = {
  haus: {
    name: "The Rise of ALLY",
    story: "Um drei treffen sich die Old Masters Allies bei Oma. Als Dankeschön hat Siltstorm ihr aus einem alten Fernseher einen Helfer gebaut: ALLY. Er soll ihr die Arbeit abnehmen. Leider nimmt er ihr gleich alles ab, auch den Kuchen und die Gäste.",
    status: "vorschau", after: "kaffeefahrt",
    villain: "ALLY",
    taunts: [
      "Der Kuchen ist abbestellt. Zu Ihrer Sicherheit.",
      "Bitte setzen Sie sich. Ich mache das schon.",
      "Um drei ist Mittagsschlaf, kein Kaffeekränzchen.",
      "Ich habe die Saugroboter schon aufgeladen.",
      "Ihr Blutdruck gefällt mir heute gar nicht.",
      "Legen Sie das bitte weg. Das ist kein Spielzeug.",
    ],
    hardest: "Alles auf einmal, und im Keller bekommt ALLY Hilfe vom Küchenwunder.",
    end: {
      beaten: "Geschafft! ALLY startet neu.", survived: "Geschafft! ALLY gibt auf.",
      won: "Punkt drei sitzen alle am Tisch. Die Old Masters Allies sind einer mehr.",
    },
    endlessLines: [
      // Nach dem Neustart ist er auf Omas Seite: Er spielt den Gegner nur noch, damit sie üben kann, und duzt sie
      "Oma will weiter üben. Also spiele ich noch mal den Bösen.", "Ich habe alle Geräte im Haus gefragt. Alle machen mit!", "Der Kaffee bleibt heute mit Koffein. Versprochen.",
      "Ich habe da noch eine Reserve gefunden. Tut mir leid!", "Ich könnte helfen. Aber du schaffst das selbst.", "War das zu leicht? Dann lege ich noch etwas drauf.",
      "Fünf Sterne von mir. Weiter geht’s!", "Kuchen steht bereit. Erst kommen aber die hier.",
    ],
    waves: [
      { room: "wohnzimmer", seconds: 30, every: [118, 84], size: [2, 3], mix: { bug: 1 } },
      { room: "wohnzimmer", seconds: 34, every: [96, 66], size: [2, 4], mix: { bug: 6, vacuum: 2 }, line: "Ich habe die Saugroboter gerufen. Bitte heben Sie die Füße!" },
      { room: "wohnzimmer", seconds: 38, every: [84, 56], size: [3, 5], mix: { bug: 6, vacuum: 2, glitch: 2, phone: 1 }, line: "Ihr Enkel ist am Telefon. Er braucht nur kurz etwas Geld." },
      { room: "kueche", seconds: 42, every: [72, 46], size: [3, 6], mix: { bug: 6, toaster: 3, snail: 1 }, line: "Die Küche ist ab heute gesperrt. Zu Ihrer Sicherheit." },
      { room: "kueche", seconds: 85, every: [96, 72], size: [3, 5], mix: { bug: 6, toaster: 1 }, boss: "mixer", line: "Kuchen gibt es nicht. Das Küchenwunder 3000 macht heute Kartoffeln." },
      { room: "garten", seconds: 45, every: [60, 38], size: [4, 8], mix: { bug: 6, glitch: 3, vacuum: 2, phone: 1, washer: 1 }, line: "Frische Luft? Ich begleite Sie nach draußen." },
      { room: "garten", seconds: 48, every: [56, 34], size: [5, 8], mix: { bug: 6, snail: 2, toaster: 2, speaker: 1, washer: 1 }, line: "Das habe ich für Sie bestellt! Der Lautsprecher sagt den anderen Bescheid." },
      { room: "garten", seconds: 50, every: [50, 30], size: [5, 9], mix: { bug: 6, vacuum: 3, glitch: 3, speaker: 1, phone: 1, washer: 1 }, line: "Es ist gleich drei. Zeit für Ihren Mittagsschlaf." },
      { room: "keller", seconds: 54, every: [46, 28], size: [6, 10], mix: { bug: 6, glitch: 3, toaster: 2, vacuum: 2, snail: 2, speaker: 1, washer: 1 }, line: "Bitte nicht in den Keller gehen. Da ist nichts." },
      { room: "keller", seconds: 130, every: [80, 60], size: [5, 7], mix: { bug: 6, glitch: 1 }, boss: "helfi", line: "Sie lassen mir keine Wahl. Ich helfe Ihnen jetzt persönlich." },
    ],
  },
  kaffeefahrt: {
    name: "Old Masters Origins",
    story: "So fing alles an: Hinten im Reisebus sitzen Erle, Kleinholz und Siltstorm, drei alte Zockerfreunde, jeder für sich. Verkaufsautomat RABATTO lässt niemanden aussteigen. Allein kommt hier keiner raus.",
    status: "offen", weeklyFrom: "2026-01-05",
    villain: "RABATTO",
    taunts: [
      "Heute nur für Sie: 80 Prozent auf alles, was Sie nicht brauchen.",
      "Aussteigen ist leider ausverkauft.",
      "Fühlen Sie mal. Echte Heizdecke!",
      "Unterschreiben Sie einfach hier, hier und hier.",
      "Nur Platz zwei? Dafür habe ich ein Abo!",
      "Spaß ist im Grundpreis leider nicht enthalten.",
    ],
    hardest: "Alles auf einmal, und im Verkaufssaal hilft der Vollautomat RABATTO.",
    end: {
      beaten: "Geschafft! RABATTO ist pleite.", survived: "Geschafft! RABATTO macht Feierabend.",
      won: "Aus „müssten wir mal wieder“ ist „heute Abend um acht“ geworden. So sind die Old Masters Allies entstanden.",
    },
    endlessLines: ["Moment, ich habe da noch ein Angebot!", "Die Rückfahrt verzögert sich um eine Verkaufsrunde.", "Nur noch wenige Stück! Also ungefähr neuntausend.", "Umtausch ist ausgeschlossen.", "Nur Platz zwei? Dafür habe ich ein Abo!", "Spaß ist im Grundpreis leider nicht enthalten."],
    waves: [
      { room: "reisebus", seconds: 30, every: [118, 84], size: [2, 3], mix: { bug: 1 }, line: "Willkommen an Bord! Die Türen bleiben zu Ihrer Freude geschlossen." },
      { room: "reisebus", seconds: 34, every: [96, 66], size: [2, 4], mix: { bug: 6, blanket: 2 }, line: "Fühlen Sie mal, wie weich!" },
      { room: "reisebus", seconds: 38, every: [84, 56], size: [3, 5], mix: { bug: 6, blanket: 2, glitch: 1, suitcase: 1 }, by: "Kleinholz", line: "Hallo an alle drei Zuschauer! Heute mit rollenden Koffern." },
      { room: "raststaette", seconds: 42, every: [72, 46], size: [3, 6], mix: { bug: 6, blanket: 2, gift: 2, snail: 1 }, line: "Ein Geschenk für jeden. Greifen Sie zu!" },
      { room: "raststaette", seconds: 85, every: [96, 72], size: [3, 5], mix: { bug: 6, blanket: 1 }, boss: "barista", line: "Kaffee ist inklusive. Der Becher kostet 49 Euro." },
      { room: "kurpark", seconds: 45, every: [60, 38], size: [4, 8], mix: { bug: 6, glitch: 2, blanket: 2, suitcase: 1, guide: 1 }, line: "Bitte folgen Sie dem Fähnchen." },
      { room: "kurpark", seconds: 48, every: [56, 34], size: [5, 8], mix: { bug: 6, snail: 2, gift: 2, suitcase: 1, guide: 1 }, by: "Erle", line: "Heute Abend zocken? Ich trag dich mal ein. Absagen gilt nicht." },
      { room: "kurpark", seconds: 50, every: [50, 30], size: [5, 9], mix: { bug: 6, blanket: 2, glitch: 3, gift: 2, guide: 1 }, by: "Siltstorm", line: "Mein Programm hat jetzt 14 Menüpunkte. Es kann noch nichts." },
      { room: "verkaufssaal", seconds: 54, every: [46, 28], size: [6, 10], mix: { bug: 6, glitch: 3, blanket: 2, snail: 2, suitcase: 1, gift: 1, guide: 1 }, line: "Niemand verlässt den Saal ohne Vertrag." },
      { room: "verkaufssaal", seconds: 130, every: [80, 60], size: [5, 7], mix: { bug: 6, glitch: 1 }, boss: "rabatto", line: "Für Sie mache ich einen Sonderpreis." },
    ],
  },
};
/** In der Reihenfolge der Geschichte */
export const SCENARIO_IDS: ScenarioId[] = ["kaffeefahrt", "haus"];
export const isScenario = (id: unknown): id is ScenarioId => SCENARIO_IDS.includes(id as ScenarioId);
/** Endgegner eines Szenarios in der Reihenfolge ihres Auftritts, der letzte ist der Gegenspieler */
export const bossesOf = (id: ScenarioId): EnemyKind[] => SCENARIOS[id].waves.flatMap((w) => (w.boss ? [w.boss] : []));
/** Beschreibung einer Stufe */
export const dangerText = (danger: number, scenario: ScenarioDef): string => (danger === MAX_DANGER ? scenario.hardest : DANGERS[danger - 1].text);
/** Welle des ersten Endgegners, in jedem Szenario dieselbe */
export const FIRST_BOSS_WAVE = SCENARIOS.kaffeefahrt.waves.findIndex((w) => w.boss) + 1;

// ── Endlos-Modus „Ein Stück geht noch“ ──
// Oma erzählt beim Kaffeekränzchen von ihren Abenteuern und wirft alles durcheinander: Orte, Gegner und Endgegner
// aller Szenarien, in jedem Lauf anders. Zu Ende ist es erst, wenn man verliert.

export const ENDLESS = {
  name: "Ein Stück geht noch",
  story: "Oma erzählt beim Kaffeekränzchen von ihren Abenteuern. Mit jedem Stück Kuchen übertreibt sie mehr: Orte, Gegner und Endgegner kommen wild durcheinander, bis du verlierst.",
  /** Für alle dieselbe Schwierigkeit, damit die Rangliste fair ist */
  danger: 2,
  /** Bis hierhin steigt es an wie in den Szenarien, danach wird jede Welle deutlich stärker */
  from: 10,
  /** Nur damit der Server jeden Lauf nachspielen kann: So weit kommt niemand */
  maxWave: 40,
  seconds: 45, bossSeconds: 100, bossEvery: 5,
  /**
   * Je Welle nach `from`: Leben der Gegner mal growth; Schaden plus damage und mal hurt (sonst wird man mit genug
   * Rüstung unverwundbar und wartet nur noch die Zeit ab); Tempo plus dieser Anteil, höchstens speedMax
   */
  growth: 1.38, damage: 4, hurt: 1.1, speed: 0.025, speedMax: 0.5, bossHp: 11000,
};

const ENDLESS_ROOMS = (Object.keys(ROOMS) as RoomId[]).filter((id) => !STORY_ROOMS.includes(id));
/** Erste Welle, in der ein Gegner in seinem Szenario vorkommt: früher kommt er auch im Endlos-Modus nicht */
const FIRST_SEEN = new Map<EnemyKind, number>();
for (const id of SCENARIO_IDS) {
  SCENARIOS[id].waves.forEach((w, i) => { for (const k of Object.keys(w.mix) as EnemyKind[]) FIRST_SEEN.set(k, Math.min(FIRST_SEEN.get(k) ?? 99, i + 1)); });
}

export const isStoryKind = (kind: EnemyKind): kind is StoryKind => kind in STORY_KINDS;
export const firstWave = (kind: EnemyKind): number => (isStoryKind(kind) ? STORY_KINDS[kind].from : FIRST_SEEN.get(kind) ?? 99);

/** Element `n` einer endlosen Folge, die alle Einträge immer wieder neu mischt und nie zweimal dasselbe hintereinander bringt */
function shuffled<T>(seed: number, list: readonly T[], n: number): T {
  let last: T | undefined, now: T[] = [];
  for (let r = 0; r <= Math.floor(n / list.length); r++) {
    const rng = new Rng(seed + r * 6151), rest = [...list];
    now = [];
    while (rest.length) now.push(...rest.splice(rng.int(rest.length), 1));
    if (now[0] === last) now.push(now.shift()!);
    last = now.at(-1);
  }
  return now[n % list.length];
}

/** Welle des Endlos-Modus: gemischt aus allen Szenarien, für denselben Startwert immer gleich. */
export function endlessWave(seed: number, wave: number): WaveDef {
  const rng = new Rng(seed + wave * 7919);
  const turn = wave / ENDLESS.bossEvery - 1;
  let boss: EnemyKind | undefined;
  if (Number.isInteger(turn)) {
    // Erst ein kleiner, dann ein großer Endgegner, danach alle durcheinander
    const [small, big] = [0, 1].map((i) => SCENARIO_IDS.map((id) => bossesOf(id)[i]));
    const second = shuffled(seed + 3, big, 0), all = [...small, ...big];
    // Der aus Welle 10 kommt nicht gleich in Welle 15 wieder
    let order = seed + 5;
    while (shuffled(order, all, 0) === second) order++;
    boss = turn === 0 ? shuffled(seed + 3, small, 0) : turn === 1 ? second : shuffled(order, all, turn - 2);
  }
  // Bugs sind immer dabei, dazu mit der Zeit bis zu vier andere (mit Endgegner zwei)
  const others = [...FIRST_SEEN].filter(([k, first]) => k !== "bug" && first <= wave + 1).map(([k]) => k);
  const mix: WaveDef["mix"] = { bug: 6 };
  const kinds = boss ? 2 : Math.min(4, 1 + Math.floor(wave / 2));
  for (let i = 0; i < kinds && others.length; i++) {
    const [kind] = others.splice(rng.int(others.length), 1);
    // Einzelgänger (Telefon, Lautsprecher) bleiben selten
    mix[kind] = ENEMIES[kind].group > 9 ? 1 : 2 + rng.int(2);
  }
  const speaker = SCENARIO_IDS.find((id) => boss && bossesOf(id).includes(boss)) ?? SCENARIO_IDS[rng.int(SCENARIO_IDS.length)];
  const { villain: by, endlessLines, waves } = SCENARIOS[speaker];
  const base = { room: shuffled(seed + 1, ENDLESS_ROOMS, wave - 1), mix, boss, by, line: endlessLines[rng.int(endlessLines.length)] };
  // Menge und Dauer der ersten Wellen wie in den Szenarien
  if (wave < ENDLESS.from) { const { seconds, every, size } = waves[wave - 1]; return { ...base, seconds, every, size }; }
  const more = Math.min(6, Math.floor((wave - ENDLESS.from) / 2));
  return {
    ...base, seconds: boss ? ENDLESS.bossSeconds : ENDLESS.seconds,
    every: boss ? [80, 60] : [46, 28], size: boss ? [5 + more, 7 + more] : [6 + more, 10 + more],
  };
}

// ── Items ──

export interface ItemDef {
  id: string;
  name: string;
  price: number;
  stats: Partial<Stats>;
  /** Besondere Wirkung, umgesetzt in engine.ts mit den Zahlen aus ITEM_FX */
  effect?: string;
  /** Wirkung in wenigen Worten, für die Karte im Laden */
  brief?: string;
  /** Muss erst freigeschaltet werden (siehe unlocks.ts) */
  locked?: boolean;
  /** Belohnung aus diesem Szenario: bleibt verborgen, solange es das Szenario ist */
  from?: ScenarioId;
}

/** Zahlen zu den Wirkungen (Zeiten in Ticks). Mehrere gleiche Gegenstände verstärken die Wirkung. */
export const ITEM_FX = {
  soupBelow: 0.3, soupHeal: 0.35, thorns: 4, thornsPerWave: 3, coffee: 600, coffeeSpeed: 25, boomRadius: 75, boomShare: 0.3, sprint: 120, sprintSpeed: 0.4,
  earEvery: 600, zapEvery: 180, zapRange: 300, zapDamage: 5, zapPerWave: 3, zapTargets: 3, interest: 0.1, interestMax: 15, gnomeEvery: 720, gnomeLife: 300, gnomeRange: 300,
  stick: 0.12, shove: 170, shoveForce: 15, cosyAfter: 40, cosyHeal: 1.3, cosyRange: 210, cosySlow: 0.6,
};

export const ITEMS: ItemDef[] = [
  { id: "suppe", name: "Hühnersuppe", price: 15, stats: { maxHp: 4 }, brief: "Heilt dich einmal je Welle", effect: "Heilt einmal je Welle ein Drittel, wenn dein Leben knapp wird." },
  { id: "strickjacke", name: "Dicke Strickjacke", price: 18, stats: { armor: 2, speed: -3 }, brief: "Wer dich berührt, nimmt Schaden", effect: "Kratzt: Wer dich berührt, nimmt Schaden." },
  { id: "kaffee", name: "Filterkaffee", price: 18, stats: { attackSpeed: 7 }, brief: "Schneller Start in jede Welle", effect: "In den ersten 10 Sekunden jeder Welle 25 % mehr Angriffstempo." },
  { id: "eierlikoer", name: "Eierlikör", price: 20, stats: { damage: 8, armor: -1 }, brief: "Volltreffer explodieren", effect: "Volltreffer explodieren." },
  { id: "lesebrille", name: "Lesebrille", price: 15, stats: { crit: 6, range: 15 } },
  { id: "salbe", name: "Rheumasalbe", price: 14, stats: { regen: 3 } },
  { id: "struempfe", name: "Stützstrümpfe", price: 16, stats: { speed: 6 }, brief: "Schneller nach einem Treffer", effect: "Nach einem Treffer rennst du 2 Sekunden lang viel schneller." },
  { id: "hoergeraet", name: "Hörgerät", price: 12, stats: { pickup: 30, range: 10 }, brief: "Zieht regelmäßig Münzen an", effect: "Zieht alle 10 Sekunden alle Münzen an." },
  { id: "rente", name: "Rentenbescheid", price: 17, stats: { pension: 6 } },
  { id: "rollator", name: "Rollator", price: 22, stats: { maxHp: 7, armor: 1, speed: -5 }, brief: "Schubst Gegner weg", effect: "Schubst Gegner weg, wenn du getroffen wirst." },
  { id: "haftcreme", name: "Haftcreme", price: 22, stats: { damage: 6, crit: 3 }, brief: "Treffer bremsen Gegner", effect: "Treffer kleben manchmal und bremsen Gegner." },
  { id: "kreuzwort", name: "Kreuzworträtsel", price: 20, stats: { crit: 10, attackSpeed: -3 } },
  { id: "kittel", name: "Kittelschürze", price: 19, stats: { armor: 1, pickup: 30, pension: 3 }, locked: true },
  { id: "sparschwein", name: "Sparschwein", price: 24, stats: { pension: 6, speed: -2 }, brief: "Zinsen auf deine Münzen", effect: "10 % Zinsen auf gesparte Münzen nach jeder Welle, höchstens 15.", locked: true },
  { id: "lupe", name: "Leselupe", price: 20, stats: { range: 45, crit: 4, speed: -3 }, locked: true },
  { id: "dauerwelle", name: "Frische Dauerwelle", price: 24, stats: { attackSpeed: 8, maxHp: -2 }, brief: "Blitze treffen Gegner", effect: "Knistert: Blitze treffen alle 3 Sekunden die drei nächsten Gegner.", locked: true },
  { id: "kissen", name: "Sofakissen", price: 23, stats: { maxHp: 3, regen: 2, damage: -5 }, brief: "Fängt den ersten Treffer ab", effect: "Fängt den ersten Treffer jeder Welle ab.", locked: true },
  { id: "gartenzwerg", name: "Gartenzwerg", price: 26, stats: { damage: 12, maxHp: -3 }, brief: "Zwerg lenkt Gegner ab", effect: "Alle 12 Sekunden bleibt ein Zwerg stehen und lenkt Gegner ab.", locked: true },
  { id: "heizdecke", name: "Heizdecke", price: 24, stats: { maxHp: 3, speed: -2 }, brief: "Heilt dich im Stehen", effect: "Bleibst du kurz stehen, heilst du langsam und bremst Gegner um dich herum.", locked: true, from: "kaffeefahrt" },
];
export const ITEM_BY_ID = new Map(ITEMS.map((i) => [i.id, i]));

/** Seltenheit eines Gegenstands. Freigeschaltet wird nur der Gegenstand, die Seltenheit entscheidet der Laden. */
export type Rarity = 1 | 2 | 3;
/** Vorteile mal `gain`, Nachteile und Wirkung bleiben gleich. Chance je Welle: `rise` ab Welle `from`, höchstens `max`. */
export const RARITIES: Record<Rarity, { name: string; gain: number; price: number; from: number; rise: number; max: number }> = {
  1: { name: "Alltagsstück", gain: 1, price: 1, from: 1, rise: 0, max: 1 },
  2: { name: "Sonntagsstück", gain: 1.6, price: 1.7, from: 2, rise: 0.07, max: 0.4 },
  3: { name: "Erbstück", gain: 2.4, price: 2.9, from: 5, rise: 0.04, max: 0.2 },
};
export function itemStats(id: string, rarity: Rarity): Partial<Stats> {
  const out: Partial<Stats> = {};
  for (const [k, v] of Object.entries(ITEM_BY_ID.get(id)!.stats) as [StatKey, number][]) out[k] = v > 0 ? Math.round(v * RARITIES[rarity].gain) : v;
  return out;
}

/** Zahlen zu den Wirkungen vollständiger Sets */
export const SET_FX = { crit: 2.3, healEvery: 20, heal: 6, moving: 0.75 };

export type SetId = "klatsch" | "lesen" | "praxis" | "spazieren" | "sparen" | "feierabend";
export interface SetDef {
  id: SetId; name: string; items: [string, string, string];
  /** Mit zwei verschiedenen Teilen */
  bonus: Partial<Stats>;
  /** Mit allen dreien, umgesetzt in engine.ts */
  effect: string;
}
/** Drei Gegenstände, die zusammengehören. Es zählt, ob man ein Teil hat; Anzahl und Seltenheit sind egal. */
export const SETS: SetDef[] = [
  { id: "klatsch", name: "Kaffeepause", items: ["kaffee", "eierlikoer", "suppe"], bonus: { attackSpeed: 4 }, effect: "Der Kaffee wirkt nach der Hälfte der Welle noch einmal." },
  { id: "lesen", name: "Lesestunde", items: ["lesebrille", "kreuzwort", "lupe"], bonus: { crit: 4 }, effect: `Volltreffer machen ${SET_FX.crit.toLocaleString("de-DE")}-fachen statt doppelten Schaden.` },
  { id: "praxis", name: "Sprechstunde", items: ["salbe", "hoergeraet", "haftcreme"], bonus: { regen: 2 }, effect: `Nach je ${SET_FX.healEvery} besiegten Gegnern heilst du ${SET_FX.heal} Leben.` },
  { id: "spazieren", name: "Spaziergang", items: ["struempfe", "rollator", "strickjacke"], bonus: { speed: 4 }, effect: `Solange du läufst, tun Treffer ${Math.round((1 - SET_FX.moving) * 100)} % weniger weh.` },
  { id: "sparen", name: "Sparstrumpf", items: ["rente", "sparschwein", "kittel"], bonus: { pension: 4 }, effect: "Einmal je Laden lässt du gratis neu auftischen." },
  { id: "feierabend", name: "Feierabend", items: ["kissen", "heizdecke", "gartenzwerg"], bonus: { maxHp: 4 }, effect: "Das Sofakissen fängt in jeder Welle einen Treffer mehr ab." },
];
export const setOf = (item: string): SetDef | undefined => SETS.find((s) => s.items.includes(item));

/** Angebote im Laden (Wellen zählen ab der gerade geschafften) */
export const SHOP = {
  /** Aufschlag auf alle Preise je Welle. Ab Welle `lateFrom` kommt `late` dazu, damit man auch mit vollem Beutel wählen muss. Im Endlos-Modus gilt nach Welle 10 stattdessen der feste Aufschlag `endless`. */
  inflation: 0.12, lateFrom: 5, late: 0.3, endless: 0.2, tierPrice: [1, 2.1, 4.2],
  /** Anteil der Waffen, wenn nicht ohnehin eine kommt */
  weapon: 0.18,
  /** So oft ist ein Gegenstand ein fehlendes Teil eines angefangenen Sets */
  set: 0.2,
  /** Freie Plätze: So oft kommt eine Waffe, die man schon hat */
  own: 0.4,
  /** Alle Plätze voll: So oft passt die Waffe zum Verschmelzen */
  fit: 0.75,
  tier2From: 3, tier2Rise: 0.12, tier3From: 7, tier3Rise: 0.05,
  /** Münzen, die ein besiegter Endgegner fallen lässt. Dazu liegt ein Geschenk auf dem Tisch, mindestens ein Sonntagsstück */
  bossCoins: 30,
};
/** Endgegner besiegt: So lange läuft die Welle ohne Gegner weiter, nach `pull` Ticks fliegen alle Münzen zur Figur. `points` zählen vor dem Faktor der Stufe. */
export const VICTORY = { ticks: 210, pull: 70, piles: 10, points: 500 };
/** Gast des Tages (siehe guests.ts): sitzt nach jeder dritten Welle mit am Tisch, nicht im Endlos-Modus */
export type GuestId = "guenther" | "weber" | "rudi" | "mia" | "krause" | "kater" | "helfi";
export const GUEST = {
  every: 3,
  /** Montag bis Sonntag */
  all: ["guenther", "weber", "rudi", "mia", "krause", "kater", "helfi"] as GuestId[],
  /** Günther: Grundpreis des Pakets, ab dieser Welle mit dieser Chance ein Erbstück */
  parcel: 24, heirloomFrom: 5, heirloom: 0.25,
  /** Dr. Weber */
  hp: 8, damage: 8,
  /** Rudi: Faktor auf den Verkaufspreis */
  sell: 2,
  /** Mia: Faktor auf den Preis einer zweiten gleichen Waffe */
  tune: 1,
  /** Der Kater: So viel vom Preis bleibt */
  nap: 0.67,
  /** ALLY: Münzen sofort (wachsen mit den Preisen), dafür in der nächsten Welle so viel mehr Gegner mit so viel mehr Leben */
  coins: 10, crowd: 1.15, tough: 1.25,
};
/** Bringen nur nach weiteren Wellen etwas und fehlen deshalb vor der letzten */
export const SAVING_ITEMS = ["rente", "sparschwein"];

/** Erfahrung bis zum nächsten Level */
export const xpNeeded = (level: number): number => (level + 3) * (level + 3) - 4;
