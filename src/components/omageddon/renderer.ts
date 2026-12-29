// ============================================
// OMAgeddon — Darstellung mit PixiJS
// ============================================
// Liest den Zustand der Spiellogik und zeichnet ihn, verändert ihn aber nie. Zwischen zwei Ticks wird
// interpoliert (`alpha`), damit es auch auf 120-Hz-Bildschirmen weich läuft. Eigene Effekte sind bewusst
// blasser als Gegner und Schüsse, damit Gefahr im Getümmel erkennbar bleibt.

import { showsNumber } from "./damage-numbers";
import { Application, BitmapFontManager, BitmapText, Container, Graphics, Sprite, TextStyle, type TextStyleOptions, Texture, type WebGLRenderer } from "pixi.js";
import { ARENA_H, ARENA_W, BALL, BARISTA, CAMPER, HEADSET, OUTAGE, UPDATE, BLANKET, CURVE, ELITE, ENEMIES, GIFT, GLITCH, ALLY, SERVER, WORM, ITEM_FX, PRIZES, RABATTO, VACUUM, type Belt, type EnemyKind, type RoomId, type ScenarioId } from "@/lib/omageddon/data";
import { DIR_X, DIR_Y } from "@/lib/omageddon/math";
import { isHidden, slotOffset, type Curve, type Enemy, type GameEvent, type OmageddonEngine, type Wheel } from "@/lib/omageddon/engine";
import { assemble, isBossKind, type BossKind } from "./bosses";
import { furnitureName } from "./furniture";
import { FOOD_TINT, PUDDLES } from "./house";
import { COFFEES } from "./trip";
import { FRIENDS } from "./friends";
import { Ambience, WALL_VIEW, type Mode, type ParticleOptions } from "./ambience";
import { VIEW } from "./coach";
import { GROUND_MARGIN, groundSvg, ROOM_LIGHT } from "./rooms";
import { RUG_LOGO_SIZE } from "./rugs";
import { RUG_LOGO } from "./rug-logo";
import { Quality, QUALITY } from "./quality";
import { FLASH_SPRITES, MENU_ONLY, SPRITE_DEFS, STORY_ONLY, TRIP_ONLY, type SpriteName } from "./sprites";

/** Texturpixel je Welt-Einheit (Luft nach oben für hochauflösende Bildschirme) */
const TEX_RES = 2.5;
const TAU = Math.PI * 2;
/**
 * Hier ist eine Waffe zu sehen: ab der zweiten weiter außen als ihr Platz in der Spiellogik, damit sie die Figur nicht verdeckt.
 * Reichweite und Treffer rechnen weiter mit slotOffset.
 */
const weaponSpot = (slot: number, count: number) => { const o = slotOffset(slot, count); return count > 1 ? { x: o.x * 1.7, y: o.y * 1.45 } : o; };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type Textures = Record<SpriteName, Texture> & { frames: Partial<Record<SpriteName, Texture[]>>; flash: Partial<Record<SpriteName, Texture[]>>; outline: Partial<Record<SpriteName, Texture>> };
/** Gemeinsame Bilder, die nur für die Kaffeefahrt und die nur für Geschichten: erst bei Bedarf geladen */
type Bundle = "all" | "trip" | "story";
const texturesReady: Partial<Record<Bundle, Promise<unknown>>> = {};
const bundleOf = (n: string): Bundle => (TRIP_ONLY.has(n) ? "trip" : STORY_ONLY.has(n) ? "story" : "all");
const textures = { frames: {}, flash: {}, outline: {} } as Textures;

async function rasterize(svg: string, w: number, h: number): Promise<HTMLCanvasElement> {
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

function whiten(c: HTMLCanvasElement): HTMLCanvasElement {
  const w = document.createElement("canvas");
  w.width = c.width;
  w.height = c.height;
  const ctx = w.getContext("2d")!;
  ctx.drawImage(c, 0, 0);
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.fillRect(0, 0, w.width, w.height);
  return w;
}

/** Nur der Umriss einer Zeichnung, `d` Pixel breit */
function outline(c: HTMLCanvasElement, d: number): HTMLCanvasElement {
  const w = document.createElement("canvas");
  w.width = c.width;
  w.height = c.height;
  const ctx = w.getContext("2d")!;
  for (let i = 0; i < 12; i++) ctx.drawImage(c, Math.cos((i / 12) * TAU) * d, Math.sin((i / 12) * TAU) * d);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w.width, w.height);
  ctx.globalCompositeOperation = "destination-out";
  ctx.drawImage(c, 0, 0);
  return w;
}

/** Safari lässt Bilder in Vektorgrafiken beim ersten Zeichnen gern weg: Im Spiel kommt das Logo deshalb einzeln auf den Teppich */
async function drawRugLogo(c: HTMLCanvasElement, k: number): Promise<HTMLCanvasElement> {
  const img = new Image(), ctx = c.getContext("2d")!, size = RUG_LOGO_SIZE * k;
  img.src = RUG_LOGO;
  await img.decode();
  ctx.globalAlpha = 0.92;
  ctx.drawImage(img, (c.width - size) / 2, (c.height - size) / 2, size, size);
  ctx.globalAlpha = 1;
  return c;
}

/** Böden sind groß: nur der aktuelle und der nächste Raum bleiben im Speicher */
const grounds = new Map<RoomId, Promise<Texture>>();
function loadGround(room: RoomId): Promise<Texture> {
  let t = grounds.get(room);
  if (!t) {
    const k = 1.35, w = ARENA_W + GROUND_MARGIN * 2, h = ARENA_H + GROUND_MARGIN * 2;
    t = rasterize(groundSvg(room, ARENA_W, ARENA_H, true), w * k, h * k).then((c) => (room === "wohnzimmer" ? drawRugLogo(c, k) : c)).then((c) => Texture.from(c));
    grounds.set(room, t);
  }
  return t;
}

/** "alles": Endlos-Modus, da kommen Gegner aus jedem Szenario; "geschichte": dazu noch die Räume und Gegner, die es nur in der Werkstatt gibt */
export type Cast = ScenarioId | "alles" | "geschichte";
export async function loadTextures(scenario: Cast): Promise<Textures> {
  const load = (bundle: Bundle) => Promise.all((Object.keys(SPRITE_DEFS) as SpriteName[]).filter((n) => bundleOf(n) === bundle && !MENU_ONLY.has(n)).map(async (name) => {
    const { svg, frames, box, scale } = SPRITE_DEFS[name];
    // Reine Effekt-Formen (scale 0.01) werden beliebig vergrößert: feste Auflösung
    const k = scale < 0.05 ? 1.2 : scale * TEX_RES;
    const pics = await Promise.all((frames ?? [svg]).map((f) => rasterize(f, box[2] * k, box[3] * k)));
    const tex = pics.map((c) => Texture.from(c));
    textures[name] = tex[0];
    textures.frames[name] = tex;
    if (FLASH_SPRITES.includes(name)) textures.flash[name] = pics.map((c) => Texture.from(whiten(c)));
    if (/^(oma|hilde|rosi|gerda|erle|siltstorm|kleinholz)(Normal|Low|Level)$/.test(name)) textures.outline[name] = Texture.from(outline(pics[0], 2.6 * TEX_RES));
  }));
  await Promise.all([(texturesReady.all ??= load("all")), scenario !== "haus" && (texturesReady.trip ??= load("trip")), scenario === "geschichte" && (texturesReady.story ??= load("story"))]);
  return textures;
}

const KIND_TINT: Record<EnemyKind, number> = { server: 0xd9cfae, worm: 0xe8c9a0, wormpart: 0xe8c9a0, bug: 0xff7a2e, glitch: 0xe83a9c, snail: 0xc98a4a, washer: 0xd3daea, sock: 0x36b8a6, vacuum: 0xb9c2de, toaster: 0xe9a85a, phone: 0xff5c6c, speaker: 0x5ff5e2, mixer: 0x3fbf9f, helfi: 0xdfe5f5, boss: 0xcdd5ea, blanket: 0xe0463c, suitcase: 0x1f8f97, gift: 0x7b3fd6, guide: 0x2f49b0, barista: 0xc23428, rabatto: 0x8a5ad6, sellout: 0xe0a92e, plug: 0xe8661e, headset: 0x8b5cf6, camper: 0x7a9a4a, update: 0x8ea6d8 };
const BOSS_LIGHT: Partial<Record<EnemyKind, number>> = { mixer: 0x4fe0b8, helfi: 0x5ff5e2, boss: 0x4a8cff, barista: 0xffa04a, rabatto: 0xffc04a, sellout: 0xff5a3c, server: 0x5fd0ff, worm: 0xffc27a, wormpart: 0xffc27a };
/** Türkis geladen, golden glühend: Effektfarben je Waffenstufe */
const TIER_TINT = [0xdfe6ff, 0x5ff0dc, 0xffc04a];

/**
 * So viele Effekte dürfen höchstens gleichzeitig laufen, damit dieses Ereignis noch einen eigenen bekommt. Spät im
 * Endlos-Modus gibt es Tausende Treffer je Sekunde: Zu sehen ist davon nur Flimmern, ein Handy bringt es aber zum Absturz.
 */
const EFFECT_LIMIT: Partial<Record<GameEvent["type"], number>> = {
  coin: 80, hit: 90, pop: 100, parry: 110, bolt: 120, zap: 130, stab: 150, beam: 150, sweep: 150, toss: 150, enemyShot: 160, ram: 160, bump: 160, charge: 160, splat: 170, kill: 180, boom: 180,
};
const MAX_PARTICLES = 420, MAX_NUMBERS = 45, MAX_DECALS = 70;

interface Particle { s: Sprite; mode: Mode; x: number; y: number; vx: number; vy: number; z: number; vz: number; life: number; max: number; size: number; spin: number; alpha: number }
interface Fx { s: Sprite; life: number; max: number; update: (s: Sprite, t: number) => void }
interface Num { t: BitmapText; x: number; y: number; vx: number; life: number; big: boolean }

export class GameRenderer {
  private app = new Application();
  private world = new Container();
  private ground = new Container();
  /** Landschaft vor den Busfenstern */
  private outside = new Container();
  private ambience!: Ambience;
  private decals = new Container();
  private actors = new Container();
  private air = new Container();
  /** Leuchtendes: wird addiert statt überdeckt */
  private light = new Container();
  private numbers = new Container();
  /** Kabel am Boden */
  private wires = new Graphics();
  /** Schallringe und Ladebalken, auch im Dunkeln zu sehen */
  private waves = new Graphics();
  /** Ausgefallene Felder des Bodens (alter Server) */
  private tiles = new Graphics();
  /** Stromausfall: Lichtkreis um die Figur, rundherum schwarz */
  private night = new Sprite();
  private nightRest = new Graphics();
  private darkness = 0;
  /** So weit hat sich der große Ball gedreht */
  private roll = 0;
  private vignette!: Sprite;
  private shade!: Sprite;
  private born = new Map<string, number>();
  private font = "Arial";
  private dust = 0;
  private tex!: Textures;
  private ready = false;
  private floor!: Sprite;
  private room: RoomId | null = null;
  private pull = 0;
  private lean = 0;
  private dead = false;

  private drawn: OmageddonEngine | null = null;
  private sprites = new Map<string, Sprite>();
  private used = new Set<string>();
  private free: Sprite[] = [];
  private particles: Particle[] = [];
  private fx: Fx[] = [];
  /** Flecken am Boden: bleiben lange liegen und zählen deshalb getrennt */
  private stains: Fx[] = [];
  private quality = new Quality();
  /** Grafikspeicher verloren */
  onLost: (() => void) | null = null;
  /** Endgegner in Bewegung: Schrittgeschwindigkeit und Schwung des letzten Angriffs, weich nachgeführt */
  private bosses = new Map<number, { walk: number; lean: number; kick: number; wind: number; landed: boolean }>();
  private nums: Num[] = [];
  private numPool: BitmapText[] = [];

  private hero = new Container();
  /** Umriss und Lebensbalken der Figur liegen über den Gegnern: im Gedränge bleibt sie zu finden */
  private over = new Container();
  /** Zweites Bild der Figur: scheint durch, wenn Gegner davorstehen */
  private ghost = new Container();
  private halo = new Sprite();
  private ghostBody = new Sprite();
  private crowd = 0;
  /** Pfeile am Bildrand zu Gegnern außerhalb des Bildes */
  private arrows = new Graphics();
  private edge = new Sprite();
  private bar = new Graphics();
  private body!: Sprite;
  private tail!: Sprite;
  private shoeL!: Sprite;
  private shoeR!: Sprite;
  private facing = 1;
  private walk = 0;
  private levelGlow = 0;
  private shake = 0;
  private hurtFlash = 0;
  private time = 0;
  private viewW = 1;
  private viewH = 1;
  private zoom = 1;
  private camX = ARENA_W / 2;
  private camY = ARENA_H / 2;
  /** Wackeln und Blitzen reduzieren (Systemeinstellung „Bewegung reduzieren“) */
  calm = false;

  async init(host: HTMLElement, room: RoomId, scenario: Cast): Promise<void> {
    const [tex, first] = await Promise.all([
      loadTextures(scenario),
      loadGround(room),
      this.app.init({
        resizeTo: host, background: "#06070f", antialias: true, preference: "webgl", autoStart: false, sharedTicker: false,
        resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true,
      }),
    ]);
    if (this.dead) { this.app.destroy(true, { children: true }); return; }
    this.tex = tex;
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    host.appendChild(this.app.canvas);
    this.app.canvas.style.display = "block";
    this.app.canvas.addEventListener("webglcontextlost", () => { if (!this.dead) this.onLost?.(); });
    this.actors.sortableChildren = true;
    const panes = new Graphics();
    for (const y of [-VIEW.gap - VIEW.height, ARENA_H + VIEW.gap]) panes.rect(-34, y, ARENA_W + 68, VIEW.height);
    panes.fill(0xffffff);
    this.outside.mask = panes;
    this.world.addChild(this.ground, this.outside, panes, this.tiles, this.decals, this.wires, this.actors, this.over, this.air, this.nightRest, this.night, this.waves, this.light, this.numbers);
    this.night.anchor.set(0.5);
    this.shade = new Sprite(tex.shade);
    this.vignette = new Sprite(tex.danger);
    this.app.stage.addChild(this.world, this.shade, this.vignette, this.arrows);
    this.font = getComputedStyle(document.body).fontFamily || "Arial";
    this.floor = new Sprite();
    this.floor.position.set(-GROUND_MARGIN);
    this.ground.addChild(this.floor);
    this.room = room;
    this.setFloor(first);
    this.buildHero();
    const layers = { ground: this.ground, outside: this.outside, decals: this.decals, actors: this.actors, air: this.air, light: this.light };
    this.ambience = new Ambience({
      keep: (key, layer, name, k) => this.keep(key, layers[layer], name, k),
      frames: (name) => this.tex.frames[name]!,
      emit: (mode, count, o) => this.emit(mode, count, o),
      flash: (x, y, size, tint, alpha, max) => this.flashAt(x, y, size, tint, alpha, max),
      shake: (n) => { this.shake = Math.max(this.shake, n); },
      time: () => this.time,
      calm: () => this.calm,
      rich: () => this.effects === 1,
    });
    // Alle Zeichen vorab malen: Sonst wird die Schrift mitten im Kampf mehrmals neu hochgeladen
    BitmapFontManager.getFont("0123456789+-!LEVELAbgefedertTORUpdateZwei" + PRIZES.join(""), new TextStyle(this.numberStyle()));
    this.ready = true;
  }

