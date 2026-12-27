// ============================================
// OMAgeddon — Spiellogik (deterministisch, ohne DOM)
// ============================================
// Ein Lauf ist vollständig beschrieben durch Startwert, Startwaffe und die Liste der Eingaben. Die Logik läuft
// in festen 60-Hz-Ticks; die Grafik liest nur mit (Positionen, `events`) und verändert nichts.
// Regeln für diese Datei: kein Math.random, kein Date, keine Winkelfunktionen (siehe math.ts).

import {
  ARENA_H, ARENA_W, BASE_STATS, ENEMIES, FPS, GAMBLE, RUSH, SOUP, TURRET, ITEM_BY_ID, ITEMS, MAX_ENEMIES, MAX_TIER, HEROES, MAX_WEAPONS, PUDDLE_LIFE,
  PUDDLE_RADIUS, PUDDLE_SLOW, SHOT_RADIUS, SHOT_SPEED, TANGLE_SLOW, TANGLE_TICKS, UPGRADES, WAVES, WEAPON_IDS, WEAPONS, xpNeeded,
  type EnemyKind, type ItemDef, type HeroId, type StatKey, type Stats, type WeaponId,
} from "./data";
import { clamp, DIR_X, DIR_Y, DIRS, dist, Rng } from "./math";

export type Phase = "wave" | "levelup" | "shop" | "won" | "lost";

/** Eingaben: 0 = stehen, 1–64 = Laufrichtung, darüber Aktionen in den Pausen. */
export const Cmd = {
  Stop: 0,
  /** + Index 0–3 */
  Buy: 100,
  Reroll: 110,
  NextWave: 111,
  /** + Index 0–3 */
  Upgrade: 120,
  /** + Waffenplatz 0–5 */
  Merge: 130,
  Sell: 140,
  Forfeit: 150,
} as const;

export interface Enemy {
  id: number; kind: EnemyKind; x: number; y: number; px: number; py: number;
  hp: number; maxHp: number; damage: number; radius: number; speed: number;
  kx: number; ky: number;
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
}
export interface Weapon {
  uid: number; id: WeaponId; tier: number; cd: number;
  /** Zielrichtung (Länge 1) */
  dx: number; dy: number;
  /** Ticks seit dem letzten Angriff */
  since: number;
}
export interface Shot { id: number; x: number; y: number; px: number; py: number; vx: number; vy: number; life: number; damage: number }
export interface Lob { id: number; x0: number; y0: number; x1: number; y1: number; t: number; total: number; damage: number; crit: boolean; radius: number; knockback: number; split: number }
/** Gebiss im Flug */
export interface Fang { id: number; x: number; y: number; px: number; py: number; vx: number; vy: number; t: number; out: number; tier: number; damage: number; crit: boolean; knockback: number; hit: number[] }
export interface Drop { id: number; x: number; y: number; px: number; py: number; value: number; pulled: boolean; v: number; /** Hildes Suppe: heilt */ soup: boolean }
/** Heinz' Geschütz */
export interface Turret { id: number; x: number; y: number; cd: number; dx: number; dy: number; since: number }
export interface Mark { id: number; x: number; y: number; t: number; kind: EnemyKind }
export interface Puddle { id: number; x: number; y: number; life: number }

export type Offer =
  | { type: "weapon"; id: WeaponId; tier: number; price: number; sold: boolean }
  | { type: "item"; id: string; price: number; sold: boolean };

export type GameEvent =
  | { type: "hit"; x: number; y: number; damage: number; crit: boolean }
  | { type: "kill"; x: number; y: number; kind: EnemyKind }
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
  | { type: "bolt"; x: number; y: number; dx: number; dy: number; length: number }
  | { type: "enemyShot"; x: number; y: number }
  | { type: "bossSpawn" }
  | { type: "waveStart" | "waveEnd" | "won" | "lost" };

/** Womit ein Lauf beginnt. Gehört zur Aufzeichnung: ohne dieselben Angaben lässt er sich nicht nachspielen. */
export interface RunSetup {
  hero: HeroId;
  /** Freigeschaltete Waffen und Gegenstände, die im Laden auftauchen dürfen */
  unlocked: readonly string[];
}
export const DEFAULT_SETUP: RunSetup = { hero: "oma", unlocked: [] };

