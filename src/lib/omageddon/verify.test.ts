import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { GAME_VERSION, HERO_IDS } from "./data";
import { GUEST_IDS } from "./guests";
import { isAllowedStart, MAX_FRAMES, MAX_INPUTS, verifyRun } from "./verify";

const ALL = ["pan", "teeth", "spray", "hilde", "rosi", "gerda", "erle", "siltstorm", "kleinholz"];
const claim = (seed = 4242) => {
  const { game, inputs } = playBot(seed, "needles", 14, { hero: "oma", unlocked: [] });
  return { game, c: { seed, hero: "oma" as const, weapon: "needles" as const, unlocked: [], danger: 1, inputs, frames: game.frame, elapsedMs: (game.frame / 60) * 1000 } };
};

test("Ehrlicher Lauf ergibt auf dem Server dieselben Punkte", () => {
  for (const seed of [4242, 99, 7]) {
    const { game, c } = claim(seed);
    assert.equal(verifyRun(c)?.score, game.score);
    assert.ok(c.frames <= MAX_FRAMES && c.inputs.length <= MAX_INPUTS);
  }
});

test("Ungültige Läufe werden abgewiesen", () => {
  const { c } = claim();
  assert.equal(verifyRun({ ...c, elapsedMs: c.elapsedMs / 2 }), null, "schneller als in Echtzeit");
  assert.equal(verifyRun({ ...c, frames: c.frames - 60 }), null, "nicht zu Ende gespielt");
  assert.equal(verifyRun({ ...c, frames: MAX_FRAMES + 1 }), null, "zu lang");
  assert.equal(verifyRun({ ...c, inputs: [], frames: 0 }), null, "gar nicht gespielt");
});

test("Nur Freigeschaltetes darf starten", () => {
  assert.ok(isAllowedStart("oma", "needles", []));
  assert.ok(!isAllowedStart("hilde", "needles", []) && !isAllowedStart("oma", "pan", []));
  assert.ok(isAllowedStart("hilde", "pan", ALL));
  assert.ok(!isAllowedStart("quatsch", "needles", ALL) && !isAllowedStart("oma", "toString", ALL));
});

test("Spiel geändert? Dann GAME_VERSION erhöhen und den Fingerabdruck hier anpassen", () => {
  const print = (["needles", "cane", "yarn", "pan", "teeth", "spray"] as const).map((w, i) => {
    const { game } = playBot(100 + i, w, 14, { hero: HERO_IDS[i + 1], unlocked: ALL, danger: 1 + (i % 5), guest: GUEST_IDS[i] });
    return `${game.score}/${game.frame}`;
  }).join(" ");
  assert.deepEqual({ version: GAME_VERSION, print }, { version: 18, print: "32460/26225 48126/30375 63760/27974 86650/31436 103763/27254 37185/29688" });
});
