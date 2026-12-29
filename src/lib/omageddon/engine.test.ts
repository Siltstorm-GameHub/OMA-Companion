import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { HERO_IDS, ITEMS, UPGRADES, MAX_WEAPONS, WEAPON_IDS, WEAPONS, SCENARIOS, PROGRAM, SOUP, type HeroId } from "./data";
import { Cmd, DEFAULT_SETUP, OmageddonEngine, replay } from "./engine";
import { DIR_X, DIR_Y, DIRS } from "./math";
import { upgradeHelp } from "./upgrade-help";

const WAVES = SCENARIOS.haus.waves;

const summary = (g: OmageddonEngine) => ({
  phase: g.phase, frame: g.frame, wave: g.wave, x: g.x, y: g.y, hp: g.hp, coins: g.coins, kills: g.kills, score: g.score,
  weapons: g.weapons.map((w) => `${w.id}${w.tier}`), items: g.items,
});

test("Richtungstabelle entspricht Sinus und Kosinus", () => {
  for (let i = 0; i < DIRS; i++) {
    assert.ok(Math.abs(DIR_X[i] - Math.cos((i * 2 * Math.PI) / DIRS)) < 1e-9);
    assert.ok(Math.abs(DIR_Y[i] - Math.sin((i * 2 * Math.PI) / DIRS)) < 1e-9);
  }
});

test("Ein Lauf lässt sich aus Startwert und Eingaben exakt nachspielen", () => {
  for (const [i, w] of WEAPON_IDS.entries()) {
    const setup = { hero: HERO_IDS[i % HERO_IDS.length], unlocked: ["pan", "teeth", "spray", "gartenzwerg"] };
    const run = playBot(1000 + i, w, 10, setup);
    assert.deepEqual(summary(replay(1000 + i, w, run.inputs, run.game.frame, setup)), summary(run.game));
  }
});

test("Ohne Bewegung verliert man", () => {
  const g = new OmageddonEngine(5, "needles");
  for (let i = 0; i < 60 * 400 && g.phase !== "lost"; i++) {
    if (g.phase === "levelup") g.apply(Cmd.Upgrade);
    else if (g.phase === "shop") g.apply(Cmd.NextWave);
    else g.tick();
  }
  assert.equal(g.phase, "lost");
});

test("Eingaben gelten nur in der passenden Phase", () => {
  const g = new OmageddonEngine(1, "cane");
  assert.equal(g.phase, "wave");
  for (const cmd of [Cmd.Buy, Cmd.Reroll, Cmd.NextWave, Cmd.Upgrade, Cmd.Merge, Cmd.Sell, 65, 999, -1, 1.5, NaN]) assert.equal(g.apply(cmd), false, String(cmd));
  assert.equal(g.apply(1), true);
  assert.equal(g.apply(Cmd.Forfeit), true);
  assert.equal(g.phase, "lost");
  assert.equal(g.apply(Cmd.Forfeit), false);
});

test("Laden: kaufen, verschmelzen, verkaufen", () => {
  const g = new OmageddonEngine(3, "needles");
  g.phase = "shop";
  g.coins = 500;
  g.offers = [
    { type: "weapon", id: "needles", tier: 1, price: 16, sold: false, locked: false },
    { type: "item", id: "suppe", rarity: 1, price: 15, sold: false, locked: false },
    { type: "item", id: "rente", rarity: 1, price: 900, sold: false, locked: false },
  ];
  assert.equal(g.canMerge(0), false);
  assert.equal(g.apply(Cmd.Buy), true);
  assert.equal(g.apply(Cmd.Buy), false, "schon verkauft");
  assert.equal(g.apply(Cmd.Buy + 2), false, "zu teuer");
  assert.equal(g.apply(Cmd.Buy + 1), true);
  assert.equal(g.stats.maxHp, 19);
  assert.equal(g.coins, 500 - 31);
  assert.equal(g.apply(Cmd.Merge), true);
  assert.deepEqual(g.weapons.map((w) => w.tier), [2]);
  assert.equal(g.apply(Cmd.Sell), false, "letzte Waffe bleibt");

  // Volle Plätze: Kauf verschmilzt direkt, sofern eine passende Waffe da ist
  g.weapons = Array.from({ length: MAX_WEAPONS }, (_, i) => ({ uid: i, id: "yarn" as const, tier: 1, cd: 0, dx: 1, dy: 0, since: 0 }));
  g.offers = [{ type: "weapon", id: "yarn", tier: 1, price: 1, sold: false, locked: false }, { type: "weapon", id: "cane", tier: 1, price: 1, sold: false, locked: false }];
  assert.equal(g.canBuy(1), false);
  assert.equal(g.apply(Cmd.Buy), true);
  assert.equal(g.weapons.length, MAX_WEAPONS);
  assert.equal(g.weapons[0].tier, 2);
});

