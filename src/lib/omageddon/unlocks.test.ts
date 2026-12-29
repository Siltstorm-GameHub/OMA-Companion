import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { HERO_IDS, HEROES, ITEMS, WEAPON_IDS, WEAPONS } from "./data";
import { addRun, EMPTY_PROGRESS, loadGoal, loadShelf, modesOpen, nextUnlocks, openDanger, parseProgress, saveGoal, saveShelf, unlockedIds, unlockName, UNLOCKS } from "./unlocks";

test("Alles Gesperrte hat genau eine Freischaltung", () => {
  const locked = [...WEAPON_IDS.filter((w) => WEAPONS[w].locked), ...ITEMS.filter((i) => i.locked).map((i) => i.id), ...HERO_IDS.filter((h) => HEROES[h].locked)];
  assert.deepEqual(UNLOCKS.map((u) => u.id).sort(), locked.sort());
  for (const u of UNLOCKS) assert.ok(unlockName(u));
});

test("Neue Figuren haben eine Besonderheit und eine Schwäche", () => {
  for (const h of HERO_IDS.filter((id) => HEROES[id].locked)) {
    const v = Object.values(HEROES[h].stats);
    assert.ok(HEROES[h].trait && v.some((x) => x < 0), h);
  }
});

test("Zu Beginn ist nichts frei, durch Läufe wird nach und nach alles erreichbar", () => {
  assert.deepEqual(unlockedIds(EMPTY_PROGRESS), []);
  let p = EMPTY_PROGRESS;
  // Belohnungen anderer Szenarien und des Endlos-Modus gibt es nur dort, Stufe 4 und 5 schafft der Bot nicht verlässlich
  const all = UNLOCKS.filter((u) => !u.from && !["siltstorm", "heizdecke", "gartenzwerg"].includes(u.id)).length;
  const after: number[] = [];
  while (after.at(-1) !== all && after.length < 90) {
    // Reihum mit allen freien Waffen; fehlt nur noch ein Sieg mit bestimmten Waffen, dann auf der leichtesten Stufe
    const free = unlockedIds(p), weapons = WEAPON_IDS.filter((w) => !WEAPONS[w].locked || free.includes(w)), open = weapons.filter((w) => !p.winWeapons.includes(w));
    const n = after.length, weapon = (open.length ? open : weapons)[n % (open.length || weapons.length)];
    p = addRun(p, playBot(500 + n, weapon, 10, { hero: "oma", unlocked: free, danger: p.wonDanger >= 3 ? 1 : openDanger(p, "haus") }).game);
    after.push(unlockedIds(p).length);
  }
  assert.equal(after.at(-1), all, `nach ${after.length} Läufen offen: ${unlockedIds(p)}`);
  // Ein verlorener erster Lauf darf leer ausgehen (Bratpfanne erst ab 5.000 Gegnern)
  assert.ok(after[1] >= 1 && after[0] <= 3 && after[4] <= 8 && after.length >= 10, `zu schnell oder zu langsam: ${after}`);
  assert.deepEqual(parseProgress(JSON.stringify(p)), p);
});

test("Erle für den ersten Sieg in der Kaffeefahrt, Siltstorm für Welle 12 im Endlos-Modus", () => {
  assert.ok(unlockedIds({ ...EMPTY_PROGRESS, wonIn: { kaffeefahrt: 1 } }).includes("erle"));
  assert.ok(!unlockedIds({ ...EMPTY_PROGRESS, wonDanger: 1 }).includes("erle"));
  const run = (endless: boolean) => addRun(EMPTY_PROGRESS, { ...playBot(3, "yarn", 30, { hero: "oma", unlocked: [], endless }).game, wave: 12 } as never);
  assert.ok(unlockedIds(run(true)).includes("siltstorm") && !unlockedIds(run(false)).includes("siltstorm"));
  // Alte Stände: Über Welle 10 hinaus kam man nur endlos
  assert.equal(parseProgress('{"bestWave":14}').endlessWave, 14);
  assert.equal(parseProgress('{"bestWave":10}').endlessWave, 0);
});

test("Endlos-Modus und Wochenlauf erst nach dem ersten Sieg; jede Stufe bringt etwas", () => {
  const won = (n: number) => ({ ...EMPTY_PROGRESS, wonIn: { kaffeefahrt: n } });
  assert.deepEqual([modesOpen(EMPTY_PROGRESS), modesOpen(won(1))], [false, true]);
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => unlockedIds(won(n)).filter((id) => !unlockedIds(won(n - 1)).includes(id))), [["erle"], ["hilde"], ["spray"], ["heizdecke"], ["gartenzwerg"]]);
});

test("Kaputter Speicher wird abgefangen", () => {
  for (const raw of [null, "", "{", "null", "5", '{"kills":"x","wins":-3,"winWeapons":["quatsch",7]}']) assert.deepEqual(parseProgress(raw), EMPTY_PROGRESS);
});

test("Ein angeheftetes Ziel kommt zuerst, bis es geschafft ist", () => {
  const p = { ...EMPTY_PROGRESS, runs: 9, kills: 2900 };
  assert.deepEqual(nextUnlocks(p, 2, false).map((u) => u.id), ["kittel", "dauerwelle"]);
  assert.deepEqual(nextUnlocks(p, 2, false, "gerda").map((u) => u.id), ["gerda", "kittel"]);
  assert.ok(!nextUnlocks({ ...p, coins: 20_000 }, 20, false, "gerda").some((u) => u.id === "gerda"));
  const data = new Map<string, string>(), store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  assert.equal(loadGoal(store, "a"), null);
  saveGoal(store, "a", "gerda");
  assert.deepEqual([loadGoal(store, "a"), loadGoal(store, "b")], ["gerda", null]);
  saveGoal(store, "a", null);
  assert.equal(loadGoal(store, "a"), null);
  data.set("omageddon-ziel-a", "quatsch");
  assert.equal(loadGoal(store, "a"), null);
});

test("Sammlung: merkt sich je Konto, was schon im Regal stand", () => {
  const data = new Map<string, string>(), store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  assert.equal(loadShelf(store, "a"), null);
  saveShelf(store, "a", ["erle", "pan"]);
  assert.deepEqual([loadShelf(store, "a"), loadShelf(store, "b")], [["erle", "pan"], null]);
  saveShelf(store, "b", []);
  assert.equal(loadShelf(store, "b")?.includes("erle"), false);
});
