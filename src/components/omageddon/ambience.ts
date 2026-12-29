// ============================================
// OMAgeddon — Leben in den Räumen: Landschaft, Lichter, Tiere und Kram auf dem Boden
// ============================================
// Reine Zierde. Die Spielregeln wissen davon nichts, deshalb darf hier auch gewürfelt werden. Auf schwachen Geräten
// (`rich` = false) entfallen Funken, Dampf und Lauflichter, bei reduzierter Bewegung (`calm`) steht fast alles still.

import type { Sprite, Texture } from "pixi.js";
import { ARENA_H, ARENA_W, type RoomId } from "@/lib/omageddon/data";
import type { OmageddonEngine } from "@/lib/omageddon/engine";
import { LAMP_X, POST_EVERY, POST_FROM, VIEW } from "./coach";
import { cellarCables, PIGEONS } from "./rooms";
import type { SpriteName } from "./sprites";

export type Mode = "streak" | "shard" | "puff" | "ember" | "strand";
export interface ParticleOptions { x: number; y: number; angle?: number; spread?: number; speed: number; size: number; life: number; tint: number; alpha?: number }

export type LayerName = "ground" | "outside" | "decals" | "actors" | "air" | "light";
/** Was der Renderer dafür bereitstellt */
export interface Painter {
  keep(key: string, layer: LayerName, name: SpriteName, k?: number): Sprite;
  frames(name: SpriteName): Texture[];
  emit(mode: Mode, count: number, o: ParticleOptions): void;
  flash(x: number, y: number, size: number, tint: number, alpha: number, max: number): void;
  shake(n: number): void;
  time(): number;
  calm(): boolean;
  rich(): boolean;
}

/** Räume, in deren Wand oben oder unten etwas zu sehen ist */
export const WALL_VIEW: Partial<Record<RoomId, { above?: boolean; below?: boolean }>> = {
  reisebus: { above: true, below: true }, raststaette: { above: true }, wohnzimmer: { above: true }, kueche: { above: true }, keller: { above: true },
  lankeller: { above: true }, schreinerei: { above: true },
};

/** Kram auf dem Boden: rollt weg, wenn jemand dagegenläuft. `light`: Papier fliegt eher auf */
const LITTER: Record<RoomId, { kinds: SpriteName[]; at: [number, number][]; light?: boolean }> = {
  reisebus: { kinds: ["litter0", "litter1", "litter2", "litter3"], at: [[430, 520], [760, 610], [1080, 480], [160, 640], [1360, 590], [690, 250], [1040, 860], [420, 960]] },
  raststaette: { kinds: ["cup", "napkin", "litter2", "napkin"], at: [[300, 190], [610, 480], [930, 620], [1330, 330], [180, 900], [620, 990], [1230, 960], [890, 130]] },
  kurpark: { kinds: ["leaf", "leaf1", "leaf2"], at: [[520, 520], [980, 610], [700, 260], [820, 900], [150, 600], [1350, 520], [560, 780], [960, 320]], light: true },
  verkaufssaal: { kinds: ["contract", "coupon"], at: [[300, 420], [560, 560], [900, 430], [1220, 520], [260, 860], [520, 1000], [1010, 980], [1290, 830], [760, 640]], light: true },
  wohnzimmer: { kinds: ["yarnA", "yarnB"], at: [[320, 380], [1160, 300], [420, 860], [1120, 900], [760, 210]] },
  kueche: { kinds: ["walnut", "cork", "walnut", "spoon"], at: [[620, 300], [880, 540], [260, 640], [1320, 620], [850, 960], [180, 180], [740, 480]] },
  garten: { kinds: ["apple", "leaf2", "leaf"], at: [[600, 420], [930, 380], [260, 560], [1260, 560], [620, 980], [900, 720], [200, 180], [1320, 960]] },
  keller: { kinds: ["screw", "disk", "screw"], at: [[560, 420], [960, 520], [220, 560], [1290, 580], [620, 900], [900, 980]] },
  lankeller: { kinds: ["can", "disk", "can", "cup"], at: [[600, 420], [930, 640], [240, 620], [1290, 470], [700, 930], [860, 180], [170, 220], [1340, 960]] },
  bolzplatz: { kinds: ["leaf", "leaf2", "leaf1"], at: [[420, 260], [1040, 220], [560, 900], [1180, 860], [260, 700], [880, 420]], light: true },
  schreinerei: { kinds: ["shaving", "screw", "shaving"], at: [[430, 480], [1020, 640], [600, 690], [900, 430], [180, 960], [1340, 170], [720, 1000], [520, 150]], light: true },
};
interface Litter { x: number; y: number; vx: number; vy: number; turn: number; hop: number }

