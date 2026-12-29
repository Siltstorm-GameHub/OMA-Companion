// ============================================
// OMAgeddon — Spiellogik (deterministisch, ohne DOM)
// ============================================
// Ein Lauf ist vollständig beschrieben durch Startwert, Startwaffe und die Liste der Eingaben. Die Logik läuft
// in festen 60-Hz-Ticks; die Grafik liest nur mit (Positionen, `events`) und verändert nichts.
// Regeln für diese Datei: kein Math.random, kein Date, keine Winkelfunktionen (siehe math.ts).

import {
  ARENA_H, ARENA_W, SERVER, WORM, AT_ONCE, BALL, BARISTA, CAMPER, HEADSET, OUTAGE, PLUG, UPDATE, BASE_STATS, BLANKET, CRASH, CURVE, GIFT, GLITCH, GUIDE, SUITCASE, DANGERS, ELITE, HELPER_HP, ITEM_FX as ITEM_FX_DATA, itemStats, RARITIES, SAVING_ITEMS, SET_FX, SETS, SHOP, VICTORY, type Rarity, type DangerDef, ENDLESS, endlessWave, GUEST, RABATTO, ENEMIES as ENEMY_DATA, FPS, GAMBLE, LATE, ALLY, HEROES, ITEMS, MAX_ENEMIES, MAX_TIER, MAX_WEAPONS, MIXER, PHONE, PUDDLE_LIFE,
  PUDDLE_RADIUS, PUDDLE_SLOW, ROOMS, RUSH, SHOT_RADIUS, SHOT_SPEED, SLICK_FLAT, SLICK_GRIP, SOUP, SPEAKER, TANGLE_SLOW, TANGLE_TICKS, TOASTER, BASS, PROGRAM, TURRET,
  SCENARIOS, UPGRADES, VACUUM, WASHER, WEAPONS, WEAPON_IDS, xpNeeded, type Block, type EnemyKind, type GuestId, type HeroId, type ItemDef, type RoomDef, type ScenarioDef, type ScenarioId, type SetDef, type SetId, type StatKey, type Stats, type WaveDef,
  type WeaponId,
} from "./data";
import { clamp, DIR_X, DIR_Y, DIRS, Rng } from "./math";

// Eigene Verweise für die heißen Schleifen: Je nach Bundler läuft jeder Zugriff auf einen Import über eine Funktion,
// und der Server muss lange Läufe in wenigen Sekunden nachspielen.
const ENEMIES = ENEMY_DATA;
const ITEM_FX = ITEM_FX_DATA;
const W = ARENA_W;
const H = ARENA_H;
/** Heilung durch Erholung */
export const regenPerSecond = (regen: number): number => (regen > 0 ? 0.12 + regen * 0.09 : 0);
/** Schaden, der durch die Rüstung kommt */
export const softened = (raw: number, armor: number): number => (armor >= 0 ? raw / (1 + armor / 12) : raw * (1 - armor / 12));
/** Wie `dist` in math.ts */
const dist = (x: number, y: number): number => Math.sqrt(x * x + y * y);

export type Phase = "wave" | "levelup" | "shop" | "won" | "lost";

/** Eingaben: 0 = stehen, 1–64 = Laufrichtung, darüber Aktionen in den Pausen. */
export const Cmd = {
  Stop: 0,
  /** + Index 0–3 */
  Buy: 100,
  /** Im Laden neu auftischen, beim Levelaufstieg vier andere Verbesserungen */
  Reroll: 110,
  NextWave: 111,
  /** + Index 0–3 */
  Upgrade: 120,
  /** + Waffenplatz 0–5 */
  Merge: 130,
  Sell: 140,
  Forfeit: 150,
  /** + Index 0–3: Angebot für den nächsten Laden festhalten (oder wieder freigeben) */
  Lock: 160,
  /** + Index 0–3: Kauf zurücknehmen, solange nicht neu aufgetischt wurde */
  Return: 170,
  /** Angebot des Gastes annehmen. + Waffenplatz (Rudi, Mia) oder Gegenstand (Frau Krause), sonst 0. Reicht bis 249 */
  Guest: 180,
} as const;

export interface Enemy {
  id: number; kind: EnemyKind; x: number; y: number; px: number; py: number;
  hp: number; maxHp: number; damage: number; radius: number; speed: number;
  kx: number; ky: number;
  /** Von Siltstorms Programm eingefroren: noch so viele Ticks */
  frozen?: number;
  /** Zähler für Angriffe/Pfützen */
  t: number;
  /** Ticks seit dem letzten Treffer (Aufblitzen) */
  flash: number;
  /** > 0: holt gerade zum Schuss aus */
  windup: number;
  /** > 0: in Wolle eingewickelt und langsamer */
  tangle: number;
  /** Tick des letzten Rammstoßes (Rosi) */
  rammed: number;
  /** Zustand mehrstufiger Angriffe: Saugroboter 1 zielt, 2 rast, 3 benommen · Küchenwunder 1 saugt, 2 schleudert */
  mode: number;
  /** Restliche Ticks des Zustands bzw. bis der falsche Enkel entkommt */
  wait: number;
  /** Gemerkte Richtung (Saugroboter) */
  ax: number; ay: number;
  /** Geklaute Münzen (Falscher Enkel) */
  loot: number;
  /** Verstärkter Gegner */
  elite: boolean;
  /** > 0: vom Reiseleiter angetrieben */
  haste: number;
  /** Vollautomat: dampft diesmal auch nach hinten */
  twin: boolean;
  /** Kabelsalat: gemeinsame Nummer beider Stecker, 0 = ohne Kabel */
  pair: number;
  /** Vom Update auf Dauer verstärkt */
  patched: boolean;
  /** Holzwurm: Treffer gehen an diesen Kopf */
  host?: Enemy;
  /** Diesem Kopf kriecht das Stück hinterher, als wievieltes */
  lead?: Enemy; place?: number;
  /** Weg des Kopfs, das Neueste am Ende */
  trail?: { x: number; y: number; under: boolean }[];
}
/** Echo des alten Servers: läuft den Weg der Figur `delay` Ticks später nach */
export interface Echo { id: number; delay: number; t: number }
/** Hierhin springt die Figur nach `warn` Ticks zurück */
export interface Lag { x: number; y: number; warn: number }
/** Ausgefallene Felder des Bodens (Zeile für Zeile): erst flackern sie, dann tun sie weh */
export interface Outs { tiles: boolean[]; warn: number; hold: number }
/** Kabel zwischen zwei Steckern; tut nur weh, solange `live` */
export interface Cable { id: number; a: Enemy; b: Enemy; live: boolean }
/** Schallring des Offenen Mikros: wächst, die Lücke liegt in Richtung `gap` (0–63) */
export interface Ring { id: number; x: number; y: number; r: number; gap: number; damage: number; hit: boolean }
/** Stromausfall: erst Flackern, dann dunkel */
export interface Outage { warn: number; hold: number }
/** Ball auf dem Bolzplatz. `out` > 0: war im Tor und kommt gleich zurück */
export interface Ball { x: number; y: number; px: number; py: number; vx: number; vy: number; out: number }
/** Verschütteter heißer Kaffee: tut weh, bis er abgekühlt ist */
export interface Spill { id: number; x: number; y: number; life: number; damage: number }
/** Eine Zeile Kleingedrucktes wandert durch den Saal; ab `gap` fehlen Wörter. dir 1 = nach unten */
export interface Print { id: number; y: number; dir: 1 | -1; gap: number; damage: number }
/** Glücksrad: dreht sich `t` Ticks lang, `prize` steht schon fest */
export interface Wheel { t: number; prize: number }
/** Kurve im Reisebus: erst Warnung, dann rutscht alles. dir 1 = nach unten */
export interface Curve { dir: 1 | -1; warn: number; hold: number }
/** Essen im Bogenflug: trifft erst beim Aufprall, das Ziel ist vorher am Boden zu sehen */
export interface Bomb { id: number; x0: number; y0: number; x1: number; y1: number; t: number; total: number; damage: number; radius: number; food: number; by: EnemyKind }
/** ALLYs Lichtschranke: erst Warnung, dann tut sie weh */
export interface Fence { id: number; x: number; y: number; w: number; h: number; warn: number; life: number; damage: number }
export interface Weapon {
  uid: number; id: WeaponId; tier: number; cd: number;
  /** Zielrichtung (Länge 1) */
  dx: number; dy: number;
  /** Ticks seit dem letzten Angriff */
  since: number;
}
export interface Shot { id: number; x: number; y: number; px: number; py: number; vx: number; vy: number; life: number; damage: number; by: EnemyKind; /** Der Absturz: Ticks bis zum Einfrieren, dann Ticks bis zum Weiterflug */ fly?: number; hold?: number }
/** Springteufel aus dem Gratis-Geschenk: knallt nach `t` Ticks oder wirft Münzen */
export interface Jack { id: number; x: number; y: number; t: number; damage: number; treat: boolean }
export interface Lob { id: number; x0: number; y0: number; x1: number; y1: number; t: number; total: number; damage: number; crit: boolean; radius: number; knockback: number; split: number }
/** Gebiss im Flug */
export interface Fang { id: number; x: number; y: number; px: number; py: number; vx: number; vy: number; t: number; out: number; tier: number; damage: number; crit: boolean; knockback: number; hit: number[] }
export interface Drop { id: number; x: number; y: number; px: number; py: number; value: number; pulled: boolean; v: number; /** Hildes Suppe: heilt */ soup: boolean }
/** Kleinholz’ Geschütz */
export interface Turret { id: number; x: number; y: number; cd: number; dx: number; dy: number; since: number }
export interface Mark { id: number; x: number; y: number; t: number; kind: EnemyKind; pair?: number }
/** Aufgestellter Gartenzwerg: lenkt Gegner ab */
export interface Decoy { id: number; x: number; y: number; life: number }
export interface Puddle { id: number; x: number; y: number; life: number }

/** Was ein Kauf geändert hat, damit er sich zurücknehmen lässt */
interface Receipt {
  locked: boolean;
  /** Tatsächliche Änderung am Leben (es fällt nie unter 1) */
  maxHp: number;
  /** Bei Waffen: welche dazukam oder verstärkt wurde, mit der Stufe nach dem Kauf */
  uid: number; tier: number; merged: boolean;
}
/** Ein Gast sitzt mit am Tisch */
export interface Visit {
  id: GuestId;
  /** Angebot angenommen (beim Kater: einmal gekrault) */
  done: boolean;
  /** Der Kater liegt auf diesem Angebot, -1 = er ist gegangen */
  spot: number;
  /** Was dabei herauskam */
  item?: { id: string; rarity: Rarity }; gave?: string; weapon?: { id: WeaponId; tier: number }; coins?: number;
}
/** `full`: voller Preis, wenn der Kater darauf liegt */
export type Offer = { price: number; /** Vom besiegten Endgegner, kostet nichts */ gift?: boolean; full?: number; sold: boolean; locked: boolean; receipt?: Receipt } & ({ type: "weapon"; id: WeaponId; tier: number } | { type: "item"; id: string; rarity: Rarity });

export type GameEvent =
  | { type: "hit"; x: number; y: number; damage: number; crit: boolean }
  | { type: "kill"; x: number; y: number; kind: EnemyKind }
  /** Endgegner besiegt, die Welle klingt aus */
  | { type: "victory"; x: number; y: number }
  | { type: "stab"; slot: number; dx: number; dy: number; length: number }
  | { type: "beam"; slot: number; dx: number; dy: number; length: number }
  | { type: "sweep"; slot: number; dx: number; dy: number; length: number }
  | { type: "spray"; slot: number; dx: number; dy: number; length: number }
  | { type: "parry"; x: number; y: number }
  | { type: "throw" }
  | { type: "boom"; x: number; y: number; radius: number }
  | { type: "hurt"; damage: number }
  | { type: "coin"; x: number; y: number }
  | { type: "level" }
  | { type: "soup"; x: number; y: number; heal: number }
  | { type: "ram"; x: number; y: number }
  | { type: "build"; x: number; y: number }
  | { type: "bass"; x: number; y: number; radius: number }
  /** `works`: false = das Programm tut nichts */
  | { type: "program"; x: number; y: number; radius: number; works: boolean }
  | { type: "bolt"; x: number; y: number; dx: number; dy: number; length: number }
  /** Wirkungen von Gegenständen */
  | { type: "zap"; x: number; y: number; tx: number; ty: number }
  | { type: "pop"; x: number; y: number; radius: number }
  | { type: "block" | "shove" | "magnet"; x: number; y: number }
  | { type: "enemyShot"; x: number; y: number }
  | { type: "bossSpawn" }
  | { type: "charge" | "bump"; x: number; y: number }
  | { type: "toss"; x: number; y: number }
  | { type: "splat"; x: number; y: number; radius: number; food: number }
  | { type: "steal" | "refund"; x: number; y: number; value: number }
  | { type: "escape"; x: number; y: number }
  | { type: "call"; x: number; y: number }
  | { type: "suck"; x: number; y: number }
  | { type: "fence" }
  /** Kurve angekündigt, alles rutscht los */
  | { type: "curve" | "slide" }
  | { type: "print" | "spin" }
  | { type: "prize"; x: number; y: number; prize: number }
  /** Glitch springt; tx, ty = neue Stelle */
  | { type: "blink"; x: number; y: number; tx: number; ty: number }
  /** Springteufel kommt heraus, knallt oder wirft Münzen */
  | { type: "jack" | "bang" | "treat"; x: number; y: number }
  | { type: "snap" | "steam" | "rally" | "roll"; x: number; y: number }
  /** ALLY wechselt die Phase (2 = ruft Geräte, 3 = Der Absturz) */
  | { type: "phase"; x: number; y: number; phase: number }
  /** LAN-Keller: Licht flackert, geht aus, geht wieder an */
  | { type: "flicker" | "dark" | "lit" }
  | { type: "kick" | "goal" | "unplug" | "bark" | "tent"; x: number; y: number }
  | { type: "patch"; x: number; y: number; radius: number }
  /** Holzwurm taucht ab, bricht hervor, zerfällt in zwei */
  | { type: "dig" | "split"; x: number; y: number }
  | { type: "burst"; x: number; y: number; radius: number }
  /** Alter Server: Echo erscheint, Rücksprung angekündigt, Rücksprung, Boden flackert, Boden fällt aus */
  | { type: "echo" | "lag"; x: number; y: number }
  | { type: "snapback"; x: number; y: number; tx: number; ty: number }
  | { type: "glitching" | "offline" }
  | { type: "waveStart" | "waveEnd" | "won" | "lost" };

/** Womit ein Lauf beginnt. Gehört zur Aufzeichnung: ohne dieselben Angaben lässt er sich nicht nachspielen. */
export interface RunSetup {
  hero: HeroId;
  /** Freigeschaltete Waffen und Gegenstände, die im Laden auftauchen dürfen */
  unlocked: readonly string[];
  /** Schwierigkeit 1–5 */
  danger?: number;
  /** Ohne Angabe das Haus. Im Endlos-Modus ohne Bedeutung */
  scenario?: ScenarioId;
  /** Kampagne aus der Werkstatt (campaign.ts), geht vor `scenario` */
  custom?: ScenarioDef;
  /** Endlos-Modus: gemischte Wellen, bis man verliert */
  endless?: boolean;
  /** Gast des Tages; ohne Angabe kommt niemand. Im Endlos-Modus kommen alle der Reihe nach */
  guest?: GuestId;
}
/** Schadensquelle für die Auswertung am Ende: Waffe, Gegenstand oder Besonderheit der Figur */
export type DamageSource = WeaponId | "turret" | "ram" | "strickjacke" | "eierlikoer" | "dauerwelle" | "geschenk" | "ball";
/** Wofür es Punkte gibt */
export type ScorePart = "kills" | "coins" | "waves" | "bosses" | "win";
export const DEFAULT_SETUP: RunSetup = { hero: "oma", unlocked: [] };

export const PLAYER_RADIUS = 30;
const PLAYER_SPEED = 4.2;
const FANG_SPEED = 8.5;
const HURT_COOLDOWN = 32;
const MARK_TICKS = 48;
const MAX_DROPS = 140;
/** Bild des Kaffeebechers unter den Wurfgeschossen */
const CUP = 4;
const CELL = 80;
const COLS = Math.ceil(ARENA_W / CELL) + 1;
const ROWS = Math.ceil(ARENA_H / CELL) + 1;

/** Camper im geschlossenen Zelt, Holzwurm unter dem Boden: nicht zu treffen, die Waffen lassen sie in Ruhe */
export const isHidden = (e: Enemy): boolean => e.kind === "camper" ? e.mode === 0 : e.kind === "worm" ? e.mode > 1 : e.kind === "wormpart" && e.mode === 2;

/** Abstand eines Punkts vom Rand eines Hindernisses, innen negativ */
export function blockGap(b: Block, x: number, y: number): number {
  return dist((b.hx ? clamp(x, b.x - b.hx, b.x + b.hx) : b.x) - x, (b.hy ? clamp(y, b.y - b.hy, b.y + b.hy) : b.y) - y) - b.r;
}

/** Position des Waffenplatzes relativ zur Figur (Grafik und Logik nutzen dieselbe). */
export function slotOffset(slot: number, count: number): { x: number; y: number } {
  const i = Math.floor((slot * DIRS) / Math.max(1, count) + (count === 1 ? 0 : DIRS / (2 * count))) % DIRS;
  return { x: DIR_X[i] * 62, y: DIR_Y[i] * 50 };
}

export class OmageddonEngine {
  phase: Phase = "wave";
  frame = 0;
  wave = 1;
  waveTicks = 0;
  waveLength = 0;

  x = ARENA_W / 2; y = ARENA_H / 2; px = this.x; py = this.y;
  moveDir = 0;
  slowed = false;
  hp = BASE_STATS.maxHp;
  hurtCd = 0;
  stats: Stats = { ...BASE_STATS };

  /** Für die Freischaltungen */
  readonly hero: HeroId;
  readonly startWeapon: WeaponId;
  /** Schwierigkeit 1–5 */
  readonly danger: number;
  topTier = 1;
  flawlessWaves = 0;

