import { test } from "node:test";
import assert from "node:assert/strict";
import { parseOverlayTab } from "./settingsTabs";

test("?tab= kennt die neuen Bereiche und leitet alte Reiter um", () => {
  assert.equal(parseOverlayTab("steuern"), "steuern");
  assert.equal(parseOverlayTab("obs"), "obs");
  for (const old of ["aussehen", "szenen", "alerts", "mehr", "clips", "layout"]) assert.equal(parseOverlayTab(old), "anpassen");
  assert.equal(parseOverlayTab("quatsch"), undefined);
  assert.equal(parseOverlayTab("constructor"), undefined);
  assert.equal(parseOverlayTab(undefined), undefined);
});