  destroy(): void {
    this.dead = true;
    if (!this.ready) return;
    this.ready = false;
    // Texturen bleiben für die nächste Runde im Speicher
    this.app.destroy(true, { children: true, texture: false });
  }

  private setFloor(tex: Texture): void {
    this.floor.texture = tex;
    this.floor.width = ARENA_W + GROUND_MARGIN * 2;
    this.floor.height = ARENA_H + GROUND_MARGIN * 2;
  }

  /** Wechselt den Boden mit dem Raum; der nächste wird schon zwischen den Wellen vorbereitet. */
  private updateRoom(g: OmageddonEngine): void {
    const room = g.waveDef(g.wave).room, next = g.waveDef(g.wave + 1).room;
    if (g.phase === "levelup" || g.phase === "shop") void loadGround(next);
    if (room === this.room) return;
    this.room = room;
    void loadGround(room).then((tex) => {
      if (!this.ready || this.room !== room) return;
      this.setFloor(tex);
      for (const [id, old] of grounds) {
        if (id === room || id === next) continue;
        grounds.delete(id);
        void old.then((t) => t.destroy(true));
      }
    });
  }

  /** Alles Flüchtige entfernen (neue Welle, neuer Lauf). */
  clear(): void {
    for (const p of this.particles) this.recycle(p.s);
    for (const f of [...this.fx, ...this.stains]) this.recycle(f.s);
    for (const n of this.nums) { n.t.visible = false; this.numPool.push(n.t); }
    this.particles = [];
    this.fx = [];
    this.stains = [];
    this.nums = [];
    this.shake = this.hurtFlash = this.levelGlow = 0;
  }

  // ── Aufbau ──

  private part(name: SpriteName): Sprite {
    const s = new Sprite(this.tex[name]);
    this.fit(s, name);
    return s;
  }

  /** Ankerpunkt und Größe so setzen, dass 0/0 der Zeichnung auf der Position liegt */
  private fit(s: Sprite, name: SpriteName, k = 1): void {
    const { box, scale } = SPRITE_DEFS[name];
    s.anchor.set(-box[0] / box[2], -box[1] / box[3]);
    const f = (box[2] * scale * k) / s.texture.width;
    s.scale.set(f, f);
  }

  private buildHero(): void {
    this.tail = this.part("omaTail");
    this.shoeL = this.part("omaShoeL");
    this.shoeR = this.part("omaShoeR");
    this.body = this.part("omaNormal");
    this.hero.addChild(this.tail, this.shoeL, this.shoeR, this.body);
    this.actors.addChild(this.hero);
    this.halo.texture = this.tex.glow;
    this.halo.anchor.set(0.5);
    this.halo.tint = 0x05070f;
    this.halo.width = this.halo.height = 210;
    this.ghost.addChild(this.halo, this.ghostBody);
    this.over.addChild(this.ghost, this.edge, this.bar);
  }

  // ── Sprite-Verwaltung ──

  private take(layer: Container, tex: Texture): Sprite {
    const s = this.free.pop() ?? new Sprite();
    // Pixi merkt sich eine gesetzte Breite und wendet sie bei jedem Bildwechsel wieder an: Ohne das Zurücksetzen
    // schrumpft Bewegtes wie der Brunnen auf die Größe des Effekts, dem das Sprite vorher gehörte
    s.width = s.height = 0;
    s.scale.set(1);
    s.texture = tex;
    s.visible = true;
    s.alpha = 1;
    s.tint = 0xffffff;
    s.rotation = 0;
    s.zIndex = 0;
    s.blendMode = layer === this.light ? "add" : "normal";
    layer.addChild(s);
    return s;
  }
  private recycle(s: Sprite): void {
    s.visible = false;
    s.removeFromParent();
    this.free.push(s);
  }
  /** Sprite zu einem Objekt der Spiellogik holen oder anlegen */
  private keep(key: string, layer: Container, name: SpriteName, k = 1): Sprite {
    this.used.add(key);
    let s = this.sprites.get(key);
    if (!s) {
      s = this.take(layer, this.tex[name]);
      this.sprites.set(key, s);
      this.born.set(key, this.time);
      this.fit(s, name, k);
    }
    return s;
  }

  private emit(mode: Mode, count: number, o: ParticleOptions): void {
    if (this.particles.length > MAX_PARTICLES * this.effects) return;
    const tex = { streak: this.tex.streak, shard: this.tex.shard, puff: this.tex.smoke, ember: this.tex.glow, strand: this.tex.strand }[mode];
    for (let i = 0; i < count; i++) {
      const a = (o.angle ?? 0) + (Math.random() - 0.5) * (o.spread ?? TAU), v = o.speed * (0.35 + Math.random() * 0.8);
      const s = this.take(mode === "streak" || mode === "ember" ? this.light : this.air, tex);
      s.anchor.set(0.5);
      s.tint = o.tint;
      s.rotation = mode === "streak" ? a : Math.random() * TAU;
      const max = o.life * (0.65 + Math.random() * 0.6);
      this.particles.push({
        s, mode, x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * (mode === "shard" ? 0.7 : 1), z: 0, vz: mode === "shard" ? 2.5 + Math.random() * 4 : 0,
        life: max, max, size: o.size * (0.6 + Math.random() * 0.7), spin: (Math.random() - 0.5) * (mode === "puff" ? 0.05 : 0.45), alpha: o.alpha ?? 1,
      });
    }
  }

  /** Kurzes Aufleuchten */
  private flashAt(x: number, y: number, size: number, tint: number, alpha: number, max: number): void {
    const s = this.effect("glow", max, (sp, t) => { sp.alpha = alpha * (1 - t); sp.width = sp.height = size * (0.8 + t * 0.4); }, this.light);
    s.position.set(x, y);
    s.tint = tint;
  }

  private decal(name: SpriteName, x: number, y: number, w: number, h: number, tint: number, alpha: number, max: number): void {
    if (this.stains.length >= MAX_DECALS * this.effects) this.recycle(this.stains.shift()!.s);
    const s = this.effect(name, max, (sp, t) => { sp.alpha = alpha * Math.min(1, (1 - t) * 2.5); }, this.decals, this.stains);
    s.position.set(x, y);
    s.width = w;
    s.height = h;
    s.tint = tint;
  }

  private effect(name: SpriteName, max: number, update: Fx["update"], layer = this.air, list = this.fx): Sprite {
    const s = this.take(layer, this.tex[name]);
    const { box } = SPRITE_DEFS[name];
    s.anchor.set(-box[0] / box[2], -box[1] / box[3]);
    list.push({ s, life: 0, max, update });
    update(s, 0);
    return s;
  }

  private numberStyle(): TextStyleOptions {
    return { fontFamily: this.font, fontWeight: "800", fontSize: 44, fill: "#ffffff", stroke: { color: "#07070d", width: 9 } };
  }

  private number(x: number, y: number, text: string, tint: number, big = false, minor = !big): void {
    if (minor && this.nums.length >= MAX_NUMBERS * this.effects) return;
    let t = this.numPool.pop();
    if (!t) {
      t = new BitmapText({ text: "", style: this.numberStyle() });
      t.anchor.set(0.5);
      this.numbers.addChild(t);
    }
    t.visible = true;
    t.text = text;
    t.tint = tint;
    this.nums.push({ t, x: x + (Math.random() - 0.5) * 18, y, vx: (Math.random() - 0.5) * 0.8, life: 0, big });
  }

  // ── Ereignisse ──