  coins = 0;
  xp = 0;
  level = 0;
  pendingLevels = 0;
  kills = 0;
  /** Besiegte Gegner nach Art, für die Community-Ziele */
  defeated: Partial<Record<EnemyKind, number>> = {};
  /** Diesen Gegnern ist man in diesem Lauf begegnet, für den Kodex */
  met = new Set<EnemyKind>();
  coinsTotal = 0;

  weapons: Weapon[] = [];
  items: { id: string; rarity: Rarity; count: number }[] = [];
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  lobs: Lob[] = [];
  fangs: Fang[] = [];
  drops: Drop[] = [];
  marks: Mark[] = [];
  puddles: Puddle[] = [];
  turrets: Turret[] = [];
  bombs: Bomb[] = [];
  fences: Fence[] = [];
  spills: Spill[] = [];
  jacks: Jack[] = [];
  prints: Print[] = [];
  rings: Ring[] = [];
  cables: Cable[] = [];
  outage: Outage | null = null;
  echoes: Echo[] = [];
  lag: Lag | null = null;
  outs: Outs | null = null;
  /** Weg der Figur, solange der alte Server da ist, das Neueste am Ende */
  path: { x: number; y: number }[] = [];
  private lagIn = 0;
  private outsIn = 0;
  private outsTurn = 0;
  ball: Ball | null = null;
  private outageIn = 0;
  private ballStill = 0;
  private goals = 0;
  /** Wann der Ball einen Gegner zuletzt überrollt hat (Nummer → Tick) */
  private rolled = new Map<number, number>();
  wheel: Wheel | null = null;
  private lastPrize = -1;
  /** Zähler, seit wann die Figur steht (Heizdecke) */
  private still = 0;
  /** Hindernis, an dem unblock zuletzt etwas herausgeschoben hat */
  private touched: Block | null = null;
  curve: Curve | null = null;
  /** So weit rutscht gerade alles je Tick (Reisebus) */
  slide = 0;
  /** > 0: in eine Heizdecke gewickelt und langsamer */
  wrapped = 0;
  private curveIn = 0;
  private lastRow = -9999;
  decoys: Decoy[] = [];
  /** Sofakissen: so viele Treffer werden noch abgefangen */
  shield = 0;

  /** Schaden je Quelle, für die Auswertung am Ende */
  dealt: Partial<Record<DamageSource, number>> = {};
  /** Wer zuletzt getroffen hat */
  hitBy: EnemyKind | null = null;

  /** Endgegner des Laufs besiegt (nicht nur die Zeit überstanden)? */
  bossBeaten = false;
  /** Besiegte Endgegner im ganzen Lauf */
  bossesBeaten = 0;
  /** > 0: Der Endgegner ist besiegt, so viele Ticks bleiben zum Feiern und Einsammeln */
  victory = 0;
  readonly endless: boolean;

  upgrades: { stat: StatKey; value: number }[] = [];
  /** So oft wurde in dieser Pause schon eine andere Auswahl gekauft */
  levelRerolls = 0;
  offers: Offer[] = [];
  rerolls = 0;
  /** Wie oft davon gratis */
  private freeRerolls = 0;
  /** Sets mit mindestens zwei Teilen: Ihr Bonus steckt schon in den Werten */
  private setBonus: SetId[] = [];
  /** Gast am Tisch in diesem Laden */
  visit: Visit | null = null;
  /** ALLYs Hilfe: In der nächsten Welle kommen mehr und zähere Gegner */
  helped = false;
  /** Beute der letzten Welle (Anzeige im Laden) */
  waveReport = { pension: 0, leftover: 0, interest: 0, boss: 0, escaped: false, flawless: false, hpLeft: 1 };

  events: GameEvent[] = [];

  /** Rosis Schwung in Ticks */
  private rush = 0;
  private lastDir = 0;
  /** Bewegung des letzten Ticks (für rutschigen Boden) */
  private vx = 0;
  private vy = 0;
  private turretIn = 0;
  /** Ticks bis zu Erles Bass oder Siltstorms Programm */
  private powerIn = 0;
  private source: DamageSource = "needles";
  private def: DangerDef;
  readonly scenarioId: ScenarioId;
  readonly scenario: ScenarioDef;
  /** Kampagne aus der Werkstatt? `scenarioId` hat dann keine Bedeutung */
  readonly custom: boolean;
  readonly guest: GuestId | null;
  private mixerEnemy: Enemy | null = null;
  private own: Record<string, number> = {};
  private sprint = 0;
  private soups = 0;
  /** Ab diesem Tick kann Hilde wieder Suppe fallen lassen */
  private soupFrom = 0;
  private zapIn = 0;
  private earIn = 0;
  private gnomeIn = 0;
  private thorned: Enemy[] = [];
  private rng: Rng;
  private endlessWaves = new Map<number, WaveDef>();
  private nextId = 1;
  private spawnIn = 40;
  private boss: Enemy | null = null;
  private hurtThisWave = false;
  private weaponPool: WeaponId[];
  private itemPool: ItemDef[];
  /** Raster zum Auseinanderschieben: erster Gegner je Zelle (-1 = leer), dazu der jeweils nächste */
  private cellHead = new Int32Array(COLS * ROWS);
  private cellNext = new Int32Array(256);
  /** Orte und Größen der Gegner dicht beieinander im Speicher, sonst dauert der Vergleich aller Nachbarn zu lange */
  private xs = new Float64Array(256);
  private ys = new Float64Array(256);
  private rs = new Float64Array(256);

  constructor(private readonly seed: number, startWeapon: WeaponId, setup: RunSetup = DEFAULT_SETUP) {
    this.rng = new Rng(seed);
    this.hero = setup.hero;
    this.startWeapon = startWeapon;
    this.danger = setup.danger ?? 1;
    this.def = DANGERS[this.danger - 1];
    this.custom = !!setup.custom;
    this.scenarioId = setup.custom ? "kaffeefahrt" : setup.scenario ?? "haus";
    this.scenario = setup.custom ?? SCENARIOS[this.scenarioId];
    this.endless = setup.endless ?? false;
    this.guest = setup.guest ?? null;
    // Reihenfolge kommt aus data.ts, nicht aus `unlocked`: sonst liefe derselbe Startwert verschieden
    this.weaponPool = WEAPON_IDS.filter((id) => !WEAPONS[id].locked || id === startWeapon || setup.unlocked.includes(id));
    this.itemPool = ITEMS.filter((i) => !i.locked || setup.unlocked.includes(i.id));
    this.addStats(HEROES[setup.hero].stats);
    this.addWeapon(startWeapon, 1);
    this.startWave();
  }

  // ── Abgeleitetes für die Anzeige ──

  /** Szenario gewonnen? Im Endlos-Modus gibt es keinen Sieg */
  get win(): boolean {
    return this.phase === "won" && !this.endless;
  }
  get score(): number {
    return Math.round(this.basePoints.reduce((sum, [, points]) => sum + points, 0) * this.def.score);
  }
  /** Woher die Punkte kommen, noch ohne den Faktor der Stufe */
  private get basePoints(): [ScorePart, number][] {
    return [["kills", this.kills * 10], ["coins", this.coinsTotal * 5], ["waves", (this.wave - 1) * 250], ["bosses", this.bossesBeaten * VICTORY.points], ["win", this.win ? 1500 : 0]];
  }
  /** Dasselbe für die Anzeige mit Faktor; zusammen genau `score` */
  get scoreParts(): { part: ScorePart; points: number }[] {
    let sum = 0, shown = 0;
    return this.basePoints.map(([part, points]) => {
      sum += points;
      const upTo = Math.round(sum * this.def.score), own = upTo - shown;
      shown = upTo;
      return { part, points: own };
    }).filter((x) => x.points > 0);
  }
  /** Punkte für einen besiegten Endgegner */
  get bossPoints(): number {
    return Math.round(VICTORY.points * this.def.score);
  }
  /** Hilft auf der höchsten Stufe im Finale: der erste Endgegner der Kampagne */
  private get helperKind(): EnemyKind {
    return this.scenario.waves.find((w) => w.boss)!.boss!;
  }
  /** Rosi in voller Fahrt? */
  get rushing(): boolean {
    return this.rush >= RUSH.full;
  }
  get room(): RoomDef {
    return ROOMS[this.waveDef(this.wave).room];
  }
  waveDef(wave: number): WaveDef {
    // Nach dem Finale kommt nichts mehr; die Anzeige fragt trotzdem schon nach dem nächsten Ort
    if (!this.endless) return this.scenario.waves[Math.min(wave, this.scenario.waves.length) - 1];
    let def = this.endlessWaves.get(wave);
    if (!def) this.endlessWaves.set(wave, (def = endlessWave(this.seed, wave)));
    return def;
  }
  get bossEnemy(): Enemy | null {
    return this.boss;
  }
  get xpNeeded(): number {
    return xpNeeded(this.level);
  }
  get rerollPrice(): number {
    // Beim Levelaufstieg nie gratis: Gerda und der Sparstrumpf helfen nur im Laden
    if (this.phase === "levelup") return 2 + this.wave + this.levelRerolls * (1 + Math.floor(this.wave / 2));
    if (this.freeRerolls < (this.hero === "gerda" ? 1 : 0) + (this.fullSet("sparen") ? 1 : 0)) return 0;
    return 2 + this.wave + (this.rerolls - this.freeRerolls) * (1 + Math.floor(this.wave / 2));
  }
  sellPrice(w: Weapon): number {
    return Math.floor(WEAPONS[w.id].price * SHOP.tierPrice[w.tier - 1] * 0.4);
  }
  /** Zweite gleiche Waffe derselben Stufe zum Verschmelzen vorhanden? */
  canMerge(slot: number): boolean {
    const w = this.weapons[slot];
    return !!w && w.tier < MAX_TIER && this.weapons.some((o, i) => i !== slot && o.id === w.id && o.tier === w.tier);
  }
  canBuy(i: number): boolean {
    const o = this.offers[i];
    if (this.phase !== "shop" || !o || o.sold || o.price > this.coins) return false;
    return o.type === "item" || this.weapons.length < MAX_WEAPONS || (o.tier < MAX_TIER && this.weapons.some((w) => w.id === o.id && w.tier === o.tier));
  }

  /** Lässt sich dieser Kauf noch zurücknehmen? Waffen nur, solange sie nicht verkauft oder verschmolzen sind. */
  canReturn(i: number): boolean {
    const o = this.offers[i], r = o?.receipt;
    if (this.phase !== "shop" || !o?.sold || !r) return false;
    if (o.type === "item") return this.items.some((x) => x.id === o.id && x.rarity === o.rarity);
    return (this.weapons.some((w) => w.uid === r.uid && w.tier === r.tier) && (r.merged || this.weapons.length > 1));
  }

  /** Was das Angebot des Gastes kostet (Mia: für diesen Waffenplatz) */
  visitPrice(i = 0): number {
    const w = this.weapons[i];
    if (this.visit?.id === "guenther") return this.priceOf(GUEST.parcel);
    return this.visit?.id === "mia" && w ? this.priceOf(WEAPONS[w.id].price * SHOP.tierPrice[w.tier - 1] * GUEST.tune) : 0;
  }
  /** Was der Gast dafür zahlt (Rudi: für diesen Waffenplatz) */
  visitPays(i = 0): number {
    const w = this.weapons[i];
    if (this.visit?.id === "helfi") return this.priceOf(GUEST.coins);
    return this.visit?.id === "rudi" && w ? this.sellPrice(w) * GUEST.sell : 0;
  }
  /** Kann man das Angebot des Gastes so annehmen? */
  canVisit(i = 0): boolean {
    const v = this.visit, w = this.weapons[i];
    if (this.phase !== "shop" || !v || v.done || this.coins < this.visitPrice(i)) return false;
    if (v.id === "rudi") return !!w && this.weapons.length > 1;
    if (v.id === "mia") return !!w && w.tier < MAX_TIER;
    if (v.id === "krause") return !!this.items[i] && this.items[i].rarity < 3;
    if (v.id === "kater") return i === 0 && !!this.offers[v.spot] && !this.offers[v.spot].sold && this.catSpots().length > 0;
    return i === 0;
  }

  /** Hat die Figur diesen Gegenstand? */
  owns(id: string): boolean {
    return !!this.own[id];
  }
  /** Kann der Gegenstand in diesem Lauf im Laden liegen? */
  sells(id: string): boolean {
    return this.itemPool.some((i) => i.id === id);
  }
  /** So viele verschiedene Teile eines Sets sind da */
  setCount(s: SetDef): number {
    let n = 0;
    for (const id of s.items) if (this.own[id]) n++;
    return n;
  }
  fullSet(id: SetId): boolean {
    const s = SETS.find((x) => x.id === id);
    return !!s && this.setCount(s) === 3;
  }

  /** Kaffee wirkt gerade? */
  get wired(): boolean {
    if (!this.own.kaffee) return false;
    const past = this.waveLength - this.waveTicks, half = this.waveLength / 2;
    return past < ITEM_FX.coffee || (past >= half && past < half + ITEM_FX.coffee && this.fullSet("klatsch"));
  }
  /** Heizdecke wärmt gerade? */
  get cosy(): boolean {
    return this.still >= ITEM_FX.cosyAfter;
  }
  get sprinting(): boolean {
    return this.sprint > 0;
  }

  // ── Eingaben ──

  /** Wendet eine Eingabe an. false = in dieser Lage nicht erlaubt (wird dann auch nicht aufgezeichnet). */
  apply(cmd: number): boolean {
    if (!Number.isInteger(cmd) || cmd < 0) return false;
    if (cmd <= DIRS) {
      if (this.phase !== "wave") return false;
      this.moveDir = cmd;
      return true;
    }
    if (cmd === Cmd.Forfeit) {
      if (this.phase === "won" || this.phase === "lost") return false;
      this.lose();
      return true;
    }
    if (cmd >= Cmd.Upgrade && cmd < Cmd.Upgrade + 4) return this.chooseUpgrade(cmd - Cmd.Upgrade);
    if (cmd === Cmd.Reroll && this.phase === "levelup") {
      if (this.coins < this.rerollPrice) return false;
      this.coins -= this.rerollPrice;
      this.levelRerolls++;
      this.rollUpgrades(this.upgrades.map((u) => u.stat));
      return true;
    }
    if (this.phase !== "shop") return false;
    if (cmd >= Cmd.Buy && cmd < Cmd.Buy + 4) return this.buy(cmd - Cmd.Buy);
    if (cmd >= Cmd.Return && cmd < Cmd.Return + 4) return this.giveBack(cmd - Cmd.Return);
    if (cmd >= Cmd.Guest && cmd < Cmd.Guest + 70) return this.takeVisit(cmd - Cmd.Guest);
    if (cmd >= Cmd.Lock && cmd < Cmd.Lock + 4) {
      const o = this.offers[cmd - Cmd.Lock];
      if (!o || o.sold) return false;
      o.locked = !o.locked;
      return true;
    }
    if (cmd >= Cmd.Merge && cmd < Cmd.Merge + MAX_WEAPONS) return this.merge(cmd - Cmd.Merge);
    if (cmd >= Cmd.Sell && cmd < Cmd.Sell + MAX_WEAPONS) return this.sell(cmd - Cmd.Sell);
    if (cmd === Cmd.Reroll) {
      if (this.coins < this.rerollPrice) return false;
      const price = this.rerollPrice;
      this.coins -= price;
      this.rerolls++;
      if (price === 0) this.freeRerolls++;
      if (this.visit && this.offers[this.visit.spot]?.sold) this.visit.spot = -1;
      this.rollOffers();
      this.nap();
      return true;
    }
    if (cmd === Cmd.NextWave) {
      this.wave++;
      this.startWave();
      return true;
    }
    return false;
  }

  private chooseUpgrade(i: number): boolean {
    const u = this.upgrades[i];
    if (this.phase !== "levelup" || !u) return false;
    this.addStats({ [u.stat]: u.value });
    this.pendingLevels--;
    if (this.pendingLevels > 0) this.rollUpgrades();
    else this.openShop();
    return true;
  }

  private buy(i: number): boolean {
    if (!this.canBuy(i)) return false;
    const o = this.offers[i];
    this.coins -= o.price;
    o.sold = true;
    const r: Receipt = (o.receipt = { locked: o.locked, maxHp: this.stats.maxHp, uid: 0, tier: 0, merged: false });
    o.locked = false;
    if (o.type === "item") {
      this.addItem(o.id, o.rarity);
    } else if (this.weapons.length < MAX_WEAPONS) {
      this.addWeapon(o.id, o.tier);
      Object.assign(r, { uid: this.weapons.at(-1)!.uid, tier: o.tier });
    } else {
      // Alle Plätze voll: direkt mit der gleichen Waffe verschmelzen
      const w = this.weapons.find((x) => x.id === o.id && x.tier === o.tier)!;
      w.tier++;
      Object.assign(r, { uid: w.uid, tier: w.tier, merged: true });
    }
    r.maxHp = this.stats.maxHp - r.maxHp;
    this.syncSets();
    return true;
  }

  private addItem(id: string, rarity: Rarity): void {
    this.addStats(itemStats(id, rarity));
    this.own[id] = (this.own[id] ?? 0) + 1;
    const own = this.items.find((x) => x.id === id && x.rarity === rarity);
    if (own) own.count++;
    else this.items.push({ id, rarity, count: 1 });
  }

  private dropItem(id: string, rarity: Rarity): void {
    this.own[id]--;
    const at = this.items.findIndex((x) => x.id === id && x.rarity === rarity);
    if (--this.items[at].count === 0) this.items.splice(at, 1);
  }

  /** Set-Boni an die vorhandenen Teile anpassen, nach jeder Änderung an den Gegenständen */
  private syncSets(): void {
    for (const s of SETS) {
      const on = this.setBonus.includes(s.id), due = this.setCount(s) >= 2;
      if (on === due) continue;
      const bonus = { ...s.bonus };
      if (on) for (const key of Object.keys(bonus) as StatKey[]) bonus[key] = -bonus[key]!;
      this.addStats(bonus);
      this.setBonus = on ? this.setBonus.filter((id) => id !== s.id) : [...this.setBonus, s.id];
    }
  }