test("Spielwerte sind vollständig", () => {
  assert.equal(WAVES.length, 10);
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length);
});

test("Granate: wickelt ein und zerplatzt in kleine Knäuel", () => {
  // Stufe 2: Auf Stufe 1 sterben schwache Gegner am ersten Treffer, bevor sie eingewickelt werden
  const g = new OmageddonEngine(4, "yarn", { hero: "oma", unlocked: [], danger: 2 });
  const splits: number[] = [];
  let tangled = false;
  for (let i = 0; i < 60 * 24 && g.phase === "wave"; i++) {
    g.hp = 15;
    g.tick();
    splits.push(...g.lobs.map((l) => l.split));
    tangled ||= g.enemies.some((e) => e.tangle > 0);
  }
  assert.ok(splits.includes(2) && splits.includes(0));
  assert.ok(tangled);
});

test("Gesperrtes taucht nicht im Laden auf, Freigeschaltetes schon", () => {
  const seen = (unlocked: string[]) => {
    const g = new OmageddonEngine(9, "needles", { hero: "oma", unlocked });
    g.phase = "shop";
    const ids = new Set<string>();
    for (let i = 0; i < 400; i++) {
      g.coins = 1e6;
      g.apply(Cmd.Reroll);
      g.offers.forEach((o) => ids.add(o.id));
    }
    return ids;
  };
  const locked = [...WEAPON_IDS.filter((w) => WEAPONS[w].locked), ...ITEMS.filter((i) => i.locked).map((i) => i.id)];
  const base = seen([]), full = seen(locked);
  for (const id of locked) {
    assert.equal(base.has(id), false, id);
    assert.equal(full.has(id), true, id);
  }
});

test("Bratpfanne schlägt Schüsse weg, Gebiss kommt zurück", () => {
  const g = new OmageddonEngine(6, "pan");
  let parried = false;
  for (let i = 0; i < 60 * 20 && g.phase === "wave"; i++) {
    g.hp = 15;
    if (g.enemies.length && !g.shots.length) g.shots.push({ id: 1, x: g.enemies[0].x, y: g.enemies[0].y, px: 0, py: 0, vx: 0, vy: 0, life: 9, damage: 1, by: "glitch" });
    g.tick();
    parried ||= g.drainEvents().some((e) => e.type === "parry");
  }
  assert.ok(parried);

  const t = new OmageddonEngine(6, "teeth");
  let most = 0, back = false;
  for (let i = 0; i < 60 * 20 && t.phase === "wave"; i++) {
    t.hp = 15;
    const before = t.fangs.length;
    t.tick();
    most = Math.max(most, t.fangs.length);
    back ||= t.fangs.length < before;
  }
  assert.ok(most >= 1 && most <= 3 && back);
});

const inWave = (hero: HeroId) => new OmageddonEngine(11, "needles", { hero, unlocked: [] });
const dummy = (g: OmageddonEngine, x: number, y: number, hp = 500) => {
  const e = { id: 9000 + g.enemies.length, kind: "bug" as const, x, y, px: x, py: y, hp, maxHp: hp, damage: 2, radius: 22, speed: 0, kx: 0, ky: 0, t: 0, flash: 99, windup: 0, tangle: 0, rammed: -99, mode: 0, wait: 0, ax: 1, ay: 0, loot: 0, elite: false, haste: 0, twin: false, pair: 0, patched: false };
  g.enemies.push(e);
  return e;
};

