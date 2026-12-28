// Gast des Tages: wann er kommt, was sein Angebot bewirkt und dass sich alles nachspielen lässt

import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { GUEST, itemStats, MAX_TIER, SAVING_ITEMS, SETS, type GuestId } from "./data";
import { Cmd, encodeInput, OmageddonEngine, replay } from "./engine";
import { GUEST_IDS, GUESTS, guestTalk, visitResult } from "./guests";
import { guestOn, weeklyRun } from "./weekly";

type Inner = { openShop(): void };
const shop = (guest: GuestId, wave = 3, seed = 5, prepare: (g: OmageddonEngine) => void = () => {}) => {
  const g = new OmageddonEngine(seed, "needles", { hero: "oma", unlocked: [], guest });
  Object.assign(g, { wave, coins: 1000 });
  prepare(g);
  (g as unknown as Inner).openShop();
  return g;
};
const own = (id: string, rarity: 1 | 2 | 3) => (g: OmageddonEngine) => (g as unknown as { addItem(id: string, r: number): void }).addItem(id, rarity);

test("Jeder Wochentag hat seinen Gast, nach deutscher Zeit, und der Wochenlauf einen für die ganze Woche", () => {
  const days = Array.from({ length: 7 }, (_, i) => guestOn(new Date(Date.UTC(2026, 11, 28 + i, 12))));
  assert.deepEqual(days, GUEST_IDS);
  assert.equal(guestOn(new Date("2026-12-28T22:59:00Z")), "guenther");
  assert.equal(guestOn(new Date("2026-12-28T23:01:00Z")), "weber");
  const weeks = Array.from({ length: 7 }, (_, i) => weeklyRun(new Date(Date.UTC(2026, 11, 28 + i * 7, 12))));
  assert.equal(new Set(weeks.map((w) => w.guest)).size, 7);
  for (const w of weeks) assert.equal(guestOn(new Date(), w.key), w.guest);
});

test("Gäste kommen nach Welle 3, 6 und 9, im Endlos-Modus alle reihum, ohne Angabe keiner", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((w) => shop("mia", w).visit), [3, 6, 9]);
  const all = GUEST_IDS.map((_, i) => {
    const g = new OmageddonEngine(5, "needles", { hero: "oma", unlocked: [], endless: true });
    g.wave = 3 * (i + 1);
    (g as unknown as Inner).openShop();
    return g.visit?.id;
  });
  assert.deepEqual([...all].sort(), [...GUEST_IDS].sort());
  assert.equal(new OmageddonEngine(1, "needles").guest, null);
});

test("Günther: kostet Münzen und bringt mindestens ein Sonntagsstück, zuletzt nichts zum Sparen", () => {
  for (let s = 1; s < 80; s++) {
    const g = shop("guenther", 9, s), price = g.visitPrice();
    assert.ok(g.apply(Cmd.Guest) && !g.apply(Cmd.Guest));
    assert.equal(g.coins, 1000 - price);
    assert.ok(g.items.length === 1 && g.items[0].rarity > 1 && !SAVING_ITEMS.includes(g.items[0].id));
  }
  const poor = shop("guenther");
  poor.coins = poor.visitPrice() - 1;
  assert.ok(!poor.apply(Cmd.Guest));
});

test("Dr. Weber, Rudi und Mia ändern genau das, was sie versprechen", () => {
  const w = shop("weber"), { maxHp, damage } = w.stats;
  assert.ok(w.apply(Cmd.Guest));
  assert.deepEqual([w.stats.maxHp, w.stats.damage, w.coins], [maxHp + GUEST.hp, damage - GUEST.damage, 1000]);

  const r = shop("rudi");
  assert.ok(!r.apply(Cmd.Guest), "die letzte Waffe bleibt");
  r.weapons.push({ ...r.weapons[0], uid: 99, id: "cane", tier: 2 });
  const pay = r.sellPrice(r.weapons[1]) * GUEST.sell;
  assert.ok(!r.apply(Cmd.Guest + 5) && r.apply(Cmd.Guest + 1));
  assert.deepEqual([r.coins, r.weapons.map((x) => x.id)], [1000 + pay, ["needles"]]);

  const m = shop("mia"), price = m.visitPrice(0);
  assert.ok(m.apply(Cmd.Guest));
  assert.deepEqual([m.weapons[0].tier, m.coins], [2, 1000 - price]);
  assert.ok(!shop("mia", 3, 5, (g) => { g.weapons[0].tier = MAX_TIER; }).apply(Cmd.Guest));
});