interface Pigeon { x: number; y: number; look: number; dir: number; out: number; wait: number; back: boolean }

/** Standorte der Grasbüschel, abseits der Beete und Zwerge */
const TUFTS = [[120, 420], [230, 250], [250, 980], [330, 640], [560, 300], [590, 640], [640, 120], [660, 780], [850, 420], [880, 990], [930, 200], [960, 660], [1220, 180], [1250, 450], [1240, 960], [1330, 700], [1420, 330], [1400, 880], [90, 760], [530, 930]];
/** Abstand der Lichter an der Bühnenkante (rooms.ts) */
const STAGE = Array.from({ length: 17 }, (_, i) => 200 + i * 70);
const CABLES = cellarCables(ARENA_W, ARENA_H);
const LEAVES = ["leaf", "leaf1", "leaf2"] as const;
const WARM = 0xffb060;

export class Ambience {
  private room: RoomId | null = null;
  private litter: Litter[] = [];
  private pigeons: Pigeon[] = [];
  /** Zeit seit dem letzten Schlagloch */
  private bump = 0;

  constructor(private p: Painter) {}

  draw(room: RoomId, g: OmageddonEngine, px: number, py: number, dt: number): void {
    if (room !== this.room) {
      this.room = room;
      this.bump = 0;
      this.litter = LITTER[room].at.map(([x, y], i) => ({ x, y, vx: 0, vy: 0, turn: i * 1.7, hop: 0 }));
      this.pigeons = PIGEONS.map(([x, y, look]) => ({ x, y, look, dir: look, out: 0, wait: 0, back: false }));
    }
    const t = this.p.calm() ? 0 : this.p.time(), step = this.p.calm() ? 0 : dt, busy = step > 0 && this.p.rich();
    let jolt = false;
    switch (room) {
      case "reisebus": jolt = this.coach(g, t, step); break;
      case "raststaette": this.restStop(t, step, busy); break;
      case "kurpark": this.park(g, t, step, px, py); break;
      case "verkaufssaal": this.hall(t, busy); break;
      case "wohnzimmer": this.livingRoom(t, step, busy); break;
      case "kueche": this.kitchen(g, t, step, busy); break;
      case "garten": this.garden(t, px, py); break;
      case "keller": this.cellar(t, step, busy); break;
      case "lankeller": this.lanParty(g, t, step, busy); break;
      case "bolzplatz": this.leaves("bz", 5, t, 1.2); this.glow("fl0", 60, 60, 620, 520, 0xf0ffd0, 0.2); this.glow("fl1", ARENA_W - 60, 60, 620, 520, 0xf0ffd0, 0.2); break;
      case "schreinerei": this.workshop(t, step, busy); break;
    }
    this.drawLitter(g, px, py, dt, jolt);
  }

  private glow(key: string, x: number, y: number, w: number, h: number, tint: number, alpha: number): Sprite {
    const s = this.p.keep(key, "light", "glow");
    s.position.set(x, y);
    s.width = w;
    s.height = h;
    s.tint = tint;
    s.alpha = alpha;
    return s;
  }
  private frame(s: Sprite, name: SpriteName, n: number): void {
    const pics = this.p.frames(name);
    s.texture = pics[Math.floor(n) % pics.length];
  }
  private wallpaper(tint: number, name: SpriteName = "wallpaper"): void {
    for (let i = 0; i < 2; i++) {
      const s = this.p.keep(`wp${this.room}${i}`, "outside", name);
      s.position.set(i * VIEW.tile - 40, -VIEW.gap - VIEW.height / 2);
      s.tint = tint;
    }
  }
  /** Stück in der Wand oben */
  private wall(key: string, name: SpriteName, x: number, n = 0): void {
    const s = this.p.keep(key, "outside", name);
    s.position.set(x, -VIEW.gap - VIEW.height / 2);
    this.frame(s, name, n);
  }
  /** Im Schnitt alle `every` Ticks */
  private chance(step: number, every: number): boolean { return step > 0 && Math.random() < step / every; }