  onEvents(events: GameEvent[], g: OmageddonEngine): void {
    if (!this.ready) return;
    for (const e of events) {
      this.stirBoss(e, g);
      const limit = EFFECT_LIMIT[e.type];
      if (limit && this.fx.length >= limit * this.effects && !(e.type === "kill" && ENEMIES[e.kind].boss)) continue;
      switch (e.type) {
        case "hit": {
          const a = Math.atan2(e.y - g.y, e.x - g.x), y = e.y + 18;
          if (showsNumber(e.crit)) this.number(e.x, e.y, String(e.damage), e.crit ? 0xffd04a : 0xffffff, e.crit, true);
          this.emit("streak", e.crit ? 7 : 3, { x: e.x, y, angle: a, spread: 1.8, speed: e.crit ? 11 : 8, size: e.crit ? 11 : 8, life: 13, tint: e.crit ? 0xffd04a : 0xe8f4ff });
          this.flare(e.x, y, e.crit ? 74 : 40, e.crit ? 0xffd04a : 0xffffff);
          break;
        }
        case "kill": this.death(e.kind, e.x, e.y, g); break;
        case "stab": case "beam": this.attack(e, g); break;
        case "sweep": this.sweep(e, g); break;
        case "parry":
          this.flare(e.x, e.y, 80, 0xffffff);
          this.emit("streak", 6, { x: e.x, y: e.y, speed: 10, size: 10, life: 14, tint: 0xff8ab4 });
          break;
        case "boom": this.explosion(e.x, e.y, e.radius); break;
        case "hurt":
          this.hurtFlash = 1;
          this.shake = Math.max(this.shake, 9);
          this.number(g.x, g.y - 70, `-${e.damage}`, 0xff5c6c, true);
          this.emit("streak", 10, { x: g.x, y: g.y, speed: 10, size: 12, life: 18, tint: 0xff4d5e });
          this.flashAt(g.x, g.y, 230, 0xff2d45, 0.6, 12);
          break;
        case "coin":
          this.flare(e.x, e.y, 34, 0xffd04a);
          this.emit("ember", 2, { x: e.x, y: e.y, speed: 2.5, size: 14, life: 16, tint: 0xffc02e });
          break;
        case "soup":
          this.number(g.x, g.y - 70, `+${e.heal}`, 0x6ee787, true);
          this.emit("ember", 8, { x: g.x, y: g.y, speed: 4, size: 18, life: 26, tint: 0x6ee787 });
          break;
        case "ram":
          this.flare(e.x, e.y, 110, 0xffc04a);
          this.emit("streak", 8, { x: e.x, y: e.y, angle: Math.atan2(e.y - g.y, e.x - g.x), spread: 2, speed: 13, size: 12, life: 16, tint: 0xffa04a });
          this.shake = Math.max(this.shake, 4);
          break;
        case "build":
          this.emit("puff", 5, { x: e.x, y: e.y + 20, speed: 2.5, size: 44, life: 26, tint: 0xd9c9a0, alpha: 0.4 });
          this.ring(e.x, e.y + 20, 60, 0xffc04a, 18);
          break;
        case "bolt": this.bolt(e); break;
        case "zap": this.zap(e); break;
        case "pop":
          this.flashAt(e.x, e.y, e.radius * 2.6, 0xffd04a, 0.8, 12);
          this.ring(e.x, e.y, e.radius, 0xffe08a, 16);
          this.emit("streak", 8, { x: e.x, y: e.y, speed: 10, size: 11, life: 15, tint: 0xffe08a });
          break;
        case "block":
          this.number(e.x, e.y - 70, "Abgefedert!", 0x8fd0ff, true);
          this.ring(e.x, e.y, 95, 0x8fd0ff, 22);
          this.emit("puff", 6, { x: e.x, y: e.y, speed: 4, size: 40, life: 30, tint: 0xf2f4ff, alpha: 0.6 });
          break;
        case "shove":
          this.ring(e.x, e.y, 150, 0xffffff, 18);
          this.emit("puff", 8, { x: e.x, y: e.y + 20, speed: 6, size: 40, life: 22, tint: 0xc8cde0, alpha: 0.4 });
          break;
        case "bass":
          for (const [k, m] of [[0.5, 14], [0.8, 20], [1.1, 28]]) this.ring(e.x, e.y, e.radius * k, 0xc6ff3d, m);
          this.emit("puff", 10, { x: e.x, y: e.y + 20, speed: 8, size: 40, life: 22, tint: 0xeaffb0, alpha: 0.35 });
          this.shake = Math.max(this.shake, 4);
          break;
        case "program":
          if (e.works) {
            for (const [k, m] of [[0.6, 18], [1, 30]]) this.ring(e.x, e.y, e.radius * k, 0x7cc8ff, m);
            this.emit("shard", 10, { x: e.x, y: e.y, speed: 9, size: 13, life: 26, tint: 0x9fd4ff });
            this.number(e.x, e.y - 86, "Läuft!", 0x9fd4ff, true);
          } else {
            this.emit("puff", 4, { x: e.x, y: e.y - 40, speed: 2, size: 30, life: 30, tint: 0x9aa0b8, alpha: 0.5 });
            this.number(e.x, e.y - 86, "Tut nichts.", 0xb8bdd0, true);
          }
          break;
        case "magnet": for (const [r, m] of [[260, 26], [160, 34]]) this.ring(e.x, e.y, r, 0xffd04a, m); break;
        case "level":
          this.levelGlow = 70;
          this.ring(g.x, g.y, 150, 0xffc02e, 30);
          this.flashAt(g.x, g.y, 420, 0xffb020, 0.55, 30);
          this.emit("ember", 18, { x: g.x, y: g.y, speed: 6, size: 22, life: 38, tint: 0xffd04a });
          this.number(g.x, g.y - 96, "LEVEL!", 0xffd04a, true);
          break;
        case "blink":
          for (const [x, y] of [[e.x, e.y], [e.tx, e.ty]]) {
            this.flashAt(x, y, 150, 0xe83a9c, 0.75, 12);
            this.emit("shard", 5, { x, y, speed: 5, size: 14, life: 24, tint: 0x5ff5e2 });
          }
          break;
        case "jack":
          this.emit("puff", 4, { x: e.x, y: e.y, speed: 3, size: 40, life: 22, tint: 0xd8c8ff, alpha: 0.5 });
          this.emit("shard", 6, { x: e.x, y: e.y, speed: 7, size: 15, life: 34, tint: 0xffc02e });
          break;
        case "bang":
          this.explosion(e.x, e.y, GIFT.radius);
          this.flashAt(e.x, e.y, GIFT.radius * 3.4, 0xff5a3c, 0.9, 18);
          for (const [r, m] of [[GIFT.radius * 0.7, 14], [GIFT.radius * 1.15, 26]]) this.ring(e.x, e.y, r, 0xff9a4a, m);
          this.shake = Math.max(this.shake, 11);
          // Feuerball, der kurz stehen bleibt
          this.flashAt(e.x, e.y, GIFT.radius * 2.3, 0xff7a1e, 1, 34);
          this.emit("ember", 16, { x: e.x, y: e.y, speed: 7, size: 130, life: 30, tint: 0xff8a2a });
          this.emit("streak", 16, { x: e.x, y: e.y, speed: 26, size: 22, life: 24, tint: 0xffd27a });
          // Geschenkpapier und Schleifen fliegen durch den Bus
          for (const tint of [0x8d4fe6, 0xffc02e, 0xff6b81]) this.emit("shard", 9, { x: e.x, y: e.y, speed: 13, size: 21, life: 48, tint });
          this.emit("strand", 8, { x: e.x, y: e.y, speed: 14, size: 34, life: 60, tint: 0xffc02e });
          this.emit("puff", 6, { x: e.x, y: e.y, speed: 7, size: 170, life: 62, tint: 0x3a2e44, alpha: 0.7 });
          break;
        case "treat":
          this.ring(e.x, e.y, GIFT.radius, 0xffd04a, 26);
          this.flashAt(e.x, e.y, 340, 0xffc02e, 0.7, 20);
          this.emit("ember", 18, { x: e.x, y: e.y, speed: 7, size: 22, life: 40, tint: 0xffd04a });
          this.number(e.x, e.y - 60, "Münzen!", 0xffd04a, true);
          break;
        case "enemyShot": this.flashAt(e.x, e.y, 90, 0xff3d86, 0.7, 9); break;
        case "bossSpawn":
          this.shake = 16;
          for (const [size, max] of [[300, 34], [430, 48]]) this.ring(g.bossEnemy?.x ?? ARENA_W / 2, g.bossEnemy?.y ?? 190, size, BOSS_LIGHT[g.bossEnemy?.kind ?? "boss"]!, max);
          this.flashAt(g.bossEnemy?.x ?? ARENA_W / 2, g.bossEnemy?.y ?? 190, 700, BOSS_LIGHT[g.bossEnemy?.kind ?? "boss"]!, 0.7, 26);
          break;
        case "charge":
          this.emit("puff", 5, { x: e.x, y: e.y + 16, speed: 3, size: 46, life: 24, tint: 0xc8cde0, alpha: 0.4 });
          this.flashAt(e.x, e.y, 130, 0xff4d5e, 0.7, 10);
          break;
        case "bump":
          this.shake = Math.max(this.shake, 4);
          this.flare(e.x, e.y, 90, 0xffe08a);
          this.emit("streak", 8, { x: e.x, y: e.y, speed: 9, size: 10, life: 16, tint: 0xffd04a });
          this.emit("puff", 4, { x: e.x, y: e.y, speed: 2.5, size: 44, life: 26, tint: 0xc8cde0, alpha: 0.4 });
          break;
        case "toss": this.emit("puff", 3, { x: e.x, y: e.y - 20, speed: 2.2, size: 34, life: 20, tint: 0xf0dcc0, alpha: 0.45 }); break;
        case "splat": this.splat(e); break;
        case "steal":
          this.number(g.x, g.y - 70, `-${e.value}`, 0xffc02e, true);
          this.emit("ember", 8, { x: e.x, y: e.y, speed: 5, size: 18, life: 24, tint: 0xffc02e });
          break;
        case "refund":
          this.number(e.x, e.y - 30, `+${e.value}`, 0xffd04a, true);
          this.emit("ember", 14, { x: e.x, y: e.y, speed: 6, size: 20, life: 32, tint: 0xffd04a });
          this.ring(e.x, e.y, 80, 0xffc02e, 22);
          break;
        case "escape": this.emit("puff", 6, { x: e.x, y: e.y, speed: 3, size: 50, life: 30, tint: 0xd8dcec, alpha: 0.5 }); break;
        case "call": for (const [r, m] of [[110, 22], [180, 32], [250, 42]]) this.ring(e.x, e.y, r, 0x5ff5e2, m); break;
        case "curve": this.flashAt(g.x, g.y, 300, 0xffd04a, 0.35, 16); break;
        case "kick":
          this.shake = Math.max(this.shake, 4);
          this.flare(e.x, e.y, 90, 0xffffff);
          this.emit("puff", 4, { x: e.x, y: e.y + 20, speed: 3, size: 40, life: 24, tint: 0xc8b898, alpha: 0.45 });
          break;
        case "goal":
          this.number(ARENA_W / 2 + (e.x < ARENA_W / 2 ? -520 : 520), e.y - 60, "TOR!", 0xffd04a, true);
          this.shake = Math.max(this.shake, 8);
          this.flashAt(e.x, e.y, 420, 0xffd98a, 0.6, 20);
          for (const tint of [0xffd04a, 0x2dd4bf, 0xff6b81]) this.emit("strand", 7, { x: e.x, y: e.y, angle: e.x < ARENA_W / 2 ? 0 : Math.PI, spread: 1.8, speed: 14, size: 28, life: 80, tint });
          break;
        case "unplug":
          this.flashAt(e.x, e.y, 150, 0x8fe8ff, 0.7, 12);
          this.emit("streak", 9, { x: e.x, y: e.y, speed: 9, size: 10, life: 18, tint: 0x8fe8ff });
          break;
        case "bark": for (const [r, m] of [[70, 16], [110, 24]]) this.ring(e.x, e.y, r, 0xff8ad8, m); break;
        case "tent": this.emit("puff", 3, { x: e.x, y: e.y + 26, speed: 2.4, size: 40, life: 24, tint: 0xa8b088, alpha: 0.4 }); break;
        case "patch":
          for (const [k, m] of [[0.5, 22], [1, 38]]) this.ring(e.x, e.y, e.radius * k, 0x2dd4bf, m);
          this.flashAt(e.x, e.y, e.radius * 1.6, 0x2dd4bf, 0.55, 24);
          this.number(e.x, e.y - 50, "Update!", 0x7ff5e4, true);
          this.shake = Math.max(this.shake, 6);
          break;
        case "dark": this.shake = Math.max(this.shake, 3); break;
        case "dig": case "burst": case "split": {
          const big = e.type === "burst", r = big ? e.radius : 70;
          if (e.type !== "split") this.decal("hole", e.x, e.y + 14, 150, 88, 0xffffff, 0.9, 260);
          this.emit("shard", big ? 16 : 8, { x: e.x, y: e.y, speed: big ? 10 : 5, size: 20, life: 46, tint: 0xd9a060 });
          this.emit("puff", big ? 9 : 5, { x: e.x, y: e.y, speed: r / 22, size: 90, life: 40, tint: 0xe8c898, alpha: 0.5 });
          if (big) this.ring(e.x, e.y, r, 0xffc27a, 20);
          if (e.type === "split") { this.number(e.x, e.y - 70, "Zwei!", 0xffd04a, true); this.flashAt(e.x, e.y, 420, 0xffc27a, 0.7, 20); }
          this.shake = Math.max(this.shake, e.type === "dig" ? 4 : 10);
          break;
        }
        case "echo": for (const [r, m] of [[60, 18], [110, 28]]) this.ring(e.x, e.y, r, 0x5fd0ff, m); break;
        case "lag": this.ring(e.x, e.y, 120, 0xb48cff, 26); break;
        case "snapback":
          this.flashAt(e.x, e.y, 200, 0xb48cff, 0.6, 14);
          this.flashAt(e.tx, e.ty, 300, 0xb48cff, 0.75, 18);
          this.ring(e.tx, e.ty, 90, 0xd8c4ff, 20);
          this.number(e.tx, e.ty - 70, "Lag!", 0xd8c4ff, true);
          for (let i = 1; i < 7; i++) this.emit("ember", 2, { x: lerp(e.x, e.tx, i / 7), y: lerp(e.y, e.ty, i / 7), speed: 1.2, size: 30, life: 24, tint: 0xb48cff });
          this.shake = Math.max(this.shake, 7);
          break;
        case "offline": this.shake = Math.max(this.shake, 8); break;
        case "slide":
          this.shake = Math.max(this.shake, 6);
          this.emit("puff", 6, { x: g.x, y: g.y + 40, speed: 4, size: 36, life: 26, tint: 0xd8cfe8, alpha: 0.4 });
          break;
        case "roll": case "snap":
          this.emit("puff", 3, { x: e.x, y: e.y + 18, speed: 2.5, size: 38, life: 20, tint: 0xc8cde0, alpha: 0.4 });
          if (e.type === "snap") this.flashAt(e.x, e.y, 130, 0xffb13d, 0.6, 10);
          break;
        case "rally": for (const [r, m] of [[130, 20], [240, 30], [340, 40]]) this.ring(e.x, e.y, r, 0xff5c4d, m); break;
        case "steam": this.shake = Math.max(this.shake, 6); this.flashAt(e.x, e.y, 420, 0xfff0dc, 0.6, 14); break;
        case "prize":
          this.number(e.x, e.y - 120, PRIZES[e.prize], e.prize === 3 ? 0x6ee787 : 0xffd04a, true);
          this.ring(e.x, e.y, 150, 0xffd04a, 24);
          break;
        case "suck": this.pull = 0; this.shake = Math.max(this.shake, 6); break;
        case "victory":
          // Konfetti in mehreren Farben und ein goldener Schein um die Figur
          for (const tint of [0xffd04a, 0x2dd4bf, 0xff6b81, 0x8b5cf6]) this.emit("strand", 14, { x: e.x, y: e.y - 60, speed: 15, size: 30, life: 130, tint });
          this.levelGlow = 120;
          break;
        case "phase":
          this.shake = e.phase === 3 ? 22 : 12;
          for (const [r, m] of [[180, 26], [320, 42]]) this.ring(e.x, e.y, r, e.phase === 3 ? 0x6aa8ff : 0xff9a2e, m);
          this.flashAt(e.x, e.y, e.phase === 3 ? 1000 : 600, e.phase === 3 ? 0xffffff : 0xff9a2e, 0.85, 26);
          if (e.phase === 3) {
            // ALLYs Hülle oder RABATTOs Goldanzug platzt ab
            this.emit("shard", 30, { x: e.x, y: e.y, speed: 12, size: 38, life: 80, tint: g.bossEnemy?.kind === "sellout" ? 0xe0a92e : 0xdfe5f5 });
            this.emit("puff", 10, { x: e.x, y: e.y, speed: 6, size: 150, life: 60, tint: 0x4a5070, alpha: 0.5 });
          }
          break;
        case "waveStart": this.clear(); this.camX = g.x; this.camY = g.y; break;
        case "lost":
          this.emit("puff", 8, { x: g.x, y: g.y, speed: 3, size: 90, life: 60, tint: 0xbcc1d2, alpha: 0.5 });
          this.emit("strand", 16, { x: g.x, y: g.y, speed: 8, size: 40, life: 60, tint: 0xd0303f });
          this.flashAt(g.x, g.y, 420, 0xff5c6c, 0.7, 24);
          this.shake = 14;
          break;
      }
    }
  }

  /** Greift ein Endgegner an, geht ein Ruck durch ihn */
  private stirBoss(e: GameEvent, g: OmageddonEngine): void {
    if (e.type !== "enemyShot" && e.type !== "burst" && e.type !== "dig" && e.type !== "split" && e.type !== "lag" && e.type !== "glitching" && e.type !== "toss" && e.type !== "fence" && e.type !== "print" && e.type !== "call" && e.type !== "steam" && e.type !== "phase" && e.type !== "prize") return;
    for (const b of g.enemies) {
      const s = this.bosses.get(b.id);
      if (s && ("x" in e ? Math.hypot(e.x - b.x, e.y - b.y) < 90 : b === g.bossEnemy)) s.kick = 1;
    }
  }

  /** Essen klatscht auf den Boden */
  private splat(e: Extract<GameEvent, { type: "splat" }>): void {
    const tint = FOOD_TINT[e.food];
    this.decal("splat", e.x, e.y, e.radius * 1.9, e.radius * 1.3, tint, 0.55, 200);
    this.ring(e.x, e.y, e.radius, tint, 16);
    this.flashAt(e.x, e.y, e.radius * 2.4, tint, 0.5, 10);
    this.emit("shard", 6, { x: e.x, y: e.y, speed: 5, size: 15, life: 34, tint });
    this.shake = Math.max(this.shake, 2);
  }

  private ring(x: number, y: number, radius: number, tint: number, max: number): void {
    const s = this.effect("ring", max, (sp, t) => { const o = 1 - (1 - t) ** 3; sp.alpha = 0.75 * (1 - t); sp.width = sp.height = radius * 2.35 * (0.3 + o * 0.7); }, this.light);
    s.position.set(x, y);
    s.tint = tint;
  }

  private flare(x: number, y: number, size: number, tint: number): void {
    const s = this.effect("flare", 8, (sp, t) => { sp.alpha = 0.95 * (1 - t * t); sp.width = sp.height = size * (0.5 + t * 0.7); }, this.light);
    s.position.set(x, y);
    s.rotation = Math.random() * TAU;
    s.tint = tint;
  }

