import { test } from "node:test";
import assert from "node:assert/strict";
import { allyStage, NO_NAME, veil } from "./ally-stage";
import { playBot } from "./bot";
import { codex, CODEX_INTRO, CODEX_PARTS, ENEMY_LORE, ENEMY_ORDER, FORMS, HERO_LORE, isUnread, loadRead, newInCodex, profile, PROFILE_MAX, saveRead, TOPICS } from "./codex";
import { ENEMIES, HERO_IDS, isStoryKind, ITEMS, SCENARIOS, SETS, WEAPON_IDS, type EnemyKind } from "./data";
import { guestName, GUEST_IDS, guestTalk } from "./guests";
import { OmageddonEngine } from "./engine";
import { addRun, EMPTY_PROGRESS, metUntil, parseProgress, type Progress } from "./unlocks";

const STAGES = ["geheim", "alt", "echt"] as const;
const kinds = (Object.keys(ENEMIES) as EnemyKind[]).filter((k) => !isStoryKind(k));
const all: Progress = { ...EMPTY_PROGRESS, runs: 90, bestWave: 20, endlessWave: 20, wonDanger: 5, wonIn: { kaffeefahrt: 5 }, wins: 9, kills: 1e6, coins: 1e6, bestLevel: 99, topTier: 3, flawlessWaves: 99, winWeapons: [...WEAPON_IDS], met: Object.fromEntries(kinds.map((k) => [k, 2])) };

test("Jeder Gegner und jede Figur steht im Kodex", () => {
  assert.deepEqual([...ENEMY_ORDER, ...Object.values(FORMS)].sort(), [...kinds].sort());
  assert.deepEqual(Object.keys(ENEMY_LORE).sort(), [...ENEMY_ORDER].sort());
  assert.deepEqual(Object.keys(HERO_LORE).sort(), [...HERO_IDS].sort());
  for (const s of STAGES) {
    const list = codex(all, s);
    assert.equal(new Set(list.map((e) => e.key)).size, list.length);
    assert.deepEqual(list.filter((e) => !e.known).map((e) => e.id), s === "geheim" ? ["helfi"] : []);
    for (const e of list) assert.ok(!/undefined|NaN/.test(`${e.text}${e.tip}`.replace(/undefined$/, "")), e.key);
  }
});

test("Zu Beginn ist fast alles unbekannt, und Unbekanntes verrät keinen Namen", () => {
  const list = codex(EMPTY_PROGRESS, "geheim");
  assert.deepEqual(list.filter((e) => e.known && e.part !== "ausruestung").map((e) => e.key), ["figuren/oma", "wissen/laufen", "wissen/muenzen"]);
  assert.ok(codex({ ...EMPTY_PROGRESS, wonIn: { kaffeefahrt: 1 } }, "geheim").find((e) => e.key === "wissen/wochenlauf")!.known, "nach dem ersten Sieg");
  for (const e of list.filter((x) => !x.known && x.part !== "ausruestung")) {
    assert.equal(e.name, NO_NAME);
    assert.ok(e.text.length > 10);
    if (e.part === "gegner") assert.ok(!e.text.includes(ENEMIES[e.id as EnemyKind].name), e.key);
  }
});

test("Ausrüstung: alles steht drin, Gesperrtes nennt nur die Aufgabe", () => {
  const gear = (p: Progress) => codex(p, "geheim").filter((e) => e.part === "ausruestung");
  assert.equal(gear(all).length, WEAPON_IDS.length + ITEMS.length + SETS.length);
  const locked = gear(EMPTY_PROGRESS).filter((e) => !e.known);
  assert.deepEqual(locked.map((e) => e.id).sort(), ["dauerwelle", "gartenzwerg", "heizdecke", "kissen", "kittel", "lupe", "pan", "sparschwein", "spray", "teeth"]);
  assert.equal(locked.find((e) => e.id === "dauerwelle")!.text, "Spiele 10 Läufe.");
  // Neue Ausrüstung meldet schon der Endbildschirm
  assert.deepEqual(newInCodex(EMPTY_PROGRESS, { ...EMPTY_PROGRESS, coins: 7500 }, "geheim"), []);
});

test("Neu markiert wird nur, was nach dem ersten Öffnen dazukam", () => {
  const [bug, needles] = ["gegner/bug", "ausruestung/waffe/needles"].map((k) => codex(all, "alt").find((e) => e.key === k)!);
  assert.deepEqual([bug, needles].map((e) => isUnread(e, null)), [false, false]);
  assert.deepEqual([bug, needles].map((e) => isUnread(e, ["wissen/laufen"])), [true, false], "Ausrüstung kam später dazu");
  assert.deepEqual([bug, needles].map((e) => isUnread(e, ["gegner/bug", "ausruestung/waffe/cane"])), [false, true]);
});