  // ── Kapitel 1 ──

  /** Draußen zieht die Nacht vorbei, drinnen wandert Licht über den Boden. true = Schlagloch */
  private coach(g: OmageddonEngine, time: number, step: number): boolean {
    const top = -VIEW.gap - VIEW.height / 2, bottom = ARENA_H + VIEW.gap + VIEW.height / 2;
    const strip = (key: string, name: SpriteName | ((n: number) => SpriteName), y: number, speed: number, seen?: (x: number) => void) => {
      const way = time * speed, first = Math.floor(way / VIEW.tile);
      for (let i = 0; i < 4; i++) {
        // Jeder Streifen behält sein Bild, solange er unterwegs ist
        const n = first + i, slot = n % 4, x = n * VIEW.tile - way - VIEW.tile * 0.5;
        this.p.keep(`${key}${slot}`, "outside", typeof name === "string" ? name : name(slot)).position.set(x, y);
        seen?.(x);
      }
    };
    const lamps: number[] = [];
    strip("vf", "viewFar", top, 0.7);
    strip("vn", (n) => (n % 2 ? "viewNear1" : "viewNear0"), top, 8, (x) => lamps.push(x + LAMP_X));
    strip("vr", "viewRoad", bottom, 8);
    // Ein Auto überholt, eines fällt zurück
    const lap = ARENA_W + 900;
    this.p.keep("car0", "outside", "car0").position.set(((time * 2.4) % lap) - 450, bottom - 20);
    this.p.keep("car1", "outside", "car1").position.set(lap - 450 - ((time * 1.7 + 900) % lap), bottom + 16);
    this.posts("bp", [top, bottom]);
    if (!this.p.calm()) {
      lamps.forEach((x, i) => { if (x > -500 && x < ARENA_W + 500) this.glow(`lamp${i}`, x - 60, 150, 460, 760, 0xffd9a0, 0.2); });
      // Lauflicht an den Einstiegsleuchten
      if (this.p.rich()) for (let i = 0; i < 9; i++) for (const y of [416, 684]) this.glow(`al${i}${y}`, 110 + i * 160, y, 90, 90, 0xffd98a, 0.08 + 0.3 * Math.max(0, Math.sin(time * 0.05 - i * 0.8)));
    }
    this.bump += step;
    if (this.bump <= 430 || g.phase !== "wave") return false;
    this.bump = 0;
    this.p.shake(3);
    return true;
  }
  private posts(key: string, rows: number[]): void {
    for (let x = POST_FROM, i = 0; x < ARENA_W + 40; x += POST_EVERY, i++) rows.forEach((y, r) => this.p.keep(`${key}${i}-${r}`, "outside", "busPost").position.set(x, y));
  }

  /** Autos auf der Straße, ihr Licht streift durch den Raum. Dazu Neonreklame und Kaffeedampf */
  private restStop(t: number, step: number, busy: boolean): void {
    const top = -VIEW.gap - VIEW.height / 2, lap = ARENA_W + 1500;
    for (let i = 0; i < 2; i++) this.p.keep(`lot${i}`, "outside", "viewLot").position.set(i * VIEW.tile - 40, top);
    for (const [i, speed, y, dir, from] of [[0, 6, 26, 1, 0], [1, 5, -16, -1, 1300]] as const) {
      const way = (t * speed + from) % lap - 750, x = dir > 0 ? way : ARENA_W - way;
      const s = this.p.keep(`rc${i}`, "outside", i ? "car1" : "car0"), size = Math.abs(s.scale.x);
      s.position.set(x, top + y);
      s.scale.x = size * dir;
      if (!this.p.calm()) this.glow(`rl${i}`, x + dir * 150, 170, 520, 620, 0xffe6b8, 0.24);
    }
    this.posts("rp", [top]);
    const flicker = !this.p.calm() && (t % 620 < 5 || (t % 620 > 11 && t % 620 < 15) || t % 340 < 3) ? 0.35 : 1;
    const sign = this.p.keep("neon", "outside", "neon");
    sign.position.set(POST_FROM + POST_EVERY * 2.5 - 40, top);
    sign.alpha = 0.55 + 0.45 * flicker;
    this.glow("neong", sign.x, 60, 620, 300, 0xff6ab0, 0.32 * flicker);
    // Aus Tassen und Pfützen steigt Dampf
    if (busy && this.chance(step, 22)) {
      const [x, y] = [[425, 262], [1045, 262], [425, 762], [1045, 762], [735, 162], [735, 872], [240, 540], [1260, 540], [750, 350], [750, 755]][Math.floor(Math.random() * 10)];
      this.p.emit("puff", 1, { x, y, angle: -Math.PI / 2, spread: 0.4, speed: 0.9, size: 34, life: 70, tint: 0xe8d8cc, alpha: 0.22 });
    }
  }

