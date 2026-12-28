import { test } from "node:test";
import assert from "node:assert/strict";
import { ALLY_CSS, ALLY_GESTURES, allyAct, signNumber } from "./allyPoses";
import { ALLY_FOLLOW_PAUSE_MS, allyComes, type AllyOccasion } from "./allyRules";

const OCCASIONS: AllyOccasion[] = ["follow", "sub", "gift", "cheer", "raid", "start", "win", "ceremony"];

test("jeder Auftritt beginnt und endet ruhig, nur das Ende ist offen", () => {
  for (const o of OCCASIONS) {
    const beats = allyAct(o, 5);
    assert.ok(beats.length >= 3, o);
    assert.equal(beats[0].className, "ally-g-ruhig");
    assert.equal(beats.at(-1)!.className, "ally-g-ruhig");
    assert.deepEqual(beats.map((b) => b.ms == null), beats.map((_, i) => i === beats.length - 1));
  }
});

test("jede Geste hat eine Bewegung", () => {
  for (const g of ALLY_GESTURES) assert.ok(ALLY_CSS.includes(`.ally-g-${g} `), g);
});

test("beim Raid steht die Zuschauerzahl auf dem Bildschirm", () => {
  assert.match(allyAct("raid", 42)[1].svg, />42<\/text>/);
  assert.doesNotMatch(allyAct("raid", null)[1].svg, /ally-sign/);
  assert.deepEqual([3, 999, 1000, 12_345].map(signNumber), ["3", "999", "1k", "12k"]);
});

test("viele Follower: nur der erste, dann Pause; andere Anlässe immer", () => {
  assert.ok(allyComes("follow", 1000, null));
  assert.ok(!allyComes("follow", 1000 + ALLY_FOLLOW_PAUSE_MS - 1, 1000));
  assert.ok(allyComes("follow", 1000 + ALLY_FOLLOW_PAUSE_MS, 1000));
  assert.ok(allyComes("sub", 1001, 1000));
});
