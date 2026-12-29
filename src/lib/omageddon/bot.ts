// ============================================
// OMAgeddon — automatischer Testspieler (Balancing und Tests)
// ============================================
// Weicht Gegnern und Schüssen aus, sammelt Münzen und kauft im Laden ein. Spielt ungefähr wie jemand, der das
// Genre kennt, aber nicht perfekt reagiert (entscheidet nur alle `reaction` Ticks neu).

import { ARENA_H, ARENA_W, BARISTA, HEADSET, ENEMIES, GIFT, RABATTO, SERVER, setOf, WORM, type WeaponId } from "./data";
import { blockGap, Cmd, DEFAULT_SETUP, encodeInput, isHidden, OmageddonEngine, type Offer, type RunSetup } from "./engine";
import { clamp, DIR_X, DIR_Y, DIRS, dist } from "./math";

export interface BotRun { game: OmageddonEngine; inputs: number[]; hpAtWaveEnd: number[]; coinsAtShop: number[]; maxEnemies: number }

function steer(g: OmageddonEngine): number {
  let best = 0;
  let bestScore = -Infinity;
  // Rollkoffer kommen auf die Figur zu: die nächste freie Bahn suchen
  const rows = g.enemies.filter((e) => e.kind === "suitcase" && (g.x - e.x) * e.ax > -40 && Math.abs(g.x - e.x) < 800);
  let lane: number | null = null;
  if (rows.length) for (let y = 60; y < ARENA_H - 50; y += 20) if (rows.every((e) => Math.abs(e.y - y) > 62) && (lane === null || Math.abs(y - g.y) < Math.abs(lane - g.y))) lane = y;
  for (let k = 0; k < 17; k++) {
    const dir = k === 16 ? 0 : k * (DIRS / 16) + 1;
    const reach = 62;
    const x = g.x + (dir ? DIR_X[dir - 1] * reach : 0);
    const y = g.y + (dir ? DIR_Y[dir - 1] * reach : 0);
    let s = lane === null ? 0 : -Math.abs(y - lane) * 0.6;
    for (const e of g.enemies) {
      // Hier bricht gleich der Holzwurm hervor
      if (e.kind === "worm" && e.mode > 1) {
        const d = dist(e.x - x, e.y - y), near = e.mode === 3 ? WORM.radius + 50 : 90;
        if (d < near) s -= (near - d) * 0.9;
      }
      // Ein geschlossenes Zelt ist harmlos
      if (isHidden(e)) continue;
      // Aus der Schusslinie des Campers
      if (e.kind === "camper" && e.mode === 1 && e.windup < 24) {
        const ox = x - e.x, oy = y - e.y, side = Math.abs(ox * e.ay - oy * e.ax);
        if (ox * e.ax + oy * e.ay > 0 && side < 60) s -= (60 - side) * 0.9;
      }
      const d = dist(e.x - x, e.y - y) - e.radius;
      if (d < 210) s -= (210 - d) * (210 - d) * 0.0011 * (e.kind === "wormpart" ? 0.8 : ENEMIES[e.kind].boss ? 3 : e.kind === "phone" ? 0.4 : 1);
      if (e.kind === "gift" && d < GIFT.near + 15) s -= (GIFT.near + 15 - d) * 0.6;
      // Aus dem Weg der springenden Heizdecke
      if (e.kind === "blanket" && (e.mode === 1 || e.mode === 2)) {
        const jump = e.mode === 2, l = dist(g.x - e.x, g.y - e.y) || 1, ax = jump ? e.ax : (g.x - e.x) / l, ay = jump ? e.ay : (g.y - e.y) / l;
        const ox = x - e.x, oy = y - e.y, along = ox * ax + oy * ay, side = Math.abs(ox * ay - oy * ax);
        if (along > 0 && along < 330 && side < 70) s -= (70 - side) * 0.8;
      }
      if (e.kind === "barista" && (e.mode === 1 || e.mode === 2)) {
        const ox = x - e.x, oy = y - e.y, l = dist(ox, oy) || 1, cos = (ox * e.ax + oy * e.ay) / l, c = e.twin ? Math.abs(cos) : cos;
        if (l < BARISTA.range + 30 && c > BARISTA.open - 0.12) s -= 40 + (c - BARISTA.open) * 200;
      }
      // Aus der Bahn zielender und rasender Saugroboter
      if (e.kind === "vacuum" && (e.mode === 1 || e.mode === 2)) {
        const ox = x - e.x, oy = y - e.y, along = ox * e.ax + oy * e.ay, side = Math.abs(ox * e.ay - oy * e.ax);
        if (along > 0 && along < 480 && side < 75) s -= (75 - side) * 0.9;
      }
    }
    for (const b of g.shots) {
      const ahead = b.hold && b.hold > 12 ? 0 : 12, d = dist(b.x + b.vx * ahead - x, b.y + b.vy * ahead - y);
      if (d < 90) s -= (90 - d) * 0.9;
    }
    for (const c of g.cables) {
      const lx = c.b.x - c.a.x, ly = c.b.y - c.a.y, k = clamp(((x - c.a.x) * lx + (y - c.a.y) * ly) / (lx * lx + ly * ly || 1), 0, 1), d = dist(c.a.x + lx * k - x, c.a.y + ly * k - y);
      if (c.live && d < 80) s -= (80 - d) * 1.1;
    }
    for (const o of g.rings) {
      // Kommt der Ring näher: auf die Seite mit der Lücke
      const dx = x - o.x, dy = y - o.y, d = dist(dx, dy) || 1, near = d - o.r;
      if (near > -20 && near < 300 && !o.hit) s -= (1 - (dx * DIR_X[o.gap] + dy * DIR_Y[o.gap]) / d) * (near < 170 ? 110 : 45) * (dx * DIR_X[o.gap] + dy * DIR_Y[o.gap] > d * (HEADSET.open + 0.05) ? 0 : 1);
    }
    for (const b of g.bombs) {
      const d = dist(b.x1 - x, b.y1 - y);
      if (d < b.radius + 34) s -= (b.radius + 34 - d) * 0.9;
    }
    for (const j of g.jacks) {
      const d = dist(j.x - x, j.y - y);
      if (d < GIFT.radius + 40) s -= (GIFT.radius + 40 - d) * 0.9;
    }
    for (const p of g.spills) {
      const d = dist(p.x - x, (p.y - y) / 0.72);
      if (d < BARISTA.radius + 25) s -= (BARISTA.radius + 25 - d) * 0.9;
    }
    for (const p of g.prints) {
      // Rechtzeitig vor die Lücke, bevor die Zeile da ist
      const ahead = (g.y - p.y) * p.dir, word = ARENA_W / RABATTO.slots, mid = (p.gap + RABATTO.gap / 2) * word;
      if (ahead > -50 && ahead < 560) s -= Math.max(0, Math.abs(x - mid) - 70) * (ahead < 330 ? 0.9 : 0.25);
    }
    for (const o of g.echoes) {
      const at = g.echoAt(o), d = dist(at.x - x, at.y - y);
      if (d < 110) s -= (110 - d) * 0.9;
    }
    if (g.outs && (g.outs.warn < 60 || !g.outs.warn)) {
      if (g.outs.tiles[g.outsTile(x, y + 20)]) s -= 60;
      // Zum Rand des Feldes ist es höchstens eine halbe Feldbreite
      const tw = ARENA_W / SERVER.cols, th = ARENA_H / SERVER.rows;
      if (g.outs.tiles[g.outsTile(g.x, g.y + 20)]) {
        const fx = (g.x / tw) % 1, fy = ((g.y + 20) / th) % 1, side = Math.min(fx, 1 - fx) * tw < Math.min(fy, 1 - fy) * th;
        s += side ? (x - g.x) * (fx < 0.5 ? -0.8 : 0.8) : (y - g.y) * (fy < 0.5 ? -0.8 : 0.8);
      }
    }
    for (const f of g.fences) {
      // Weder hineinlaufen noch hindurch
      const near = f.w < f.h ? Math.abs(f.x + f.w / 2 - x) : Math.abs(f.y + f.h / 2 - y);
      const now = f.w < f.h ? f.x + f.w / 2 - g.x : f.y + f.h / 2 - g.y, then = f.w < f.h ? f.x + f.w / 2 - x : f.y + f.h / 2 - y;
      if (near < 48) s -= (48 - near) * 1.2;
      if (now * then < 0 && f.warn < 20) s -= 45;
    }
    for (const b of g.room.blocks) if (blockGap(b, x, y) < 24) s -= 30;
    for (const m of g.marks) if (dist(m.x - x, m.y - y) < 80) s -= 15;
    const wall = Math.min(x, y, ARENA_W - x, ARENA_H - y);
    if (wall < 170) s -= (170 - wall) * 0.35;
    let coin = Infinity;
    for (const c of g.drops) if (!c.soup || g.hp < g.stats.maxHp) coin = Math.min(coin, dist(c.x - x, c.y - y));
    if (coin < Infinity) s += 26 - coin * 0.045;
    if (s > bestScore) { bestScore = s; best = dir; }
  }
  return best;
}

