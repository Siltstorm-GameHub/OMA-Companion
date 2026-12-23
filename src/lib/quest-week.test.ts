import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { daysLeftInWeek, isQuestHidden, pickForSlot, pickWeek, questWeek, WEEK_TEMPLATES, weekLabel } from "./quest-week";
import { QUEST_ACTIONS, QUEST_TYPE_META } from "./quests-meta";

const ALL = new Set<string>(WEEK_TEMPLATES.map(t => t.type));

describe("Wochenquests", () => {
  test("Woche beginnt montags um 0 Uhr Berliner Zeit", () => {
    assert.equal(questWeek(new Date("2027-01-03T22:59:00Z")).key, "2026-12-28"); // So 23:59
    assert.equal(questWeek(new Date("2027-01-03T23:00:00Z")).key, "2027-01-04"); // Mo 00:00
    assert.equal(questWeek(new Date("2027-07-04T22:00:00Z")).key, "2027-07-05"); // Sommerzeit
    assert.equal(daysLeftInWeek(new Date("2027-01-04T10:00:00Z")), 7);
    assert.equal(daysLeftInWeek(new Date("2027-01-10T10:00:00Z")), 1);
    assert.equal(weekLabel("2027-01-04"), "4.–10. Jan");
  });

  test("feste Mischung: fünf verschiedene, aus jedem Bereich eine, nichts Verwandtes doppelt", () => {
    for (let i = 0; i < 300; i++) {
      const w = pickWeek(ALL, []);
      assert.deepEqual(w.slice(0, 4).map(t => t.area), ["events", "community", "games", "discord"]);
      assert.equal(new Set(w.map(t => t.type)).size, 5);
      const groups = w.flatMap(t => t.group ?? []);
      assert.equal(new Set(groups).size, groups.length);
    }
  });

  test("ohne Events springt ein anderer Bereich ein", () => {
    const noEvents = new Set(WEEK_TEMPLATES.filter(t => t.area !== "events").map(t => t.type as string));
    for (let i = 0; i < 100; i++) {
      const w = pickWeek(noEvents, []);
      assert.equal(w.length, 5);
      assert.ok(w.every(t => t.area !== "events"));
    }
  });

  test("Aufgaben der Vorwoche nur, wenn nichts anderes bleibt", () => {
    for (let i = 0; i < 50; i++) assert.notEqual(pickForSlot(3, ALL, [], ["VOICE_MINUTES", "VOICE_DAYS"])!.type, "VOICE_DAYS");
    assert.equal(pickForSlot(3, new Set(["MESSAGE_DAYS"]), [], ["MESSAGE_DAYS"])!.type, "MESSAGE_DAYS");
  });

  test("Überraschung bis Mittwoch verdeckt, außer sie ist schon geschafft", () => {
    const q = { surprise: true, weekStart: "2027-01-04" };
    assert.equal(isQuestHidden(q, new Date("2027-01-05T22:59:00Z")), true);  // Di 23:59
    assert.equal(isQuestHidden(q, new Date("2027-01-05T23:00:00Z")), false); // Mi 00:00
    assert.equal(isQuestHidden({ ...q, completed: true }, new Date("2027-01-04T10:00:00Z")), false);
    assert.equal(isQuestHidden({ ...q, surprise: false }, new Date("2027-01-04T10:00:00Z")), false);
  });

  test("jede Aufgabe hat Beschriftung und Los-Knopf", () => {
    for (const t of WEEK_TEMPLATES) { assert.ok(QUEST_TYPE_META[t.type], t.type); assert.ok(QUEST_ACTIONS[t.type], t.type); }
  });
});
