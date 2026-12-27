import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { HERO_IDS, HEROES, ITEMS, WEAPON_IDS, WEAPONS } from "./data";
import { addRun, EMPTY_PROGRESS, parseProgress, unlockedIds, unlockName, UNLOCKS } from "./unlocks";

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

test("Zu Beginn ist nichts frei, durch Läufe wird alles erreichbar", () => {
  assert.deepEqual(unlockedIds(EMPTY_PROGRESS), []);
  let p = EMPTY_PROGRESS;
  let runs = 0;
  while (unlockedIds(p).length < UNLOCKS.length && runs < 60) {
    p = addRun(p, playBot(500 + runs, WEAPON_IDS[runs % 3], 10, { hero: "oma", unlocked: unlockedIds(p) }).game);
    runs++;
  }
  assert.equal(unlockedIds(p).length, UNLOCKS.length, `nach ${runs} Läufen offen: ${unlockedIds(p)}`);
  assert.deepEqual(parseProgress(JSON.stringify(p)), p);
});

test("Kaputter Speicher wird abgefangen", () => {
  for (const raw of [null, "", "{", "null", "5", '{"kills":"x","wins":-3,"winWeapons":["quatsch",7]}']) assert.deepEqual(parseProgress(raw), EMPTY_PROGRESS);
});
