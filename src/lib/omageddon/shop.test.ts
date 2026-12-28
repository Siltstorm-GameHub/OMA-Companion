// Küchentisch: Käufe zurücknehmen und die Sprüche der Runde

import { test } from "node:test";
import assert from "node:assert/strict";
import { HERO_IDS, itemStats, MAX_WEAPONS, SAVING_ITEMS, SCENARIO_IDS, SHOP, VICTORY, type HeroId, type Rarity } from "./data";
import { playBot } from "./bot";
import { Cmd, encodeInput, OmageddonEngine, replay, type Offer } from "./engine";
import { guests, tableTalk } from "./table-talk";

const shop = (hero: HeroId = "oma") => {
  const g = new OmageddonEngine(5, "needles", { hero, unlocked: [] });
  g.phase = "shop";
  g.coins = 1000;
  return g;
};
const item = (id: string): Offer => ({ type: "item", id, rarity: 1, price: 20, sold: false, locked: false });
const needles = (): Offer => ({ type: "weapon", id: "needles", tier: 1, price: 20, sold: false, locked: false });
const state = (g: OmageddonEngine) => structuredClone({ stats: g.stats, coins: g.coins, items: g.items, weapons: g.weapons, offers: g.offers, topTier: g.topTier });

test("Zurücklegen stellt Münzen, Werte, Waffen und das Schloss wieder her", () => {
  const g = shop();
  g.offers = [item("strickjacke"), item("dauerwelle"), needles(), item("strickjacke")];
  g.stats.maxHp = 2; // Dauerwelle kostet 2 Leben, es bleibt aber immer 1
  g.offers[1].locked = true;
  const before = state(g);
  for (const i of [0, 1, 2, 3]) assert.ok(g.apply(Cmd.Buy + i) && !g.apply(Cmd.Buy + i));
  assert.equal(g.coins, 920);
  assert.equal(g.stats.maxHp, 1);
  for (const i of [1, 0, 3, 2]) assert.ok(g.apply(Cmd.Return + i) && !g.apply(Cmd.Return + i));
  assert.deepEqual(state(g), before);
});

test("Zurücklegen bei vollen Plätzen macht das Verschmelzen rückgängig und zählt nicht als Stufe", () => {
  const g = shop();
  while (g.weapons.length < MAX_WEAPONS) g.weapons.push({ ...g.weapons[0], uid: 100 + g.weapons.length, id: "cane" });
  g.offers = [needles()];
  assert.ok(g.apply(Cmd.Buy) && g.weapons[0].tier === 2);
  assert.ok(g.apply(Cmd.Return) && (g.weapons[0].tier as number) === 1);
  assert.equal(g.topTier, 1);
  assert.ok(g.apply(Cmd.Buy) && g.apply(Cmd.NextWave));
  assert.equal(g.topTier, 2, "ab der nächsten Welle zählt es");
});

test("Verkauftes, Verschmolzenes und die letzte Waffe lassen sich nicht zurücklegen", () => {
  const sold = shop();
  sold.offers = [needles()];
  assert.ok(sold.apply(Cmd.Buy) && sold.apply(Cmd.Sell + 1) && !sold.apply(Cmd.Return));
  const merged = shop();
  merged.offers = [needles()];
  assert.ok(merged.apply(Cmd.Buy) && merged.apply(Cmd.Merge) && !merged.apply(Cmd.Return));
  const last = shop();
  last.offers = [needles()];
  assert.ok(last.apply(Cmd.Buy) && last.apply(Cmd.Sell) && !last.apply(Cmd.Return));
  const again = shop();
  again.offers = [item("suppe")];
  assert.ok(again.apply(Cmd.Buy) && again.apply(Cmd.Reroll) && !again.apply(Cmd.Return));
});

test("In jeder Lage sagt jemand am Tisch etwas, nie die eigene Figur", () => {
  for (const scenario of SCENARIO_IDS) for (const endless of [false, true]) for (const hero of HERO_IDS) for (let wave = 1; wave < (endless ? 25 : 10); wave++) {
    for (const [flawless, hpLeft, coins] of [[true, 1, 10], [false, 0.1, 10], [false, 0.8, 300], [false, 0.8, 0]] as const) {
      const g = new OmageddonEngine(wave, "needles", { hero, unlocked: [], scenario, endless });
      Object.assign(g, { wave, coins, waveReport: { ...g.waveReport, flawless, hpLeft } });
      const t = tableTalk(g);
      assert.notEqual(t.hero, hero);
      const table = guests(g, t.hero);
      assert.ok(table.includes(t.hero) && !table.includes(hero));
      // In der Geschichte der Kaffeefahrt gibt es nur Oma und die Gründer
      if (scenario === "kaffeefahrt" && !endless) assert.ok(table.length >= 3 && !table.some((h) => ["hilde", "rosi", "gerda"].includes(h)), String(table));
      else assert.equal(table.length, 4);
      assert.ok(t.text.length > 10 && t.text.length <= 95, t.text);
    }
  }
});