  /** Angebot des Gastes annehmen; das lässt sich nicht zurücknehmen */
  private takeVisit(i: number): boolean {
    if (!this.canVisit(i)) return false;
    const v = this.visit!, w = this.weapons[i];
    if (v.id === "guenther") {
      const rarity: Rarity = this.wave >= GUEST.heirloomFrom && this.rng.next() < GUEST.heirloom ? 3 : 2;
      this.coins -= this.visitPrice();
      v.item = { id: this.giftItem(), rarity };
      this.addItem(v.item.id, rarity);
    } else if (v.id === "weber") {
      this.addStats({ maxHp: GUEST.hp, damage: -GUEST.damage });
    } else if (v.id === "rudi") {
      v.coins = this.visitPays(i);
      v.weapon = { id: w.id, tier: w.tier };
      this.coins += v.coins;
      this.weapons.splice(i, 1);
    } else if (v.id === "mia") {
      this.coins -= this.visitPrice(i);
      w.tier++;
      v.weapon = { id: w.id, tier: w.tier };
    } else if (v.id === "krause") {
      const old = this.items[i], lost = itemStats(old.id, old.rarity), rarity = (old.rarity + 1) as Rarity;
      v.item = { id: this.giftItem(old.id), rarity };
      v.gave = old.id;
      for (const key of Object.keys(lost) as StatKey[]) this.stats[key] -= lost[key] ?? 0;
      this.dropItem(old.id, old.rarity);
      this.addItem(v.item.id, rarity);
    } else if (v.id === "kater") {
      const o = this.offers[v.spot], free = this.catSpots();
      o.price = o.full!;
      delete o.full;
      v.spot = free[this.rng.int(free.length)];
      this.nap();
    } else {
      v.coins = this.visitPays();
      this.coins += v.coins;
      this.helped = true;
    }
    this.syncSets();
    v.done = true;
    return true;
  }

  /** Zufälliger Gegenstand von einem Gast */
  private giftItem(not?: string): string {
    const pool = this.itemPool.filter((x) => x.id !== not && !(this.beforeFinale && SAVING_ITEMS.includes(x.id)));
    return pool[this.rng.int(pool.length)].id;
  }

  /** Dorthin kann der Kater umziehen */
  private catSpots(): number[] {
    return [0, 1, 2, 3].filter((i) => i !== this.visit?.spot && this.offers[i] && !this.offers[i].sold && !this.offers[i].full && !this.offers[i].gift);
  }

  /** Der Kater legt sich hin: Das Angebot unter ihm wird billiger */
  private nap(): void {
    const o = this.visit && this.offers[this.visit.spot];
    if (!o || o.full) return;
    o.full = o.price;
    o.price = Math.ceil(o.price * GUEST.nap);
  }

  /** Kauf zurücknehmen: Münzen, Werte und Waffen sind danach wie vorher */
  private giveBack(i: number): boolean {
    if (!this.canReturn(i)) return false;
    const o = this.offers[i], r = o.receipt!;
    if (o.type === "item") {
      const stats = itemStats(o.id, o.rarity);
      for (const key of Object.keys(stats) as StatKey[]) this.stats[key] -= key === "maxHp" ? r.maxHp : (stats[key] ?? 0);
      this.dropItem(o.id, o.rarity);
    } else {
      const at = this.weapons.findIndex((w) => w.uid === r.uid);
      if (r.merged) this.weapons[at].tier--;
      else this.weapons.splice(at, 1);
    }
    this.coins += o.price;
    o.sold = false;
    o.locked = r.locked;
    delete o.receipt;
    this.syncSets();
    return true;
  }

  private merge(slot: number): boolean {
    if (!this.canMerge(slot)) return false;
    const w = this.weapons[slot];
    const other = this.weapons.findIndex((o, i) => i !== slot && o.id === w.id && o.tier === w.tier);
    w.tier++;
    this.topTier = Math.max(this.topTier, w.tier);
    this.weapons.splice(other, 1);
    return true;
  }

  private sell(slot: number): boolean {
    const w = this.weapons[slot];
    if (!w || this.weapons.length < 2) return false;
    this.coins += this.sellPrice(w);
    this.weapons.splice(slot, 1);
    return true;
  }

  private addWeapon(id: WeaponId, tier: number): void {
    this.weapons.push({ uid: this.nextId++, id, tier, cd: 20 + this.weapons.length * 7, dx: 1, dy: 0, since: 999 });
  }

  private addStats(s: Partial<Stats>): void {
    for (const key of Object.keys(s) as StatKey[]) this.stats[key] += s[key] ?? 0;
    this.stats.maxHp = Math.max(1, this.stats.maxHp);
    this.hp = Math.min(this.hp, this.stats.maxHp);
  }

  // ── Wellen ──

  private startWave(): void {
    const def = this.waveDef(this.wave);
    this.phase = "wave";
    // Erst hier zählen: Im Laden ließe sich ein Kauf noch zurücknehmen
    for (const w of this.weapons) this.topTier = Math.max(this.topTier, w.tier);
    this.waveLength = this.waveTicks = def.seconds * FPS;
    const start = this.room.start;
    this.x = this.px = start?.x ?? ARENA_W / 2;
    this.y = this.py = start?.y ?? ARENA_H / 2;
    this.moveDir = 0;
    this.hp = this.stats.maxHp;
    this.hurtCd = 60;
    this.spawnIn = 30;
    this.boss = this.mixerEnemy = null;
    this.decoys.length = this.thorned.length = 0;
    this.curve = this.wheel = null;
    this.still = 0;
    this.slide = this.wrapped = 0;
    this.curveIn = CURVE.first;
    this.outage = null;
    this.outageIn = OUTAGE.first;
    this.ballStill = this.goals = 0;
    this.rolled.clear();
    this.ball = this.room.ball ? { x: W / 2, y: H / 2, px: W / 2, py: H / 2, vx: this.rng.next() < 0.5 ? -BALL.wind : BALL.wind, vy: this.rng.range(-2, 2), out: 0 } : null;
    this.shield = (this.own.kissen ?? 0) + (this.fullSet("feierabend") ? 1 : 0);
    this.soups = this.own.suppe ?? 0;
    this.sprint = 0;
    this.zapIn = ITEM_FX.zapEvery;
    this.earIn = ITEM_FX.earEvery;
    this.gnomeIn = 120;
    this.hurtThisWave = false;
    this.rush = this.lastDir = this.vx = this.vy = 0;
    this.bossBeaten = false;
    this.victory = 0;
    this.turrets.length = 0;
    this.turretIn = TURRET.first;
    this.powerIn = this.hero === "erle" ? BASS.first : PROGRAM.first;
    this.weapons.forEach((w, i) => { w.cd = 20 + i * 7; w.since = 999; });
    this.events.push({ type: "waveStart" });
    if (def.boss) this.marks.push({ id: this.nextId++, x: ARENA_W / 2, y: 190, t: 110, kind: def.boss });
  }

  /** Endgegner besiegt: Alle anderen verschwinden, er lässt seine Münzen fallen */
  private startVictory(boss: Enemy): void {
    this.victory = VICTORY.ticks;
    this.bossesBeaten++;
    this.events.push({ type: "victory", x: boss.x, y: boss.y });
    for (const e of this.enemies) {
      this.coins += e.loot;
      this.events.push({ type: "escape", x: e.x, y: e.y });
    }
    this.clearField();
    this.mixerEnemy = null;
    this.curve = this.wheel = this.outage = null;
    this.slide = this.wrapped = 0;
    for (let i = 0; i < VICTORY.piles; i++) {
      const a = Math.floor((i * DIRS) / VICTORY.piles), r = i % 2 ? 130 : 75;
      this.drop(clamp(boss.x + DIR_X[a] * r, 30, W - 30), clamp(boss.y + DIR_Y[a] * r, 30, H - 30), SHOP.bossCoins / VICTORY.piles);
    }
  }

  /** Die Welle klingt aus: laufen und einsammeln, sonst passiert nichts mehr */
  private celebrate(): void {
    this.movePlayer();
    if (--this.victory === VICTORY.ticks - VICTORY.pull) {
      this.events.push({ type: "magnet", x: this.x, y: this.y });
      for (const d of this.drops) if (!d.soup) d.pulled = true;
    }
    this.updateDrops();
    if (this.victory === 0) this.endWave();
  }

  /** Alles vom Spielfeld nehmen, was Schaden macht oder herumsteht. Münzen bleiben liegen. */
  private clearField(): void {
    this.enemies.length = this.shots.length = this.lobs.length = this.fangs.length = this.marks.length = this.puddles.length = this.turrets.length = this.bombs.length = this.jacks.length = this.fences.length = this.spills.length = this.prints.length = this.decoys.length = this.rings.length = this.cables.length = this.echoes.length = this.path.length = 0;
    this.lag = this.outs = null;
  }

  private endWave(): void {
    this.bossBeaten = !!this.boss && this.boss.hp <= 0;
    const escaped = !!this.boss && !this.bossBeaten;
    this.helped = false;
    // Wer beim Ende der Welle noch Beute trägt, lässt sie fallen
    for (const e of this.enemies) this.coins += e.loot;
    // Was liegen bleibt, zählt zur Hälfte, nach einem besiegten Endgegner ganz
    const leftover = Math.floor(this.drops.reduce((s, d) => s + d.value, 0) / (this.bossBeaten ? 1 : 2));
    this.clearField();
    this.drops.length = 0;
    this.boss = this.mixerEnemy = null;
    if (!this.hurtThisWave) this.flawlessWaves++;
    const pigs = this.own.sparschwein ?? 0;
    this.waveReport = { pension: Math.max(0, this.stats.pension), leftover, interest: Math.min(ITEM_FX.interestMax * pigs, Math.floor(this.coins * ITEM_FX.interest * pigs)), boss: this.bossBeaten ? SHOP.bossCoins : 0, escaped, flawless: !this.hurtThisWave, hpLeft: this.hp / this.stats.maxHp };
    if (this.wave >= (this.endless ? ENDLESS.maxWave : this.scenario.waves.length)) {
      this.phase = "won";
      this.events.push({ type: "won" });
      return;
    }
    this.finishWave();
  }

  /** Beute gutschreiben, dann Levelaufstieg oder Laden */
  private finishWave(): void {
    const { pension, leftover, interest } = this.waveReport;
    if (leftover > 0) this.gain(leftover);
    // Rente und Zinsen füllen nur den Geldbeutel: keine Erfahrung, keine Punkte
    this.coins += pension + interest;
    this.events.push({ type: "waveEnd" });
    if (this.pendingLevels > 0) {
      this.phase = "levelup";
      this.levelRerolls = 0;
      this.rollUpgrades();
    } else this.openShop();
  }

  private lose(): void {
    this.phase = "lost";
    this.hp = 0;
    this.events.push({ type: "lost" });
  }

  private openShop(): void {
    this.phase = "shop";
    this.rerolls = this.freeRerolls = 0;
    this.rollOffers();
    const guest = this.endless ? GUEST.all[(this.seed + this.wave / GUEST.every) % GUEST.all.length] : this.guest;
    this.visit = guest && this.wave % GUEST.every === 0 ? { id: guest, done: false, spot: -1 } : null;
    if (this.visit?.id === "kater") {
      const free = this.catSpots();
      if (free.length) this.visit.spot = free[this.rng.int(free.length)];
      this.nap();
    }
  }

  /** `without`: diese lagen gerade schon da */
  private rollUpgrades(without: StatKey[] = []): void {
    const pool = UPGRADES.filter((u) => !without.includes(u.stat));
    this.upgrades = [];
    for (let i = 0; i < 4; i++) this.upgrades.push(pool.splice(this.rng.int(pool.length), 1)[0]);
  }

  private rollOffers(): void {
    const old = this.offers;
    // Beim Neuauftischen kommt nichts, was gerade erst dalag
    const used = new Set<string>(old.filter((o) => o.type === "item" && (o.locked || this.rerolls > 0)).map((o) => o.id));
    if (this.beforeFinale) for (const id of SAVING_ITEMS) used.add(id);
    const treat = this.waveReport.boss > 0 && this.rerolls === 0;
    this.offers = [];
    for (let i = 0; i < 4; i++) {
      // Festgehaltenes bleibt samt Preis an seinem Platz
      if (old[i]?.locked || (old[i]?.gift && !old[i].sold && this.rerolls > 0)) { this.offers.push(old[i]); continue; }
      // Das Geschenk des Endgegners liegt immer ganz rechts, solange dort nichts reserviert ist
      const gift = treat && i === (old[3]?.locked ? [2, 1, 0, 3].find((k) => !old[k]?.locked) : 3);
      // Im ersten Laden sind zwei Waffen sicher, sonst rund ein Drittel
      const weapon = !gift && (i === 0 || (i === 1 && this.wave === 1) || this.rng.next() < SHOP.weapon) ? this.rollWeapon() : null;
      if (weapon) { this.offers.push(weapon); continue; }
      // Fehlende Teile angefangener Sets kommen etwas öfter
      const wanted = this.itemPool.filter((x) => !used.has(x.id) && !this.own[x.id] && SETS.some((s) => s.items.includes(x.id) && this.setCount(s) > 0));
      const from = wanted.length && this.rng.next() < SHOP.set ? wanted : this.itemPool;
      let item = from[this.rng.int(from.length)];
      while (used.has(item.id)) item = this.itemPool[this.rng.int(this.itemPool.length)];
      used.add(item.id);
      let rarity = this.rollRarity();
      if (gift && rarity === 1) rarity = 2;
      this.offers.push({ type: "item", id: item.id, rarity, sold: false, locked: false, price: gift ? 0 : this.priceOf(item.price * RARITIES[rarity].price), ...(gift && { gift }) });
    }
  }

  /** Letzter Laden vor dem Endgegner: Was sich erst später auszahlt, bringt hier nichts mehr */
  private get beforeFinale(): boolean {
    return !this.endless && this.wave === this.scenario.waves.length - 1;
  }

  private priceOf(base: number): number {
    const late = this.wave > ENDLESS.from ? SHOP.endless : Math.max(0, this.wave - SHOP.lateFrom + 1) * SHOP.late;
    return Math.round(base * (1 + (this.wave - 1) * SHOP.inflation + late));
  }

  private rollRarity(): Rarity {
    const luck = this.rng.next();
    const chance = (r: Rarity) => clamp((this.wave - RARITIES[r].from + 1) * RARITIES[r].rise, 0, RARITIES[r].max);
    return luck < chance(3) ? 3 : luck < chance(3) + chance(2) ? 2 : 1;
  }

  /** Waffe für den Laden. null = keine würde passen: alle Plätze sind voll und jede Waffe hat die höchste Stufe */
  private rollWeapon(): Offer | null {
    let id: WeaponId, tier: number;
    const growing = this.weapons.filter((w) => w.tier < MAX_TIER);
    if (this.weapons.length === MAX_WEAPONS && !growing.length) return null;
    if (this.weapons.length === MAX_WEAPONS && this.rng.next() < SHOP.fit) {
      ({ id, tier } = growing[this.rng.int(growing.length)]);
    } else {
      // Vorhandene Waffen kommen öfter, damit Verschmelzen möglich wird
      const own = this.weapons[this.rng.int(this.weapons.length)], luck = this.rng.next();
      id = this.rng.next() < SHOP.own && own ? own.id : this.weaponPool[this.rng.int(this.weaponPool.length)];
      const top = Math.max(0, (this.wave - SHOP.tier3From + 1) * SHOP.tier3Rise);
      tier = luck < top ? 3 : this.wave >= SHOP.tier2From && luck < top + SHOP.tier2Rise * (this.wave - 1) ? 2 : 1;
    }
    return { type: "weapon", id, tier, sold: false, locked: false, price: this.priceOf(WEAPONS[id].price * SHOP.tierPrice[tier - 1]) };
  }

  // ── Ein Tick ──

  tick(): void {
    if (this.phase !== "wave") return;
    this.frame++;
    if (this.victory > 0) { this.celebrate(); return; }
    this.waveTicks--;
    if (this.room.curves) this.updateCurve();
    if (this.room.outages) this.updateOutage();
    this.movePlayer();
    if (this.ball) this.updateBall(this.ball);
    this.spawn();
    this.updateItems();
    this.updateEnemies();
    if (this.phase !== "wave") return;
    if (this.cables.length || this.enemies.some((e) => e.pair)) this.updateCables();
    if (this.phase !== "wave") return;
    if (this.rings.length) this.updateRings();
    if (this.phase !== "wave") return;
    if (this.path.length) this.updateServer();
    if (this.phase !== "wave") return;
    this.updateWeapons();
    if (this.hero === "kleinholz") this.updateTurrets();
    else if (this.hero === "erle") this.updateBass();
    else if (this.hero === "siltstorm") this.updateProgram();
    this.updateLobs();
    this.updateFangs();
    this.updateShots();
    if (this.phase !== "wave") return;
    this.updateBombs();
    if (this.phase !== "wave") return;
    this.updateJacks();
    if (this.phase !== "wave") return;
    this.updateFences();
    if (this.phase !== "wave") return;
    this.updateSpills();
    if (this.phase !== "wave") return;
    this.updatePrints();
    if (this.phase !== "wave") return;
    this.updateDrops();
    if (this.boss && this.boss.hp <= 0) this.startVictory(this.boss);
    else if (this.waveTicks <= 0) this.endWave();
  }

  /** Reisebus: kündigt Kurven an und lässt dann alles zur Seite rutschen */
  private updateCurve(): void {
    this.slide = 0;
    const c = this.curve;
    if (!c) {
      if (--this.curveIn > 0) return;
      this.curve = { dir: this.rng.next() < 0.5 ? -1 : 1, warn: CURVE.warn, hold: CURVE.hold };
      this.events.push({ type: "curve" });
    } else if (c.warn > 0) {
      if (--c.warn === 0) this.events.push({ type: "slide" });
    } else if (--c.hold > 0) {
      // Weich hinein und wieder heraus
      this.slide = c.dir * CURVE.push * (this.wave === 1 ? CURVE.gentle : 1) * Math.min(1, (CURVE.hold - c.hold) / 18, c.hold / 18);
    } else {
      this.curve = null;
      this.curveIn = CURVE.every;
    }
  }

  /** LAN-Keller: Die Sicherung fliegt raus. Für die Regeln ändert sich nichts, nur zu sehen ist weniger */
  private updateOutage(): void {
    const o = this.outage;
    if (!o) {
      if (--this.outageIn > 0) return;
      this.outage = { warn: OUTAGE.warn, hold: OUTAGE.hold };
      this.events.push({ type: "flicker" });
    } else if (o.warn > 0) {
      if (--o.warn === 0) this.events.push({ type: "dark" });
    } else if (--o.hold <= 0) {
      this.outage = null;
      this.outageIn = OUTAGE.every;
      this.events.push({ type: "lit" });
    }
  }