test("Frau Krause tauscht samt Werten, aber keine Erbstücke", () => {
  const g = shop("krause", 6, 5, (x) => { own("rollator", 1)(x); own("suppe", 3)(x); }), base = new OmageddonEngine(5, "needles").stats;
  assert.ok(!g.apply(Cmd.Guest + 1) && g.apply(Cmd.Guest));
  const got = g.visit!.item!;
  assert.ok(got.rarity === 2 && got.id !== "rollator" && g.items.length === 2);
  const soup = itemStats("suppe", 3), gift = itemStats(got.id, 2);
  // Ergibt der Tausch zufällig zwei Teile eines Sets, kommt dessen Bonus dazu
  const bonus = SETS.find((s) => g.setCount(s) > 1)?.bonus ?? {};
  for (const k of Object.keys(base) as (keyof typeof base)[]) assert.equal(g.stats[k], base[k] + (soup[k] ?? 0) + (gift[k] ?? 0) + (bonus[k] ?? 0), k);
});

test("Gekauftes, das Frau Krause mitgenommen hat, lässt sich nicht zurücklegen", () => {
  const g = shop("krause");
  g.offers = [{ type: "item", id: "suppe", rarity: 1, price: 20, sold: false, locked: false }];
  assert.ok(g.apply(Cmd.Buy) && g.canReturn(0) && g.apply(Cmd.Guest) && !g.apply(Cmd.Return));
});

test("Der Kater verbilligt genau ein Angebot, zieht einmal um und kommt nach dem Kauf nicht wieder", () => {
  for (let s = 1; s < 60; s++) {
    const g = shop("kater", 3, s), cheap = () => g.offers.flatMap((o, i) => (o.full ? [i] : [])), first = g.visit!.spot, { price, full } = g.offers[first];
    assert.deepEqual(cheap(), [first]);
    assert.equal(price, Math.ceil(full! * GUEST.nap));
    assert.ok(g.apply(Cmd.Guest) && !g.apply(Cmd.Guest));
    assert.ok(g.visit!.spot !== first && g.offers[first].price === full);
    assert.deepEqual(cheap(), [g.visit!.spot]);
    assert.ok(g.apply(Cmd.Reroll));
    assert.deepEqual(cheap(), [g.visit!.spot], "nach dem Neuauftischen liegt er weiter dort");
    if (!g.apply(Cmd.Buy + g.visit!.spot)) continue;
    assert.ok(g.apply(Cmd.Reroll));
    assert.deepEqual(cheap(), []);
  }
});

test("ALLY zahlt sofort, und nur die nächste Welle wird härter", () => {
  const g = shop("helfi"), pay = g.visitPays();
  assert.ok(pay > 0 && g.apply(Cmd.Guest) && g.coins === 1000 + pay && g.helped);
  assert.ok(g.apply(Cmd.NextWave) && g.helped);
  (g as unknown as { endWave(): void }).endWave();
  assert.equal(g.helped, false);
});

test("Läufe mit jedem Gast lassen sich genau nachspielen", () => {
  for (const guest of GUEST_IDS) {
    // Der Testspieler lässt den Kater liegen, deshalb wird hier in jedem Laden gekrault
    const setup = { hero: "oma" as const, unlocked: [], guest }, log: number[] = [], g = new OmageddonEngine(21, "needles", setup);
    const send = (cmd: number) => { if (g.apply(cmd)) log.push(encodeInput(g.frame, cmd)); };
    const { inputs, game } = playBot(21, "needles", 14, setup);
    assert.deepEqual([replay(21, "needles", inputs, game.frame, setup).score, game.visit], [game.score, game.visit]);
    if (guest !== "kater") continue;
    let i = 0;
    while (g.phase !== "won" && g.phase !== "lost" && g.frame < 12000) {
      if (g.phase === "levelup") send(Cmd.Upgrade);
      else if (g.phase === "shop") { send(Cmd.Guest); for (let k = 0; k < 4; k++) send(Cmd.Buy + k); send(Cmd.NextWave); }
      else { if (g.frame % 20 === 0) send(1 + (inputs[i++ % inputs.length] % 64)); g.tick(); }
    }
    const again = replay(21, "needles", log, g.frame, setup);
    assert.deepEqual([again.score, again.coins, again.stats, again.wave], [g.score, g.coins, g.stats, g.wave]);
  }
});

test("Jeder Gast hat für jeden Besuch einen Spruch und ein Ergebnis", () => {
  for (const id of GUEST_IDS) for (const wave of [3, 6, 9]) {
    const g = shop(id, wave, 5, (x) => { own("suppe", 1)(x); x.weapons.push({ ...x.weapons[0], uid: 99 }); });
    assert.equal(guestTalk(g, "echt"), GUESTS[id].says[wave / 3 - 1]);
    assert.ok(guestTalk(g, "echt").length <= 70 && visitResult(g) === "");
    assert.ok(g.apply(Cmd.Guest), id);
    assert.equal(guestTalk(g, "echt"), GUESTS[id].thanks);
    assert.ok(visitResult(g).length > 10 && !visitResult(g).includes("undefined"));
  }
});