  /** Tauben fliegen auf, Blätter wehen, Glühwürmchen leuchten */
  private park(g: OmageddonEngine, t: number, step: number, px: number, py: number): void {
    this.pigeons.forEach((o, i) => {
      const near = (e: { x: number; y: number }, r: number) => Math.abs(e.x - o.x) < r && Math.abs(e.y - o.y) < r;
      if (o.out === 0 && step > 0 && (near({ x: px, y: py + 30 }, 120) || g.enemies.some((e) => near(e, 80)))) {
        o.dir = o.x > px ? 1 : -1;
        o.out = 0.001;
        o.back = false;
        o.wait = 420 + i * 50;
        this.p.emit("puff", 2, { x: o.x, y: o.y, speed: 1.2, size: 26, life: 26, tint: 0xaab4c8, alpha: 0.35 });
      } else if (o.out > 0 && !o.back) {
        o.out = Math.min(1, o.out + step / 75);
        if (o.out === 1 && (o.wait -= step) <= 0) { if (near({ x: px, y: py }, 260)) o.wait = 90; else o.back = true; }
      } else if (o.back) {
        o.out = Math.max(0, o.out - step / 110);
        if (o.out === 0) o.back = false;
      }
      if (o.out === 1) return;
      const name = i % 3 === 1 ? "pigeon1" : "pigeon", fly = o.out > 0, way = o.out ** 1.4, s = this.p.keep(`tb${i}${fly}`, fly ? "air" : "decals", name, 1), size = Math.abs(s.scale.y);
      s.position.set(o.x + o.dir * way * 560, o.y - way * 420);
      const face = fly ? (o.back ? -o.dir : o.dir) : o.look;
      s.scale.x = size * face;
      s.alpha = Math.min(0.85, (1 - o.out) * 4);
      // Am Boden: meistens picken, zwischendurch umschauen
      this.frame(s, name, fly ? 2 + (Math.floor(this.p.time() / 5) % 2) : Math.sin(t * 0.02 + i * 2) > 0 ? Math.floor(t / 12 + i) % 2 : 0);
    });
    this.leaves("kl", 9, t, 1.1);
    this.fireflies("kg", 12, t, 0xe8ff9a);
    // Laternen flackern sanft
    [[80, 80], [ARENA_W - 80, 80], [80, ARENA_H - 80], [ARENA_W - 80, ARENA_H - 80]].forEach(([x, y], i) => this.glow(`la${i}`, x, y - 28, 330, 290, 0xffd98a, 0.3 + 0.07 * Math.sin(t * 0.09 + i * 2) * Math.sin(t * 0.23 + i)));
  }

  /** Scheinwerfer schwenken, Lauflicht an der Bühne, Konfetti rieselt */
  private hall(t: number, busy: boolean): void {
    [0xffd9a0, 0xffa8d0, 0xa8e8ff].forEach((tint, i) => {
      const a = t * (0.011 + i * 0.003) + i * 2.1;
      this.glow(`sw${i}`, ARENA_W / 2 + Math.sin(a) * 520, 620 + Math.cos(a * 0.7) * 250, 380, 250, tint, 0.3);
    });
    STAGE.forEach((x, i) => { if (this.p.rich() || i % 3 === 0) this.glow(`st${i}`, x, 216, 76, 76, 0xffe0a0, 0.15 + 0.55 * Math.max(0, Math.sin(t * 0.08 - i * 0.75)) ** 2); });
    if (!busy) return;
    for (let i = 0; i < 14; i++) {
      const life = (t * 0.0035 + i / 14) % 1, n = Math.floor(t * 0.0035 + i / 14) * 14 + i, x = (n * 397) % ARENA_W, y = 230 + ((n * 211) % 640);
      const s = this.p.keep(`kf${i}`, "air", "shard");
      s.position.set(x + Math.sin(life * 9 + i) * 26, y + life * 170);
      s.width = 13;
      s.height = 4 + 8 * Math.abs(Math.sin(life * 26 + i));
      s.rotation = i + life * 5;
      s.tint = [0xe0a92e, 0xb08ae8, 0x5fd8c4, 0xe08a9c][i % 4];
      s.alpha = Math.min(1, life * 6, (1 - life) * 4) * 0.6;
    }
  }