export const PLAYER_RADIUS = 30;
const PLAYER_SPEED = 4.2;
const FANG_SPEED = 8.5;
const HURT_COOLDOWN = 32;
const MARK_TICKS = 48;
const MAX_DROPS = 140;
const CELL = 80;
const COLS = Math.ceil(ARENA_W / CELL) + 1;
const ROWS = Math.ceil(ARENA_H / CELL) + 1;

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
  topTier = 1;
  flawlessWaves = 0;

  coins = 0;
  xp = 0;
  level = 0;
  pendingLevels = 0;
  kills = 0;
  coinsTotal = 0;

  weapons: Weapon[] = [];
  items: { id: string; count: number }[] = [];
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  lobs: Lob[] = [];
  fangs: Fang[] = [];
  drops: Drop[] = [];
  marks: Mark[] = [];
  puddles: Puddle[] = [];
  turrets: Turret[] = [];

  upgrades: { stat: StatKey; value: number }[] = [];
  offers: Offer[] = [];
  rerolls = 0;
  /** Beute der letzten Welle (Anzeige im Laden) */
  waveReport = { pension: 0, leftover: 0 };

  events: GameEvent[] = [];

  /** Rosis Schwung in Ticks */
  private rush = 0;
  private lastDir = 0;
  private turretIn = 0;
  private rng: Rng;
  private nextId = 1;
  private spawnIn = 40;
  private boss: Enemy | null = null;
  private hurtThisWave = false;
  private weaponPool: WeaponId[];
  private itemPool: ItemDef[];
  private grid: number[][] = Array.from({ length: COLS * ROWS }, () => []);

  constructor(seed: number, startWeapon: WeaponId, setup: RunSetup = DEFAULT_SETUP) {
    this.rng = new Rng(seed);
    this.hero = setup.hero;
    this.startWeapon = startWeapon;
    // Reihenfolge kommt aus data.ts, nicht aus `unlocked`: sonst liefe derselbe Startwert verschieden
    this.weaponPool = WEAPON_IDS.filter((id) => !WEAPONS[id].locked || id === startWeapon || setup.unlocked.includes(id));
    this.itemPool = ITEMS.filter((i) => !i.locked || setup.unlocked.includes(i.id));
    this.addStats(HEROES[setup.hero].stats);
    this.addWeapon(startWeapon, 1);
    this.startWave();
  }

  // ── Abgeleitetes für die Anzeige ──

  get score(): number {
    return this.kills * 10 + this.coinsTotal * 5 + (this.wave - 1) * 250 + (this.phase === "won" ? 1500 : 0);
  }
  /** Rosi in voller Fahrt? */
  get rushing(): boolean {
    return this.rush >= RUSH.full;
  }
  get bossEnemy(): Enemy | null {
    return this.boss;
  }
  get xpNeeded(): number {
    return xpNeeded(this.level);
  }
  get rerollPrice(): number {
    const paid = this.hero === "gerda" ? this.rerolls - 1 : this.rerolls;
    return paid < 0 ? 0 : 2 + this.wave + paid * (1 + Math.floor(this.wave / 2));
  }
  sellPrice(w: Weapon): number {
    return Math.floor(WEAPONS[w.id].price * TIER_PRICE[w.tier - 1] * 0.4);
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
    if (this.phase !== "shop") return false;
    if (cmd >= Cmd.Buy && cmd < Cmd.Buy + 4) return this.buy(cmd - Cmd.Buy);
    if (cmd >= Cmd.Merge && cmd < Cmd.Merge + MAX_WEAPONS) return this.merge(cmd - Cmd.Merge);
    if (cmd >= Cmd.Sell && cmd < Cmd.Sell + MAX_WEAPONS) return this.sell(cmd - Cmd.Sell);
    if (cmd === Cmd.Reroll) {
      if (this.coins < this.rerollPrice) return false;
      this.coins -= this.rerollPrice;
      this.rerolls++;
      this.rollOffers();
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
    if (o.type === "item") {
      this.addStats(ITEM_BY_ID.get(o.id)!.stats);
      const own = this.items.find((x) => x.id === o.id);
      if (own) own.count++;
      else this.items.push({ id: o.id, count: 1 });
    } else if (this.weapons.length < MAX_WEAPONS) {
      this.addWeapon(o.id, o.tier);
    } else {
      // Alle Plätze voll: direkt mit der gleichen Waffe verschmelzen
      this.weapons.find((w) => w.id === o.id && w.tier === o.tier)!.tier++;
    }
    for (const w of this.weapons) this.topTier = Math.max(this.topTier, w.tier);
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
    const def = WAVES[this.wave - 1];
    this.phase = "wave";
    this.waveLength = this.waveTicks = def.seconds * FPS;
    this.x = this.px = ARENA_W / 2;
    this.y = this.py = ARENA_H / 2;
    this.moveDir = 0;
    this.hp = this.stats.maxHp;
    this.hurtCd = 60;
    this.spawnIn = 30;
    this.boss = null;
    this.hurtThisWave = false;
    this.rush = this.lastDir = 0;
    this.turrets.length = 0;
    this.turretIn = TURRET.first;
    this.weapons.forEach((w, i) => { w.cd = 20 + i * 7; w.since = 999; });
    this.events.push({ type: "waveStart" });
    if (def.boss) this.marks.push({ id: this.nextId++, x: ARENA_W / 2, y: 190, t: 110, kind: "boss" });
  }

  private endWave(): void {
    const leftover = Math.floor(this.drops.reduce((s, d) => s + d.value, 0) / 2);
    this.enemies.length = this.shots.length = this.lobs.length = this.fangs.length = this.drops.length = this.marks.length = this.puddles.length = this.turrets.length = 0;
    this.boss = null;
    if (!this.hurtThisWave) this.flawlessWaves++;
    if (this.wave >= WAVES.length) {
      this.phase = "won";
      this.events.push({ type: "won" });
      return;
    }
    const pension = Math.max(0, this.stats.pension);
    this.waveReport = { pension, leftover };
    if (leftover + pension > 0) this.gain(leftover + pension);
    this.events.push({ type: "waveEnd" });
    if (this.pendingLevels > 0) {
      this.phase = "levelup";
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
    this.rerolls = 0;
    this.rollOffers();
  }

  private rollUpgrades(): void {
    const pool = [...UPGRADES];
    this.upgrades = [];
    for (let i = 0; i < 4; i++) this.upgrades.push(pool.splice(this.rng.int(pool.length), 1)[0]);
  }

  private rollOffers(): void {
    const inflation = 1 + (this.wave - 1) * 0.12;
    const usedItems = new Set<string>();
    this.offers = [];
    for (let i = 0; i < 4; i++) {
      // Im ersten Laden sind zwei Waffen sicher, sonst rund ein Drittel
      const weapon = i === 0 || (i === 1 && this.wave === 1) || this.rng.next() < 0.18;
      if (weapon) {
        // Vorhandene Waffen kommen öfter, damit Verschmelzen möglich wird
        const own = this.weapons[this.rng.int(this.weapons.length)];
        const id = this.rng.next() < 0.4 && own ? own.id : this.weaponPool[this.rng.int(this.weaponPool.length)];
        const tier = this.wave >= 3 && this.rng.next() < 0.12 * (this.wave - 1) ? 2 : 1;
        this.offers.push({ type: "weapon", id, tier, sold: false, price: Math.round(WEAPONS[id].price * TIER_PRICE[tier - 1] * inflation) });
      } else {
        let item = this.itemPool[this.rng.int(this.itemPool.length)];
        while (usedItems.has(item.id)) item = this.itemPool[this.rng.int(this.itemPool.length)];
        usedItems.add(item.id);
        this.offers.push({ type: "item", id: item.id, sold: false, price: Math.round(item.price * inflation) });
      }
    }
  }

  // ── Ein Tick ──

  tick(): void {
    if (this.phase !== "wave") return;
    this.frame++;
    this.waveTicks--;
    this.movePlayer();
    this.spawn();
    this.updateEnemies();
    if (this.phase !== "wave") return;
    this.updateWeapons();
    if (this.hero === "heinz") this.updateTurrets();
    this.updateLobs();
    this.updateFangs();
    this.updateShots();
    if (this.phase !== "wave") return;
    this.updateDrops();
    if (this.waveTicks <= 0 || (this.boss && this.boss.hp <= 0)) this.endWave();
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
    if (this.moveDir > 0) {
      const v = PLAYER_SPEED * Math.max(0.4, 1 + this.stats.speed / 100) * (this.slowed ? PUDDLE_SLOW : 1) * (this.rushing ? RUSH.speed : 1);
      this.x = clamp(this.x + DIR_X[this.moveDir - 1] * v, PLAYER_RADIUS, ARENA_W - PLAYER_RADIUS);
      this.y = clamp(this.y + DIR_Y[this.moveDir - 1] * v, PLAYER_RADIUS, ARENA_H - PLAYER_RADIUS);
    }
    if (this.hurtCd > 0) this.hurtCd--;
    if (this.stats.regen > 0 && this.hp < this.stats.maxHp) {
      this.hp = Math.min(this.stats.maxHp, this.hp + (0.12 + this.stats.regen * 0.09) / FPS);
    }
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

  private updateTurrets(): void {
    if (--this.turretIn <= 0) {
      this.turretIn = TURRET.every;
      if (this.turrets.length >= TURRET.max) this.turrets.shift();
      this.turrets.push({ id: this.nextId++, x: this.x, y: this.y + 18, cd: 24, dx: 1, dy: 0, since: 99 });
      this.events.push({ type: "build", x: this.x, y: this.y + 18 });
    }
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
    const def = WAVES[this.wave - 1];
    const progress = 1 - this.waveTicks / this.waveLength;
    if (--this.spawnIn <= 0 && this.waveTicks > 2 * FPS) {
      this.spawnIn = Math.round(def.every[0] + (def.every[1] - def.every[0]) * progress);
      const size = Math.round(def.size[0] + (def.size[1] - def.size[0]) * progress);
      const kind = this.pickKind(def.mix);
      // Gruppen erscheinen zusammen, aber nie direkt neben der Figur
      let cx = 0, cy = 0;
      for (let tries = 0; tries < 12; tries++) {
        cx = this.rng.range(90, ARENA_W - 90);
        cy = this.rng.range(90, ARENA_H - 90);
        const d = dist(cx - this.x, cy - this.y);
        if (d > 330 && d < 820) break;
      }
      const count = kind === "snail" ? Math.ceil(size / 3) : kind === "glitch" ? Math.ceil(size / 2) : size;
      for (let i = 0; i < count && this.enemies.length + this.marks.length < MAX_ENEMIES; i++) {
        const x = clamp(cx + this.rng.range(-95, 95), 30, ARENA_W - 30);
        const y = clamp(cy + this.rng.range(-95, 95), 30, ARENA_H - 30);
        this.marks.push({ id: this.nextId++, x, y, t: MARK_TICKS + this.rng.int(16), kind });
      }
    }
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i];
      if (--m.t > 0) continue;
      swapRemove(this.marks, i);
      this.addEnemy(m.kind, m.x, m.y);
    }
  }

  private pickKind(mix: Partial<Record<EnemyKind, number>>): EnemyKind {
    const entries = Object.entries(mix) as [EnemyKind, number][];
    let r = this.rng.next() * entries.reduce((s, e) => s + e[1], 0);
    for (const [k, w] of entries) if ((r -= w) < 0) return k;
    return entries[0][0];
  }

  private addEnemy(kind: EnemyKind, x: number, y: number): void {
    const d = ENEMIES[kind];
    const hp = d.hp + d.hpPerWave * (this.wave - 1);
    const e: Enemy = {
      id: this.nextId++, kind, x, y, px: x, py: y, hp, maxHp: hp,
      damage: d.damage + Math.floor((this.wave - 1) / 2), radius: d.radius,
      speed: d.speed * this.rng.range(0.88, 1.12), kx: 0, ky: 0, t: this.rng.int(80), flash: 99, windup: 0, tangle: 0, rammed: -99,
    };
    this.enemies.push(e);
    if (kind === "boss") {
      this.boss = e;
      e.t = 0;
      this.events.push({ type: "bossSpawn" });
    }
  }

  private updateEnemies(): void {
    const { enemies, grid } = this;
    for (const c of grid) c.length = 0;
    for (let i = 0; i < enemies.length; i++) grid[cellOf(enemies[i].x, enemies[i].y)].push(i);
    // Erst nach der Schleife auswerten: Besiegte fallen dabei aus der Liste
    const rammed: Enemy[] = [];

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      e.px = e.x;
      e.py = e.y;
      e.t++;
      e.flash++;
      let dx = this.x - e.x, dy = this.y - e.y;
      const d = dist(dx, dy) || 1;
      dx /= d;
      dy /= d;

      let go = 1;
      if (e.kind === "glitch") {
        // Hält Abstand und schießt nach kurzem Ausholen
        go = e.windup > 0 ? 0 : d > 290 ? 1 : d < 200 ? -0.7 : 0;
        if (e.windup > 0) {
          if (--e.windup === 0) this.shoot(e.x, e.y, dx, dy, e.damage);
        } else if (e.t >= 170 && d < 480) {
          e.t = 0;
          e.windup = 34;
        }
      } else if (e.kind === "snail") {
        if (e.t % 34 === 0 && this.puddles.length < 160) this.puddles.push({ id: this.nextId++, x: e.x, y: e.y + 18, life: PUDDLE_LIFE });
      } else if (e.kind === "boss") {
        go = e.windup > 0 ? 0 : 1;
        if (e.windup > 0) {
          if (--e.windup === 0) this.bossAttack(e, dx, dy);
        } else if (e.t >= 135) {
          e.t = 0;
          e.windup = 42;
        }
      }

      if (e.tangle > 0) {
        e.tangle--;
        go *= TANGLE_SLOW;
      }

      // Auseinanderschieben, damit sich Gruppen nicht stapeln
      let sx = 0, sy = 0;
      const gx = Math.floor(e.x / CELL), gy = Math.floor(e.y / CELL);
      for (let cy = Math.max(0, gy - 1); cy <= Math.min(ROWS - 1, gy + 1); cy++) {
        for (let cx = Math.max(0, gx - 1); cx <= Math.min(COLS - 1, gx + 1); cx++) {
          for (const j of grid[cy * COLS + cx]) {
            if (j === i) continue;
            const o = enemies[j];
            const ox = e.x - o.x, oy = e.y - o.y;
            const min = (e.radius + o.radius) * 0.85;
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
      const spread = e.kind === "boss" ? 0 : 1.6;
      e.x = clamp(e.x + dx * e.speed * go + sx * spread + e.kx, e.radius, ARENA_W - e.radius);
      e.y = clamp(e.y + dy * e.speed * go + sy * spread + e.ky, e.radius, ARENA_H - e.radius);
      e.kx *= 0.82;
      e.ky *= 0.82;

      if (d < e.radius * 0.85 + PLAYER_RADIUS * 0.8) {
        if (this.rushing && e.kind !== "boss") {
          this.rush -= RUSH.cost;
          this.hurtCd = Math.max(this.hurtCd, 14);
          e.rammed = this.frame;
          rammed.push(e);
        } else if (this.frame - e.rammed > 30) this.hurt(e.damage);
      }
      if (this.phase !== "wave") return;
    }
    if (!rammed.length) return;
    const damage = this.bonusDamage(RUSH.damage + RUSH.damagePerWave * this.wave);
    for (const e of rammed) {
      this.events.push({ type: "ram", x: e.x, y: e.y });
      const dx = e.x - this.x, dy = e.y - this.y, d = dist(dx, dy) || 1;
      this.damageEnemy(e, damage, false, dx / d, dy / d, RUSH.knockback);
    }
  }

  private shoot(x: number, y: number, dx: number, dy: number, damage: number): void {
    this.shots.push({ id: this.nextId++, x, y, px: x, py: y, vx: dx * SHOT_SPEED, vy: dy * SHOT_SPEED, life: 210, damage });
    this.events.push({ type: "enemyShot", x, y });
  }

  private bossAttack(e: Enemy, dx: number, dy: number): void {
    // Abwechselnd Rundum-Salve und gezielter Fächer; unter halbem Leben dichter
    const angry = e.hp < e.maxHp / 2;
    if (Math.floor(this.frame / 177) % 2 === 0) {
      const n = angry ? 16 : 11;
      const off = this.rng.int(DIRS);
      for (let i = 0; i < n; i++) {
        const k = (off + Math.floor((i * DIRS) / n)) % DIRS;
        this.shoot(e.x, e.y, DIR_X[k], DIR_Y[k], e.damage - 2);
      }
    } else {
      for (let i = angry ? -3 : -2; i <= (angry ? 3 : 2); i++) {
        // kleine Drehung über die Tabelle: 3 Schritte ≈ 17°
        const k = (i * 3 + DIRS) % DIRS;
        this.shoot(e.x, e.y, dx * DIR_X[k] - dy * DIR_Y[k], dx * DIR_Y[k] + dy * DIR_X[k], e.damage - 2);
      }
    }
  }

  private hurt(raw: number): void {
    if (this.hurtCd > 0) return;
    const armor = this.stats.armor;
    const damage = Math.max(1, Math.round(armor >= 0 ? raw / (1 + armor / 12) : raw * (1 - armor / 12)));
    this.hp -= damage;
    this.hurtThisWave = true;
    this.hurtCd = HURT_COOLDOWN;
    this.rush = 0;
    this.events.push({ type: "hurt", damage });
    if (this.hp <= 0) this.lose();
  }

  // ── Waffen ──

  private updateWeapons(): void {
    const n = this.weapons.length;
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
      w.cd = Math.max(6, Math.round(def.cooldown[t] / Math.max(0.3, 1 + this.stats.attackSpeed / 100)));
      w.since = 0;
      const crit = this.rng.next() * 100 < this.stats.crit;
      const luck = this.hero === "gerda" ? this.rng.range(GAMBLE.low, GAMBLE.high) : 1;
      const damage = Math.max(1, Math.round(def.damage[t] * luck * Math.max(0.1, 1 + this.stats.damage / 100) * (crit ? 2 : 1)));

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
      if (d < bd && d < reach * reach) { bd = d; best = e; }
    }
    return best;
  }

  /** Gegner in Reichweite, um den die meisten anderen stehen */
  private densest(x: number, y: number, range: number, radius: number): Enemy | null {
    let best: Enemy | null = null;
    let most = 0;
    for (const e of this.enemies) {
      if (dist(e.x - x, e.y - y) > range + e.radius) continue;
      let n = 0;
      for (const o of this.enemies) {
        const dx = o.x - e.x, dy = o.y - e.y;
        if (dx * dx + dy * dy < radius * radius) n += o.kind === "boss" ? 4 : 1;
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
      if (side < width + e.radius) found.push({ e, along });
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
    if (e.hp <= 0) return;
    e.hp -= damage;
    e.flash = 0;
    const push = kb * ENEMIES[e.kind].push;
    e.kx += dx * push;
    e.ky += dy * push;
    this.events.push({ type: "hit", x: e.x, y: e.y - e.radius, damage, crit });
    if (e.hp > 0) return;
    this.kills++;
    this.events.push({ type: "kill", x: e.x, y: e.y, kind: e.kind });
    const i = this.enemies.indexOf(e);
    swapRemove(this.enemies, i);
    if (this.hero === "hilde" && e.kind !== "boss" && this.rng.next() < SOUP.chance) this.drops.push({ id: this.nextId++, x: e.x + 14, y: e.y, px: e.x + 14, py: e.y, value: 0, pulled: false, v: 0, soup: true });
    const value = ENEMIES[e.kind].coins;
    if (value <= 0) return;
    if (this.drops.length >= MAX_DROPS) this.drops[this.rng.int(this.drops.length)].value += value;
    else this.drops.push({ id: this.nextId++, x: e.x, y: e.y, px: e.x, py: e.y, value, pulled: false, v: 0, soup: false });
  }

  private updateLobs(): void {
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
        if (e.kind !== "boss") e.tangle = TANGLE_TICKS;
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
      s.x += s.vx;
      s.y += s.vy;
      if (--s.life <= 0 || s.x < 0 || s.y < 0 || s.x > ARENA_W || s.y > ARENA_H) { swapRemove(this.shots, i); continue; }
      if (dist(s.x - this.x, s.y - this.y) < SHOT_RADIUS + PLAYER_RADIUS * 0.75) {
        swapRemove(this.shots, i);
        this.hurt(s.damage);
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
const TIER_PRICE = [1, 2.1, 4.2];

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

/** Spielt einen Lauf aus Startwert und Eingaben nach (Grundlage für die spätere Prüfung auf dem Server). */
export function replay(seed: number, startWeapon: WeaponId, inputs: number[], frames: number, setup: RunSetup = DEFAULT_SETUP): OmageddonEngine {
  const g = new OmageddonEngine(seed, startWeapon, setup);
  let i = 0;
  for (;;) {
    while (i < inputs.length && Math.floor(inputs[i] / SHIFT) === g.frame) g.apply(inputs[i++] % SHIFT);
    if (g.phase !== "wave" || g.frame >= frames) break;
    g.tick();
    g.events.length = 0;
  }
  return g;
}
