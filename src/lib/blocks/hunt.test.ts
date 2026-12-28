import { test } from "node:test";
import assert from "node:assert/strict";
import { milestones, nextMilestone, passedMilestone, placeFor, rankAround, type Rival } from "./hunt";

const r = (name: string, score: number): Rival => ({ userId: name, name, image: null, score });
const RIVALS = [r("Lumi", 182_000), r("Pixel", 168_500), r("Fritz", 155_000), r("Mika", 101_000)];
const GOALS = [{ score: 75_000, label: "a" }, { score: 150_000, label: "b" }];

test("erst der eigene Bestwert, dann Ziel oder Platz, je nachdem was näher ist", () => {
  const list = milestones(141_500, RIVALS, GOALS);
  assert.deepEqual(list.map((m) => m.kind), ["best", "goal", "rival", "rival", "rival"]);
  assert.equal(nextMilestone(0, list)?.next.kind, "best");
  assert.equal(nextMilestone(141_501, list)?.next.kind, "goal");
  const chase = nextMilestone(150_000, list);
  assert.equal(chase?.left, 5_001);
  assert.ok(chase?.next.kind === "rival" && chase.next.place === 3);
  assert.equal(nextMilestone(200_000, list), null);
});

test("ohne Bestwert geht es von ganz unten los", () => {
  const first = nextMilestone(0, milestones(0, RIVALS, []));
  assert.ok(first?.next.kind === "rival" && first.next.place === 4 && first.pct === 0);
  assert.equal(nextMilestone(0, milestones(0, [], [])), null);
});

test("ein großer Zug meldet den besten geholten Platz", () => {
  const list = milestones(141_500, RIVALS, GOALS);
  const p = passedMilestone(141_000, 170_000, list);
  assert.ok(p?.kind === "rival" && p.place === 2);
  assert.equal(passedMilestone(100, 200, list), null);
  assert.equal(passedMilestone(149_000, 150_500, list)?.kind, "goal");
});

test("Gleichstand: wer zuerst da war, liegt vorn", () => {
  assert.equal(placeFor(155_000, RIVALS), 4);
  assert.equal(placeFor(155_001, RIVALS), 3);
});

test("Ausschnitt der Rangliste mit richtigen Plätzen", () => {
  const show = (s: number) => rankAround(s, RIVALS).map((x) => `${x.place}${x.rival?.name ?? "ich"}`);
  assert.deepEqual(show(156_300), ["2Pixel", "3ich", "4Fritz"]);
  assert.deepEqual(show(999_999), ["1ich", "2Lumi", "3Pixel"]);
  assert.deepEqual(show(5), ["3Fritz", "4Mika", "5ich"]);
  assert.deepEqual(rankAround(5, []).map((x) => x.place), [1]);
});