test("Kaufen und Zurücklegen kommt beim Nachspielen auf denselben Stand", () => {
  const { inputs } = playBot(11, "needles", 20, { hero: "oma", unlocked: [] });
  // In jedem Laden vor dem Weitergehen alles kaufen, zurücklegen und das erste Angebot wieder kaufen
  const g = new OmageddonEngine(11, "needles", { hero: "oma", unlocked: [] });
  const log: number[] = [];
  const send = (cmd: number) => { if (g.apply(cmd)) log.push(encodeInput(g.frame, cmd)); };
  let i = 0;
  while (g.phase !== "won" && g.phase !== "lost" && g.frame < 9000) {
    if (g.phase === "levelup") send(Cmd.Upgrade);
    else if (g.phase === "shop") { for (const c of [Cmd.Buy, Cmd.Return]) for (let k = 0; k < 4; k++) send(c + k); send(Cmd.Buy); send(Cmd.NextWave); }
    else { if (g.frame % 20 === 0) send(1 + (inputs[i++ % inputs.length] % 64)); g.tick(); }
  }
  assert.ok(log.some((x) => x % 256 >= Cmd.Return && x % 256 < Cmd.Return + 4), "es wurde etwas zurückgelegt");
  const again = replay(11, "needles", log, g.frame, { hero: "oma", unlocked: [] });
  assert.deepEqual([again.score, again.coins, again.stats, again.wave], [g.score, g.coins, g.stats, g.wave]);
});

type Inner = { openShop(): void };
/** Viele frisch gedeckte Tische nach einer Welle */
const tables = (wave: number, prepare: (g: OmageddonEngine) => void = () => {}, n = 300) => Array.from({ length: n }, (_, s) => {
  const g = new OmageddonEngine(s + 1, "needles", { hero: "oma", unlocked: [] });
  g.wave = wave;
  prepare(g);
  (g as unknown as Inner).openShop();
  return g;
});

test("Seltenes hat bessere Vorteile, gleiche Nachteile, kostet mehr und kommt erst später", () => {
  assert.deepEqual([1, 2, 3].map((r) => itemStats("strickjacke", r as Rarity)), [{ armor: 2, speed: -3 }, { armor: 3, speed: -3 }, { armor: 5, speed: -3 }]);
  const share = (wave: number, r: Rarity) => { const all = tables(wave).flatMap((g) => g.offers.filter((o) => o.type === "item")); return all.filter((o) => o.rarity === r).length / all.length; };
  assert.equal(share(1, 2) + share(1, 3) + share(4, 3), 0);
  assert.ok(share(9, 2) > share(3, 2) && share(9, 3) > share(5, 3) && share(9, 3) < 0.25);
});

test("Seltenes zurücklegen nimmt genau die gekauften Werte zurück", () => {
  const g = shop();
  g.offers = [{ ...item("suppe"), rarity: 3 } as Offer, item("suppe")];
  const before = state(g);
  assert.ok(g.apply(Cmd.Buy) && g.apply(Cmd.Buy + 1));
  assert.deepEqual(g.items, [{ id: "suppe", rarity: 3, count: 1 }, { id: "suppe", rarity: 1, count: 1 }]);
  assert.ok(g.apply(Cmd.Return) && g.apply(Cmd.Return + 1));
  assert.deepEqual(state(g), before);
});

test("Volle Plätze: Waffen passen meistens, und mit lauter höchsten Stufen kommen nur Gegenstände", () => {
  const full = (tier: number) => (g: OmageddonEngine) => { g.weapons = Array.from({ length: MAX_WEAPONS }, (_, i) => ({ ...g.weapons[0], uid: i, tier, id: i % 2 ? "cane" : "needles" })); };
  const offers = tables(8, full(2)).flatMap((g) => g.offers.filter((o) => o.type === "weapon").map((o) => o.tier === 2 && (o.id === "cane" || o.id === "needles")));
  assert.ok(offers.filter(Boolean).length / offers.length > 0.7);
  assert.ok(tables(8, full(3)).every((g) => g.offers.every((o) => o.type === "item")));
});