  /** So weit schiebt das Förderband hier je Tick nach rechts */
  private beltAt(x: number, y: number): number {
    for (const b of this.room.belts ?? []) if (Math.abs(x - b.x) < b.hx && Math.abs(y - b.y) < b.hy) return b.push;
    return 0;
  }

  /** Bolzplatz: Die Figur schubst den Ball an, er prallt von Wänden ab und überrollt Gegner */
  private updateBall(b: Ball): void {
    b.px = b.x;
    b.py = b.y;
    if (b.out > 0) {
      if (--b.out > 0) return;
      // Anstoß in der Mitte
      b.x = b.px = W / 2;
      b.y = b.py = H / 2;
      b.vx = b.vy = 0;
    }
    const R = BALL.radius;
    b.x += b.vx;
    b.y += b.vy;
    b.vx *= BALL.drag;
    b.vy *= BALL.drag;
    if ((b.x < R || b.x > W - R) && Math.abs(b.y - H / 2) < BALL.goal) {
      const x = b.x < R ? 40 : W - 40;
      b.out = BALL.back;
      this.events.push({ type: "goal", x, y: b.y });
      if (++this.goals <= BALL.goals) this.drop(x < W / 2 ? 110 : W - 110, clamp(b.y, 30, H - 30), BALL.coins);
      return;
    }
    if (b.x < R || b.x > W - R) { b.vx = (b.x < R ? 1 : -1) * Math.abs(b.vx) * BALL.bounce; b.x = clamp(b.x, R, W - R); }
    if (b.y < R || b.y > H - R) { b.vy = (b.y < R ? 1 : -1) * Math.abs(b.vy) * BALL.bounce; b.y = clamp(b.y, R, H - R); }
    let dx = b.x - this.x, dy = b.y - this.y, d = dist(dx, dy);
    const reach = R + PLAYER_RADIUS * 0.7;
    if (d < reach) {
      if (d < 0.01) { dx = 1; dy = 0; d = 1; }
      dx /= d;
      dy /= d;
      if (dist(b.vx, b.vy) < BALL.kick * 0.7) this.events.push({ type: "kick", x: b.x - dx * R, y: b.y - dy * R });
      b.vx = dx * BALL.kick;
      b.vy = dy * BALL.kick;
      // An der Wand gibt der Ball nicht nach, dann weicht die Figur aus
      b.x = clamp(this.x + dx * reach, R, W - R);
      b.y = clamp(this.y + dy * reach, R, H - R);
      const ox = this.x - b.x, oy = this.y - b.y, od = dist(ox, oy);
      if (od < reach - 1 && od > 0.01) {
        this.x = clamp(b.x + (ox / od) * reach, PLAYER_RADIUS, W - PLAYER_RADIUS);
        this.y = clamp(b.y + (oy / od) * reach, PLAYER_RADIUS, H - PLAYER_RADIUS);
      }
    }
    const v = dist(b.vx, b.vy);
    if (v < 0.5) {
      if (++this.ballStill >= BALL.still) {
        const k = this.rng.int(DIRS);
        this.ballStill = 0;
        b.vx = DIR_X[k] * BALL.wind;
        b.vy = DIR_Y[k] * BALL.wind;
      }
    } else this.ballStill = 0;
    if (v < BALL.fast) return;
    this.source = "ball";
    const damage = this.bonusDamage((BALL.damage + BALL.damagePerWave * this.wave) * Math.min(1, v / BALL.kick));
    for (const e of [...this.enemies]) {
      const ex = e.x - b.x, ey = e.y - b.y, ed = dist(ex, ey);
      if (ed > R + e.radius * 0.7 || isHidden(e) || this.frame - (this.rolled.get(e.id) ?? -999) < BALL.again) continue;
      this.rolled.set(e.id, this.frame);
      this.damageEnemy(e, damage, false, ed > 1 ? ex / ed : 1, ed > 1 ? ey / ed : 0, BALL.knockback);
      b.vx *= 0.96;
      b.vy *= 0.96;
    }
  }