export function playBot(seed: number, startWeapon: WeaponId, reaction = 10, setup: RunSetup = DEFAULT_SETUP, /** Am Küchentisch vor dieser Welle aufhören */ until = Infinity): BotRun {
  const g = new OmageddonEngine(seed, startWeapon, setup);
  const inputs: number[] = [];
  const hpAtWaveEnd: number[] = [];
  const coinsAtShop: number[] = [];
  let maxEnemies = 0;
  const send = (cmd: number): boolean => {
    const frame = g.frame;
    if (!g.apply(cmd)) return false;
    inputs.push(encodeInput(frame, cmd));
    return true;
  };
  /** Nimmt jedes Angebot an, das ungefähr passt; den Kater lässt er liegen */
  const visit = () => {
    if (!g.visit || g.visit.id === "kater") return;
    const slots = g.weapons.map((w, i) => ({ i, tier: w.tier }));
    if (g.visit.id === "rudi") { if (slots.length === 6) send(Cmd.Guest + slots.sort((a, b) => a.tier - b.tier)[0].i); }
    else if (g.visit.id === "mia") { for (const s of slots.sort((a, b) => b.tier - a.tier)) if (send(Cmd.Guest + s.i)) break; }
    else for (let i = 0; i < Math.max(1, g.items.length); i++) if (send(Cmd.Guest + i)) break;
  };
  for (;;) {
    if (g.phase === "lost" || g.phase === "won" || (g.phase === "shop" && g.wave + 1 >= until)) break;
    if (g.phase === "wave") {
      if (g.frame % reaction === 0) {
        const dir = steer(g);
        if (dir !== g.moveDir) send(dir);
      }
      const hp = g.hp;
      g.tick();
      g.events.length = 0;
      maxEnemies = Math.max(maxEnemies, g.enemies.length);
      if (g.phase !== "wave") hpAtWaveEnd.push(Math.max(0, Math.ceil(hp)));
    } else if (g.phase === "levelup") {
      const want = ["damage", "attackSpeed", "maxHp", "armor", "regen", "crit", "speed", "range", "pension"];
      const i = g.upgrades.map((u, k) => [want.indexOf(u.stat), k]).sort((a, b) => a[0] - b[0])[0][1];
      send(Cmd.Upgrade + i);
    } else {
      coinsAtShop.push(g.coins);
      visit();
      for (let round = 0; round < 4; round++) {
        for (let i = 0; i < 6; i++) if (g.weapons.length >= 5 && g.canMerge(i)) send(Cmd.Merge + i);
        // Waffen zuerst, dann neue Teile angefangener Sets
        const rank = (o: Offer) => { const s = o.type === "item" && !g.owns(o.id) && setOf(o.id); return o.type === "weapon" ? 2 : s && g.setCount(s) > 0 ? 1 : 0; };
        const order = g.offers.map((o, i) => ({ o, i })).sort((a, b) => rank(b.o) - rank(a.o));
        for (const { i } of order) if (g.canBuy(i)) send(Cmd.Buy + i);
        if (g.coins < g.rerollPrice + 18 || !send(Cmd.Reroll)) break;
      }
      send(Cmd.NextWave);
    }
    if (g.frame > 60 * 60 * 40) break;
  }
  return { game: g, inputs, hpAtWaveEnd, coinsAtShop, maxEnemies };
}