  private attack(e: Extract<GameEvent, { type: "stab" | "beam" }>, g: OmageddonEngine): void {
    const w = g.weapons[e.slot];
    if (!w) return;
    const off = slotOffset(e.slot, g.weapons.length), spot = weaponSpot(e.slot, g.weapons.length);
    const tint = TIER_TINT[w.tier - 1];
    const beam = e.type === "beam";
    // Beginnt an der gezeigten Waffenspitze und endet genau dort, wo die Reichweite der Spiellogik endet
    const x = g.x + spot.x + e.dx * (beam ? 44 : 10), y = g.y + spot.y + e.dy * (beam ? 44 : 10);
    const tx = g.x + off.x + e.dx * e.length - x, ty = g.y + off.y + e.dy * e.length - y, reach = Math.hypot(tx, ty);
    const length = Math.max(20, reach), a = Math.atan2(ty, tx), dirX = Math.cos(a), dirY = Math.sin(a);
    const len = length / this.tex[e.type].width, h = this.tex[e.type].height;
    if (beam) {
      const color = w.tier === 1 ? 0x2dd4bf : tint;
      const outer = this.effect("beam", 15, (s, t) => { s.alpha = 0.7 * (1 - t); s.scale.set(len, ((46 + w.tier * 20) / h) * (1 - t * 0.6)); }, this.light);
      const core = this.effect("beam", 9, (s, t) => { s.alpha = 1 - t * t; s.scale.set(len, ((15 + w.tier * 7) / h) * (1 - t * 0.8)); }, this.light);
      for (const s of [outer, core]) { s.position.set(x, y); s.rotation = a; }
      outer.tint = color;
      core.tint = 0xf4fffd;
      const ex = x + dirX * length, ey = y + dirY * length;
      this.flashAt(x, y, 70 + w.tier * 22, color, 0.9, 8);
      this.flashAt(ex, ey, 80 + w.tier * 24, color, 0.8, 11);
      this.emit("streak", 4 + w.tier, { x: ex, y: ey, angle: a, spread: 2.6, speed: 9, size: 9, life: 15, tint: color });
      for (let k = 0; k < 2 + w.tier; k++) {
        const d = Math.random() * length;
        this.emit("ember", 1, { x: x + dirX * d, y: y + dirY * d, speed: 1.6, size: 13, life: 22, tint: color });
      }
      return;
    }
    // Drei schnelle Stiche: einer genau, zwei leicht versetzt
    for (const k of [0, -1, 1]) {
      const s = this.effect("stab", k ? 10 : 8, (sp, t) => {
        const grow = Math.min(1, 0.45 + t * 1.6);
        sp.alpha = (k ? 0.4 : 0.85) * (1 - t * t);
        sp.scale.set(len * grow * (k ? 0.86 : 1), ((26 + w.tier * 12) / h) * (1 - t * 0.55) * (k ? 0.7 : 1));
      }, this.light);
      s.position.set(x, y);
      s.rotation = a + k * 0.11;
      s.tint = tint;
    }
    if (w.tier > 1) this.flashAt(x + dirX * length * 0.8, y + dirY * length * 0.8, 60 + w.tier * 20, tint, 0.6, 9);
  }

  /** Blitz der Dauerwelle: eine gezackte Kette kurzer Strahlen */
  private zap(e: Extract<GameEvent, { type: "zap" }>): void {
    const parts = 5;
    let x = e.x, y = e.y;
    for (let i = 1; i <= parts; i++) {
      const t = i / parts, j = i === parts ? 0 : 34;
      const nx = lerp(e.x, e.tx, t) + (Math.random() - 0.5) * j, ny = lerp(e.y, e.ty, t) + (Math.random() - 0.5) * j;
      const len = Math.max(8, Math.hypot(nx - x, ny - y)) / this.tex.beam.width;
      const s = this.effect("beam", 12, (sp, k) => { sp.alpha = 1 - k; sp.scale.set(len, (26 / this.tex.beam.height) * (1 - k * 0.5)); }, this.light);
      s.position.set(x, y);
      s.rotation = Math.atan2(ny - y, nx - x);
      s.tint = 0xa8c8ff;
      x = nx;
      y = ny;
    }
    this.flare(e.tx, e.ty, 70, 0xc8dcff);
  }

  /** Schuss aus Kleinholz’ Geschütz, dünner als die Waffen der Figur */
  private bolt(e: Extract<GameEvent, { type: "bolt" }>): void {
    const x = e.x + e.dx * 34, y = e.y - 8 + e.dy * 20, tx = e.x + e.dx * e.length, ty = e.y + e.dy * e.length;
    const len = Math.max(10, Math.sqrt((tx - x) ** 2 + (ty - y) ** 2)) / this.tex.beam.width;
    const s = this.effect("beam", 8, (sp, t) => { sp.alpha = 0.9 * (1 - t); sp.scale.set(len, (22 / this.tex.beam.height) * (1 - t * 0.6)); }, this.light);
    s.position.set(x, y);
    s.rotation = Math.atan2(ty - y, tx - x);
    s.tint = 0xffd27a;
    this.flashAt(x, y, 50, 0xffc04a, 0.8, 6);
  }

  private sweep(e: Extract<GameEvent, { type: "sweep" }>, g: OmageddonEngine): void {
    const w = g.weapons[e.slot];
    if (!w) return;
    const off = slotOffset(e.slot, g.weapons.length), a = Math.atan2(e.dy, e.dx), x = g.x + off.x, y = g.y + off.y;
    const size = (e.length * 2.2) / 200;
    for (const k of [0, 1]) {
      const s = this.effect("slash", 11 + k * 5, (sp, t) => {
        sp.alpha = (k ? 0.25 : 0.6) * (1 - t * t);
        sp.rotation = a - 1 + (1 - (1 - t) ** 3) * 1.7 - k * 0.3;
      }, this.light);
      s.position.set(x, y);
      s.scale.set((size * 200) / this.tex.slash.width * 1.1);
      s.tint = TIER_TINT[w.tier - 1];
    }
  }

  private explosion(x: number, y: number, r: number): void {
    const big = r > 70;
    this.decal("scorch", x, y, r * 1.9, r * 1.5, 0xffffff, 0.42, 110);
    this.flashAt(x, y, r * 3.4, 0x9a6bff, 0.85, 16);
    this.flashAt(x, y, r * 1.7, 0xffffff, 0.95, 8);
    this.ring(x, y, r, 0xcbb4ff, 20);
    this.emit("puff", big ? 7 : 3, { x, y, speed: r / 24, size: r * 0.95, life: 34, tint: 0x8a72c8, alpha: 0.42 });
    this.emit("streak", big ? 14 : 6, { x, y, speed: r / 6.5, size: 13, life: 18, tint: 0xe2d4ff });
    this.emit("strand", big ? 11 : 4, { x, y, speed: r / 11, size: big ? 36 : 24, life: 40, tint: 0xb094ff });
    this.shake = Math.max(this.shake, big ? 5 : 2);
  }

  private death(kind: EnemyKind, x: number, y: number, g: OmageddonEngine): void {
    const tint = KIND_TINT[kind], a = Math.atan2(y - g.y, x - g.x);
    if (ENEMIES[kind].boss) {
      const glow = BOSS_LIGHT[kind]!;
      this.shake = 24;
      this.decal("scorch", x, y, 460, 330, 0xffffff, 0.9, 400);
      this.flashAt(x, y, 1100, glow, 0.95, 36);
      this.flashAt(x, y, 420, 0xffffff, 1, 18);
      for (const [r, m] of [[190, 26], [320, 40], [460, 56]]) this.ring(x, y, r, glow, m);
      this.emit("shard", 34, { x, y, speed: 11, size: 38, life: 80, tint });
      this.emit("shard", 18, { x, y, speed: 9, size: 30, life: 80, tint: glow });
      this.emit("puff", 14, { x, y, speed: 6, size: 190, life: 80, tint: 0x4a5070, alpha: 0.55 });
      this.emit("streak", 34, { x, y, speed: 24, size: 20, life: 34, tint: 0xffd98a });
      return;
    }
    // Weißer Umriss platzt auf, Splitter fliegen in Schlagrichtung, am Boden bleibt ein Klecks
    const { box, scale } = SPRITE_DEFS[kind];
    const ghost = this.effect("dot", 7, (s, t) => { s.alpha = 0.9 * (1 - t); s.width = box[2] * scale * (1 + t * 0.5); s.height = box[3] * scale * (1 - t * 0.45); });
    ghost.texture = this.tex.flash[kind]![0];
    ghost.position.set(x, y);
    this.decal("splat", x, y + 10, 78, 46, tint, 0.3, 320);
    this.flashAt(x, y, 150, tint, 0.65, 12);
    this.emit("shard", kind === "snail" ? 9 : 6, { x, y, angle: a, spread: 3, speed: 6, size: 19, life: 40, tint });
    this.emit("puff", 3, { x, y, speed: 1.8, size: 52, life: 26, tint, alpha: 0.35 });
    this.emit("streak", 5, { x, y, angle: a, spread: 2.2, speed: 10, size: 10, life: 16, tint: 0xffe8c8 });
  }

  // ── Bild ──

  private get effects(): number { return QUALITY[this.quality.level].effects; }

  /** Läuft das Spiel zu langsam, mit weniger Bildpunkten und Effekten weitermachen */
  adapt(fps: number, ms: number): void {
    if (!this.ready || !this.quality.sample(fps, ms)) return;
    const { width, height } = this.app.screen;
    this.app.renderer.resize(width, height, Math.min(window.devicePixelRatio || 1, QUALITY[this.quality.level].resolution));
  }

  /** `dt` in Ticks (1 = 1/60 s), 0 bei Pause */
  draw(g: OmageddonEngine, alpha: number, dt: number): void {
    if (!this.ready || (this.app.renderer as WebGLRenderer).context.isLost) return;
    if (this.drawn !== g) {
      // Neuer Lauf: die Nummern beginnen von vorn, alte Figuren dürfen nicht weiterverwendet werden
      this.drawn = g;
      for (const s of this.sprites.values()) this.recycle(s);
      this.sprites.clear();
      this.born.clear();
      this.bosses.clear();
    }
    this.time += dt;
    const px = lerp(g.px, g.x, alpha), py = lerp(g.py, g.y, alpha);
    this.camera(px, py, dt, g.slide);
    this.used.clear();
    this.updateRoom(g);
    this.drawRoom(g);
    if (this.room) this.ambience.draw(this.room, g, px, py, dt);

    for (const p of g.puddles) {
      const s = this.keep(`p${p.id}`, this.decals, "puddle");
      s.position.set(p.x, p.y);
      s.alpha = Math.min(1, p.life / 50);
    }
    for (const m of g.marks) {
      const s = this.keep(`m${m.id}`, this.decals, "mark", ENEMIES[m.kind].boss ? 3.2 : 1);
      s.position.set(m.x, m.y);
      s.alpha = 0.65 + 0.3 * Math.sin(this.time * 0.35);
      const l = this.keep(`ml${m.id}`, this.light, "glow");
      const size = (ENEMIES[m.kind].boss ? 420 : 105) * (1.15 - Math.min(1, m.t / 60) * 0.7);
      l.position.set(m.x, m.y);
      l.width = size;
      l.height = size * 0.6;
      l.tint = 0xff2d55;
      l.alpha = 0.55;
    }
    for (const c of g.drops) {
      if (c.soup) {
        const s = this.keep(`c${c.id}`, this.actors, "soup");
        const x = lerp(c.px, c.x, alpha), y = lerp(c.py, c.y, alpha) + Math.sin(this.time * 0.08 + c.id) * 3;
        s.position.set(x, y);
        s.zIndex = y + 14;
        this.glowAt(`cg${c.id}`, x, y, 110, 0xffb84a, 0.4);
        continue;
      }
      const s = this.keep(`c${c.id}`, this.decals, "coin", c.value > 1 ? 1.25 : 1);
      s.position.set(lerp(c.px, c.x, alpha), lerp(c.py, c.y, alpha) + (c.pulled ? 0 : Math.sin(this.time * 0.09 + c.id) * 2.5));
      // Münzen drehen sich und glänzen
      s.scale.x = s.scale.y * (0.35 + 0.65 * Math.abs(Math.cos(this.time * 0.05 + c.id)));
    }
    this.drawEnemies(g, px, py, alpha, dt);
    this.drawLan(g, px, py, alpha, dt);
    this.drawServer(g, px, py, alpha);
    for (const t of g.turrets) {
      const s = this.keep(`t${t.id}`, this.actors, "turret");
      const age = Math.min(1, (this.time - (this.born.get(`t${t.id}`) ?? 0)) / 12), f = Math.abs(s.scale.y) || 1;
      const kick = Math.max(0, 1 - t.since / 8) * 5;
      s.scale.x = t.dx < 0 ? -f : f;
      s.position.set(t.x - t.dx * kick, t.y + (1 - age) * -26);
      s.alpha = age;
      s.zIndex = t.y + 28;
      const sh = this.keep(`ts${t.id}`, this.decals, "shadow", 0.6);
      sh.position.set(t.x, t.y + 32);
    }
    for (const z of g.decoys) {
      const s = this.keep(`z${z.id}`, this.actors, "gnome");
      s.position.set(z.x, z.y);
      s.zIndex = z.y + 38;
      s.alpha = Math.min(1, z.life / 30);
      this.glowAt(`zg${z.id}`, z.x, z.y, 190 + 20 * Math.sin(this.time * 0.15), 0x6ee787, 0.4);
    }
    this.drawWeapons(g, px, py, dt);
    for (const l of g.lobs) {
      const t = Math.min(1, (l.t + alpha) / l.total);
      const x = lerp(l.x0, l.x1, t), y = lerp(l.y0, l.y1, t);
      const sh = this.keep(`ls${l.id}`, this.decals, "shadow", 0.3);
      sh.position.set(x, y);
      const small = l.split === 0;
      const s = this.keep(`l${l.id}`, this.air, l.split === 4 ? "yarn3" : l.split === 3 ? "yarn2" : "yarn1", small ? 0.55 : 1.15);
      const lift = 4 * t * (1 - t) * (small ? 42 : 105);
      s.position.set(x, y - lift);
      s.rotation = t * (small ? 9 : 7);
      if (dt > 0 && Math.random() < dt * (small ? 0.35 : 0.8)) this.emit("ember", 1, { x, y: y - lift, speed: 0.8, size: small ? 14 : 24, life: 16, tint: 0xffa04a });
    }
    for (const f of g.fangs) {
      const x = lerp(f.px, f.x, alpha), y = lerp(f.py, f.y, alpha);
      const s = this.keep(`f${f.id}`, this.air, `teeth${f.tier as 1 | 2 | 3}`, 1.25);
      s.position.set(x, y);
      s.rotation = f.t * 0.38;
      // Klappert im Flug
      s.scale.y = s.scale.x * (0.85 + 0.2 * Math.sin(this.time * 0.9));
      this.glowAt(`fg${f.id}`, x, y, 90 + f.tier * 14, f.tier === 1 ? 0xff8aa0 : TIER_TINT[f.tier - 1], 0.4);
      if (dt > 0 && Math.random() < dt * 0.5) this.emit("ember", 1, { x, y, speed: 0.6, size: 18, life: 14, tint: f.tier === 1 ? 0xffb3c0 : TIER_TINT[f.tier - 1] });
    }
    for (const b of g.shots) {
      const tag = b.by === "rabatto" || b.by === "sellout";
      const s = this.keep(`b${b.id}`, this.air, tag ? "priceTag" : b.by === "worm" ? "splinter" : "shot");
      s.position.set(lerp(b.px, b.x, alpha), lerp(b.py, b.y, alpha));
      s.rotation = tag ? Math.sin(this.time * 0.25 + b.id) * 0.5 : b.by === "worm" ? Math.atan2(b.vy, b.vx) : this.time * 0.14 + b.id;
      const l = this.keep(`bl${b.id}`, this.light, "glow");
      l.position.copyFrom(s.position);
      // Eingefroren: steht still, wird eisblau und blinkt kurz vor dem Weiterflug
      const frozen = !!b.hold && (b.hold > 16 || Math.sin(this.time * 1.4) > 0);
      if (b.hold) s.rotation = b.id;
      s.tint = frozen ? 0x9fd4ff : 0xffffff;
      l.width = l.height = (frozen ? 92 : 74) + Math.sin(this.time * 0.4 + b.id) * 10;
      l.tint = frozen ? 0x4aa8ff : 0xff2d78;
      l.alpha = 0.75;
      if (dt > 0 && Math.random() < dt * 0.25) this.emit("ember", 1, { x: b.x - b.vx * 2, y: b.y - b.vy * 2, speed: 0.4, size: 20, life: 14, tint: 0xff3d86 });
    }
    this.drawDanger(g, alpha, dt);
    this.drawHero(g, px, py, dt);

    for (const [key, s] of this.sprites) if (!this.used.has(key)) { this.sprites.delete(key); this.born.delete(key); this.recycle(s); }
    this.updateEffects(dt);
    this.drawVignette(g);
    this.drawArrows(g, alpha);
    this.app.render();
  }

