import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { WANDERPOKALE } from "./wanderpocal";
import { crystalTrophySrc, goldTrophySrc } from "./trophy-art";

const exists = (src: string | null) => !!src && existsSync(join(process.cwd(), "public", src));

test("jede Spielart hat alle Pokalbilder", () => {
  for (const { key } of WANDERPOKALE) {
    for (const src of [crystalTrophySrc(key), crystalTrophySrc(key, true), goldTrophySrc(key, "tournament"), goldTrophySrc(key, "season")]) {
      assert.ok(exists(src), `${src} fehlt – Figur in scripts/generate-trophies.mjs ergänzen`);
    }
  }
});

test("ohne Spielart gibt es den klassischen Kelch, aber keinen Wanderpokal", () => {
  assert.equal(goldTrophySrc(null, "tournament"), "/pokale/gold-klassik.svg");
  assert.equal(goldTrophySrc("gibt-es-nicht", "season"), "/pokale/gold-klassik-saison.svg");
  assert.ok(exists(goldTrophySrc(null, "tournament")) && exists(goldTrophySrc(null, "season")));
  assert.equal(crystalTrophySrc("gibt-es-nicht"), null);
});