test("Neu auftischen bringt andere Gegenstände, vor der letzten Welle keine Spargegenstände", () => {
  for (const g of tables(9)) {
    const ids = () => g.offers.filter((o) => o.type === "item").map((o) => o.id);
    const first = ids();
    assert.ok(!first.some((id) => SAVING_ITEMS.includes(id)));
    g.coins = 999;
    assert.ok(g.apply(Cmd.Reroll) && !ids().some((id) => first.includes(id)));
  }
});

test("Endgegner besiegt: Die Welle klingt aus, alle Münzen landen in der Börse, und es gibt Punkte", () => {
  const g = new OmageddonEngine(1, "needles", { hero: "oma", unlocked: [] });
  const far = { id: 9999, x: 40, y: 40, px: 40, py: 40, value: 7, pulled: false, v: 0, soup: false };
  Object.assign(g, { wave: 5, coins: 10, waveTicks: 1, boss: { hp: 0, x: 700, y: 300 } });
  g.enemies.length = 0;
  g.drops.push(far);
  const score = g.score;
  g.tick();
  assert.ok(g.phase === "wave" && g.victory > 0 && g.drops.length > 1, "nicht sofort vorbei, auch wenn die Zeit gerade abläuft");
  assert.equal(g.score, score + VICTORY.points);
  for (let i = 0; i < VICTORY.ticks; i++) g.tick();
  assert.ok(g.phase !== "wave" && g.bossBeaten);
  assert.equal(g.coins, 10 + 7 + SHOP.bossCoins);
  assert.equal(g.waveReport.leftover, 0, "alles ist angekommen");
});

test("Nur die Zeit überstanden: keine Prämie und kein Geschenk", () => {
  const g = new OmageddonEngine(1, "needles", { hero: "oma", unlocked: [] });
  Object.assign(g, { wave: 5, coins: 10, waveTicks: 0, boss: { hp: 5, x: 700, y: 300 } });
  (g as unknown as { endWave(): void }).endWave();
  assert.ok(g.waveReport.escaped && !g.bossBeaten && g.bossesBeaten === 0);
  assert.equal(g.coins, 10);
  assert.ok(!g.offers.some((o) => o.gift));
});

test("Das Geschenk ist gratis, mindestens ein Sonntagsstück und bleibt beim Neuauftischen liegen", () => {
  for (const g of tables(5, (g) => { g.waveReport.boss = SHOP.bossCoins; })) {
    const gifts = g.offers.filter((o) => o.gift);
    assert.equal(gifts.length, 1);
    const [o] = gifts;
    assert.ok(o.type === "item" && o.rarity > 1 && o.price === 0);
    g.coins = 999;
    assert.ok(g.apply(Cmd.Reroll) && g.offers[3] === o);
    g.coins = 0;
    assert.ok(g.apply(Cmd.Buy + 3) && g.coins === 0 && g.owns(o.id));
    g.coins = 999;
    assert.ok(g.apply(Cmd.Reroll) && !g.offers.some((x) => x.gift), "nur ein Geschenk je Endgegner");
  }
});

test("Späte Läden sind deutlich teurer, im Endlos-Modus steigt der Aufschlag nach Welle 10 nicht weiter", () => {
  const price = (wave: number, endless = false) => {
    const all = tables(wave, (g) => { (g as { endless: boolean }).endless = endless; }).flatMap((g) => g.offers.filter((o) => o.type === "item" && o.rarity === 1 && o.id === "suppe"));
    return all[0].price / 15;
  };
  assert.ok(price(4) < 1.5, "früh bleibt es günstig");
  assert.ok(price(9) > price(4) * 2);
  assert.ok(price(11, true) / price(9, true) < price(9) / price(8), "später flacher");
});

test("Punkte: Die Aufstellung ergibt zusammen genau die Punktzahl", () => {
  for (const danger of [1, 2, 3, 5]) {
    const { game } = playBot(11, "needles", 20, { hero: "oma", unlocked: [], danger }, 4);
    assert.ok(game.score > 0);
    assert.equal(game.scoreParts.reduce((sum, x) => sum + x.points, 0), game.score);
  }
});
