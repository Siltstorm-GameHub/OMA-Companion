// Mehrere Szenarien: Sperren, eigene Stufen, Wochenlauf

import { after, test } from "node:test";
import assert from "node:assert/strict";
import { bossesOf, dangerText, MAX_DANGER, SCENARIO_IDS, SCENARIOS, type ScenarioId } from "./data";
import { OmageddonEngine } from "./engine";
import { addRun, EMPTY_PROGRESS, isScenarioOpen, openDanger, parseProgress, visibleScenarios } from "./unlocks";
import { weeklyRun } from "./weekly";

const FIRST: ScenarioId = "kaffeefahrt", OTHER: ScenarioId = "haus";
const real = { ...SCENARIOS[OTHER] };
const set = (s: Partial<typeof real>) => Object.assign(SCENARIOS[OTHER], s);
after(() => { set(real); });

test("Jedes Szenario ist vollständig: Sprüche, Wellen, Endgegner im Finale", () => {
  for (const id of SCENARIO_IDS) {
    const s = SCENARIOS[id];
    assert.ok(s.taunts.length && s.endlessLines.length && s.waves.length === 10, id);
    assert.ok(s.waves.at(-1)!.boss && bossesOf(id).length === 2, id);
    assert.equal(dangerText(MAX_DANGER, id), s.hardest);
  }
  assert.deepEqual([SCENARIO_IDS[0], SCENARIOS[FIRST].after, SCENARIOS[OTHER].after], [FIRST, undefined, FIRST]);
});

test("Sichtbar und spielbar: Entwurf nie, Vorschau nur für Admins, offen erst nach dem Kapitel davor", () => {
  const far = { ...EMPTY_PROGRESS, wonIn: { [FIRST]: 1 } };
  set({ status: "entwurf" });
  assert.deepEqual([visibleScenarios(false), visibleScenarios(true), isScenarioOpen(OTHER, far, true)], [[FIRST], [FIRST], false]);
  set({ status: "vorschau" });
  assert.deepEqual([visibleScenarios(false), isScenarioOpen(OTHER, far, false), isScenarioOpen(OTHER, EMPTY_PROGRESS, true)], [[FIRST], false, true]);
  set({ status: "offen" });
  assert.deepEqual([visibleScenarios(false).length, isScenarioOpen(OTHER, EMPTY_PROGRESS, true), isScenarioOpen(OTHER, far, false)], [2, false, true]);
  assert.ok(isScenarioOpen(OTHER, { ...EMPTY_PROGRESS, wonDanger: 1 }, false), "wer das Haus früher gewonnen hat, behält es");
});

test("Stufen je Szenario getrennt, Zähler gemeinsam, Unsinn im Speicher fällt weg", () => {
  const won = new OmageddonEngine(1, "needles", { hero: "oma", unlocked: [], danger: 1, scenario: FIRST });
  won.phase = "won";
  won.wave = 10;
  const p = addRun({ ...EMPTY_PROGRESS, wonDanger: 3 }, won);
  assert.deepEqual([p.wonDanger, p.wonIn, p.wins, openDanger(p, OTHER), openDanger(p, FIRST)], [3, { [FIRST]: 1 }, 1, 4, 2]);
  assert.deepEqual(parseProgress(JSON.stringify(p)), p);
  assert.deepEqual(parseProgress('{"wonIn":{"kaffeefahrt":99,"quatsch":3,"haus":4}}').wonIn, { [FIRST]: 5 });
  assert.deepEqual(parseProgress('{"wonIn":"x"}').wonIn, {});
});

test("Wochenlauf: ein neues Szenario ändert nie die laufende Woche", () => {
  const wed = new Date("2026-12-23T12:00:00Z"), nextWeeks = [7, 14, 21, 28].map((d) => new Date(wed.getTime() + d * 86_400_000));
  const now = weeklyRun(wed);
  assert.equal(now.scenario, FIRST);
  assert.ok(nextWeeks.every((d) => weeklyRun(d).scenario === FIRST), "das Haus ist nur für Admins und fehlt");
  SCENARIOS[OTHER].weeklyFrom = "2026-12-23";
  assert.deepEqual(weeklyRun(wed), now);
  assert.equal(nextWeeks.filter((d) => weeklyRun(d).scenario === OTHER).length, 2, "danach im Wechsel");
  SCENARIOS[OTHER].weeklyFrom = undefined;
});