  // ── Omas Haus ──

  /** Kaminfeuer: Sein Schein flackert über die Dielen */
  private livingRoom(t: number, step: number, busy: boolean): void {
    const x = 430;
    this.wallpaper(0xa86a80);
    this.wall("kamin", "fireplace", x, t / 7);
    this.wall("nacht", "nightWindow", 1070);
    const f = 0.34 + 0.05 * Math.sin(t * 0.21) + 0.04 * Math.sin(t * 0.37 + 1);
    this.glow("kg1", x, 60, 900, 640, 0xff8a3c, f);
    this.glow("kg2", x, -40, 260, 200, WARM, f + 0.15);
    this.glow("mond", 1050, 130, 420, 420, 0x8aa8ff, 0.2);
    if (busy && this.chance(step, 26)) this.p.emit("ember", 1, { x: x + Math.random() * 80 - 40, y: -10, angle: -Math.PI / 2 + 0.3, spread: 1.4, speed: 1.3, size: 13, life: 55, tint: WARM });
    // Staub tanzt im Licht
    if (this.p.rich()) this.fireflies("staub", 7, t * 0.5, 0xffd9b0, 11);
  }

  /** Herd und tropfender Hahn, die Pfützen schimmern */
  private kitchen(g: OmageddonEngine, t: number, step: number, busy: boolean): void {
    this.wallpaper(0x7ab0c0, "wallTiles");
    this.wall("herd", "stove", 430, t / 11);
    // Der Tropfen hängt lange, fällt dann schnell
    const drip = t % 95;
    this.wall("hahn", "sink", 1070, drip > 83 ? 1 + (drip - 83) / 4 : 0);
    this.glow("ofen", 430, 30, 420, 260, 0xff9a4a, 0.3 + 0.03 * Math.sin(t * 0.13));
    if (busy && this.chance(step, 16)) this.p.emit("puff", 1, { x: Math.random() < 0.5 ? 382 : 476, y: -92, angle: 1.2, spread: 1.4, speed: 0.9, size: 44, life: 80, tint: 0xd8e8f0, alpha: 0.24 });
    g.room.slick.forEach((o, i) => {
      // Ein Ring breitet sich aus, dann ist Ruhe
      const k = ((t + i * 70) % 260) / 130;
      if (k < 1 && k > 0) {
        const s = this.p.keep(`rg${i}`, "decals", "ring");
        s.position.set(o.x + ((i * 37) % 50) - 25, o.y + ((i * 53) % 40) - 20);
        s.width = o.r * 1.5 * k;
        s.height = s.width * 0.75;
        s.tint = 0xc8f0ff;
        s.alpha = (1 - k) * 0.4;
      }
      this.glow(`gl${i}`, o.x + Math.sin(t * 0.017 + i) * o.r * 0.5, o.y - o.r * 0.25 + Math.cos(t * 0.013 + i) * 14, o.r * 0.9, o.r * 0.4, 0xa8e4ff, 0.24);
    });
  }

  /** Gras wiegt sich und biegt sich weg, Falter flattern */
  private garden(t: number, px: number, py: number): void {
    TUFTS.forEach(([x, y], i) => {
      const s = this.p.keep(`gr${i}`, "decals", i % 4 === 1 ? "tuft1" : "tuft", 0.9 + (i % 3) * 0.15), dx = x - px, d = Math.hypot(dx, y - py - 40);
      const want = Math.sin(t * 0.035 + x * 0.008) * 0.14 + (d < 85 ? (dx < 0 ? -1 : 1) * (1 - d / 85) * 0.9 : 0);
      s.position.set(x, y);
      s.rotation += (want - s.rotation) * 0.2;
      s.alpha = 0.9;
    });
    for (let i = 0; i < 5; i++) {
      const name = i % 2 ? "butterflyB" : "butterflyA", a = t * (0.006 + i * 0.0009) + i * 2.4;
      const s = this.p.keep(`bf${i}`, "air", name);
      s.position.set(ARENA_W / 2 + Math.sin(a) * (300 + i * 80) + Math.sin(a * 5) * 40, ARENA_H / 2 + Math.cos(a * 1.3 + i) * 380 + Math.sin(a * 7) * 26);
      s.rotation = Math.sin(a * 5) * 0.35;
      s.alpha = 0.8;
      this.frame(s, name, t / 5 + i);
    }
    this.leaves("gb", 6, t, 0.9);
    this.fireflies("gg", 9, t, 0xd8ff8a);
  }