test("Rosi rammt nur in voller Fahrt", () => {
  for (const hero of ["rosi", "oma"] as const) {
    const g = inWave(hero);
    g.weapons.length = 0;
    g.x = 200;
    g.apply(1);
    for (let i = 0; i < 60; i++) g.tick();
    assert.equal(g.rushing, hero === "rosi");
    const e = dummy(g, g.x + 40, g.y);
    g.tick();
    assert.equal(g.hp < g.stats.maxHp, hero === "oma", hero);
    assert.equal(e.hp < 500, hero === "rosi", hero);
  }
  const g = inWave("rosi");
  g.apply(1);
  for (let i = 0; i < 50; i++) g.tick();
  g.apply(33);
  g.tick();
  assert.equal(g.rushing, false, "Kehrtwende kostet den Schwung");
});

test("Kleinholz stellt höchstens drei Geschütze auf, und sie treffen", () => {
  const g = inWave("kleinholz");
  g.weapons.length = 0;
  g.waveTicks = 60 * 60;
  for (let i = 0; i < 60 * 40; i++) { g.hp = 15; g.enemies.length = g.marks.length = 0; g.tick(); }
  assert.equal(g.turrets.length, 3);
  const e = dummy(g, g.turrets[0].x + 200, g.turrets[0].y);
  for (let i = 0; i < 45; i++) g.tick();
  assert.ok(e.hp < 500);
});

test("Erles Bass wartet auf Gegner und stößt sie weg", () => {
  for (const hero of ["erle", "oma"] as const) {
    const g = inWave(hero);
    g.weapons.length = 0;
    for (let i = 0; i < 200; i++) { g.hp = 15; g.enemies.length = g.marks.length = 0; g.tick(); }
    const e = dummy(g, g.x + 90, g.y);
    for (let i = 0; i < 40; i++) g.tick();
    assert.equal(e.x - g.x > 180, hero === "erle", hero);
  }
});

test("Siltstorms Programm friert ein, tut manchmal nichts und lässt Endgegner in Ruhe", () => {
  const g = inWave("siltstorm");
  g.weapons.length = 0;
  g.waveTicks = 60 * 300;
  let works = 0, fails = 0;
  for (let i = 0; i < 60 * 200; i++) {
    g.hp = 15;
    g.enemies.length = g.marks.length = 0;
    const bug = dummy(g, g.x + 120, g.y), boss = dummy(g, g.x - 160, g.y);
    boss.kind = "rabatto" as never;
    g.events.length = 0;
    g.tick();
    for (const e of g.events) if (e.type === "program") {
      if (e.works) works++; else fails++;
      assert.equal(!!(bug as { frozen?: number }).frozen, e.works);
      assert.ok(!(boss as { frozen?: number }).frozen);
    }
  }
  assert.ok(works > fails && fails > 0, `${works}/${fails}`);
  // Eingefroren: läuft nicht und verletzt nicht
  g.enemies.length = 0;
  const e = Object.assign(dummy(g, g.x + 20, g.y), { frozen: PROGRAM.freeze, speed: 3 }), x = e.x, hp = g.hp;
  for (let i = 0; i < 30; i++) { g.marks.length = 0; g.tick(); }
  assert.deepEqual([e.x, g.hp], [x, hp]);
});

test("Hildes Suppe heilt, bleibt bei vollem Leben aber liegen", () => {
  const g = inWave("hilde");
  const soup = () => g.drops.push({ id: 1, x: g.x + 20, y: g.y, px: g.x, py: g.y, value: 0, pulled: false, v: 0, soup: true });
  soup();
  for (let i = 0; i < 20; i++) g.tick();
  assert.equal(g.drops.length, 1);
  g.hp = 5;
  for (let i = 0; i < 20; i++) g.tick();
  assert.equal(g.drops.length, 0);
  assert.equal(g.hp, 8);
});