  private camera(px: number, py: number, dt: number, slide: number): void {
    const w = this.app.screen.width, h = this.app.screen.height;
    this.viewW = w;
    this.viewH = h;
    this.zoom = Math.max(0.5, w > h ? Math.min(w / 1150, h / 740) : Math.min(w / 660, h / 900));
    const f = 1 - Math.pow(0.86, dt);
    this.camX += (px - this.camX) * f;
    this.camY += (py - this.camY) * f;
    const hw = w / 2 / this.zoom, hh = h / 2 / this.zoom, pad = 60;
    // Wo in der Wand etwas zu sehen ist, fährt das Bild ein Stück weiter
    const above = this.room && WALL_VIEW[this.room]?.above ? 112 : pad, below = this.room && WALL_VIEW[this.room]?.below ? 112 : pad;
    const limit = (v: number, half: number, size: number, from = pad, to = pad) => (half * 2 >= size + from + to ? (size + to - from) / 2 : Math.max(half - from, Math.min(size + to - half, v)));
    this.shade.width = w;
    this.shade.height = h;
    this.shade.alpha = 0.8;
    const cx = limit(this.camX, hw, ARENA_W), cy = limit(this.camY, hh, ARENA_H, above, below);
    const k = this.calm ? 0 : this.shake;
    this.shake = this.shake < 0.3 ? 0 : this.shake * Math.pow(0.87, dt);
    this.world.scale.set(this.zoom);
    // In Kurven neigt sich das Bild ein wenig mit
    this.lean += ((this.calm ? 0 : slide * 9) - this.lean) * Math.min(1, dt * 0.12);
    this.world.position.set(w / 2 - cx * this.zoom + Math.sin(this.time * 2.1) * k, h / 2 - (cy + this.lean) * this.zoom + Math.cos(this.time * 2.7) * k);
  }

  /** Pfützen und Hindernisse des Raums */
  private drawRoom(g: OmageddonEngine): void {
    const { slick, blocks } = g.room;
    slick.forEach((p, i) => {
      const s = this.keep(`sl${this.room}${i}`, this.ground, (this.room === "raststaette" ? COFFEES : PUDDLES)[i % 4], p.r / 97);
      if (this.room === "raststaette") s.alpha = 0.85;
      s.position.set(p.x, p.y);
      s.scale.y = s.scale.x * 1.15;
    });
    blocks.forEach((b, i) => {
      const name = furnitureName(b.kind, i), s = this.keep(`bk${this.room}${i}`, this.actors, name);
      s.position.set(b.x, b.y);
      if (b.kind === "deer") s.position.y -= 46;
      s.zIndex = b.y + (b.kind === "bed" ? 20 : b.kind === "seat" ? 26 : 38);
      const pics = this.tex.frames[name]!;
      if (pics.length > 1) s.texture = pics[Math.floor(this.time * 0.1) % pics.length];
    });
    this.drawFriends(g);
    if (g.room.belts) this.drawBelts(g.room.belts);
    if (g.curve) this.drawCurve(g.curve);
  }

  /** Die drei Gründer sitzen und stehen dabei, aber nur in ihrer eigenen Kampagne. Wer selbst gespielt wird, fehlt im Raum */
  private drawFriends(g: OmageddonEngine): void {
    const list = (g.scenarioId === "kaffeefahrt" && !g.endless && !g.custom && this.room && FRIENDS[this.room]) || [];
    list.forEach((f, i) => {
      const pics = this.tex.frames[f.pose];
      if (f.id === g.hero || !pics) return;
      const s = this.keep(`fr${this.room}${f.id}`, this.actors, f.pose);
      s.texture = pics[Math.floor(this.time / 34 + i * 0.6) % pics.length];
      // Wippen im Takt, nach einem besiegten Endgegner hüpfen sie
      const hop = this.calm ? 0 : g.victory > 0 ? Math.abs(Math.sin(this.time * 0.16 + i)) * 20 : Math.sin(this.time * 0.07 + i * 2) * 1.6;
      s.position.set(f.x, f.y - hop);
      s.zIndex = f.z;
      // Steht die Figur oder ein Gegner dahinter, durchscheinen lassen
      const near = (o: { x: number; y: number }) => o.y < f.z && Math.abs(o.x - f.x) < 62 && Math.abs(o.y - f.y) < 74;
      s.alpha += ((near(g) || g.enemies.some(near) ? 0.5 : 1) - s.alpha) * 0.15;
    });
  }

  /** Pfeile laufen auf den Förderbändern mit */
  private drawBelts(belts: Belt[]): void {
    belts.forEach((b, i) => {
      const gap = 112, way = (this.time * b.push) % gap, n = Math.floor((b.hx * 2) / gap);
      for (let k = 0; k <= n; k++) {
        const at = k * gap + (way < 0 ? way + gap : way), end = b.hx * 2 - at;
        if (end < 14) continue;
        const s = this.keep(`fb${i}-${k}`, this.decals, "chevron");
        s.position.set(b.x - b.hx + at, b.y);
        s.width = 74;
        s.height = 34;
        s.rotation = b.push > 0 ? -Math.PI / 2 : Math.PI / 2;
        s.tint = 0xffc04a;
        s.alpha = 0.42 * Math.max(0, Math.min(1, at / 60, end / 60));
      }
    });
  }

  /** Ball, Kabel, Schallringe, Ladebalken und die Dunkelheit im LAN-Keller */
  private drawLan(g: OmageddonEngine, px: number, py: number, alpha: number, dt: number): void {
    const { wires, waves } = this;
    wires.clear();
    waves.clear();
    if (g.ball && !g.ball.out) {
      const b = g.ball, x = lerp(b.px, b.x, alpha), y = lerp(b.py, b.y, alpha);
      if (dt > 0) this.roll += ((Math.abs(b.vx) > Math.abs(b.vy) ? b.vx : b.vy) / BALL.radius) * dt;
      const sh = this.keep("ball-shadow", this.decals, "shadow", 1.7);
      sh.position.set(x + 6, y + BALL.radius * 0.8);
      const s = this.keep("ball", this.actors, "ball");
      s.position.set(x, y);
      s.rotation = this.roll;
      s.zIndex = y + BALL.radius * 0.7;
      const v = Math.hypot(b.vx, b.vy);
      // Rollt er schnell genug, um jemanden zu überrollen, zieht er Staub hinter sich her
      if (dt > 0 && v > BALL.fast && Math.random() < dt * 0.4) this.emit("puff", 1, { x: x - b.vx * 5, y: y + 44 - b.vy * 5, speed: 1, size: 38, life: 26, tint: 0xc8b898, alpha: 0.35 });
    }
    if (g.phase === "wave") {
      for (const c of g.cables) {
        const ax = lerp(c.a.px, c.a.x, alpha), ay = lerp(c.a.py, c.a.y, alpha), bx = lerp(c.b.px, c.b.x, alpha), by = lerp(c.b.py, c.b.y, alpha), l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l;
        for (const [width, color] of [[11, 0x07070d], [5, c.live ? 0xffd04a : 0x5a6078]] as const) {
          wires.moveTo(ax, ay);
          for (let i = 1; i <= 12; i++) {
            const t = i / 12, o = Math.sin(t * Math.PI * 4 + (c.live && !this.calm ? this.time * 0.35 : 0)) * 6 * Math.sin(t * Math.PI);
            wires.lineTo(lerp(ax, bx, t) + nx * o, lerp(ay, by, t) + ny * o);
          }
          wires.stroke({ width, color, cap: "round", join: "round" });
        }
        if (!c.live) continue;
        const s = this.keep(`kab${c.id}`, this.light, "beam");
        s.position.set(ax, ay);
        s.rotation = Math.atan2(by - ay, bx - ax);
        s.width = l;
        s.height = 46;
        s.tint = 0x6fd8ff;
        s.alpha = this.calm ? 0.5 : 0.4 + 0.25 * Math.sin(this.time * 0.5);
      }
      const half = Math.acos(HEADSET.open);
      for (const o of g.rings) {
        const a = Math.atan2(DIR_Y[o.gap], DIR_X[o.gap]), r = o.r + HEADSET.speed * (alpha - 1), show = Math.min(1, (HEADSET.reach - r) / 90) * (o.hit ? 0.3 : 1);
        for (const [width, color, k] of [[22, 0xff3db0, 0.28], [7, 0xffb8e8, 0.95]] as const) waves.moveTo(o.x + Math.cos(a + half) * r, o.y + Math.sin(a + half) * r).arc(o.x, o.y, r, a + half, a - half + TAU).stroke({ width, color, alpha: k * show, cap: "round" });
        // Die Lücke ist grün markiert
        const s = this.keep(`rl${o.id}`, this.light, "glow");
        s.position.set(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r);
        s.width = s.height = Math.min(230, r * 1.1);
        s.tint = 0x6ee787;
        s.alpha = 0.5 * show;
      }
      for (const e of g.enemies) {
        if (e.kind !== "update") continue;
        const x = lerp(e.px, e.x, alpha), y = lerp(e.py, e.y, alpha) - 58, k = Math.min(1, e.t / UPDATE.load), soon = k > 0.75;
        waves.roundRect(x - 36, y - 7, 72, 14, 5).fill({ color: 0x05070f, alpha: 0.9 }).roundRect(x - 33, y - 4, Math.max(5, 66 * k), 8, 3).fill(soon ? 0xff5c6c : 0x2dd4bf);
        const s = this.keep(`up${e.id}`, this.decals, "ring");
        s.position.set(x, y + 58);
        s.width = s.height = UPDATE.range * 2.35;
        s.tint = soon ? 0xff5c6c : 0x2dd4bf;
        s.alpha = 0.1 + 0.3 * k * k;
      }
    }
    // Vor dem Ausfall flackert das Licht, höchstens dreimal je Sekunde
    const o = g.phase === "wave" ? g.outage : null, want = !o ? 0 : o.warn > 0 ? (this.calm ? 0.45 * (1 - o.warn / OUTAGE.warn) : Math.sin(this.time * 0.3) > 0.2 ? 0.5 : 0) : 1;
    this.darkness += (want - this.darkness) * Math.min(1, dt * 0.25);
    this.night.visible = this.nightRest.visible = this.darkness > 0.01;
    this.nightRest.clear();
    if (!this.night.visible) return;
    const R = 620, far = 3000;
    this.night.texture = this.tex.darkness;
    this.night.position.set(px, py);
    this.night.width = this.night.height = R * 2;
    this.night.alpha = this.nightRest.alpha = this.darkness;
    this.nightRest.rect(px - far, py - far, far * 2, far - R).rect(px - far, py + R, far * 2, far - R).rect(px - far, py - R, far - R, R * 2).rect(px + R, py - R, far - R, R * 2).fill({ color: 0x02030c, alpha: 0xf6 / 255 });
  }

  /** Pfeile am Boden zeigen, wohin gleich alles rutscht */
  private drawCurve(c: Curve): void {
    const warn = c.warn > 0, flow = this.calm ? 0 : (this.time * (warn ? 2.2 : 7)) % 150;
    for (let col = 0; col < 7; col++) for (let row = 0; row < 8; row++) {
      const y = row * 150 - 40 + (c.dir > 0 ? flow : 150 - flow);
      const s = this.keep(`cv${col}-${row}`, this.decals, "chevron");
      s.position.set(110 + col * 213, y);
      s.width = 78;
      s.height = 52;
      s.rotation = c.dir > 0 ? 0 : Math.PI;
      s.tint = warn ? 0xffd04a : 0xff8a4a;
      const fade = Math.max(0, Math.min(1, y / 90, (ARENA_H - y) / 90));
      s.alpha = fade * (warn ? (0.35 + (this.calm ? 0.2 : 0.3 * Math.abs(Math.sin(this.time * 0.13)))) * Math.min(1, (CURVE.warn - c.warn) / 15) : 0.5 * Math.min(1, c.hold / 20));
    }
  }

