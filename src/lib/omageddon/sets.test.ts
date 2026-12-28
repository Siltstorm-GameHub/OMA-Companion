// Sets: Bonus mit zwei Teilen, Wirkung mit dreien

import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { DANGERS, FPS, ITEM_BY_ID, ITEM_FX, itemStats, ITEMS, SET_FX, setOf, SETS, type Rarity, type SetId, type StatKey } from "./data";
import { Cmd, OmageddonEngine, replay, type Enemy, type Offer } from "./engine";

const ALL = ITEMS.map((i) => i.id);
interface Inner {
  own: Record<string, number>; waveTicks: number; hurtCd: number;
  hurt(raw: number, by: string): boolean; rollOffers(): void; openShop(): void;
  damageEnemy(e: Enemy, damage: number, crit: boolean, dx: number, dy: number, kb: number): void; addEnemy(kind: string, x: number, y: number): void;
}
const inner = (g: OmageddonEngine) => g as unknown as Inner;
const game = (own: readonly string[] = [], guest?: "krause") => {
  const g = new OmageddonEngine(5, "needles", { hero: "oma", unlocked: ALL, guest });
  for (const id of own) inner(g).own[id] = 1;
  return g;
};
const items = (id: SetId) => SETS.find((s) => s.id === id)!.items;
const offer = (id: string, rarity: Rarity = 1): Offer => ({ type: "item", id, rarity, price: 10, sold: false, locked: false });
const shop = (ids: readonly string[]) => {
  const g = game();
  g.phase = "shop";
  g.coins = 1000;
  g.offers = ids.map((id) => offer(id));
  return g;
};

test("Jeder Gegenstand gehört zu höchstens einem Set, und kein Set heißt wie eine Schwierigkeitsstufe", () => {
  const all = SETS.flatMap((s) => s.items);
  assert.equal(new Set(all).size, 18);
  for (const id of all) assert.ok(ITEM_BY_ID.has(id), id);
  for (const s of SETS) assert.ok(!DANGERS.some((d) => d.name === s.name), s.name);
});

test("Zwei verschiedene Teile bringen den Bonus genau einmal, Zurücklegen nimmt ihn wieder weg", () => {
  for (const s of SETS) {
    const g = shop([s.items[0], s.items[0], s.items[1], s.items[2]]), start = structuredClone(g.stats);
    const expect = (ids: string[], bonus: boolean) => {
      const want = structuredClone(start);
      for (const part of [...ids.map((id) => itemStats(id, 1)), bonus ? s.bonus : {}]) for (const [k, v] of Object.entries(part)) want[k as StatKey] += v;
      assert.deepEqual(g.stats, want, s.id);
    };
    const [a, b, c] = s.items;
    g.apply(Cmd.Buy); g.apply(Cmd.Buy + 1);
    expect([a, a], false);
    g.apply(Cmd.Buy + 2);
    expect([a, a, b], true);
    g.apply(Cmd.Buy + 3);
    expect([a, a, b, c], true);
    for (const i of [1, 0]) assert.ok(g.apply(Cmd.Return + i));
    expect([b, c], true);
    assert.ok(g.apply(Cmd.Return + 2));
    expect([c], false);
    assert.ok(g.apply(Cmd.Return + 3));
    expect([], false);
  }
});

test("Tauscht Frau Krause ein Teil weg, ist auch der Bonus weg", () => {
  const g = game([], "krause");
  g.wave = 3;
  g.coins = 1000;
  inner(g).openShop();
  g.offers = [offer("salbe"), offer("hoergeraet")];
  const { regen } = g.stats;
  assert.ok(g.apply(Cmd.Buy) && g.apply(Cmd.Buy + 1) && g.stats.regen > regen + 3);
  assert.ok(g.apply(Cmd.Guest));
  const got = g.visit!.item!;
  if (setOf(got.id)?.id !== "praxis") assert.equal(g.stats.regen, regen + (itemStats(got.id, 2).regen ?? 0));
});

test("Kaffeepause: Der Kaffee wirkt zur Halbzeit noch einmal", () => {
  const at = (own: readonly string[], ticks: number) => { const g = game(own); inner(g).waveTicks = g.waveLength - ticks; return g.wired; };
  const half = game().waveLength / 2;
  assert.ok(half > ITEM_FX.coffee, "die Pause dazwischen ist spürbar");
  assert.deepEqual([at(["kaffee"], 10), at(["kaffee"], half + 10)], [true, false]);
  const all = items("klatsch");
  assert.deepEqual([10, half - 10, half + 10, half + ITEM_FX.coffee + FPS].map((t) => at(all, t)), [true, false, true, false]);
});