  private movePlayer(): void {
    this.px = this.x;
    this.py = this.y;
    this.slowed = false;
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const p = this.puddles[i];
      if (--p.life <= 0) { swapRemove(this.puddles, i); continue; }
      if (dist(p.x - this.x, p.y - (this.y + 20)) < PUDDLE_RADIUS) this.slowed = true;
    }
    if (this.hero === "rosi") this.updateRush();
    let vx = 0, vy = 0;
    if (this.moveDir > 0) {
      const v = PLAYER_SPEED * Math.max(0.4, 1 + this.stats.speed / 100) * (this.slowed ? PUDDLE_SLOW : 1) * (this.wrapped > 0 ? BLANKET.wrapSlow : 1) * (this.rushing ? RUSH.speed : 1) * (this.sprint > 0 ? 1 + ITEM_FX.sprintSpeed : 1);
      vx = DIR_X[this.moveDir - 1] * v;
      vy = DIR_Y[this.moveDir - 1] * v;
    }
    if (this.room.slick.some((s) => dist(s.x - this.x, (s.y - this.y - 20) / SLICK_FLAT) < s.r)) {
      vx = this.vx + (vx - this.vx) * SLICK_GRIP;
      vy = this.vy + (vy - this.vy) * SLICK_GRIP;
    }
    this.vx = vx;
    this.vy = vy;
    const mixer = this.mixerEnemy;
    if (mixer && mixer.hp > 0 && mixer.mode === 1) {
      const dx = mixer.x - this.x, dy = mixer.y - this.y, d = dist(dx, dy) || 1;
      vx += (dx / d) * MIXER.pull;
      vy += (dy / d) * MIXER.pull;
    }
    this.x += vx + (this.room.belts ? this.beltAt(this.x, this.y + 20) : 0);
    this.y += vy + this.slide;
    this.unblock(this, PLAYER_RADIUS * 0.7);
    this.x = clamp(this.x, PLAYER_RADIUS, ARENA_W - PLAYER_RADIUS);
    this.y = clamp(this.y, PLAYER_RADIUS, ARENA_H - PLAYER_RADIUS);
    if (this.hurtCd > 0) this.hurtCd--;
    if (this.sprint > 0) this.sprint--;
    if (this.wrapped > 0) this.wrapped--;
    if (this.stats.regen > 0 && this.hp < this.stats.maxHp) {
      this.hp = Math.min(this.stats.maxHp, this.hp + regenPerSecond(this.stats.regen) / FPS);
    }
  }

  /** Gegenstände, die von selbst wirken: Dauerwelle, Hörgerät, Gartenzwerg */
  private updateItems(): void {
    const { dauerwelle, hoergeraet, gartenzwerg, heizdecke } = this.own;
    if (heizdecke) {
      this.still = this.moveDir === 0 ? this.still + 1 : 0;
      if (this.cosy && this.hp < this.stats.maxHp) this.hp = Math.min(this.stats.maxHp, this.hp + (ITEM_FX.cosyHeal * heizdecke) / FPS);
    }
    if (dauerwelle && --this.zapIn <= 0) {
      this.zapIn = ITEM_FX.zapEvery;
      const near = this.enemies.filter((e) => !isHidden(e) && dist(e.x - this.x, e.y - this.y) < ITEM_FX.zapRange + e.radius)
        .sort((a, b) => dist(a.x - this.x, a.y - this.y) - dist(b.x - this.x, b.y - this.y) || a.id - b.id).slice(0, ITEM_FX.zapTargets);
      this.source = "dauerwelle";
      for (const e of near) {
        this.events.push({ type: "zap", x: this.x, y: this.y - 30, tx: e.x, ty: e.y });
        this.damageEnemy(e, this.bonusDamage((ITEM_FX.zapDamage + ITEM_FX.zapPerWave * this.wave) * dauerwelle), false, 0, 0, 0);
      }
    }
    if (hoergeraet && --this.earIn <= 0) {
      this.earIn = Math.round(ITEM_FX.earEvery / hoergeraet);
      if (this.drops.some((d) => !d.soup && !d.pulled)) this.events.push({ type: "magnet", x: this.x, y: this.y });
      for (const d of this.drops) if (!d.soup) d.pulled = true;
    }
    for (let i = this.decoys.length - 1; i >= 0; i--) if (--this.decoys[i].life <= 0) swapRemove(this.decoys, i);
    if (gartenzwerg && --this.gnomeIn <= 0) {
      this.gnomeIn = Math.round(ITEM_FX.gnomeEvery / gartenzwerg);
      this.decoys.push({ id: this.nextId++, x: this.x, y: this.y, life: ITEM_FX.gnomeLife });
      this.events.push({ type: "build", x: this.x, y: this.y });
    }
  }

  /** Schiebt aus Hindernissen heraus. true = hat eines berührt */
  private unblock(o: { x: number; y: number }, radius: number): boolean {
    let hit = false;
    for (const b of this.room.blocks) {
      // Nächster Punkt im Kern: bei runden Hindernissen die Mitte
      const bx = b.hx ? clamp(o.x, b.x - b.hx, b.x + b.hx) : b.x, by = b.hy ? clamp(o.y, b.y - b.hy, b.y + b.hy) : b.y;
      const dx = o.x - bx, dy = o.y - by, d = dist(dx, dy), min = b.r + radius;
      if (d >= min) continue;
      hit = true;
      this.touched = b;
      o.x = bx + (d > 0.01 ? dx / d : 1) * min;
      o.y = by + (d > 0.01 ? dy / d : 0) * min;
    }
    return hit;
  }

  /** Schwung wächst beim Geradeauslaufen; Stehenbleiben und scharfe Kurven kosten ihn */
  private updateRush(): void {
    if (this.moveDir === 0) { this.rush = Math.max(0, this.rush - 4); return; }
    const turn = Math.abs(this.moveDir - this.lastDir);
    if (this.lastDir > 0 && Math.min(turn, DIRS - turn) > RUSH.sharpTurn) this.rush = Math.floor(this.rush / 3);
    this.lastDir = this.moveDir;
    this.rush = Math.min(RUSH.max, this.rush + 1);
  }

  /** Wert der Figur mit Schadensbonus, für Rammen und Geschütze */
  private bonusDamage(base: number): number {
    return Math.max(1, Math.round(base * Math.max(0.1, 1 + this.stats.damage / 100)));
  }

  /** Bereit und ein Gegner nah genug? Sonst wartet die Fähigkeit */
  private powerReady(near: number): boolean {
    return --this.powerIn <= 0 && this.enemies.some((e) => dist(e.x - this.x, e.y - this.y) < near + e.radius);
  }
  private updateBass(): void {
    if (!this.powerReady(BASS.near)) return;
    this.powerIn = BASS.every;
    this.events.push({ type: "bass", x: this.x, y: this.y, radius: BASS.radius });
    this.pushAway(BASS.radius, BASS.force);
  }
  private updateProgram(): void {
    if (!this.powerReady(PROGRAM.near)) return;
    this.powerIn = PROGRAM.every;
    const works = this.rng.next() >= PROGRAM.fail;
    this.events.push({ type: "program", x: this.x, y: this.y, radius: PROGRAM.radius, works });
    if (works) for (const e of this.enemies) if (!ENEMIES[e.kind].boss && dist(e.x - this.x, e.y - this.y) < PROGRAM.radius + e.radius) e.frozen = PROGRAM.freeze;
  }

  private updateTurrets(): void {
    if (--this.turretIn <= 0) {
      this.turretIn = TURRET.every;
      if (this.turrets.length >= TURRET.max) this.turrets.shift();
      this.turrets.push({ id: this.nextId++, x: this.x, y: this.y + 18, cd: 24, dx: 1, dy: 0, since: 99 });
      this.events.push({ type: "build", x: this.x, y: this.y + 18 });
    }
    this.source = "turret";
    for (const t of this.turrets) {
      t.since++;
      if (--t.cd > 0) continue;
      const target = this.nearest(t.x, t.y, TURRET.range);
      // Nichts in Reichweite: kurz warten, nicht jeden Tick suchen
      if (!target) { t.cd = 6; continue; }
      const dx = target.x - t.x, dy = target.y - t.y;
      const d = dist(dx, dy) || 1;
      t.dx = dx / d;
      t.dy = dy / d;
      t.since = 0;
      t.cd = Math.max(10, Math.round(TURRET.cooldown / Math.max(0.3, 1 + this.stats.attackSpeed / 100)));
      const length = this.hitLine(t.x, t.y, t.dx, t.dy, TURRET.range, 8, 1, this.bonusDamage(TURRET.damage + TURRET.damagePerWave * this.wave), false, TURRET.knockback);
      this.events.push({ type: "bolt", x: t.x, y: t.y, dx: t.dx, dy: t.dy, length });
    }
  }

  private spawn(): void {
    const def = this.waveDef(this.wave);
    const progress = 1 - this.waveTicks / this.waveLength;
    if (--this.spawnIn <= 0 && this.waveTicks > 2 * FPS) {
      this.spawnIn = Math.round(def.every[0] + (def.every[1] - def.every[0]) * progress);
      const size = Math.round(def.size[0] + (def.size[1] - def.size[0]) * progress) * this.def.size * (this.helped ? GUEST.crowd : 1);
      let kind = this.pickKind(def.mix);
      if (kind === "suitcase") {
        if (this.frame - this.lastRow >= SUITCASE.pause) { this.suitcaseRow(); return this.updateMarks(); }
        // Nie zwei Reihen auf einmal
        kind = "bug";
      }
      const most = AT_ONCE[kind];
      if (most && this.count(kind) + (kind === "plug" ? 1 : 0) >= most) kind = "bug";
      // Gruppen erscheinen zusammen, aber nie direkt neben der Figur
      let cx = 0, cy = 0;
      for (let tries = 0; tries < 12; tries++) {
        cx = this.rng.range(90, ARENA_W - 90);
        cy = this.rng.range(90, ARENA_H - 90);
        const d = dist(cx - this.x, cy - this.y);
        if (d > 330 && d < 820) break;
      }
      if (kind === "plug") { this.plugPair(cx, cy); return this.updateMarks(); }
      const count = Math.max(1, Math.round(size / ENEMIES[kind].group));
      for (let i = 0; i < count && this.enemies.length + this.marks.length < MAX_ENEMIES; i++) {
        this.mark(kind, cx + this.rng.range(-95, 95), cy + this.rng.range(-95, 95));
      }
    }
    this.updateMarks();
  }

  /** Unterwegs und angekündigt */
  private count(kind: EnemyKind): number {
    let n = 0;
    for (const e of this.enemies) if (e.kind === kind) n++;
    for (const m of this.marks) if (m.kind === kind) n++;
    return n;
  }

  /** Zwei Stecker, die zusammengehören */
  private plugPair(x: number, y: number): void {
    if (this.enemies.length + this.marks.length + 2 > MAX_ENEMIES) return;
    const pair = this.nextId++;
    for (const side of [-1, 1]) {
      const m: Mark = { id: this.nextId++, x: x + side * 70, y, t: MARK_TICKS, kind: "plug", pair };
      this.unblock(m, ENEMIES.plug.radius);
      m.x = clamp(m.x, 30, W - 30);
      m.y = clamp(m.y, 30, H - 30);
      this.marks.push(m);
    }
  }

  /** Koffer in einer Reihe am Rand gegenüber der Figur; ein Stück bleibt frei, ebenso die Bahnen mit Hindernissen */
  private suitcaseRow(): void {
    this.lastRow = this.frame;
    const x = this.x > 450 && (this.x > W - 450 || this.rng.next() < 0.5) ? 40 : W - 40, r = ENEMIES.suitcase.radius;
    const lanes: number[] = [];
    for (let y = 56; y < H - 40; y += SUITCASE.lane) if (!this.room.blocks.some((b) => Math.abs(b.y - y) < b.r + (b.hy ?? 0) + r)) lanes.push(y);
    // Die Lücke liegt an einer Stelle, an der mehrere Bahnen nebeneinander frei sind
    const starts = lanes.filter((y, i) => i + SUITCASE.gap <= lanes.length && lanes[i + SUITCASE.gap - 1] - y < SUITCASE.lane * SUITCASE.gap);
    const from = starts[this.rng.int(starts.length)];
    for (const y of lanes) {
      if (y >= from && y < from + SUITCASE.lane * SUITCASE.gap) continue;
      if (this.enemies.length + this.marks.length >= MAX_ENEMIES) return;
      this.marks.push({ id: this.nextId++, x, y, t: MARK_TICKS, kind: "suitcase" });
    }
  }

  private updateMarks(): void {
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i];
      if (--m.t > 0) continue;
      swapRemove(this.marks, i);
      this.addEnemy(m.kind, m.x, m.y, m.pair);
    }
  }

  /** Kündigt einen Gegner am Boden an */
  private mark(kind: EnemyKind, x: number, y: number): void {
    const m = { id: this.nextId++, x, y, t: MARK_TICKS + this.rng.int(16), kind };
    this.unblock(m, ENEMIES[kind].radius);
    m.x = clamp(m.x, 30, ARENA_W - 30);
    m.y = clamp(m.y, 30, ARENA_H - 30);
    this.marks.push(m);
  }

  private pickKind(mix: Partial<Record<EnemyKind, number>>): EnemyKind {
    const entries = Object.entries(mix) as [EnemyKind, number][];
    let r = this.rng.next() * entries.reduce((s, e) => s + e[1], 0);
    for (const [k, w] of entries) if ((r -= w) < 0) return k;
    return entries[0][0];
  }

  private addEnemy(kind: EnemyKind, x: number, y: number, pair = 0): void {
    this.met.add(kind);
    const d = ENEMIES[kind];
    const late = d.boss ? 0 : Math.max(0, this.wave - LATE.from);
    // Endlos: jede Welle mehr als die davor (Schleife statt Math.pow, damit überall dasselbe herauskommt)
    const extra = Math.max(0, this.wave - ENDLESS.from);
    let grow = 1, hurt = 1;
    for (let i = 0; i < extra; i++) { grow *= ENDLESS.growth; hurt *= ENDLESS.hurt; }
    const { def } = this;
    // Zweiter Endgegner neben dem eigentlichen: hilft nur mit
    const helper = !!d.boss && !!this.boss;
    const elite = !d.boss && d.group < 9 && this.rng.next() < def.elite;
    const base = helper ? this.boss!.maxHp * HELPER_HP : (d.boss && extra ? ENDLESS.bossHp : d.hp + d.hpPerWave * (this.wave - 1)) * (1 + late * LATE.hp) * grow * this.ramp(d.boss ? def.boss : def.hp);
    const hp = Math.max(1, Math.round(base * (elite ? ELITE.hp : 1) * (this.helped ? GUEST.tough : 1)));
    const e: Enemy = {
      id: this.nextId++, kind, x, y, px: x, py: y, hp, maxHp: hp,
      damage: Math.max(1, Math.round((d.damage + Math.floor((this.wave - 1) / 2 + late * LATE.damage + extra * ENDLESS.damage)) * hurt * this.ramp(def.damage) * (elite ? ELITE.damage : 1))),
      radius: elite ? Math.round(d.radius * ELITE.radius) : d.radius, elite,
      speed: d.speed * this.rng.range(0.88, 1.12) * (1 + Math.min(ENDLESS.speedMax, extra * ENDLESS.speed)) * def.speed, kx: 0, ky: 0, t: this.rng.int(80), flash: 99, windup: 0, tangle: 0, rammed: -99, mode: 0, wait: 0, ax: 1, ay: 0, loot: 0, haste: 0, twin: false, frozen: 0, pair, patched: false,
    };
    this.enemies.push(e);
    if (kind === "mixer") this.mixerEnemy = e;
    if (kind === "camper" || kind === "update") e.t = 0;
    if (kind === "suitcase") {
      e.mode = 1;
      e.windup = SUITCASE.aim;
      e.ax = x < W / 2 ? 1 : -1;
      e.speed = d.speed;
    }
    if (d.boss && !helper) {
      this.boss = e;
      e.t = 0;
      this.events.push({ type: "bossSpawn" });
    }
    if (kind === "worm") {
      // Kommt aus dem Boden, der Körper folgt aus demselben Loch
      e.mode = 3;
      e.windup = WORM.rise;
      e.speed = d.speed * def.speed;
      e.trail = [{ x, y, under: true }];
      for (let i = 1; i <= WORM.parts; i++) {
        this.addEnemy("wormpart", x, y);
        const p = this.enemies[this.enemies.length - 1];
        p.host = p.lead = e;
        p.place = i;
        p.mode = 2;
        p.damage = e.damage;
        p.radius -= i * 2;
      }
    }
  }

  /** Aufschlag der Schwierigkeit: beginnt klein, damit auch hohe Stufen einen Aufbau zulassen */
  private ramp(f: number): number {
    return f <= 1 ? f : 1 + (f - 1) * Math.min(1, this.wave / ENDLESS.from);
  }

  private updateEnemies(): void {
    const { enemies, cellHead } = this;
    if (enemies.length > this.xs.length) {
      const size = enemies.length * 2;
      this.cellNext = new Int32Array(size);
      this.xs = new Float64Array(size);
      this.ys = new Float64Array(size);
      this.rs = new Float64Array(size);
    }
    const { cellNext, xs, ys, rs } = this;
    cellHead.fill(-1);
    // Rückwärts, damit jede Zelle aufsteigend durchlaufen wird: Die Reihenfolge der Additionen gehört zum Ergebnis
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i], c = cellOf(e.x, e.y);
      xs[i] = e.x;
      ys[i] = e.y;
      rs[i] = e.radius;
      cellNext[i] = cellHead[c];
      cellHead[c] = i;
    }
    // Erst nach der Schleife auswerten: Besiegte fallen dabei aus der Liste
    const rammed: Enemy[] = [], opened: Enemy[] = [];
    let escaped = false;

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      e.px = e.x;
      e.py = e.y;
      if (e.frozen) {
        // Steht still und tut nichts, lässt sich aber wegstoßen
        e.frozen--;
        e.flash++;
        e.x = clamp(e.x + e.kx, e.radius, W - e.radius);
        e.y = clamp(e.y + e.ky, e.radius, H - e.radius);
        this.unblock(e, e.radius * 0.8);
        e.kx *= 0.82;
        e.ky *= 0.82;
        xs[i] = e.x;
        ys[i] = e.y;
        continue;
      }
      e.t++;
      e.flash++;
      let dx = this.x - e.x, dy = this.y - e.y;
      const d = dist(dx, dy) || 1;
      dx /= d;
      dy /= d;
      // Der Gartenzwerg lenkt ab, wer ihm nahe kommt
      let lured = false;
      if (this.decoys.length && !ENEMIES[e.kind].boss) {
        for (const z of this.decoys) {
          const zx = z.x - e.x, zy = z.y - e.y, zd = dist(zx, zy);
          if (zd > ITEM_FX.gnomeRange || zd > d + 60) continue;
          dx = zx / (zd || 1);
          dy = zy / (zd || 1);
          lured = zd < 34 + e.radius;
          break;
        }
      }

      let go = 1;
      if (e.kind === "glitch") {
        // Läuft heran, flimmert, springt an eine andere Stelle rund um die Figur und schießt von dort
        go = e.windup > 0 || e.mode === 1 || d < GLITCH.min ? 0 : 1;
        if (e.windup > 0) {
          if (--e.windup === 0) this.shoot(e, dx, dy, e.damage);
        } else if (e.mode === 1) {
          if (--e.wait <= 0) {
            this.events.push({ type: "blink", x: e.x, y: e.y, tx: e.ax, ty: e.ay });
            e.x = e.px = e.ax;
            e.y = e.py = e.ay;
            e.kx = e.ky = 0;
            e.mode = 0;
            e.t = 0;
            e.windup = GLITCH.aim;
          }
        } else if (e.t >= GLITCH.every && d < GLITCH.range && e.tangle <= 0) this.flicker(e);
      } else if (e.kind === "sock") {
        // Rennt kreuz und quer, meistens grob in Omas Richtung
        if (--e.wait <= 0) {
          e.wait = WASHER.turn + this.rng.int(20);
          const k = this.rng.int(DIRS), pull = this.rng.range(0.2, 0.9), ax = DIR_X[k] + dx * pull, ay = DIR_Y[k] + dy * pull, l = dist(ax, ay) || 1;
          e.ax = ax / l;
          e.ay = ay / l;
        }
        dx = e.ax;
        dy = e.ay;
      } else if (e.kind === "snail") {
        if (e.t % 34 === 0 && this.puddles.length < 160) this.puddles.push({ id: this.nextId++, x: e.x, y: e.y + 18, life: PUDDLE_LIFE });
      } else if (e.kind === "vacuum") {
        if (e.mode === 2) {
          dx = e.ax;
          dy = e.ay;
          go = VACUUM.rush / e.speed;
          if (--e.wait <= 0) this.stun(e);
        } else if (e.mode === 3) {
          go = 0;
          if (--e.wait <= 0) { e.mode = 0; e.t = 0; }
        } else if (e.mode === 1) {
          go = 0;
          if (--e.windup <= 0) {
            e.mode = 2;
            e.wait = VACUUM.maxRush;
            this.events.push({ type: "charge", x: e.x, y: e.y });
          }
        } else if (e.t >= VACUUM.rest && d < VACUUM.range) {
          e.mode = 1;
          e.windup = VACUUM.aim;
          e.ax = dx;
          e.ay = dy;
        }
      } else if (e.kind === "toaster") {
        go = e.windup > 0 ? 0 : d > 330 ? 1 : d < 220 ? -0.7 : 0;
        if (e.windup > 0) {
          if (--e.windup === 0) this.toast(e);
        } else if (e.t >= TOASTER.every && d < TOASTER.range) {
          e.t = 0;
          e.windup = TOASTER.aim;
        }
      } else if (e.kind === "phone") {
        if (e.loot > 0) {
          go = -1;
          if (--e.wait <= 0) { e.hp = 0; escaped = true; }
        }
      } else if (e.kind === "speaker") {
        go = e.windup > 0 ? 0 : d > 430 ? 1 : d < 280 ? -0.8 : 0;
        if (e.windup > 0) {
          if (--e.windup === 0) {
            this.events.push({ type: "call", x: e.x, y: e.y });
            for (let k = 0; k < SPEAKER.calls && enemies.length + this.marks.length < MAX_ENEMIES; k++) this.mark("bug", e.x + this.rng.range(-90, 90), e.y + this.rng.range(-90, 90));
          }
        } else if (e.t >= SPEAKER.every) {
          e.t = 0;
          e.windup = SPEAKER.aim;
        }
      } else if (e.kind === "mixer") {
        go = this.mixer(e);
      } else if (e.kind === "helfi") {
        go = e.windup > 0 ? 0 : d > 300 ? 1 : 0;
        if (e.windup > 0) {
          if (--e.windup === 0) this.allyAttack(e, dx, dy);
        } else if (e.t >= ALLY.every) {
          e.t = 0;
          e.windup = ALLY.aim;
        }
        const share = e.hp / e.maxHp;
        if (e.mode === 0 && share < ALLY.callBelow) {
          e.mode = 1;
          this.events.push({ type: "phase", x: e.x, y: e.y, phase: 2 });
          if (this.def.helper) this.marks.push({ id: this.nextId++, x: W / 2, y: H - 220, t: 100, kind: this.helperKind });
        }
        if (share < ALLY.crashBelow) this.crash(e);
      } else if (e.kind === "gift") {
        go = 0;
        if (d < GIFT.near) { e.hp = 0; opened.push(e); }
      } else if (e.kind === "blanket") {
        const k = BLANKET;
        if (e.mode === 2) {
          dx = e.ax;
          dy = e.ay;
          go = k.leap / e.speed;
          if (--e.wait <= 0) { e.mode = 3; e.wait = k.flat; }
        } else if (e.mode === 3) {
          go = 0;
          if (--e.wait <= 0) { e.mode = 0; e.t = 0; }
        } else if (e.mode === 1) {
          go = 0;
          if (--e.windup <= 0) {
            e.mode = 2;
            e.wait = k.leapTime;
            e.ax = dx;
            e.ay = dy;
            this.events.push({ type: "snap", x: e.x, y: e.y });
          }
        } else {
          // Die Decke flattert nur bis auf Sprungweite heran
          if (d < BLANKET.near) go = 0;
          if (d < k.range && e.t >= k.rest) { e.mode = 1; e.windup = k.aim; }
        }
      } else if (e.kind === "suitcase") {
        dx = e.ax;
        dy = 0;
        go = 0;
        if (e.mode === 2) {
          go = SUITCASE.roll / e.speed;
          // Am anderen Ende rollt er hinaus
          if (e.ax > 0 ? e.x >= W - e.radius - 1 : e.x <= e.radius + 1) { e.hp = 0; escaped = true; }
        } else if (--e.windup <= 0) {
          e.mode = 2;
          this.events.push({ type: "roll", x: e.x, y: e.y });
        }
      } else if (e.kind === "guide") {
        go = e.windup > 0 ? 0 : d > 430 ? 1 : d < 300 ? -0.8 : 0;
        if (e.windup > 0) {
          if (--e.windup === 0) {
            this.events.push({ type: "rally", x: e.x, y: e.y });
            for (const o of enemies) if (o !== e && !ENEMIES[o.kind].boss && dist(o.x - e.x, o.y - e.y) < GUIDE.range) o.haste = GUIDE.haste;
          }
        } else if (e.t >= GUIDE.every) {
          e.t = 0;
          e.windup = GUIDE.aim;
        }
      } else if (e.kind === "plug") {
        const mate = e.pair ? enemies.find((o) => o.pair === e.pair && o !== e) : undefined;
        if (mate) {
          // In die Zange: Der eine will links an der Figur vorbei, der andere rechts
          const mx = (e.x + mate.x) / 2 - this.x, my = (e.y + mate.y) / 2 - this.y, md = dist(mx, my) || 1, side = e.id < mate.id ? PLUG.side : -PLUG.side;
          const tx = this.x - (my / md) * side - e.x, ty = this.y + (mx / md) * side - e.y, td = dist(tx, ty) || 1, apart = dist(mate.x - e.x, mate.y - e.y);
          if (apart > PLUG.max) { dx = (mate.x - e.x) / apart; dy = (mate.y - e.y) / apart; }
          else { dx = tx / td; dy = ty / td; if (td < 12) go = td / 12; }
        }
      } else if (e.kind === "headset") {
        go = e.windup > 0 ? 0 : d > 360 ? 1 : d < 230 ? -0.8 : 0;
        if (e.windup > 0) {
          if (--e.windup === 0) this.bark(e);
        } else if (e.t >= HEADSET.every && d < HEADSET.reach) {
          e.t = 0;
          e.windup = HEADSET.aim;
        }
      } else if (e.kind === "camper") {
        go = 0;
        this.camp(e, dx, dy, d);
      } else if (e.kind === "update") {
        // Hält Abstand, bis der Balken voll ist
        go = d < 330 ? -1 : d > 460 ? 0.7 : 0;
        if (e.t >= UPDATE.load) { this.install(e); e.hp = 0; escaped = true; }
      } else if (e.kind === "barista") {
        go = this.barista(e, dx, dy, d);
        if (this.phase !== "wave") return;
      } else if (e.kind === "rabatto" || e.kind === "sellout") {
        go = this.rabatto(e, dx, dy, d);
      } else if (e.kind === "server") {
        go = this.server(e, dx, dy, d);
      } else if (e.kind === "worm") {
        go = this.worm(e, dx, dy, d);
        if (this.phase !== "wave") return;
        if (e.mode === 0) {
          const sway = DIR_Y[(e.t >> 1) % DIRS] * WORM.sway;
          dx = e.ax - e.ay * sway;
          dy = e.ay + e.ax * sway;
        }
      } else if (e.kind === "wormpart") {
        go = 0;
        const trail = e.lead!.trail!, at = trail[Math.max(0, trail.length - 1 - e.place! * WORM.gap)];
        e.x = at.x;
        e.y = at.y;
        e.mode = at.under ? 2 : 0;
      } else if (e.kind === "boss") {
        go = e.windup > 0 ? 0 : 1;
        if (e.windup > 0) {
          if (--e.windup === 0) this.bossAttack(e, dx, dy);
        } else if (e.t >= 135) {
          e.t = 0;
          e.windup = 42;
        }
      }

      if (lured && e.mode !== 2) go = 0;
      if (this.still > 0 && this.cosy && d < ITEM_FX.cosyRange && e.mode !== 2 && !ENEMIES[e.kind].boss) go *= ITEM_FX.cosySlow;
      if (e.tangle > 0) {
        e.tangle--;
        go *= TANGLE_SLOW;
      }
      if (e.haste > 0) {
        e.haste--;
        if (e.mode !== 2) go *= GUIDE.speed;
      }

      // Auseinanderschieben, damit sich Gruppen nicht stapeln
      let sx = 0, sy = 0;
      const ex = e.x, ey = e.y, er = e.radius;
      const gx = Math.floor(ex / CELL), gy = Math.floor(ey / CELL);
      const y1 = Math.min(ROWS - 1, gy + 1), x1 = Math.min(COLS - 1, gx + 1);
      for (let cy = Math.max(0, gy - 1); cy <= y1; cy++) {
        for (let cx = Math.max(0, gx - 1); cx <= x1; cx++) {
          for (let j = cellHead[cy * COLS + cx]; j >= 0; j = cellNext[j]) {
            if (j === i) continue;
            const ox = ex - xs[j], oy = ey - ys[j];
            const min = (er + rs[j]) * 0.85;
            const dd = ox * ox + oy * oy;
            if (dd >= min * min) continue;
            const l = Math.sqrt(dd);
            if (l < 0.01) { sx += i < j ? 0.5 : -0.5; continue; }
            const f = (min - l) / min;
            sx += (ox / l) * f;
            sy += (oy / l) * f;
          }
        }
      }
      const isBoss = !!ENEMIES[e.kind].boss;
      // Rollkoffer halten ihre Bahn, springende Decken und Geschenke fliegen über alles hinweg
      const rolls = e.kind === "suitcase", leaps = e.mode === 2 && e.kind === "blanket";
      const spread = isBoss || rolls || e.mode === 2 ? 0 : 1.6;
      const belt = this.room.belts && !rolls && !leaps ? this.beltAt(e.x, e.y + 10) * (isBoss ? CURVE.boss : 1) : 0;
      const nx = e.x + dx * e.speed * go + sx * spread + e.kx + belt, ny = e.y + dy * e.speed * go + sy * spread + e.ky + (rolls ? 0 : this.slide * (isBoss ? CURVE.boss : 1));
      e.x = clamp(nx, e.radius, W - e.radius);
      e.y = clamp(ny, e.radius, H - e.radius);
      let hit = e.x !== nx || e.y !== ny;
      if (!isBoss && !rolls && !leaps && this.unblock(e, e.radius * 0.8)) {
        hit = true;
        // Seitlich vorbei, sonst bleiben Gegner genau hinter dem Hindernis hängen
        if (this.endless || this.scenarioId !== "haus") {
          if (go > 0 && e.mode !== 2) this.around(e, dx, dy, e.speed * go);
        } else if (e.mode !== 2) {
          const side = (e.x - e.px) * dy - (e.y - e.py) * dx > 0 ? 1 : -1;
          e.x = clamp(e.x + dy * e.speed * 0.8 * side, e.radius, W - e.radius);
          e.y = clamp(e.y - dx * e.speed * 0.8 * side, e.radius, H - e.radius);
        }
      }
      // Wer später dran ist, weicht schon der neuen Stelle aus
      xs[i] = e.x;
      ys[i] = e.y;
      rs[i] = e.radius;
      if (hit && e.kind === "vacuum" && e.mode === 2) this.stun(e);
      e.kx *= 0.82;
      e.ky *= 0.82;

      // Das Zelt selbst tut niemandem etwas
      if (e.hp > 0 && e.kind !== "camper" && !isHidden(e) && d < e.radius * 0.85 + PLAYER_RADIUS * 0.8) {
        if (this.rushing && !isBoss) {
          this.rush -= RUSH.cost;
          this.hurtCd = Math.max(this.hurtCd, 14);
          e.rammed = this.frame;
          rammed.push(e);
        } else if (e.kind === "phone" && (e.loot > 0 || this.coins > 0)) this.steal(e);
        else if (this.frame - e.rammed > 30 && this.hurt(e.damage, e.kind === "wormpart" ? "worm" : e.kind, e) && leaps) this.wrapped = BLANKET.wrap;
      }
      if (this.phase !== "wave") return;
    }
    for (const e of opened) {
      swapRemove(enemies, enemies.indexOf(e));
      this.jack(e);
    }
    if (escaped) {
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.hp > 0) continue;
        this.events.push({ type: "escape", x: e.x, y: e.y });
        swapRemove(enemies, i);
      }
    }
    if (this.thorned.length) {
      this.source = "strickjacke";
      const damage = this.bonusDamage((ITEM_FX.thorns + ITEM_FX.thornsPerWave * this.wave) * (this.own.strickjacke ?? 0));
      for (const e of this.thorned) this.damageEnemy(e, damage, false, 0, 0, 0);
      this.thorned.length = 0;
    }
    if (!rammed.length) return;
    this.source = "ram";
    const damage = this.bonusDamage(RUSH.damage + RUSH.damagePerWave * this.wave);
    for (const e of rammed) {
      this.events.push({ type: "ram", x: e.x, y: e.y });
      const dx = e.x - this.x, dy = e.y - this.y, d = dist(dx, dy) || 1;
      this.damageEnemy(e, damage, false, dx / d, dy / d, RUSH.knockback);
    }
  }

  /**
   * Läuft an der Kante eines Hindernisses entlang, auf der kürzeren Seite herum und mit vollem Tempo. Das Haus behält seine
   * einfachere Regel (kleine runde Hindernisse), sonst änderten sich dort alle Läufe.
   */
  private around(e: Enemy, dx: number, dy: number, speed: number): void {
    const b = this.touched!;
    // Von der Kante weg
    let nx = e.x - (b.hx ? clamp(e.x, b.x - b.hx, b.x + b.hx) : b.x), ny = e.y - (b.hy ? clamp(e.y, b.y - b.hy, b.y + b.hy) : b.y);
    const n = dist(nx, ny) || 1;
    nx /= n;
    ny /= n;
    // Ziel liegt nicht hinter dem Hindernis: nichts zu tun
    if (dx * nx + dy * ny >= 0) return;
    // Liegt die Mitte rechts vom Weg, dann links herum
    let gx = -dy, gy = dx;
    if ((b.x - e.x) * gx + (b.y - e.y) * gy > 0) { gx = -gx; gy = -gy; }
    let tx = -ny, ty = nx;
    if (tx * gx + ty * gy < 0) { tx = -tx; ty = -ty; }
    const add = speed * (1 - (dx * tx + dy * ty));
    e.x = clamp(e.x + tx * add, e.radius, W - e.radius);
    e.y = clamp(e.y + ty * add, e.radius, H - e.radius);
  }

  /** Kabel zwischen Steckern: Wer hineinläuft, bekommt einen Schlag, danach ist es kurz aus */
  private updateCables(): void {
    this.cables.length = 0;
    for (const a of this.enemies) {
      if (!a.pair) continue;
      const b = this.enemies.find((o) => o.pair === a.pair && o !== a);
      if (!b) {
        a.pair = 0;
        this.events.push({ type: "unplug", x: a.x, y: a.y });
        continue;
      }
      if (a.id > b.id) continue;
      if (a.wait > 0) a.wait--;
      const live = a.wait <= 0 && Math.min(a.t, b.t) > PLUG.live && !a.frozen && !b.frozen;
      this.cables.push({ id: a.pair, a, b, live });
    }
    for (const { a, b, live } of this.cables) {
      if (!live) continue;
      const lx = b.x - a.x, ly = b.y - a.y, l = lx * lx + ly * ly || 1, k = clamp(((this.x - a.x) * lx + (this.y - a.y) * ly) / l, 0, 1);
      if (dist(a.x + lx * k - this.x, a.y + ly * k - this.y) > PLAYER_RADIUS * 0.6) continue;
      const before = this.hurtCd;
      this.hurt(a.damage + 1, "plug");
      if (before <= 0) a.wait = PLUG.off;
      if (this.phase !== "wave") return;
    }
  }

  /** Hundegebell im offenen Mikro: Die Lücke im Ring liegt schräg vor der Figur */
  private bark(e: Enemy): void {
    let toward = 0, best = -Infinity;
    for (let k = 0; k < DIRS; k++) {
      const dot = DIR_X[k] * (this.x - e.x) + DIR_Y[k] * (this.y - e.y);
      if (dot > best) { best = dot; toward = k; }
    }
    const off = HEADSET.near + this.rng.int(HEADSET.far - HEADSET.near + 1);
    this.rings.push({ id: this.nextId++, x: e.x, y: e.y, r: e.radius, gap: (toward + (this.rng.next() < 0.5 ? off : DIRS - off)) % DIRS, damage: e.damage + 1, hit: false });
    this.events.push({ type: "bark", x: e.x, y: e.y });
  }

  private updateRings(): void {
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const o = this.rings[i];
      o.r += HEADSET.speed;
      if (o.r > HEADSET.reach) { swapRemove(this.rings, i); continue; }
      const dx = this.x - o.x, dy = this.y - o.y, d = dist(dx, dy);
      if (o.hit || Math.abs(d - o.r) > HEADSET.width + PLAYER_RADIUS * 0.4) continue;
      if (dx * DIR_X[o.gap] + dy * DIR_Y[o.gap] > d * HEADSET.open) continue;
      // Jeder Ring trifft höchstens einmal
      if (this.hurtCd > 0) continue;
      o.hit = true;
      this.hurt(o.damage, "headset");
      if (this.phase !== "wave") return;
    }
  }

  /** Camper: 0 im Zelt, 1 schaut heraus und zielt, 2 hat geschossen und bleibt noch kurz */
  private camp(e: Enemy, dx: number, dy: number, d: number): void {
    if (e.mode === 0) {
      if (e.t < CAMPER.hide || d > CAMPER.range) return;
      e.mode = 1;
      e.windup = CAMPER.aim;
      this.events.push({ type: "tent", x: e.x, y: e.y });
    } else if (e.mode === 1) {
      // Kurz vor dem Schuss steht die Richtung fest, dann lohnt sich das Ausweichen
      if (e.windup > 14) { e.ax = dx; e.ay = dy; }
      if (--e.windup > 0) return;
      this.shoot(e, e.ax, e.ay, e.damage);
      const s = this.shots[this.shots.length - 1];
      s.vx = e.ax * CAMPER.shot;
      s.vy = e.ay * CAMPER.shot;
      e.mode = 2;
      e.wait = CAMPER.stay;
    } else if (--e.wait <= 0) {
      e.mode = 0;
      e.t = 0;
      this.events.push({ type: "tent", x: e.x, y: e.y });
    }
  }

  /** Update bei 100 %: Gegner in der Nähe bleiben stärker, das Update selbst ist fertig und verschwindet */
  private install(e: Enemy): void {
    this.events.push({ type: "patch", x: e.x, y: e.y, radius: UPDATE.range });
    for (const o of this.enemies) {
      if (o === e || o.patched || ENEMIES[o.kind].boss || dist(o.x - e.x, o.y - e.y) > UPDATE.range + o.radius) continue;
      const more = Math.ceil(o.maxHp * UPDATE.hp);
      o.patched = true;
      o.maxHp += more;
      o.hp += more;
      o.damage = Math.round(o.damage * UPDATE.damage);
      o.radius = Math.round(o.radius * UPDATE.radius);
    }
  }

  /** Holzwurm: 0 kriecht, 1 bohrt sich ein, 2 verfolgt die Figur unter dem Boden, 3 der Boden bebt, dann bricht er hervor. Gibt das Tempo zurück */
  private worm(e: Enemy, dx: number, dy: number, d: number): number {
    const trail = e.trail!;
    if (e.mode !== 1) trail.push({ x: e.x, y: e.y, under: e.mode > 1 });
    if (trail.length > 600) trail.splice(0, 300);
    if (!e.host && !e.twin && e.hp < e.maxHp * WORM.splitBelow) this.split(e);
    if (e.mode === 0) {
      const ax = e.ax + dx * WORM.turn, ay = e.ay + dy * WORM.turn, l = dist(ax, ay) || 1;
      e.ax = ax / l;
      e.ay = ay / l;
      if (e.t < WORM.crawl) return 1;
      e.mode = 1;
      e.windup = WORM.dig;
    } else if (e.mode === 1) {
      if (--e.windup > 0) return 0;
      e.mode = 2;
      e.wait = WORM.hunt;
      this.events.push({ type: "dig", x: e.x, y: e.y });
    } else if (e.mode === 2) {
      if (--e.wait > 0 && (d > 40 || e.wait > WORM.hunt - 50)) return d > 12 ? WORM.chase / e.speed : 0;
      e.mode = 3;
      e.windup = WORM.rise;
    } else if (--e.windup <= 0) {
      e.mode = 0;
      e.t = 0;
      e.ax = dx;
      e.ay = dy;
      this.events.push({ type: "burst", x: e.x, y: e.y, radius: WORM.radius });
      if (e.host || e.twin) {
        const off = this.rng.int(DIRS);
        for (let i = 0; i < WORM.splinters; i++) {
          const k = (off + Math.floor((i * DIRS) / WORM.splinters)) % DIRS;
          this.shoot(e, DIR_X[k], DIR_Y[k], e.damage - 1);
        }
      }
      if (d < WORM.radius + PLAYER_RADIUS * 0.4) this.hurt(e.damage + 1, "worm");
    }
    return 0;
  }

  /** Der Holzwurm zerfällt: Das mittlere Stück wird ein zweiter Kopf. Beide teilen sich ein Leben. */
  private split(e: Enemy): void {
    e.twin = true;
    const at = Math.ceil(WORM.parts / 2), parts = this.enemies.filter((o) => o.lead === e), head = parts.find((o) => o.place === at)!, trail = e.trail!;
    head.kind = "worm";
    head.lead = undefined;
    head.trail = trail.slice(0, Math.max(1, trail.length - at * WORM.gap));
    head.radius = e.radius = Math.round(e.radius * 0.88);
    head.speed = e.speed;
    head.damage = e.damage;
    head.ax = -e.ax;
    head.ay = -e.ay;
    // Sie tauchen abwechselnd ab. Steckt das Stück gerade im Boden, gräbt es von dort weiter
    head.t = Math.floor(WORM.crawl / 2);
    head.wait = WORM.hunt;
    for (const p of parts) if (p !== head && p.place! > at) { p.lead = head; p.place! -= at; }
    this.events.push({ type: "split", x: head.x, y: head.y });
  }

  /** Der alte Server: Datenpakete und Echos, dann Rücksprünge, zuletzt fällt der Boden aus. Gibt das Lauftempo zurück. */
  private server(e: Enemy, dx: number, dy: number, d: number): number {
    const share = e.hp / e.maxHp;
    this.path.push({ x: this.x, y: this.y });
    if (this.path.length > 800) this.path.splice(0, 400);
    if (e.mode === 0 && share < SERVER.lagBelow) {
      e.mode = 1;
      this.lagIn = 90;
      this.events.push({ type: "phase", x: e.x, y: e.y, phase: 2 });
      if (this.def.helper) this.marks.push({ id: this.nextId++, x: this.x < W / 2 ? W - 330 : 330, y: 610, t: 100, kind: this.helperKind });
    } else if (e.mode === 1 && share < SERVER.dropBelow) {
      e.mode = 2;
      this.lag = null;
      this.outsIn = 60;
      this.events.push({ type: "phase", x: e.x, y: e.y, phase: 3 });
    }
    if (e.mode === 1 && !this.lag && --this.lagIn <= 0) {
      const at = this.path[Math.max(0, this.path.length - SERVER.lagBack)];
      // Nie direkt vor seine Füße
      if (dist(at.x - e.x, at.y - e.y) < e.radius + 110) this.lagIn = 40;
      else {
        this.lagIn = SERVER.lagEvery;
        this.lag = { x: at.x, y: at.y, warn: SERVER.lagWarn };
        this.events.push({ type: "lag", x: at.x, y: at.y });
      }
    }
    // Nicht auch noch im Dunkeln (LAN-Keller)
    if (e.mode === 2 && !this.outs && !this.outage && --this.outsIn <= 0) {
      this.outsIn = SERVER.dropEvery;
      const odd = this.outsTurn++ % 2;
      this.outs = { tiles: Array.from({ length: SERVER.cols * SERVER.rows }, (_, i) => (i % SERVER.cols + Math.floor(i / SERVER.cols)) % 2 === odd && this.rng.next() >= SERVER.spare), warn: SERVER.dropWarn, hold: SERVER.dropHold };
      this.events.push({ type: "glitching" });
    }
    if (e.windup > 0) {
      if (--e.windup === 0) this.packets(e, dx, dy);
      return 0;
    }
    if (e.t >= SERVER.every) {
      e.t = 0;
      e.ax = e.ax > 0 ? -1 : 1;
      if (e.ax < 0) {
        for (const delay of SERVER.delays.slice(0, e.mode === 0 ? 1 : 2)) {
          const o = { id: this.nextId++, delay, t: 0 }, at = this.echoAt(o);
          this.echoes.push(o);
          this.events.push({ type: "echo", x: at.x, y: at.y });
        }
      } else e.windup = SERVER.aim;
    }
    return d > SERVER.near ? 1 : 0;
  }

  /** Datenpakete: drei kleine Fächer nebeneinander, dazwischen ist Platz */
  private packets(e: Enemy, dx: number, dy: number): void {
    for (const i of e.mode === 2 ? [-9, -8, -1, 1, 8, 9] : [-7, -6, 0, 6, 7]) {
      const k = (i + DIRS) % DIRS;
      this.shoot(e, dx * DIR_X[k] - dy * DIR_Y[k], dx * DIR_Y[k] + dy * DIR_X[k], e.damage - 2);
    }
  }

  /** Wo das Echo gerade steht, `back` Ticks vorher */
  echoAt(o: Echo, back = 0): { x: number; y: number } {
    return this.path[Math.max(0, this.path.length - 1 - o.delay - back)];
  }

  /** Feld des Bodens unter einer Stelle */
  outsTile(x: number, y: number): number {
    return clamp(Math.floor((x / W) * SERVER.cols), 0, SERVER.cols - 1) + SERVER.cols * clamp(Math.floor((y / H) * SERVER.rows), 0, SERVER.rows - 1);
  }

  private updateServer(): void {
    const damage = this.enemies.find((e) => e.kind === "server")?.damage ?? 1;
    for (let i = this.echoes.length - 1; i >= 0; i--) {
      const o = this.echoes[i];
      if (++o.t > SERVER.echoLife) { this.echoes.splice(i, 1); continue; }
      const at = this.echoAt(o);
      if (o.t > SERVER.echoWarn && dist(at.x - this.x, at.y - this.y) < SERVER.echoRadius) this.hurt(damage, "server");
      if (this.phase !== "wave") return;
    }
    if (this.lag && --this.lag.warn <= 0) {
      const { x, y } = this.lag;
      this.events.push({ type: "snapback", x: this.x, y: this.y, tx: x, ty: y });
      this.x = this.px = x;
      this.y = this.py = y;
      this.vx = this.vy = 0;
      this.lag = null;
      // Kurz geschützt: Dort kann inzwischen jemand stehen
      this.hurtCd = Math.max(this.hurtCd, 45);
    }
    const o = this.outs;
    if (!o) return;
    if (o.warn > 0) {
      if (--o.warn === 0) this.events.push({ type: "offline" });
    } else if (--o.hold <= 0) this.outs = null;
    else if (o.tiles[this.outsTile(this.x, this.y + 20)]) this.hurt(damage, "server");
  }

  private stun(e: Enemy): void {
    e.mode = 3;
    e.wait = VACUUM.stunned;
    this.events.push({ type: "bump", x: e.x, y: e.y });
  }

  private steal(e: Enemy): void {
    if (e.loot > 0) return;
    e.loot = Math.min(this.coins, PHONE.steal + this.wave);
    e.wait = PHONE.escape;
    this.coins -= e.loot;
    this.events.push({ type: "steal", x: e.x, y: e.y, value: e.loot });
  }

  /** Wirft Essen im Bogen auf eine Stelle */
  private toss(x: number, y: number, tx: number, ty: number, total: number, radius: number, damage: number, food: number, by: EnemyKind): void {
    this.bombs.push({ id: this.nextId++, x0: x, y0: y, x1: clamp(tx, 20, ARENA_W - 20), y1: clamp(ty, 20, ARENA_H - 20), t: 0, total, radius, damage, food, by });
  }

  /** Ein Toast auf die Figur, einer dorthin, wo sie hinläuft */
  private toast(e: Enemy): void {
    const lead = TOASTER.flight * 0.85;
    const still = this.x === this.px && this.y === this.py;
    this.events.push({ type: "toss", x: e.x, y: e.y });
    this.toss(e.x - 10, e.y - 20, this.x, this.y, TOASTER.flight, TOASTER.radius, e.damage, 0, e.kind);
    this.toss(e.x + 10, e.y - 20, still ? this.x + this.rng.range(-110, 110) : this.x + (this.x - this.px) * lead,
      still ? this.y + this.rng.range(-110, 110) : this.y + (this.y - this.py) * lead, TOASTER.flight + 10, TOASTER.radius, e.damage, 0, e.kind);
  }

  /** Küchenwunder 3000: läuft, saugt alles an, schleudert dann Zutaten. Gibt das Lauftempo zurück. */
  private mixer(e: Enemy): number {
    const angry = e.hp < e.maxHp / 2;
    if (e.mode === 0) {
      if (e.t < MIXER.walk) return 1;
      e.mode = 1;
      e.wait = MIXER.suck;
      this.events.push({ type: "suck", x: e.x, y: e.y });
    } else if (e.mode === 1) {
      if (--e.wait > 0) return 0;
      e.mode = 2;
      e.wait = MIXER.throws * MIXER.throwEvery;
      if (angry) {
        const off = this.rng.int(DIRS);
        for (let i = 0; i < 12; i++) {
          const k = (off + Math.floor((i * DIRS) / 12)) % DIRS;
          this.shoot(e, DIR_X[k], DIR_Y[k], e.damage - 1);
        }
      }
    } else {
      if (e.wait % MIXER.throwEvery === 0) {
        this.events.push({ type: "toss", x: e.x, y: e.y });
        for (let i = 0; i < MIXER.perThrow + (angry ? 1 : 0); i++) {
          const reach = i === 0 ? 20 : 210;
          this.toss(e.x, e.y - 60, this.x + this.rng.range(-reach, reach), this.y + this.rng.range(-reach, reach), MIXER.flight + i * 6, MIXER.radius, e.damage, 1 + this.rng.int(3), e.kind);
        }
      }
      if (--e.wait <= 0) { e.mode = 0; e.t = 0; }
    }
    return 0;
  }

  /** Der Vollautomat: läuft, sagt eine Richtung an, bläst Dampf dorthin und verschüttet heißen Kaffee. Gibt das Lauftempo zurück. */
  private barista(e: Enemy, dx: number, dy: number, d: number): number {
    if (e.mode === 0) {
      if (e.t < BARISTA.walk) return d > 140 ? 1 : 0;
      e.mode = 1;
      e.windup = BARISTA.aim;
      e.ax = dx;
      e.ay = dy;
      e.twin = e.hp < e.maxHp / 2;
    } else if (e.mode === 1) {
      if (--e.windup > 0) return 0;
      e.mode = 2;
      e.wait = BARISTA.steam;
      this.events.push({ type: "steam", x: e.x, y: e.y });
    } else if (e.mode === 2) {
      const along = (dx * e.ax + dy * e.ay) * (e.twin ? Math.sign(dx * e.ax + dy * e.ay) : 1);
      if (d < BARISTA.range && along > BARISTA.open) this.hurt(e.damage, e.kind);
      if (--e.wait > 0) return 0;
      for (const side of e.twin ? [1, -1] : [1]) {
        for (const at of [160, 260, 360]) this.spill(e.x + e.ax * at * side + this.rng.range(-35, 35), e.y + e.ay * at * side + this.rng.range(-35, 35), e.damage);
      }
      e.mode = 3;
      e.wait = BARISTA.cups * BARISTA.cupEvery;
    } else {
      if (e.wait % BARISTA.cupEvery === 0) {
        this.events.push({ type: "toss", x: e.x, y: e.y });
        const reach = e.wait === BARISTA.cupEvery * BARISTA.cups ? 20 : 200;
        this.toss(e.x, e.y - 60, this.x + this.rng.range(-reach, reach), this.y + this.rng.range(-reach, reach), BARISTA.flight, BARISTA.radius, e.damage, CUP, e.kind);
      }
      if (--e.wait <= 0) { e.mode = 0; e.t = 0; }
    }
    return 0;
  }

  private spill(x: number, y: number, damage: number): void {
    if (this.spills.length >= BARISTA.maxSpills) this.spills.shift();
    this.spills.push({ id: this.nextId++, x: clamp(x, 40, W - 40), y: clamp(y, 40, H - 40), life: BARISTA.hot + BARISTA.cool, damage: Math.max(1, damage - 2) });
  }

  private updateSpills(): void {
    for (let i = this.spills.length - 1; i >= 0; i--) {
      const s = this.spills[i];
      if (--s.life <= 0) { this.spills.splice(i, 1); continue; }
      if (s.life > BARISTA.cool && dist(s.x - this.x, (s.y - this.y - 20) / SLICK_FLAT) < BARISTA.radius) this.hurt(s.damage, "barista");
      if (this.phase !== "wave") return;
    }
  }

  /** RABATTO: Preisschilder, dann das Glücksrad, zuletzt das Kleingedruckte. Gibt das Lauftempo zurück. */
  private rabatto(e: Enemy, dx: number, dy: number, d: number): number {
    const share = e.hp / e.maxHp;
    if (e.kind === "rabatto" && e.mode === 0 && share < RABATTO.wheelBelow) {
      e.mode = 1;
      this.events.push({ type: "phase", x: e.x, y: e.y, phase: 2 });
      if (this.def.helper) this.marks.push({ id: this.nextId++, x: this.x < W / 2 ? W - 330 : 330, y: 610, t: 100, kind: this.helperKind });
    }
    if (e.kind === "rabatto" && share < RABATTO.selloutBelow) {
      const def = ENEMIES.sellout;
      e.kind = "sellout";
      this.met.add("sellout");
      e.radius = def.radius;
      e.speed *= def.speed / ENEMIES.rabatto.speed;
      e.damage += def.damage - ENEMIES.rabatto.damage;
      e.t = e.windup = e.mode = 0;
      // Die erste Zeile kommt bald
      e.wait = 60;
      this.wheel = null;
      this.events.push({ type: "phase", x: e.x, y: e.y, phase: 3 });
    }
    const w = this.wheel;
    if (w && ++w.t >= RABATTO.spin) {
      this.wheel = null;
      this.prize(e, w.prize);
    }
    if (e.kind === "sellout" && --e.wait <= 0) {
      e.wait = RABATTO.printEvery;
      // Die Lücke bleibt so nah, dass sie auch auf dem Handy im Bild ist
      const dir = this.rng.next() < 0.5 ? 1 : -1, near = Math.floor(this.x / (W / RABATTO.slots)) - 1 + this.rng.int(5) - 2;
      this.prints.push({ id: this.nextId++, y: dir > 0 ? -20 : H + 20, dir, gap: clamp(near, 0, RABATTO.slots - RABATTO.gap), damage: Math.round(e.damage * RABATTO.printHurt) });
      this.events.push({ type: "print" });
    }
    if (e.windup > 0) {
      if (--e.windup === 0) this.priceTags(e, dx, dy);
      return 0;
    }
    if (e.t >= RABATTO.every) {
      e.t = 0;
      // `loot` bleibt Beute; der Wechsel zählt über ax
      e.ax = e.ax > 0 ? -1 : 1;
      if (e.mode === 1 && e.ax < 0) {
        const roll = this.rng.int(this.lastPrize < 0 ? 4 : 3), prize = this.lastPrize >= 0 && roll >= this.lastPrize ? roll + 1 : roll;
        this.lastPrize = prize;
        this.wheel = { t: 0, prize };
        this.events.push({ type: "spin" });
      } else e.windup = RABATTO.aim;
    }
    return d > 260 ? 1 : 0;
  }

  /** „Nur heute!“: abwechselnd ein Fächer auf die Figur und eine Runde in alle Richtungen */
  private priceTags(e: Enemy, dx: number, dy: number): void {
    if (e.kind === "sellout" && e.ax < 0) {
      const off = this.rng.int(DIRS);
      for (let i = 0; i < 12; i++) {
        const k = (off + Math.floor((i * DIRS) / 12)) % DIRS;
        this.shoot(e, DIR_X[k], DIR_Y[k], e.damage - 2);
      }
      return;
    }
    for (let i = -2; i <= 2; i++) {
      const k = (i * 4 + DIRS) % DIRS;
      this.shoot(e, dx * DIR_X[k] - dy * DIR_Y[k], dx * DIR_Y[k] + dy * DIR_X[k], e.damage - 1);
    }
  }

  private prize(e: Enemy, prize: number): void {
    this.events.push({ type: "prize", x: e.x, y: e.y, prize });
    if (prize === 0) return this.suitcaseRow();
    const turn = this.rng.int(DIRS), n = prize === 3 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const k = (turn + Math.floor((i * DIRS) / n)) % DIRS, far = prize === 1 ? 270 : prize === 2 ? 230 : 130;
      const x = clamp(this.x + DIR_X[k] * far, 60, W - 60), y = clamp(this.y + DIR_Y[k] * far, 60, H - 60);
      // Trostpreis: Suppe für alle
      if (prize === 3) this.drops.push({ id: this.nextId++, x, y, px: x, py: y, value: 0, pulled: false, v: 0, soup: true });
      else if (this.enemies.length + this.marks.length < MAX_ENEMIES) this.mark(prize === 1 ? "blanket" : "gift", x, y);
    }
  }

  private updatePrints(): void {
    for (let i = this.prints.length - 1; i >= 0; i--) {
      const p = this.prints[i], word = W / RABATTO.slots;
      p.y += p.dir * RABATTO.printSpeed;
      if (p.y < -30 || p.y > H + 30) { this.prints.splice(i, 1); continue; }
      if (Math.abs(p.y - this.y - 10) > RABATTO.printHeight + PLAYER_RADIUS * 0.5) continue;
      const r = PLAYER_RADIUS * 0.4;
      if (this.x - r > p.gap * word && this.x + r < (p.gap + RABATTO.gap) * word) continue;
      this.hurt(p.damage, "sellout");
      if (this.phase !== "wave") return;
    }
  }

  /** ALLY: sperrt den Raum mit Lichtschranken ab, ruft ab Phase 2 abwechselnd Geräte */
  private allyAttack(e: Enemy, dx: number, dy: number): void {
    const turn = Math.floor(this.frame / (ALLY.every + 1)) % 2;
    if (e.mode === 1 && turn === 0) {
      this.events.push({ type: "call", x: e.x, y: e.y });
      for (const kind of ["vacuum", "toaster", "vacuum"] as const) {
        const k = this.rng.int(DIRS);
        this.mark(kind, this.x + DIR_X[k] * 330, this.y + DIR_Y[k] * 330);
      }
    } else {
      const w = ALLY.fenceWidth, side = () => (this.rng.next() < 0.5 ? -1 : 1) * this.rng.range(70, 190);
      const fx = clamp(this.x + side(), 60, ARENA_W - 60), fy = clamp(this.y + side(), 60, ARENA_H - 60);
      const both = { warn: ALLY.fenceWarn, life: ALLY.fenceLife, damage: e.damage };
      this.fences.push({ id: this.nextId++, x: fx - w / 2, y: 0, w, h: ARENA_H, ...both }, { id: this.nextId++, x: 0, y: fy - w / 2, w: ARENA_W, h: w, ...both });
      this.events.push({ type: "fence" });
    }
    for (const i of e.mode === 1 ? [-5, 0, 5] : [-3, 3]) {
      const k = (i + DIRS) % DIRS;
      this.shoot(e, dx * DIR_X[k] - dy * DIR_Y[k], dx * DIR_Y[k] + dy * DIR_X[k], e.damage - 1);
    }
  }

  /** ALLY stürzt ab: gleiche Lebensleiste, neuer Gegner */
  private crash(e: Enemy): void {
    const def = ENEMIES.boss;
    e.kind = "boss";
    this.met.add("boss");
    e.radius = def.radius;
    e.speed = def.speed;
    e.damage += def.damage - ENEMIES.helfi.damage;
    e.t = e.windup = 0;
    this.fences.length = 0;
    this.events.push({ type: "phase", x: e.x, y: e.y, phase: 3 });
  }

  private updateBombs(): void {
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      if (++b.t < b.total) continue;
      swapRemove(this.bombs, i);
      this.events.push({ type: "splat", x: b.x1, y: b.y1, radius: b.radius, food: b.food });
      if (b.food === CUP) this.spill(b.x1, b.y1, b.damage);
      if (dist(this.x - b.x1, this.y - b.y1) < b.radius + PLAYER_RADIUS * 0.4) this.hurt(b.damage, b.by);
      if (this.phase !== "wave") return;
    }
  }

  private updateFences(): void {
    for (let i = this.fences.length - 1; i >= 0; i--) {
      const f = this.fences[i];
      if (f.warn > 0) { f.warn--; continue; }
      if (--f.life <= 0) { swapRemove(this.fences, i); continue; }
      const r = PLAYER_RADIUS * 0.5;
      if (this.x > f.x - r && this.x < f.x + f.w + r && this.y > f.y - r && this.y < f.y + f.h + r) this.hurt(f.damage, "helfi");
      if (this.phase !== "wave") return;
    }
  }

  private shoot({ x, y, kind }: Enemy, dx: number, dy: number, damage: number): void {
    this.shots.push({ by: kind, id: this.nextId++, x, y, px: x, py: y, vx: dx * SHOT_SPEED, vy: dy * SHOT_SPEED, life: 210, damage: Math.max(1, damage) });
    this.events.push({ type: "enemyShot", x, y });
  }

  /** Sucht dem Glitch eine Stelle rund um die Figur. Im Eck probiert er ein paar Mal, bis genug Abstand bleibt. */
  private flicker(e: Enemy): void {
    const at = { x: e.x, y: e.y };
    for (let tries = 0; tries < 6; tries++) {
      const k = this.rng.int(DIRS), far = this.rng.range(GLITCH.min, GLITCH.max);
      at.x = clamp(this.x + DIR_X[k] * far, 50, W - 50);
      at.y = clamp(this.y + DIR_Y[k] * far, 50, H - 50);
      this.unblock(at, e.radius);
      if (dist(at.x - this.x, at.y - this.y) > GLITCH.min * 0.8) break;
    }
    e.mode = 1;
    e.wait = GLITCH.flicker;
    e.ax = clamp(at.x, 50, W - 50);
    e.ay = clamp(at.y, 50, H - 50);
  }

  private jack(e: Enemy): void {
    this.jacks.push({ id: this.nextId++, x: e.x, y: e.y, t: GIFT.fuse, damage: e.damage, treat: this.rng.next() < GIFT.treat });
    this.events.push({ type: "jack", x: e.x, y: e.y });
  }

  private updateJacks(): void {
    for (let i = this.jacks.length - 1; i >= 0; i--) {
      const j = this.jacks[i];
      if (--j.t > 0) continue;
      swapRemove(this.jacks, i);
      if (j.treat) {
        this.events.push({ type: "treat", x: j.x, y: j.y });
        const total = GIFT.coins + this.wave, turn = this.rng.int(DIRS);
        for (let k = 0; k < GIFT.piles; k++) {
          const a = (turn + Math.floor((k * DIRS) / GIFT.piles)) % DIRS, far = this.rng.range(30, 85);
          const x = clamp(j.x + DIR_X[a] * far, 30, W - 30), y = clamp(j.y + DIR_Y[a] * far, 30, H - 30);
          this.drop(x, y, Math.floor(total / GIFT.piles) + (k < total % GIFT.piles ? 1 : 0));
        }
        continue;
      }
      this.events.push({ type: "bang", x: j.x, y: j.y });
      this.source = "geschenk";
      // Kopie: getroffene Gegner können dabei aus der Liste fallen
      for (const e of [...this.enemies]) {
        const dx = e.x - j.x, dy = e.y - j.y, d = dist(dx, dy);
        if (d >= GIFT.radius + e.radius * 0.6) continue;
        const before = this.jacks.length, gift = e.kind === "gift";
        this.damageEnemy(e, gift ? e.hp : GIFT.damage + GIFT.damagePerWave * this.wave, false, d > 1 ? dx / d : 0, d > 1 ? dy / d : 0, 9);
        // Kettenreaktion: Das nächste Geschenk zögert nur kurz
        if (gift && this.jacks.length > before) this.jacks[before].t = GIFT.chain;
      }
      for (const o of this.jacks) if (o.t > GIFT.chain && dist(o.x - j.x, o.y - j.y) < GIFT.radius) o.t = GIFT.chain;
      if (dist(this.x - j.x, this.y - j.y) < GIFT.radius + PLAYER_RADIUS * 0.4) this.hurt(j.damage, "gift");
      if (this.phase !== "wave") return;
    }
  }

  private bossAttack(e: Enemy, dx: number, dy: number): void {
    // Abwechselnd Rundum-Salve und gezielter Fächer, zum Schluss dichter. Alle Schüsse frieren unterwegs gemeinsam ein.
    const from = this.shots.length;
    const angry = e.hp < e.maxHp * ALLY.angryBelow;
    if (Math.floor(this.frame / 177) % 2 === 0) {
      const n = angry ? 16 : 11;
      const off = this.rng.int(DIRS);
      for (let i = 0; i < n; i++) {
        const k = (off + Math.floor((i * DIRS) / n)) % DIRS;
        this.shoot(e, DIR_X[k], DIR_Y[k], e.damage - 2);
      }
    } else {
      for (let i = angry ? -3 : -2; i <= (angry ? 3 : 2); i++) {
        // kleine Drehung über die Tabelle: 3 Schritte ≈ 17°
        const k = (i * 3 + DIRS) % DIRS;
        this.shoot(e, dx * DIR_X[k] - dy * DIR_Y[k], dx * DIR_Y[k] + dy * DIR_X[k], e.damage - 2);
      }
    }
    for (let i = from; i < this.shots.length; i++) this.shots[i].fly = CRASH.fly;
  }

  /** `touched`: Gegner, der die Figur berührt hat. true = Treffer hat Leben gekostet */
  private hurt(raw: number, by: EnemyKind, touched?: Enemy): boolean {
    if (this.hurtCd > 0) return false;
    if (touched && this.own.strickjacke) this.thorned.push(touched);
    if (this.own.rollator) this.shove();
    if (this.own.struempfe) this.sprint = ITEM_FX.sprint * this.own.struempfe;
    if (this.shield > 0) {
      this.shield--;
      this.hurtCd = HURT_COOLDOWN;
      this.events.push({ type: "block", x: this.x, y: this.y });
      return false;
    }
    this.hitBy = by;
    const damage = Math.max(1, Math.round(softened(raw, this.stats.armor) * (this.moveDir > 0 && this.fullSet("spazieren") ? SET_FX.moving : 1)));
    this.hp -= damage;
    this.hurtThisWave = true;
    this.hurtCd = HURT_COOLDOWN;
    this.rush = 0;
    this.events.push({ type: "hurt", damage });
    if (this.hp <= 0) this.lose();
    else if (this.soups > 0 && this.hp < this.stats.maxHp * ITEM_FX.soupBelow) {
      this.soups--;
      const heal = Math.ceil(this.stats.maxHp * ITEM_FX.soupHeal);
      this.hp = Math.min(this.stats.maxHp, this.hp + heal);
      this.events.push({ type: "soup", x: this.x, y: this.y, heal });
    }
    return true;
  }

  /** Rollator: schiebt alle in der Nähe weg */
  private shove(): void {
    this.events.push({ type: "shove", x: this.x, y: this.y });
    this.pushAway(ITEM_FX.shove, ITEM_FX.shoveForce);
  }
  private pushAway(radius: number, force: number): void {
    for (const e of this.enemies) {
      const dx = e.x - this.x, dy = e.y - this.y, d = dist(dx, dy) || 1;
      if (d > radius + e.radius) continue;
      const push = force * ENEMIES[e.kind].push;
      e.kx += (dx / d) * push;
      e.ky += (dy / d) * push;
    }
  }

  // ── Waffen ──

  private updateWeapons(): void {
    const n = this.weapons.length, critFactor = this.fullSet("lesen") ? SET_FX.crit : 2;
    for (let slot = 0; slot < n; slot++) {
      const w = this.weapons[slot];
      const def = WEAPONS[w.id];
      w.since++;
      if (w.cd > 0) w.cd--;
      // Zielsuche ist der teure Teil: nur alle paar Ticks bzw. wenn die Waffe bereit ist
      if (w.cd > 0 && (this.frame + slot) % 6 !== 0) continue;
      const off = slotOffset(slot, n);
      const ox = this.x + off.x, oy = this.y + off.y;
      const range = Math.max(80, def.range + this.stats.range * (w.id === "needles" || w.id === "pan" || w.id === "spray" ? 0.5 : 1));
      const target = this.nearest(ox, oy, range);
      if (!target) continue;
      const dx = target.x - ox, dy = target.y - oy;
      const d = dist(dx, dy) || 1;
      w.dx = dx / d;
      w.dy = dy / d;
      if (w.cd > 0) continue;

      const t = w.tier - 1;
      this.source = w.id;
      const haste = this.stats.attackSpeed + (this.wired ? ITEM_FX.coffeeSpeed * this.own.kaffee : 0);
      w.cd = Math.max(6, Math.round(def.cooldown[t] / Math.max(0.3, 1 + haste / 100)));
      w.since = 0;
      const crit = this.rng.next() * 100 < this.stats.crit;
      const luck = this.hero === "gerda" ? this.rng.range(GAMBLE.low, GAMBLE.high) : 1;
      const damage = Math.max(1, Math.round(def.damage[t] * luck * Math.max(0.1, 1 + this.stats.damage / 100) * (crit ? critFactor : 1)));

      if (w.id === "needles") {
        this.events.push({ type: "stab", slot, dx: w.dx, dy: w.dy, length: range });
        this.hitLine(ox, oy, w.dx, w.dy, range, 26, 99, damage, crit, def.knockback);
      } else if (w.id === "cane") {
        const length = this.hitLine(ox, oy, w.dx, w.dy, range, 9, def.pierce![t], damage, crit, def.knockback);
        this.events.push({ type: "beam", slot, dx: w.dx, dy: w.dy, length });
      } else if (w.id === "pan") {
        this.events.push({ type: "sweep", slot, dx: w.dx, dy: w.dy, length: range });
        this.hitCone(ox, oy, w.dx, w.dy, range, 0.1, damage, crit, def.knockback);
        for (let i = this.shots.length - 1; i >= 0; i--) {
          const s = this.shots[i];
          const sx = s.x - ox, sy = s.y - oy;
          if (dist(sx, sy) > range + 20 || sx * w.dx + sy * w.dy < 0) continue;
          this.events.push({ type: "parry", x: s.x, y: s.y });
          swapRemove(this.shots, i);
        }
      } else if (w.id === "spray") {
        this.events.push({ type: "spray", slot, dx: w.dx, dy: w.dy, length: range });
        this.hitCone(ox, oy, w.dx, w.dy, range, 0.9, damage, crit, def.knockback);
      } else if (w.id === "teeth") {
        this.fangs.push({
          id: this.nextId++, x: ox, y: oy, px: ox, py: oy, vx: w.dx * FANG_SPEED, vy: w.dy * FANG_SPEED, t: 0, out: Math.round(range / FANG_SPEED),
          tier: w.tier, damage, crit, knockback: def.knockback, hit: [],
        });
        this.events.push({ type: "throw" });
      } else {
        const aim = this.densest(ox, oy, range, def.radius![t]) ?? target;
        const total = Math.round(15 + dist(aim.x - ox, aim.y - oy) / 18);
        // Vorhalten: dorthin werfen, wo die Gruppe beim Einschlag ist
        this.lobs.push({
          id: this.nextId++, x0: ox, y0: oy, x1: aim.x + (aim.x - aim.px) * total * 0.9, y1: aim.y + (aim.y - aim.py) * total * 0.9,
          t: 0, total, damage, crit, radius: def.radius![t], knockback: def.knockback, split: def.split![t],
        });
        this.events.push({ type: "throw" });
      }
    }
  }

  private nearest(x: number, y: number, range: number): Enemy | null {
    let best: Enemy | null = null;
    let bd = Infinity;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - x, dy = e.y - y;
      const reach = range + e.radius;
      const d = dx * dx + dy * dy;
      if (d < bd && d < reach * reach && !isHidden(e)) { bd = d; best = e; }
    }
    return best;
  }

  /** Gegner in Reichweite, um den die meisten anderen stehen */
  private densest(x: number, y: number, range: number, radius: number): Enemy | null {
    let best: Enemy | null = null;
    let most = 0;
    for (const e of this.enemies) {
      if (dist(e.x - x, e.y - y) > range + e.radius || isHidden(e)) continue;
      let n = 0;
      for (const o of this.enemies) {
        const dx = o.x - e.x, dy = o.y - e.y;
        if (dx * dx + dy * dy < radius * radius) n += ENEMIES[o.kind].boss ? 4 : 1;
      }
      if (n > most) { most = n; best = e; }
    }
    return best;
  }

  /** Trifft Gegner auf einer Linie, die nächsten zuerst. Gibt die Länge des Strahls zurück. */
  private hitLine(x: number, y: number, dx: number, dy: number, range: number, width: number, max: number, damage: number, crit: boolean, kb: number): number {
    const found: { e: Enemy; along: number }[] = [];
    for (const e of this.enemies) {
      const ex = e.x - x, ey = e.y - y;
      const along = ex * dx + ey * dy;
      if (along < -e.radius || along > range + e.radius) continue;
      const side = Math.abs(ex * dy - ey * dx);
      if (side < width + e.radius && !isHidden(e)) found.push({ e, along });
    }
    found.sort((a, b) => a.along - b.along || a.e.id - b.e.id);
    const n = Math.min(max, found.length);
    for (let i = 0; i < n; i++) this.damageEnemy(found[i].e, damage, crit, dx, dy, kb);
    return found.length >= max && n > 0 ? Math.max(20, found[n - 1].along) : range;
  }

  /** Trifft alles in einem Kegel; `open` = Kosinus des halben Öffnungswinkels */
  private hitCone(x: number, y: number, dx: number, dy: number, range: number, open: number, damage: number, crit: boolean, kb: number): void {
    for (const e of [...this.enemies]) {
      const ex = e.x - x, ey = e.y - y;
      const d = dist(ex, ey);
      if (d > range + e.radius) continue;
      // Ganz nah zählt immer als getroffen, sonst rutschen große Gegner durch den Kegel
      if (d > e.radius + 12 && ex * dx + ey * dy < d * open) continue;
      this.damageEnemy(e, damage, crit, d > 1 ? ex / d : dx, d > 1 ? ey / d : dy, kb);
    }
  }

  private updateFangs(): void {
    this.source = "teeth";
    for (let i = this.fangs.length - 1; i >= 0; i--) {
      const f = this.fangs[i];
      f.px = f.x;
      f.py = f.y;
      f.t++;
      if (f.t === f.out) f.hit.length = 0;
      if (f.t >= f.out) {
        const dx = this.x - f.x, dy = this.y - f.y;
        const d = dist(dx, dy);
        if (d < 34 || f.t > 300) { swapRemove(this.fangs, i); continue; }
        const v = Math.min(FANG_SPEED * 1.4, (f.t - f.out) * 0.6);
        f.vx = (dx / d) * v;
        f.vy = (dy / d) * v;
      }
      f.x += f.vx;
      f.y += f.vy;
      for (const e of [...this.enemies]) {
        if (f.hit.includes(e.id) || dist(e.x - f.x, e.y - f.y) > e.radius + 24) continue;
        f.hit.push(e.id);
        const l = dist(f.vx, f.vy) || 1;
        this.damageEnemy(e, f.damage, f.crit, f.vx / l, f.vy / l, f.knockback);
      }
    }
  }

  private damageEnemy(e: Enemy, damage: number, crit: boolean, dx: number, dy: number, kb: number): void {
    if (e.hp <= 0 || isHidden(e)) return;
    const at = e;
    if (e.host) {
      // Holzwurm: Treffer am Körper zählen nur zum Teil, das Leben hat der erste Kopf
      if (e.kind === "wormpart") damage = Math.max(1, Math.round(damage * WORM.share));
      e.flash = 0;
      e = e.host;
      if (e.hp <= 0) return;
    }
    this.dealt[this.source] = (this.dealt[this.source] ?? 0) + Math.min(e.hp, damage);
    e.hp -= damage;
    at.flash = 0;
    if (this.own.haftcreme && !ENEMIES[e.kind].boss && this.rng.next() < ITEM_FX.stick * this.own.haftcreme) e.tangle = TANGLE_TICKS;
    const push = kb * ENEMIES[e.kind].push;
    e.kx += dx * push;
    e.ky += dy * push;
    this.events.push({ type: "hit", x: at.x, y: at.y - at.radius, damage, crit });
    if (crit && this.own.eierlikoer) this.pop(at, damage);
    if (e.hp > 0) return;
    this.kills++;
    this.defeated[e.kind] = (this.defeated[e.kind] ?? 0) + 1;
    this.events.push({ type: "kill", x: e.x, y: e.y, kind: e.kind });
    if (this.kills % SET_FX.healEvery === 0 && this.hp < this.stats.maxHp && this.fullSet("praxis")) {
      this.hp = Math.min(this.stats.maxHp, this.hp + SET_FX.heal);
      this.events.push({ type: "soup", x: this.x, y: this.y, heal: SET_FX.heal });
    }
    swapRemove(this.enemies, this.enemies.indexOf(e));
    if (e.kind === "worm") this.enemies = this.enemies.filter((o) => o.host !== e);
    // Beute geht direkt zurück, sonst zählte sie als neu verdient
    if (e.loot > 0) {
      this.coins += e.loot;
      this.events.push({ type: "refund", x: e.x, y: e.y, value: e.loot });
    }
    if (this.hero === "hilde" && !ENEMIES[e.kind].boss && this.frame >= this.soupFrom && this.rng.next() < SOUP.chance && this.drops.filter((d) => d.soup).length < SOUP.lying) {
      this.soupFrom = this.frame + SOUP.pause;
      this.drops.push({ id: this.nextId++, x: e.x + 14, y: e.y, px: e.x + 14, py: e.y, value: 0, pulled: false, v: 0, soup: true });
    }
    if (e.kind === "gift") this.jack(e);
    if (e.kind === "washer") {
      // Die Socken liegen kurz da und rennen dann los
      const turn = this.rng.int(DIRS);
      for (let k = 0; k < WASHER.socks && this.enemies.length + this.marks.length < MAX_ENEMIES; k++) {
        const a = (turn + Math.floor((k * DIRS) / WASHER.socks)) % DIRS;
        this.marks.push({ id: this.nextId++, x: clamp(e.x + DIR_X[a] * 46, 30, W - 30), y: clamp(e.y + DIR_Y[a] * 46, 30, H - 30), t: 22, kind: "sock" });
      }
    }
    this.drop(e.x, e.y, ENEMIES[e.kind].coins * (e.elite ? ELITE.coins : 1));
  }

  private drop(x: number, y: number, value: number): void {
    if (value <= 0) return;
    if (this.drops.length >= MAX_DROPS) this.drops[this.rng.int(this.drops.length)].value += value;
    else this.drops.push({ id: this.nextId++, x, y, px: x, py: y, value, pulled: false, v: 0, soup: false });
  }

  /** Eierlikör: Volltreffer reißen Umstehende mit */
  private pop(at: Enemy, damage: number): void {
    const before = this.source;
    this.source = "eierlikoer";
    this.events.push({ type: "pop", x: at.x, y: at.y, radius: ITEM_FX.boomRadius });
    const share = Math.max(1, Math.round(damage * ITEM_FX.boomShare * this.own.eierlikoer));
    for (const e of [...this.enemies]) {
      const dx = e.x - at.x, dy = e.y - at.y, d = dist(dx, dy);
      if (e !== at && d < ITEM_FX.boomRadius + e.radius * 0.6) this.damageEnemy(e, share, false, d > 1 ? dx / d : 0, d > 1 ? dy / d : 0, 3);
    }
    this.source = before;
  }

  private updateLobs(): void {
    this.source = "yarn";
    for (let i = this.lobs.length - 1; i >= 0; i--) {
      const l = this.lobs[i];
      if (++l.t < l.total) continue;
      swapRemove(this.lobs, i);
      this.events.push({ type: "boom", x: l.x1, y: l.y1, radius: l.radius });
      // Kopie: getroffene Gegner können dabei aus der Liste fallen
      for (const e of [...this.enemies]) {
        const dx = e.x - l.x1, dy = e.y - l.y1;
        const d = dist(dx, dy);
        if (d >= l.radius + e.radius * 0.6) continue;
        if (!ENEMIES[e.kind].boss) e.tangle = TANGLE_TICKS;
        this.damageEnemy(e, l.damage, l.crit, d > 1 ? dx / d : 0, d > 1 ? dy / d : 0, l.knockback);
      }
      const turn = l.split > 0 ? this.rng.int(DIRS) : 0;
      for (let k = 0; k < l.split; k++) {
        const a = (turn + Math.floor((k * DIRS) / l.split)) % DIRS;
        this.lobs.push({
          id: this.nextId++, x0: l.x1, y0: l.y1, x1: l.x1 + DIR_X[a] * l.radius * 1.15, y1: l.y1 + DIR_Y[a] * l.radius * 1.15,
          t: 0, total: 24, damage: Math.max(1, Math.round(l.damage * 0.5)), crit: false, radius: l.radius * 0.62, knockback: l.knockback * 0.6, split: 0,
        });
      }
    }
  }

  private updateShots(): void {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.px = s.x;
      s.py = s.y;
      if (s.hold) s.hold--;
      else {
        s.x += s.vx;
        s.y += s.vy;
        s.life--;
        if (s.fly && --s.fly === 0) s.hold = CRASH.hold;
      }
      if (s.life <= 0 || s.x < 0 || s.y < 0 || s.x > ARENA_W || s.y > ARENA_H || this.room.blocks.some((b) => blockGap(b, s.x, s.y) < 0)) { swapRemove(this.shots, i); continue; }
      if (dist(s.x - this.x, s.y - this.y) < SHOT_RADIUS + PLAYER_RADIUS * 0.75) {
        swapRemove(this.shots, i);
        this.hurt(s.damage, s.by);
        if (this.phase !== "wave") return;
      }
    }
  }

  private updateDrops(): void {
    const radius = 95 * Math.max(0.3, 1 + this.stats.pickup / 100);
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const c = this.drops[i];
      c.px = c.x;
      c.py = c.y;
      if (this.slide !== 0) c.y = clamp(c.y + this.slide, 30, H - 30);
      if (this.room.belts) c.x = clamp(c.x + this.beltAt(c.x, c.y), 30, W - 30);
      const dx = this.x - c.x, dy = this.y - c.y;
      const d = dist(dx, dy);
      // Suppe bleibt stehen, bis Hilde sie braucht
      if (d < radius && (!c.soup || this.hp < this.stats.maxHp)) c.pulled = true;
      if (!c.pulled) continue;
      c.v = Math.min(15, c.v + 0.6);
      if (d <= c.v + 14) {
        swapRemove(this.drops, i);
        if (c.soup) {
          this.hp = Math.min(this.stats.maxHp, this.hp + SOUP.heal);
          this.events.push({ type: "soup", x: c.x, y: c.y, heal: SOUP.heal });
        } else this.events.push({ type: "coin", x: c.x, y: c.y });
        this.gain(c.value);
      } else {
        c.x += (dx / d) * c.v;
        c.y += (dy / d) * c.v;
      }
    }
  }

  private gain(value: number): void {
    this.coins += value;
    this.coinsTotal += value;
    this.xp += value;
    while (this.xp >= xpNeeded(this.level)) {
      this.xp -= xpNeeded(this.level);
      this.level++;
      this.pendingLevels++;
      this.events.push({ type: "level" });
    }
  }

  drainEvents(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }
}