  /** Fliegendes Essen mit Landepunkt, ALLYs Lichtschranken */
  private drawDanger(g: OmageddonEngine, alpha: number, dt: number): void {
    for (const b of g.bombs) {
      const t = Math.min(1, (b.t + alpha) / b.total), x = lerp(b.x0, b.x1, t), y = lerp(b.y0, b.y1, t);
      const m = this.keep(`bm${b.id}`, this.decals, "mark", b.radius / 36);
      m.position.set(b.x1, b.y1);
      m.alpha = 0.45 + t * 0.5;
      const l = this.keep(`bg${b.id}`, this.light, "glow");
      l.position.set(b.x1, b.y1);
      l.width = b.radius * 2.8 * t;
      l.height = l.width * 0.65;
      l.tint = 0xff2d55;
      l.alpha = 0.6;
      const s = this.keep(`bo${b.id}`, this.air, `food${b.food as 0 | 1 | 2 | 3 | 4}`);
      s.position.set(x, y - 4 * t * (1 - t) * 150);
      s.rotation = t * 8 + b.id;
    }
    for (const p of g.spills) {
      const hot = Math.max(0, Math.min(1, (p.life - BARISTA.cool) / 40)), size = BARISTA.radius / 97;
      const s = this.keep(`pf${p.id}`, this.decals, COFFEES[p.id % 4], size);
      s.position.set(p.x, p.y);
      s.scale.y = s.scale.x;
      s.alpha = hot > 0 ? 1 : Math.min(0.55, p.life / 60);
      // Heiß glüht und dampft, abgekühlt ist er harmlos
      if (!hot) continue;
      const l = this.keep(`pg${p.id}`, this.light, "glow");
      l.position.set(p.x, p.y);
      l.width = BARISTA.radius * 3;
      l.height = l.width * 0.7;
      l.tint = 0xff5a1f;
      l.alpha = 0.75 * hot;
      if (dt > 0 && Math.random() < dt * 0.05) this.emit("puff", 1, { x: p.x, y: p.y - 14, angle: -Math.PI / 2, spread: 0.5, speed: 1.6, size: 30, life: 34, tint: 0xfff0dc, alpha: 0.4 });
    }
    // Kleingedrucktes: Papierstreifen quer durch den Saal, die Lücke ist grün markiert
    const word = ARENA_W / RABATTO.slots;
    for (const p of g.prints) {
      const y = p.y - (1 - alpha) * p.dir * RABATTO.printSpeed, show = Math.max(0, Math.min(1, (y + 25) / 40, (ARENA_H + 25 - y) / 40));
      for (let i = 0; i < RABATTO.slots; i++) {
        const free = i >= p.gap && i < p.gap + RABATTO.gap;
        if (free) continue;
        const s = this.keep(`pr${p.id}-${i}`, this.air, `print${((i + p.id) % 5) as 0 | 1 | 2 | 3 | 4}`);
        s.position.set((i + 0.5) * word, y);
        s.alpha = show;
      }
      for (const [k, x, len] of [["a", 0, p.gap * word], ["b", (p.gap + RABATTO.gap) * word, (RABATTO.slots - RABATTO.gap - p.gap) * word]] as const) {
        if (len <= 0) continue;
        const l = this.keep(`pl${p.id}${k}`, this.light, "beam");
        l.position.set(x, y);
        l.width = len;
        l.height = 95;
        l.tint = 0xff2d55;
        l.alpha = 0.3 * show;
      }
      const c = this.keep(`pc${p.id}`, this.decals, "chevron");
      c.position.set((p.gap + RABATTO.gap / 2) * word, y);
      c.width = 90;
      c.height = 60;
      c.rotation = p.dir > 0 ? 0 : Math.PI;
      c.tint = 0x6ee787;
      c.alpha = 0.7 * show;
    }
    // Springteufel: der Kreis zeigt, wie weit es gleich knallt
    for (const j of g.jacks) {
      const near = 1 - Math.max(0, j.t - alpha) / GIFT.fuse;
      const m = this.keep(`jm${j.id}`, this.decals, "mark", GIFT.radius / 36);
      m.position.set(j.x, j.y + 8);
      m.alpha = 0.5 + near * 0.5;
      const l = this.keep(`jg${j.id}`, this.light, "glow");
      l.position.set(j.x, j.y + 8);
      l.width = GIFT.radius * 2.6 * near;
      l.height = l.width * 0.6;
      l.tint = 0xff2d55;
      l.alpha = 0.6;
      const s = this.keep(`jk${j.id}`, this.actors, "jack"), pics = this.tex.frames.jack!, up = Math.min(1, near * 6);
      s.texture = pics[Math.floor(this.time * 0.3) % pics.length];
      const base = (SPRITE_DEFS.jack.box[2] * SPRITE_DEFS.jack.scale) / s.texture.width;
      s.scale.set(base * (1 + (near > 0.75 && !this.calm ? 0.08 * Math.sin(this.time * 1.6) : 0)), base * (0.3 + 0.7 * up + 0.25 * Math.sin(up * Math.PI)));
      s.position.set(j.x, j.y);
      s.zIndex = j.y + 30;
      s.tint = near > 0.7 && Math.sin(this.time * 1.2) > 0 ? 0xffa0a0 : 0xffffff;
    }
    for (const f of g.fences) {
      const flat = f.w > f.h, length = Math.max(f.w, f.h), warn = f.warn > 0;
      const pulse = this.calm ? 0.8 : 0.7 + 0.3 * Math.sin(this.time * (warn ? 0.5 : 0.25));
      const put = (key: string, layer: Container, size: number, tint: number, a: number) => {
        const s = this.keep(`${key}${f.id}`, layer, "beam");
        s.position.set(flat ? 0 : f.x + f.w / 2, flat ? f.y + f.h / 2 : 0);
        s.rotation = flat ? 0 : Math.PI / 2;
        s.width = length;
        s.height = size;
        s.tint = tint;
        s.alpha = a;
      };
      // Ankündigung: dünne blinkende Linie. Scharf: breiter Strahl mit hellem Kern
      if (warn) put("fw", this.decals, 26, 0xff5c7a, pulse * 0.8);
      else {
        const end = Math.min(1, f.life / 20);
        put("fa", this.decals, 90, 0xff2d55, 0.75 * end);
        put("fb", this.light, 100, 0xff2d55, pulse * end);
        put("fc", this.light, 30, 0xffe3ea, end);
      }
    }
  }

  private drawEnemies(g: OmageddonEngine, heroX: number, heroY: number, alpha: number, dt: number): void {
    for (const e of g.enemies) {
      const x = lerp(e.px, e.x, alpha), y = lerp(e.py, e.y, alpha);
      if (e.kind === "worm" && isHidden(e)) { this.drawMound(e, x, y, dt); continue; }
      if (e.kind === "wormpart") { this.drawWormPart(g, e, x, y); continue; }
      if (isBossKind(e.kind)) { this.drawBoss(g, e, e.kind, x, y, heroX, heroY, alpha, dt); continue; }
      const rush = e.kind === "vacuum" && e.mode === 2, dizzy = e.kind === "vacuum" && e.mode === 3, blinks = e.kind === "glitch" && e.mode === 1;
      const name: SpriteName = e.kind === "guide" && e.windup > 0 ? "guideCall" : e.kind === "headset" && (e.windup > 0 || e.t < 16) ? "headsetBark" : e.kind === "camper" && e.mode > 0 ? "camperOut" : e.kind;
      const leap = e.mode === 2 && e.kind === "blanket", flat = e.mode === 3 && e.kind === "blanket", still = e.kind === "gift" || e.kind === "camper";
      const sh = this.keep(`es${e.id}`, this.decals, "shadow", e.radius / 34);
      sh.position.set(x, y + e.radius * 1.05);
      const big = e.elite ? ELITE.radius : 1;
      const key = `e${e.id}${e.kind}`;
      const s = this.keep(key, this.actors, e.kind);
      const flash = g.phase === "wave" && e.flash < 4;
      const frames = (flash ? this.tex.flash : this.tex.frames)[name]!;
      const tex = frames[Math.floor(this.time * (rush ? 0.6 : e.kind === "bug" || e.kind === "phone" || e.kind === "sock" || e.kind === "suitcase" || e.kind === "plug" || leap ? 0.22 : still ? 0.05 : 0.13) * (e.tangle > 0 ? 0.4 : 1) + e.id) % frames.length];
      if (s.texture !== tex) s.texture = tex;
      // Aufploppen beim Erscheinen, Hüpfen im Lauf, beim Ausholen zusammenziehen, beim Treffer kurz aufblähen
      const base = (SPRITE_DEFS[e.kind].box[2] * SPRITE_DEFS[e.kind].scale * big) / s.texture.width;
      const age = this.time - (this.born.get(key) ?? 0);
      const pop = age < 14 ? Math.min(1.12, 0.3 + age * 0.075) : 1;
      const wave = (e.frozen ? 0 : this.time * 0.2) + e.id * 1.7;
      const wob = Math.sin(wave), hop = e.kind === "snail" || e.kind === "vacuum" || e.kind === "suitcase" || still || flat ? 0 : leap ? 46 * Math.sin((e.wait / BLANKET.leapTime) * Math.PI) : Math.abs(Math.sin(wave)) * (e.kind === "sock" ? 17 : e.kind === "guide" ? 13 : e.kind === "phone" ? 9 : e.kind === "washer" ? 3 : 5);
      const prep = e.windup > 0 ? 0.1 * Math.abs(Math.sin(this.time * 0.5)) + 0.06 : 0;
      const hit = flash ? 0.12 : 0;
      const flip = (e.kind === "snail" && heroX > x) || (e.kind === "phone" && e.x < e.px) ? -1 : 1;
      s.scale.set(base * pop * flip * (1 + wob * 0.03 + prep + hit), base * pop * (1 - wob * 0.03 - prep * 0.7 + hit) * (flat ? 0.55 : 1));
      s.position.set(x, y - hop);
      s.rotation = dizzy ? Math.sin(this.time * 0.35) * 0.28 : e.kind === "washer" ? Math.sin(this.time * 0.9) * 0.02 : e.kind === "snail" || e.kind === "vacuum" || e.kind === "suitcase" || still || flat ? 0 : wob * 0.08;
      s.zIndex = y + e.radius;
      s.tint = e.windup > 0 && !flash ? 0xffc2d6 : 0xffffff;
      const white = this.tex.flash[name];
      if (e.frozen && white) {
        // Eisschicht aus der weißen Fassung; kurz vor dem Auftauen wird sie dünn
        const ice = this.keep(`ez${e.id}`, this.actors, name);
        ice.texture = white[Math.max(0, frames.indexOf(tex))];
        ice.scale.copyFrom(s.scale);
        ice.position.copyFrom(s.position);
        ice.rotation = s.rotation;
        ice.zIndex = s.zIndex + 0.1;
        ice.tint = 0x8fd4ff;
        ice.alpha = 0.62 * Math.min(1, 0.35 + e.frozen / 40);
        this.glowAt(`eg${e.id}`, x, y, e.radius * 4.5, 0x4aa8ff, 0.45);
      }
      if (e.windup > 0) this.glowAt(`eg${e.id}`, x, y - hop, e.radius * 5.5, 0xff2d78, 0.3 + 0.4 * Math.abs(Math.sin(this.time * 0.5)));
      s.alpha = 1;
      if (blinks) {
        // Flimmert hier und schon dort, wo er gleich auftaucht
        const t = 1 - e.wait / GLITCH.flicker, on = this.calm || Math.sin(this.time * 1.5) > 0;
        s.alpha = 1 - t * 0.6;
        s.position.x += on && !this.calm ? 5 : -3;
        const b = this.keep(`ek${e.id}`, this.actors, "glitch");
        b.texture = tex;
        b.position.set(e.ax + (on && !this.calm ? -4 : 4), e.ay);
        b.zIndex = e.ay + e.radius;
        b.alpha = (0.2 + 0.6 * t) * (on ? 1 : 0.55);
        this.glowAt(`ekg${e.id}`, e.ax, e.ay, 150, 0xe83a9c, 0.25 + 0.45 * t);
      }
      // Anführer der hohen Stufen: größer und golden umleuchtet
      if (e.elite) this.glowAt(`ee${e.id}`, x, y - hop, e.radius * 5, 0xffb020, 0.5);
      if (e.kind === "vacuum" && e.mode === 1) {
        // Bahn, auf der er gleich losrast
        const l = this.keep(`ev${e.id}`, this.decals, "beam");
        l.position.set(x, y);
        l.rotation = Math.atan2(e.ay, e.ax);
        l.width = VACUUM.range * (1.15 - e.windup / VACUUM.aim);
        l.height = 70;
        l.tint = 0xff4d5e;
        l.alpha = 0.55;
      }
      if (e.kind === "suitcase" && e.mode === 1) {
        // Bahn quer durch den Raum: dazwischen ist zu sehen, wo frei bleibt
        const l = this.keep(`ev${e.id}`, this.decals, "beam");
        l.position.set(x, y + 10);
        l.rotation = e.ax > 0 ? 0 : Math.PI;
        l.width = ARENA_W - 60;
        l.height = 64;
        l.tint = 0xff4d5e;
        l.alpha = 0.32;
      }
      if (e.kind === "camper" && e.mode === 1) {
        const l = this.keep(`ev${e.id}`, this.light, "beam");
        l.position.set(x, y);
        l.rotation = Math.atan2(e.ay, e.ax);
        l.width = CAMPER.range;
        l.height = 16 + 22 * (1 - e.windup / CAMPER.aim);
        l.tint = 0xff4d5e;
        l.alpha = 0.3 + 0.3 * (1 - e.windup / CAMPER.aim);
      }
      // Vom Update verstärkt: türkiser Schein und Pfeil nach oben
      if (e.patched) {
        this.glowAt(`eu${e.id}`, x, y, e.radius * 4.6, 0x2dd4bf, 0.42);
        const u = this.keep(`ew${e.id}`, this.actors, "chevron");
        u.position.set(x, y - hop - e.radius - 24);
        u.width = 30;
        u.height = 20;
        u.rotation = Math.PI;
        u.tint = 0x5ff5e2;
        u.zIndex = s.zIndex + 0.1;
      }
      // Vom Reiseleiter angetrieben
      if (e.haste > 0) this.glowAt(`eh${e.id}`, x, y + 8, e.radius * 4.2, 0xff3b30, 0.45 * Math.min(1, e.haste / 25));
      if (rush && dt > 0 && Math.random() < dt * 0.6) this.emit("puff", 1, { x: x - e.ax * 24, y: y + 18, speed: 0.8, size: 34, life: 22, tint: 0xc8cde0, alpha: 0.4 });
      if (e.loot > 0) {
        const b = this.keep(`eb${e.id}`, this.actors, "loot");
        b.position.set(x, y - hop - 58);
        b.zIndex = s.zIndex + 0.1;
        this.glowAt(`el${e.id}`, x, y - hop - 20, 150, 0xffc02e, 0.45);
      }
      if (e.tangle > 0) {
        const t = this.keep(`et${e.id}`, this.actors, "tangle", e.radius / 25);
        t.position.set(x, y - hop + 4);
        t.zIndex = s.zIndex + 0.1;
        t.alpha = Math.min(1, e.tangle / 18);
      }
    }
  }

  /** Holzwurm unter dem Boden: ein wandernder Hügel, vor dem Hervorbrechen bebt es im ganzen Umkreis */
  private drawMound(e: Enemy, x: number, y: number, dt: number): void {
    const soon = e.mode === 3, s = this.keep(`wm${e.id}`, this.decals, "mound", 0.75);
    s.position.set(x + (soon && !this.calm ? Math.sin(this.time * 2.2) * 3 : 0), y + 8);
    if (dt > 0 && Math.random() < dt * (soon ? 0.7 : 0.4)) this.emit("puff", 1, { x, y: y + 6, speed: 2, size: 44, life: 28, tint: 0xe8c898, alpha: 0.5 });
    if (dt > 0 && Math.random() < dt * 0.3) this.emit("shard", 1, { x, y, speed: 3.5, size: 12, life: 30, tint: 0xd9a060 });
    if (!soon) return;
    const t = 1 - e.windup / WORM.rise, m = this.keep(`wr${e.id}`, this.decals, "mark", WORM.radius / 36);
    m.position.set(x, y);
    m.alpha = 0.5 + 0.5 * t;
    this.glowAt(`wg${e.id}`, x, y, WORM.radius * 2.6 * t, 0xff2d55, 0.6);
  }