  /** Lampen schwanken, Licht läuft durch die Kabel, ab und zu sprüht ein Funke */
  private cellar(t: number, step: number, busy: boolean): void {
    this.wallpaper(0x5a66a0, "wallBricks");
    this.wall("schrankA", "rack", 330, t / 17);
    this.wall("schrankB", "rack", 1170, t / 17 + 2);
    [[400, 560], [1100, 560], [750, 900]].forEach(([x, y], i) => this.glow(`lm${i}`, x + Math.sin(t * 0.024 + i * 1.8) * 60, y + Math.cos(t * 0.048 + i * 1.8) * 12, 480, 330, 0x9ab8ff, 0.24));
    this.glow("kern", ARENA_W / 2, 190, 330, 300, 0x2dd4bf, 0.28 + 0.12 * Math.sin(t * 0.05));
    const point = (c: [number, number][], k: number) => { const n = 1 - k; return [0, 1].map((a) => n ** 3 * c[0][a] + 3 * n * n * k * c[1][a] + 3 * n * k * k * c[2][a] + k ** 3 * c[3][a]); };
    CABLES.forEach((c, i) => {
      const k = (t * 0.0055 + i * 0.37) % 1.35;
      if (k > 1 || this.p.calm()) return;
      const [x, y] = point(c, k);
      this.glow(`kb${i}`, x, y, 46, 46, 0x7ff5e6, 0.75 * Math.min(1, k * 8, (1 - k) * 8));
    });
    if (busy && this.chance(step, 150)) {
      const [x, y] = point(CABLES[Math.floor(Math.random() * CABLES.length)], 0.15 + Math.random() * 0.6);
      this.p.flash(x, y, 120, 0x9ad8ff, 0.7, 10);
      this.p.emit("streak", 6, { x, y, speed: 5, size: 7, life: 16, tint: 0xbfe8ff });
    }
  }

  // ── Nur in Geschichten ──

  /** Bildschirme leuchten bunt; fällt der Strom aus, sprüht nur noch der Sicherungskasten */
  private lanParty(g: OmageddonEngine, t: number, step: number, busy: boolean): void {
    const dark = g.outage !== null && g.outage.warn <= 0;
    this.wallpaper(0x5a5aa8, "wallBricks");
    this.wall("schrank", "rack", 330, dark ? 0 : t / 17);
    this.wall("kasten", "fuses", 1080, g.outage ? 1 : 0);
    if (dark) {
      if (busy && this.chance(step, 24)) this.p.emit("streak", 4, { x: 1096, y: -70, speed: 6, size: 8, life: 18, tint: 0xffd98a });
      return;
    }
    g.room.blocks.forEach((b, i) => [0x2dd4bf, 0x8b5cf6, 0x5b9bff].forEach((tint, k) => this.glow(`bs${i}${k}`, b.x - 108 + k * 108, b.y - 46, 190, 150, tint, 0.24 + 0.07 * Math.sin(t * 0.11 + i * 2 + k * 1.7))));
  }

  /** Sägemehl schwebt im warmen Licht */
  private workshop(t: number, step: number, busy: boolean): void {
    this.wallpaper(0xb88a60, "wallBricks");
    this.wall("werkzeugA", "toolWall", 330);
    this.wall("werkzeugB", "toolWall", 1170);
    this.glow("lampe", ARENA_W / 2 + Math.sin(t * 0.02) * 30, 540, 720, 460, 0xffd090, 0.24);
    if (this.p.rich()) this.fireflies("mehl", 12, t * 0.6, 0xffe0b0, 10);
    if (busy && this.chance(step, 40)) this.p.emit("puff", 1, { x: 640 + Math.random() * 90, y: 520, angle: -Math.PI / 2, spread: 1, speed: 0.8, size: 34, life: 60, tint: 0xe0b078, alpha: 0.25 });
  }

