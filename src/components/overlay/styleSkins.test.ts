import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_THEME, SKIN_CSS, USER_PRESET_KEYS, themeSkin } from "./theme";
import { hasAmbient } from "./SkinAmbient";

describe("Charakter der normalen Stile", () => {
  test("jeder Stil hat Verzierung und eigenen Pausentitel", () => {
    for (const key of USER_PRESET_KEYS) {
      assert.equal(themeSkin({ ...DEFAULT_THEME, preset: key }), key);
      assert.ok(SKIN_CSS.includes(`[data-oma-skin="${key}"] [data-oma-orn="a"]`), `${key}: Verzierung`);
      assert.ok(SKIN_CSS.includes(`[data-oma-skin="${key}"] [data-oma-pause-title]`), `${key}: Pausentitel`);
    }
  });

  test("Pausen-Partikel: ruhige Stile bleiben ohne", () => {
    for (const key of ["glass", "neon", "arena", "retro", "glitch", "synthwave"] as const) assert.ok(hasAmbient(key), key);
    assert.ok(!hasAmbient("flat"));
    assert.ok(!hasAmbient("brutal"));
  });
});