  private drawWormPart(g: OmageddonEngine, e: Enemy, x: number, y: number): void {
    if (isHidden(e)) return;
    const flash = g.phase === "wave" && e.flash < 4, s = this.keep(`wp${e.id}`, this.actors, "wormpart"), tex = (flash ? this.tex.flash : this.tex.frames).wormpart![0];
    if (s.texture !== tex) s.texture = tex;
    const def = SPRITE_DEFS.wormpart, beat = this.calm ? 0 : Math.sin(this.time * 0.17 - (e.place ?? 0) * 1.1), k = ((def.box[2] * def.scale) / tex.width) * (e.radius / 38);
    s.scale.set(k * (1 + beat * 0.05), k * (1 - beat * 0.06));
    s.position.set(x, y - 3 - Math.max(0, beat) * 4);
    s.zIndex = y + e.radius;
    const sh = this.keep(`es${e.id}`, this.decals, "shadow", e.radius / 34);
    sh.position.set(x, y + e.radius * 0.95);
  }

  /** Alter Server: Echos mit ihrem Weg, Rücksprung, ausgefallener Boden */
  private drawServer(g: OmageddonEngine, px: number, py: number, alpha: number): void {
    const { tiles, waves } = this;
    tiles.clear();
    if (g.phase !== "wave" || !g.path.length) return;
    const slow = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(this.time * 0.3);
    for (const o of g.echoes) {
      const a = g.echoAt(o, 1), b = g.echoAt(o), x = lerp(a.x, b.x, alpha), y = lerp(a.y, b.y, alpha), warn = o.t <= SERVER.echoWarn, show = Math.min(1, (SERVER.echoLife - o.t) / 25);
      // Punkte zeigen, wo es als Nächstes langläuft
      for (let back = 12 - (o.t % 12); back < Math.min(o.delay, 90); back += 12) {
        const at = g.echoAt({ ...o, delay: o.delay - back }), d = this.keep(`ec${o.id}-${Math.floor((o.t + back) / 12)}`, this.decals, "dot");
        d.position.set(at.x, at.y + 30);
        d.width = d.height = 16;
        d.tint = 0x5fd0ff;
        d.alpha = 0.75 * show * (1 - back / 100);
      }
      const s = this.keep(`eo${o.id}`, this.actors, `${g.hero}Normal`);
      s.position.set(x + (this.calm ? 0 : Math.sin(this.time * 1.3 + o.id) * 2), y);
      s.zIndex = y + 47;
      s.tint = 0x7fdcff;
      s.alpha = show * (warn ? 0.2 + 0.25 * slow : 0.72);
      this.glowAt(`eog${o.id}`, x, y + 8, warn ? 110 : 170, 0x3fb8ff, (warn ? 0.25 : 0.55) * show);
    }
    if (g.lag) {
      const { x, y, warn } = g.lag, t = 1 - warn / SERVER.lagWarn, d = Math.hypot(x - px, y - py) || 1;
      for (let i = 0; i < d; i += 26) waves.moveTo(lerp(px, x, i / d), lerp(py, y, i / d) + 20).lineTo(lerp(px, x, Math.min(1, (i + 13) / d)), lerp(py, y, Math.min(1, (i + 13) / d)) + 20);
      waves.stroke({ width: 5, color: 0xb48cff, alpha: 0.35 + 0.5 * t, cap: "round" });
      waves.ellipse(x, y + 30, 44 + 60 * (1 - t), (44 + 60 * (1 - t)) * 0.6).stroke({ width: 6, color: 0xd8c4ff, alpha: 0.9 });
      const s = this.keep("lag", this.actors, `${g.hero}Normal`);
      s.position.set(x, y);
      s.zIndex = y + 46;
      s.tint = 0xc8b0ff;
      s.alpha = 0.25 + 0.4 * t;
    }
    if (!g.outs) return;
    const { warn, hold } = g.outs, w = ARENA_W / SERVER.cols, h = ARENA_H / SERVER.rows, bars = [0xf4f4f4, 0xf2d24a, 0x4ad0e0, 0x5bd06a, 0xd060c8, 0xe0504a, 0x4a60e0];
    g.outs.tiles.forEach((off, i) => {
      if (!off) return;
      const x = (i % SERVER.cols) * w, y = Math.floor(i / SERVER.cols) * h;
      if (warn > 0) {
        tiles.rect(x + 5, y + 5, w - 10, h - 10).fill({ color: 0xff2d55, alpha: 0.12 + 0.2 * slow }).stroke({ width: 6, color: 0xff5c7a, alpha: 0.55 + 0.4 * slow });
        return;
      }
      const show = Math.min(1, hold / 12, (SERVER.dropHold - hold + 2) / 6);
      tiles.rect(x + 2, y + 2, w - 4, h - 4).fill({ color: 0x03040a, alpha: 0.94 * show }).stroke({ width: 7, color: 0xff2d55, alpha: 0.9 * show });
      // Schmales Testbild oben im Loch
      bars.forEach((color, k) => tiles.rect(x + 14 + (k * (w - 28)) / 7, y + 14, (w - 28) / 7, 20).fill({ color, alpha: 0.8 * show }));
      const scan = this.calm ? 0.5 : (this.time * 0.012 + i * 0.37) % 1;
      tiles.rect(x + 14, y + 44 + scan * (h - 70), w - 28, 5).fill({ color: 0x8fb0ff, alpha: 0.35 * show });
    });
  }

  /** Endgegner: aus Einzelteilen, die sich je nach Lage bewegen */
  private drawBoss(g: OmageddonEngine, e: Enemy, kind: BossKind, x: number, y: number, heroX: number, heroY: number, alpha: number, dt: number): void {
    let s = this.bosses.get(e.id);
    if (!s) this.bosses.set(e.id, (s = { walk: 0, lean: 0, kick: 0, wind: 0, landed: false }));
    const vx = e.x - e.px, soft = Math.min(1, dt * 0.12), age = this.time - (this.born.get(`eb${e.id}`) ?? this.time);
    s.walk += (Math.min(1, Math.hypot(vx, e.y - e.py) / 0.6) - s.walk) * soft;
    s.lean += (Math.max(-1, Math.min(1, vx)) * 0.08 - s.lean) * soft;
    s.kick *= Math.pow(0.88, dt);
    s.wind += ((e.windup > 0 ? 1 : 0) - s.wind) * Math.min(1, dt * (e.windup > 0 ? 0.07 : 0.3));
    // Kommt von oben herein und landet
    const fall = Math.min(1, age / 26), high = this.calm || kind === "worm" ? 0 : 460 * (1 - fall * fall);
    if (fall >= 1 && !s.landed) {
      s.landed = true;
      if (!this.calm && kind !== "worm") { s.kick = 1; this.shake = Math.max(this.shake, 14); this.emit("puff", 10, { x, y: y + e.radius, speed: 7, size: 80, life: 34, tint: 0xc8cde0, alpha: 0.45 }); }
    }
    const mad = kind === "boss" ? e.hp < e.maxHp * ALLY.angryBelow : kind === "server" ? e.mode === 2 : kind === "worm" ? e.twin || !!e.host : kind === "helfi" ? e.mode === 1 : kind === "barista" && e.hp < e.maxHp / 2;
    const floats = kind === "helfi", beat = Math.abs(Math.sin(this.time * 0.17)) * s.walk, breath = Math.sin(this.time * 0.09) * 0.018;
    const lift = high + (floats ? 14 + 9 * Math.sin(this.time * 0.08) + 14 * s.wind : beat * (kind === "sellout" ? 15 : kind === "server" || kind === "worm" ? 3 : 10));
    const squash = 0.11 * s.wind - 0.13 * s.kick + (floats ? 0 : 0.05 * s.walk * (1 - beat)) - breath;
    const d = Math.hypot(heroX - x, heroY - y) || 1, flash = g.phase === "wave" && e.flash < 4;
    const sh = this.keep(`eb${e.id}`, this.decals, "shadow", e.radius / 34);
    sh.position.set(x, y + e.radius * 1.25);
    sh.alpha = 1 - Math.min(0.7, lift / 300);
    const placed = assemble(kind, { t: this.time, walk: s.walk, lx: (heroX - x) / d, ly: (heroY - y) / d, wind: s.wind, kick: s.kick, mode: e.mode, mad, cheer: !!g.wheel && kind === "rabatto" }, { sx: 1 + squash * 0.8, sy: 1 - squash, r: s.lean }, this.calm);
    const shiver = s.wind > 0.3 && !this.calm ? Math.sin(this.time * 2.4) * 2.5 * s.wind : 0;
    placed.forEach((p, i) => {
      const c = this.keep(`ep${e.id}${p.name}`, this.actors, p.name), tex = (flash ? this.tex.flash : this.tex.frames)[p.name]![0], def = SPRITE_DEFS[p.name];
      if (c.texture !== tex) c.texture = tex;
      const k = (def.box[2] * def.scale * (flash ? 1.03 : 1)) / tex.width;
      c.scale.set(k * p.sx, k * p.sy);
      c.position.set(x + p.x + shiver, y + p.y - lift);
      c.rotation = p.r;
      c.zIndex = y + e.radius + i * 0.001;
      c.tint = e.windup > 0 && !flash ? 0xffd6e2 : 0xffffff;
    });
    if (e.windup > 0) this.glowAt(`eg${e.id}`, x, y - lift, e.radius * 5.5, 0xff2d78, 0.25 + 0.35 * Math.abs(Math.sin(this.time * 0.5)));
    else this.glowAt(`eg${e.id}`, x, y - lift, 420, mad ? (kind === "helfi" ? 0xff9a2e : 0xff3040) : BOSS_LIGHT[kind]!, 0.35 + 0.3 * s.kick);
    if (kind === "rabatto" && g.wheel) this.drawWheel(g.wheel, x, y, alpha);
    if (kind === "barista" && (e.mode === 1 || e.mode === 2)) this.drawSteam(e, x, y, dt);
    if (kind === "mixer" && e.mode === 1) this.drawPull(x, y, heroX, heroY, dt);
    if (e.haste > 0) this.glowAt(`eh${e.id}`, x, y + 8, e.radius * 4.2, 0xff3b30, 0.45);
  }

  /** Glücksrad neben RABATTO: dreht aus und bleibt mit dem Gewinn unter dem Zeiger stehen */
  private drawWheel(w: Wheel, x: number, y: number, alpha: number): void {
    // Die letzten Ticks steht es still, damit das Feld zu lesen ist
    const t = Math.min(1, (w.t + alpha) / (RABATTO.spin * 0.8)), wx = x + (x > ARENA_W - 260 ? -178 : 178), wy = Math.max(95, y - 30);
    const s = this.keep("wheel", this.air, "wheel"), p = this.keep("pointer", this.air, "pointer");
    s.position.set(wx, wy);
    p.position.set(wx, wy);
    s.rotation = -(w.prize * Math.PI) / 4 + (1 - t) ** 2.4 * TAU * (this.calm ? 1 : 3);
    this.glowAt("wheel-glow", wx, wy, 330, 0xffd04a, 0.4);
  }

  /** Dampf des Vollautomaten: erst die Richtung am Boden, dann die Wolke */
  private drawSteam(e: Enemy, x: number, y: number, dt: number): void {
    const aim = e.mode === 1, a = Math.atan2(e.ay, e.ax), half = Math.acos(BARISTA.open);
    for (const side of e.twin ? [0, Math.PI] : [0]) {
      for (const k of [-0.66, 0, 0.66]) {
        const l = this.keep(`st${e.id}${side}${k}`, this.decals, "beam");
        l.position.set(x, y);
        l.rotation = a + side + k * half;
        l.width = BARISTA.range;
        l.height = 190;
        l.tint = aim ? 0xff4d5e : 0xffe3c8;
        l.alpha = aim ? 0.2 + 0.3 * (1 - e.windup / BARISTA.aim) : 0.55;
      }
      if (!aim && dt > 0) {
        const angle = a + side, sx = x + Math.cos(angle) * 60, sy = y + Math.sin(angle) * 60;
        for (let i = 0; i < 2; i++) if (Math.random() < dt) this.emit("puff", 1, { x: sx, y: sy, angle, spread: half * 1.8, speed: 27, size: 92, life: 26, tint: 0xfff6ea, alpha: 0.7 });
        if (Math.random() < dt) this.emit("streak", 1, { x: sx, y: sy, angle, spread: half * 1.7, speed: 30, size: 13, life: 16, tint: 0xffffff });
      }
    }
  }

  /** Sog des Küchenwunders: Ringe ziehen sich zusammen, Luft strömt zur Schüssel */
  private drawPull(x: number, y: number, heroX: number, heroY: number, dt: number): void {
    if (dt <= 0) return;
    this.pull -= dt;
    if (this.pull <= 0) {
      this.pull = 15;
      const s = this.effect("ring", 34, (sp, t) => { sp.alpha = 0.55 * Math.sin(t * Math.PI); sp.width = sp.height = 900 * (1 - t) + 80; }, this.light);
      s.position.set(x, y);
      s.tint = 0x8ff5dc;
    }
    if (Math.random() < dt * 0.8) {
      const px = heroX + (Math.random() - 0.5) * 420, py = heroY + (Math.random() - 0.5) * 320;
      this.emit("streak", 1, { x: px, y: py, angle: Math.atan2(y - py, x - px), spread: 0.1, speed: 17, size: 11, life: 22, tint: 0xc8fff0 });
    }
  }

  private glowAt(key: string, x: number, y: number, size: number, tint: number, alpha: number): void {
    const s = this.keep(key, this.light, "glow");
    s.position.set(x, y);
    s.width = s.height = size;
    s.tint = tint;
    s.alpha = alpha;
  }