test("Steckbrief: Werte zwischen 1 und 5, in jeder Gruppe erreicht jemand die 5", () => {
  for (const boss of [false, true]) {
    const list = ENEMY_ORDER.filter((k) => !!ENEMIES[k].boss === boss).map(profile);
    for (const x of list.flat()) assert.ok(x.value >= 1 && x.value <= PROFILE_MAX);
    for (const i of [0, 1, 2]) assert.ok(list.some((x) => x[i].value === PROFILE_MAX));
  }
});

test("Ein Lauf bringt genau die Gegner in den Kodex, denen man begegnet ist", () => {
  const { game } = playBot(7, "needles", 10, { hero: "oma", unlocked: [], scenario: "kaffeefahrt" });
  const p = addRun(EMPTY_PROGRESS, game);
  assert.ok(p.met.bug! > 0 && p.met.mixer === undefined);
  assert.deepEqual(Object.values(p.met).reduce((s, n) => s + n, 0), game.kills);
  const news = newInCodex(EMPTY_PROGRESS, p, "geheim");
  assert.ok(news.includes("gegner/bug") && news.includes("figuren/erle"));
  assert.deepEqual(newInCodex(p, p, "geheim"), []);
  assert.equal(codex(addRun(p, game), "geheim").find((e) => e.id === "bug")!.beaten, 2 * p.met.bug!);
  assert.deepEqual(parseProgress(JSON.stringify(p)), p);
});

test("Alte Spielstände kennen alles bis zu ihrer besten Welle, Unsinn fliegt raus", () => {
  const old = parseProgress('{"runs":3,"bestWave":5}');
  assert.deepEqual(Object.keys(old.met).sort(), metUntil("kaffeefahrt", 5).sort());
  assert.ok(old.met.barista === 0 && old.met.rabatto === undefined);
  assert.ok("sock" in parseProgress('{"runs":9,"bestWave":10,"wonDanger":2}').met);
  assert.deepEqual(parseProgress('{"met":{"bug":3,"quatsch":1,"snail":-1,"glitch":1.5}}').met, { bug: 3 });
});

test("ALLYs Name fällt erst, wenn Kapitel 2 für alle offen ist", () => {
  assert.equal(allyStage([]), SCENARIOS.haus.status === "offen" ? "alt" : "geheim");
  assert.equal(allyStage(["scenario:haus"]), "alt");
  assert.equal(allyStage(["scenario:haus", "app:ally"]), "echt");
  assert.ok(!/ALLY/.test(JSON.stringify([codex(all, "geheim"), codex(EMPTY_PROGRESS, "geheim"), CODEX_INTRO.geheim, TOPICS])));
  assert.equal(veil("Gleich kommt ALLY.", "geheim"), "Gleich kommt ???.");
  assert.equal(veil("Old Masters Allies", "geheim"), "Old Masters Allies");
  assert.equal(veil("ALLY", "alt"), "ALLY");
  for (const id of GUEST_IDS) assert.ok(!guestName(id, "geheim").includes("ALLY"));
  assert.equal(guestName("helfi", "alt"), "ALLY");
  for (const p of CODEX_PARTS) for (const s of STAGES) assert.ok(CODEX_INTRO[s][p.id].length <= 120);
});

test("Der Sonntagsgast verrät sich in keinem Spruch", () => {
  for (const s of ["geheim", "alt"] as const) for (const wave of [3, 6, 9]) for (const done of [false, true]) {
    const g = new OmageddonEngine(1, "needles", { hero: "oma", unlocked: [] });
    Object.assign(g, { wave, visit: { id: "helfi", done } });
    const text = guestTalk(g, s);
    assert.ok(text.length > 5 && text.length <= 70 && !/Neustart|ALLY/.test(text), text);
  }
});

test("Gelesenes bleibt im Browser gemerkt, kaputte Einträge stören nicht", () => {
  const data = new Map<string, string>(), store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  assert.equal(loadRead(store, "a"), null);
  saveRead(store, "a", ["gegner/bug"]);
  assert.deepEqual(loadRead(store, "a"), ["gegner/bug"]);
  assert.equal(loadRead(store, "b"), null);
  data.set("omageddon-kodex-a", "{");
  assert.equal(loadRead(store, "a"), null);
});