/** Preisfaktor je Waffenstufe */

function cellOf(x: number, y: number): number {
  return Math.floor(y / CELL) * COLS + Math.floor(x / CELL);
}

/** Entfernt ohne Umkopieren (Reihenfolge egal, aber auf jedem Gerät gleich). */
function swapRemove<T>(arr: T[], i: number): void {
  const last = arr.pop()!;
  if (i < arr.length) arr[i] = last;
}

// ── Aufzeichnung ──

const SHIFT = 256;
export const encodeInput = (frame: number, cmd: number): number => frame * SHIFT + cmd;

/** Spielt einen Lauf aus Startwert und Eingaben nach. In Stücken, damit der Browser dabei nicht einfriert. */
export class Replay {
  game: OmageddonEngine;
  private i = 0;
  private done = false;

  constructor(seed: number, startWeapon: WeaponId, private inputs: number[], private frames: number, setup: RunSetup = DEFAULT_SETUP) {
    this.game = new OmageddonEngine(seed, startWeapon, setup);
  }

  /** 0 bis 1 */
  get progress(): number { return this.done ? 1 : Math.min(1, this.game.frame / Math.max(1, this.frames)); }

  /** Rechnet höchstens so viele Ticks weiter. true = fertig */
  step(ticks: number): boolean {
    const { game: g, inputs, frames } = this;
    while (!this.done) {
      while (this.i < inputs.length && Math.floor(inputs[this.i] / SHIFT) === g.frame) g.apply(inputs[this.i++] % SHIFT);
      if (g.phase !== "wave" || g.frame >= frames) { this.done = true; break; }
      if (ticks-- <= 0) break;
      g.tick();
      g.events.length = 0;
    }
    return this.done;
  }
}

/** Ganzen Lauf auf einmal nachspielen (Prüfung auf dem Server) */
export function replay(seed: number, startWeapon: WeaponId, inputs: number[], frames: number, setup: RunSetup = DEFAULT_SETUP): OmageddonEngine {
  const r = new Replay(seed, startWeapon, inputs, frames, setup);
  r.step(Infinity);
  return r.game;
}
