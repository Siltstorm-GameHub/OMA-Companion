import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSettingsFocus, parseSettingsTab } from "./settingsTabs";

test("?tab= kennt neue Bereiche und leitet alte Reiter um", () => {
  assert.equal(parseSettingsTab("szenen"), "szenen");
  assert.equal(parseSettingsTab("layout"), "szenen");
  assert.equal(parseSettingsTab("clips"), "szenen");
  assert.equal(parseSettingsTab("design"), "aussehen");
  assert.equal(parseSettingsTab("look"), "aussehen");
  assert.equal(parseSettingsTab("advanced"), "mehr");
  assert.equal(parseSettingsTab("quatsch"), undefined);
  assert.equal(parseSettingsTab(undefined), undefined);
});

test("Alerts stehen unter Aussehen → Feinschliff", () => {
  assert.equal(parseSettingsTab("alerts"), "aussehen");
  assert.equal(parseSettingsFocus("alerts"), "alerts");
  assert.equal(parseSettingsFocus("szenen"), undefined);
});