test("Lesestunde: Volltreffer treffen härter", () => {
  const best = (own: readonly string[]) => {
    const g = game(own);
    g.stats.crit = 100;
    inner(g).addEnemy("mixer", g.x + 120, g.y);
    for (let i = 0; i < 60; i++) { g.tick(); for (const e of g.drainEvents()) if (e.type === "hit") return e.damage; }
    return 0;
  };
  assert.deepEqual([best([]), best(items("lesen"))], [16, Math.round(8 * SET_FX.crit)]);
});

test("Sprechstunde: heilt nach je so vielen besiegten Gegnern", () => {
  const g = game(items("praxis"));
  g.hp = 1;
  for (let i = 1; i <= SET_FX.healEvery; i++) {
    inner(g).addEnemy("bug", 100, 100);
    assert.equal(g.hp, 1);
    inner(g).damageEnemy(g.enemies[0], 999, false, 0, 0, 0);
  }
  assert.equal(g.hp, 1 + SET_FX.heal);
});

test("Spaziergang: Treffer tun im Laufen weniger weh", () => {
  const lost = (own: readonly string[], dir: number) => {
    const g = game(own);
    g.stats.maxHp = g.hp = 200;
    inner(g).hurtCd = 0;
    g.moveDir = dir;
    inner(g).hurt(40, "bug");
    return 200 - g.hp;
  };
  const all = items("spazieren");
  assert.deepEqual([lost([], 1), lost(all, 0), lost(all, 1)], [40, 40, Math.round(40 * SET_FX.moving)]);
});

test("Sparstrumpf: einmal je Laden gratis, auch wenn das Set erst nach dem ersten Neuauftischen voll ist", () => {
  const g = game(items("sparen"));
  g.coins = 1000;
  inner(g).openShop();
  assert.equal(g.rerollPrice, 0);
  assert.ok(g.apply(Cmd.Reroll) && g.coins === 1000);
  assert.equal(g.rerollPrice as number, 3);
  const late = game();
  late.coins = 1000;
  inner(late).openShop();
  const first = late.rerollPrice;
  assert.ok(late.apply(Cmd.Reroll) && late.rerollPrice > first);
  for (const id of items("sparen")) inner(late).own[id] = 1;
  assert.ok(late.rerollPrice === 0);
  assert.ok(late.apply(Cmd.Reroll) && (late.rerollPrice as number) > first);
});

test("Feierabend: Das Sofakissen fängt einen Treffer mehr ab", () => {
  const g = game(items("feierabend"));
  g.phase = "shop";
  assert.ok(g.apply(Cmd.NextWave));
  assert.equal(g.shield, 2);
});

test("Fehlende Teile eines angefangenen Sets kommen öfter", () => {
  const share = (own: readonly string[]) => {
    const g = game(own);
    let hit = 0, all = 0;
    for (let i = 0; i < 3000; i++) {
      g.offers = [];
      inner(g).rollOffers();
      for (const o of g.offers) if (o.type === "item") { all++; if (o.id === "salbe" || o.id === "haftcreme") hit++; }
    }
    return hit / all;
  };
  const plain = share([]), started = share(["hoergeraet"]);
  assert.ok(started > plain * 1.5 && started < plain * 3.5, `${plain} → ${started}`);
});

test("Läufe mit vollen Sets lassen sich genau nachspielen", () => {
  let full = 0;
  for (let seed = 1; seed < 9; seed++) {
    const setup = { hero: "oma" as const, unlocked: ALL }, { inputs, game: g } = playBot(seed, "needles", 14, setup);
    const again = replay(seed, "needles", inputs, g.frame, setup);
    assert.deepEqual([again.score, again.hp, again.stats, again.items], [g.score, g.hp, g.stats, g.items]);
    full += SETS.filter((s) => g.setCount(s) === 3).length;
  }
  assert.ok(full > 0);
});

test("Jede Wirkung hat eine Kurzfassung, die auf die Karte passt", () => {
  for (const i of ITEMS) {
    assert.equal(!!i.effect, !!i.brief, i.name);
    assert.ok((i.brief ?? "").length <= 32, i.name);
  }
});