  private drawWeapons(g: OmageddonEngine, px: number, py: number, dt: number): void {
    if (g.phase === "lost") return;
    const n = g.weapons.length;
    g.weapons.forEach((w, slot) => {
      const off = weaponSpot(slot, n);
      const s = this.keep(`w${w.uid}-${w.tier}`, this.actors, `${w.id}${w.tier as 1 | 2 | 3}`);
      const thrust = w.id === "needles" ? Math.max(0, 1 - w.since / 13) * 78 : w.id === "pan" ? Math.max(0, 1 - w.since / 16) * 46 : w.id === "spray" ? 0 : w.since < 10 ? -(10 - w.since) * 1.3 : 0;
      const bob = Math.sin(this.time * 0.08 + slot) * 2.5;
      s.position.set(px + off.x + w.dx * thrust, py + off.y + w.dy * thrust + bob);
      // Die Pfanne schwingt durch, statt zuzustoßen
      const swing = w.id === "pan" && w.since < 13 ? (1 - (1 - w.since / 13) ** 3) * 2 - 1 : 0;
      s.rotation = Math.atan2(w.dy, w.dx) + swing * 1.1;
      const f = Math.abs(s.scale.x);
      s.scale.set(f, w.dx < 0 ? -f : f);
      if (w.tier > 1) this.glowAt(`wg${w.uid}`, s.x, s.y, 64 + w.tier * 18, TIER_TINT[w.tier - 1], 0.26);
      s.zIndex = py + off.y + 34;
      // Die Sprühwolke läuft durch, solange die Dose Ziele trifft
      if (w.id === "spray" && w.since < 21 && dt > 0 && Math.random() < dt * 0.75) {
        const tint = [0xff9ed4, 0x7ff0df, 0xffd27a][w.tier - 1], angle = Math.atan2(w.dy, w.dx);
        const x = s.x + w.dx * 38, y = s.y + w.dy * 38;
        this.emit("puff", 1, { x, y, angle, spread: 0.8, speed: 15, size: 58 + w.tier * 12, life: 24, tint, alpha: 0.6 });
        this.emit("ember", 1, { x, y, angle, spread: 0.8, speed: 20, size: 13, life: 20, tint });
      }
      // Geworfenes Knäuel ist kurz weg
      s.alpha = (w.id === "yarn" || w.id === "teeth") && w.since < 24 ? w.since / 24 : 1;
    });
  }

  private drawHero(g: OmageddonEngine, px: number, py: number, dt: number): void {
    const vx = g.x - g.px, vy = g.y - g.py;
    const moving = g.phase === "wave" && (vx !== 0 || vy !== 0);
    if (Math.abs(vx) > 0.3) this.facing = vx > 0 ? 1 : -1;
    this.walk += moving ? dt * 0.3 : 0;
    const step = moving ? Math.sin(this.walk) : 0;
    const sh = this.keep("hero-shadow", this.decals, "shadow", 1);
    sh.position.set(px, py + 50);
    // Lichtkegel: die Figur hebt sich ab, der Rest der Arena bleibt dunkler
    const pool = this.keep("hero-light", this.decals, "glow");
    pool.blendMode = "add";
    pool.position.set(px, py + 20);
    pool.width = 760;
    pool.height = 600;
    pool.tint = ROOM_LIGHT[this.room ?? "wohnzimmer"];
    pool.alpha = 0.17;
    if (g.wrapped > 0 && g.phase === "wave") {
      const t = this.keep("hero-wrap", this.actors, "tangle", 1.35);
      t.position.set(px, py + 14);
      t.zIndex = py + 49;
      t.tint = 0xff9a62;
      t.alpha = Math.min(1, g.wrapped / 15);
      this.glowAt("hero-warm", px, py + 14, 170, 0xff6a2e, 0.4);
    }
    // Heizdecke wärmt: glühender Kreis, in dem Gegner langsamer sind
    if (g.cosy && g.phase === "wave") {
      const c = this.keep("hero-cosy", this.decals, "ring");
      c.position.set(px, py + 20);
      c.width = ITEM_FX.cosyRange * 2.35;
      c.height = c.width * 0.8;
      c.tint = 0xff8a3c;
      c.alpha = this.calm ? 0.35 : 0.3 + 0.1 * Math.sin(this.time * 0.1);
      this.glowAt("hero-cosy2", px, py + 14, 240, 0xff7a2e, 0.35);
    }
    this.dust += moving ? dt : 0;
    if (this.dust > 11) {
      this.dust = 0;
      this.emit("puff", 1, { x: px - vx * 4, y: py + 48, speed: 0.5, size: 26, life: 26, tint: 0xaab4d8, alpha: 0.35 });
    }
    sh.visible = g.phase !== "lost";

    this.hero.visible = g.phase !== "lost";
    this.hero.position.set(px, py);
    this.hero.zIndex = py + 48;
    // Schal weht entgegen der Laufrichtung
    const f = -this.facing;
    this.hero.scale.set(1, 1);
    this.tail.position.set(f * 27, 27);
    const base = Math.abs(this.tail.scale.y);
    this.tail.scale.set(base * f, base);
    this.tail.rotation = f * (Math.sin(this.time * 0.16) * 0.12 + (moving ? -0.12 : 0.35));
    this.shoeL.position.set(-15, 44 - Math.max(0, step) * 9);
    this.shoeR.position.set(15, 44 - Math.max(0, -step) * 9);
    this.body.position.set(0, -Math.abs(step) * 4 + Math.sin(this.time * 0.07));
    this.body.rotation = (moving ? vx * 0.022 : 0) + step * 0.03;

    this.levelGlow = Math.max(0, this.levelGlow - dt);
    const low = g.hp <= g.stats.maxHp * 0.35;
    const name = `${g.hero}${this.levelGlow > 0 ? "Level" : low ? "Low" : "Normal"}` as const;
    this.tail.texture = this.tex[`${g.hero}Tail`];
    this.shoeL.texture = this.tex[g.hero === "oma" ? "omaShoeL" : (`${g.hero}Shoe` as const)];
    this.shoeR.texture = this.tex[g.hero === "oma" ? "omaShoeR" : (`${g.hero}Shoe` as const)];
    if (this.body.texture !== this.tex[name]) {
      this.body.texture = this.tex[name];
      this.fit(this.body, name);
    }
    // Rosi in voller Fahrt: Flammen hinten, Fahrtwind
    if (g.rushing && moving && dt > 0) {
      const back = Math.atan2(-vy, -vx), x = px + Math.cos(back) * 40, y = py + 22 + Math.sin(back) * 30;
      this.glowAt("hero-rush", x, y, 150, 0xff8a1f, 0.6);
      if (Math.random() < dt * 0.9) this.emit("ember", 1, { x, y, angle: back, spread: 0.7, speed: 5, size: 30, life: 18, tint: Math.random() < 0.5 ? 0xffc04a : 0xff6a1f });
      if (Math.random() < dt * 0.35) this.emit("streak", 1, { x: px, y: py + (Math.random() - 0.5) * 80, angle: back, spread: 0.1, speed: 12, size: 9, life: 14, tint: 0xffd0e6 });
    }
    this.hero.alpha = g.phase === "wave" && g.hurtCd > 0 && g.frame > 60 && !this.calm && Math.floor(this.time / 4) % 2 ? 0.45 : 1;
    this.drawOverlay(g, name, px, py, low, dt);
  }

  private drawOverlay(g: OmageddonEngine, name: SpriteName, px: number, py: number, low: boolean, dt: number): void {
    this.over.visible = g.phase === "wave";
    if (!this.over.visible) return;
    const tex = this.tex.outline[name];
    if (tex && this.edge.texture !== tex) { this.edge.texture = tex; this.fit(this.edge, name); }
    this.edge.position.set(px + this.body.x, py + this.body.y);
    this.edge.rotation = this.body.rotation;
    // Türkis wie die Knöpfe, bei wenig Leben rot; mit Sofakissen hellblau
    this.edge.tint = low ? 0xff7a88 : g.shield > 0 ? 0x8fd0ff : 0x7ff5e4;
    this.edge.alpha = 0.95;
    this.drawGhost(g, name, dt);
    const w = 62, h = 8, x = px - w / 2, y = py + 64, share = Math.max(0, Math.min(1, g.hp / g.stats.maxHp));
    this.bar.clear().roundRect(x - 2, y - 2, w + 4, h + 4, 5).fill({ color: 0x05070f, alpha: 0.85 });
    if (share > 0) this.bar.roundRect(x, y, Math.max(6, w * share), h, 3).fill(low ? 0xff4d5e : 0x5be08a);
    // Tempo aus Gegenständen sichtbar machen: Kaffee und Stützstrümpfe
    if (dt > 0 && (g.wired || g.sprinting) && Math.random() < dt * 0.4) this.emit("ember", 1, { x: px, y: py + 20, speed: 2.5, size: 16, life: 18, tint: g.sprinting ? 0x7ff5e4 : 0xd9a066 });
  }

  /** Je mehr Gegner die Figur verdecken, desto deutlicher scheint sie durch */
  private drawGhost(g: OmageddonEngine, name: SpriteName, dt: number): void {
    let n = 0;
    for (const e of g.enemies) if (e.y + e.radius > g.y && Math.hypot(e.x - g.x, e.y - g.y) < e.radius + 62) n++;
    this.crowd += (Math.min(1, n / 3) - this.crowd) * Math.min(1, dt * 0.15);
    this.ghost.visible = this.crowd > 0.03;
    if (!this.ghost.visible) return;
    if (this.ghostBody.texture !== this.tex[name]) { this.ghostBody.texture = this.tex[name]; this.fit(this.ghostBody, name); }
    this.halo.position.copyFrom(this.edge.position);
    this.ghostBody.position.copyFrom(this.edge.position);
    this.ghostBody.rotation = this.body.rotation;
    this.halo.alpha = 0.75 * this.crowd;
    this.ghostBody.alpha = 0.92 * this.crowd * this.hero.alpha;
  }

  /** Pfeile zu Gegnern, die gleich ins Bild kommen; Endgegner, goldene Anführer und Diebe auch von weiter weg */
  private drawArrows(g: OmageddonEngine, alpha: number): void {
    this.arrows.clear();
    if (g.phase !== "wave") return;
    const { x: ox, y: oy } = this.world.position, z = this.zoom, w = this.viewW, h = this.viewH;
    // Oben Platz für die Anzeige lassen, mit Endgegner auch für dessen Lebensleiste
    const side = 20, top = g.bossEnemy ? 150 : Math.min(104, h * 0.24), slots = new Map<string, { x: number; y: number; a: number; near: number; rank: number; tint: number }>();
    for (const e of g.enemies) {
      // Beim Holzwurm reicht der Pfeil zum Kopf
      if (e.kind === "wormpart") continue;
      const x = lerp(e.px, e.x, alpha) * z + ox, y = lerp(e.py, e.y, alpha) * z + oy, r = e.radius * z * 0.5;
      if (x > -r && y > -r && x < w + r && y < h + r) continue;
      const boss = !!ENEMIES[e.kind].boss, special = boss || e.elite || e.loot > 0;
      const far = Math.hypot(Math.max(0, -x, x - w), Math.max(0, -y, y - h)) / z;
      if (!special && far > 320) continue;
      const cx = Math.max(side, Math.min(w - side, x)), cy = Math.max(top, Math.min(h - side, y));
      // Dicht beieinander reicht ein Pfeil, der wichtigste gewinnt
      const key = `${Math.round(cx / 44)}:${Math.round(cy / 44)}`, old = slots.get(key), rank = boss ? 2 : special ? 1 : 0;
      if (old && (old.rank > rank || (old.rank === rank && old.near <= far))) continue;
      slots.set(key, { x: cx, y: cy, a: Math.atan2(y - cy, x - cx), near: far, rank, tint: boss ? 0xff4d5e : special ? 0xffc02e : 0xff8a4a });
    }
    for (const s of slots.values()) {
      const size = s.rank === 2 ? 17 : s.rank === 1 ? 13 : 10, c = Math.cos(s.a), q = Math.sin(s.a);
      const at = (f: number, b: number): [number, number] => [s.x + c * f * size - q * b * size, s.y + q * f * size + c * b * size];
      const strength = s.rank ? 1 : 0.9 - Math.min(0.55, s.near / 500);
      // Endgegner: dunkle Scheibe dahinter, damit der Pfeil auch vor einem Pulk auffällt
      if (s.rank === 2) this.arrows.circle(s.x, s.y, 25).fill({ color: 0x05070f, alpha: 0.85 }).stroke({ color: s.tint, width: 3 });
      this.arrows.poly([...at(0.9, 0), ...at(-0.7, 0.8), ...at(-0.3, 0), ...at(-0.7, -0.8)]).fill({ color: s.tint, alpha: strength }).stroke({ color: 0x05070f, width: 2, alpha: strength });
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.recycle(p.s); this.particles[i] = this.particles[this.particles.length - 1]; this.particles.pop(); continue; }
      const drag = Math.pow(p.mode === "shard" ? 0.95 : p.mode === "puff" ? 0.92 : 0.89, dt);
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const t = p.life / p.max, s = p.s;
      if (p.mode === "shard") {
        p.vz -= 0.42 * dt;
        p.z += p.vz * dt;
        if (p.z < 0) { p.z = 0; p.vz *= -0.45; p.vx *= 0.6; p.vy *= 0.6; p.spin *= 0.5; }
      }
      s.position.set(p.x, p.y - p.z);
      s.alpha = p.alpha * Math.min(1, t * (p.mode === "puff" ? 1.3 : 2.2));
      if (p.mode === "streak") {
        s.width = p.size * (0.8 + Math.sqrt(p.vx * p.vx + p.vy * p.vy) * 0.65);
        s.height = p.size * 0.55 * t + 0.5;
        continue;
      }
      s.rotation += p.spin * dt;
      const k = p.mode === "puff" ? 1.5 - t * 0.9 : p.mode === "ember" ? t : 0.5 + t * 0.5;
      s.width = Math.max(0.5, p.size * k);
      s.height = s.width * (p.mode === "strand" ? 0.67 : p.mode === "puff" ? 0.89 : 1);
    }
    for (const list of [this.fx, this.stains]) {
      for (let i = list.length - 1; i >= 0; i--) {
        const f = list[i];
        f.life += dt;
        if (f.life >= f.max) { this.recycle(f.s); list.splice(i, 1); continue; }
        f.update(f.s, f.life / f.max);
      }
    }
    for (let i = this.nums.length - 1; i >= 0; i--) {
      const n = this.nums[i];
      n.life += dt;
      const max = n.big ? 52 : 34;
      if (n.life >= max) { n.t.visible = false; this.numPool.push(n.t); this.nums.splice(i, 1); continue; }
      const t = n.life / max;
      const pop = n.life < 6 ? 0.6 + (n.life / 6) * 0.6 : Math.max(1, 1.2 - (n.life - 6) * 0.04);
      n.t.position.set(n.x + n.vx * n.life, n.y - 34 * (1 - (1 - t) ** 2));
      n.t.scale.set((n.big ? 0.72 : 0.46) * pop);
      n.t.alpha = t > 0.6 ? 1 - (t - 0.6) / 0.4 : 1;
    }
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 0.05);
  }

  private drawVignette(g: OmageddonEngine): void {
    const low = g.phase === "wave" && g.hp <= g.stats.maxHp * 0.35;
    const a = Math.max(this.hurtFlash * 0.55, low ? 0.28 + (this.calm ? 0 : 0.12 * Math.sin(this.time * 0.11)) : 0);
    this.vignette.alpha = Math.min(1, a * 1.3);
    this.vignette.width = this.viewW;
    this.vignette.height = this.viewH;
  }
}