  // ── Bausteine ──

  private leaves(key: string, count: number, t: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const way = t * (speed + (i % 3) * 0.25) + i * 431, x = (way % (ARENA_W + 160)) - 80, lap = Math.floor(way / (ARENA_W + 160));
      const s = this.p.keep(`${key}${i}`, "air", LEAVES[i % 3], 0.8);
      s.position.set(x, ((i * 263 + lap * 397) % ARENA_H) + Math.sin(way * 0.014 + i) * 46);
      s.rotation = way * 0.016 + i;
      s.alpha = 0.65;
    }
  }
  private fireflies(key: string, count: number, t: number, tint: number, size = 20): void {
    for (let i = 0; i < count; i++) {
      const x = ((i * 547) % (ARENA_W - 160)) + 80 + Math.sin(t * 0.009 + i * 1.7) * 70, y = ((i * 383) % (ARENA_H - 160)) + 80 + Math.cos(t * 0.011 + i * 2.3) * 55;
      this.glow(`${key}${i}`, x, y, size, size, tint, 0.15 + 0.6 * Math.max(0, Math.sin(t * 0.035 + i * 1.9)));
    }
  }

  private drawLitter(g: OmageddonEngine, px: number, py: number, dt: number, jolt: boolean): void {
    const { kinds, light } = LITTER[this.room!], live = dt > 0 && g.phase === "wave", force = light ? 1.3 : 0.9;
    this.litter.forEach((o, i) => {
      if (jolt) { o.hop = 1; o.vx += (Math.random() - 0.7) * 3; o.vy += (Math.random() - 0.5) * 3; }
      // Wer dagegenläuft, kickt es weg
      const kick = (x: number, y: number, r: number) => {
        const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy);
        if (d >= r || d < 0.1) return;
        o.vx += (dx / d) * dt * force;
        o.vy += (dy / d) * dt * force;
        if (light && o.hop === 0) o.hop = 1;
      };
      if (live) {
        kick(px, py + 40, 46);
        for (const e of g.enemies) if (Math.abs(e.x - o.x) < 40) kick(e.x, e.y + 16, 34);
        // Aus Hindernissen heraus, über die kürzere Seite
        for (const b of g.room.blocks) {
          const dx = o.x - b.x, dy = o.y - b.y, ox = (b.hx ?? b.r) + 18 - Math.abs(dx), oy = (b.hy ?? b.r) + 22 - Math.abs(dy);
          if (ox <= 0 || oy <= 0) continue;
          if (ox < oy) o.vx += Math.sign(dx || 1) * dt * 0.5; else o.vy += Math.sign(dy || 1) * dt * 0.5;
        }
      }
      o.vy += g.slide * 0.05 * dt;
      const drag = Math.pow(light ? 0.94 : 0.965, dt), v = Math.hypot(o.vx, o.vy), cap = v > 9 ? 9 / v : 1;
      o.vx *= drag * cap;
      o.vy *= drag * cap;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      if (o.x < 30 || o.x > ARENA_W - 30) { o.vx *= -0.6; o.x = Math.max(30, Math.min(ARENA_W - 30, o.x)); }
      if (o.y < 30 || o.y > ARENA_H - 30) { o.vy *= -0.6; o.y = Math.max(30, Math.min(ARENA_H - 30, o.y)); }
      o.turn += (o.vx + o.vy) * 0.05 * dt;
      o.hop = Math.max(0, o.hop - dt * (light ? 0.03 : 0.05));
      // Der Schatten bleibt am Boden, auch wenn das Ding hüpft oder sich dreht
      const up = Math.sin(o.hop * Math.PI), lift = up * (light ? 24 : 14), under = this.p.keep(`ls${this.room}${i}`, "decals", "shadow", 0.4 - up * 0.12);
      under.position.set(o.x, o.y + 10);
      under.alpha = 0.75 - up * 0.35;
      const s = this.p.keep(`lt${this.room}${i}`, "decals", kinds[i % kinds.length]);
      s.position.set(o.x, o.y - lift);
      s.rotation = i * 0.7 + o.turn;
      s.alpha = 0.85;
    });
  }
}