test("Hildes Suppe: nach jeder drei Sekunden Pause, höchstens drei liegen herum", () => {
  const g = inWave("hilde"), found: number[] = [];
  const hit = (g as unknown as { damageEnemy(...a: unknown[]): void }).damageEnemy.bind(g);
  g.weapons.length = 0;
  for (let i = 0; i < 1000; i++) {
    g.enemies.length = g.marks.length = 0;
    const before = g.drops.filter((d) => d.soup).length;
    // In der Ecke, damit sie nichts aufhebt
    for (let k = 0; k < 10; k++) hit(dummy(g, 60, 60, 1), 5, false, 0, 0, 0);
    const now = g.drops.filter((d) => d.soup).length;
    assert.ok(now - before <= 1);
    if (now > before) found.push(g.frame);
    g.tick();
  }
  assert.equal(found.length, 3);
  assert.ok(found.every((t, i) => i === 0 || t - found[i - 1] >= SOUP.pause), String(found));
});

test("Gerda mischt je Laden einmal gratis", () => {
  const g = inWave("gerda");
  g.phase = "shop";
  g.coins = 0;
  assert.equal(g.apply(Cmd.Reroll), true);
  assert.equal(g.rerollPrice, 3);
  assert.equal(g.apply(Cmd.Reroll), false);
});

test("Levelaufstieg: andere Auswahl kostet Münzen, wird teurer und bringt lauter Neues", () => {
  const { game: g } = playBot(5, "needles", 10, DEFAULT_SETUP, 3);
  Object.assign(g, { phase: "levelup", pendingLevels: 2, coins: 20, levelRerolls: 0, hero: "gerda" });
  const coins = g.coinsTotal, score = g.score;
  assert.equal(g.rerollPrice, 4);
  g.upgrades = UPGRADES.slice(0, 4);
  assert.ok(g.apply(Cmd.Reroll));
  assert.deepEqual([g.coins, g.rerollPrice, g.coinsTotal, g.score, g.pendingLevels], [16, 6, coins, score, 2]);
  assert.equal(new Set(g.upgrades.map((u) => u.stat)).size, 4);
  assert.ok(!g.upgrades.some((u) => UPGRADES.slice(0, 4).includes(u)));
  g.coins = 5;
  assert.equal(g.apply(Cmd.Reroll), false);
  assert.equal(g.coins, 5);
});

test("Levelaufstieg: Der Hinweis rechnet mit den Werten aus diesem Lauf", () => {
  const { game: g } = playBot(5, "needles", 10, DEFAULT_SETUP, 3), last = g.scenario.waves.length;
  Object.assign(g.stats, { regen: 0, armor: 0, crit: 6, pension: 2, damage: 0 });
  assert.equal(upgradeHelp(g, "regen", 4), "Heilt dann 29 statt 0 Leben pro Minute.");
  assert.equal(upgradeHelp(g, "armor", 2), "Treffer tun dann 14\u00a0% weniger weh.");
  assert.equal(upgradeHelp(g, "crit", 4), "Dann macht etwa jeder 10. Treffer doppelten Schaden.");
  g.wave = last - 2;
  assert.equal(upgradeHelp(g, "pension", 3), "Bringt dir bis zum Ende noch 3 Münzen.");
  g.wave = last - 1;
  assert.match(upgradeHelp(g, "pension", 3), /nichts mehr/);
  for (const u of UPGRADES) assert.ok(!/NaN|undefined|Infinity/.test(upgradeHelp(g, u.stat, u.value)), u.stat);
});

test("Rente: nach der letzten Welle wird keine mehr ausgezahlt", () => {
  const { game: g } = playBot(5, "needles", 10, DEFAULT_SETUP, 3);
  g.apply(Cmd.NextWave);
  Object.assign(g, { wave: g.scenario.waves.length, waveTicks: 1, coins: 0 });
  g.stats.pension = 50; g.enemies.length = 0; g.drops.length = 0;
  for (let i = 0; i < 5 && g.phase === "wave"; i++) g.tick();
  assert.deepEqual([g.phase, g.coins], ["won", 0]);
});
