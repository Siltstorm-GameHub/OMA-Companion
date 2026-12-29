import assert from "node:assert/strict";
import { test } from "node:test";
import { isDrumId } from "@/lib/music/synth";
import { BLOCKS_DRUMS, BLOCKS_MELODIC, nearestRoot, SONG_BARS, stepNotes, type BlocksNote } from "./song";

const all = (intensity: number, danger = false): BlocksNote[] => Array.from({ length: SONG_BARS * 16 }, (_, k) => stepNotes(k, { intensity, danger })).flat();

test("jeder Ton hat ein vorberechnetes Instrument in seiner Nähe", () => {
  for (const level of [0, 1, 2, 3]) for (const danger of [false, true]) for (const n of all(level, danger)) {
    assert.ok(([...BLOCKS_DRUMS, ...BLOCKS_MELODIC] as string[]).includes(n.inst), n.inst);
    assert.ok(n.vol > 0 && n.vol <= 0.6 && n.len > 0 && Math.abs(n.pan) <= 1);
    if (!isDrumId(n.inst)) assert.ok(Math.abs(nearestRoot(n.inst, n.note) - n.note) <= 5, `${n.inst} ${n.note}`);
  }
});

test("mit jeder Stufe spielt mehr mit", () => {
  const count = [0, 1, 2, 3].map((level) => all(level).length);
  for (let i = 1; i < 4; i++) assert.ok(count[i] > count[i - 1], count.join(" "));
});

test("das Stück läuft endlos weiter und beginnt wieder von vorn", () => {
  assert.deepEqual(stepNotes(SONG_BARS * 16 + 4, { intensity: 3, danger: false }), stepNotes(4, { intensity: 3, danger: false }));
});

test("höchstens ein Dutzend Töne gleichzeitig angeschlagen", () => {
  for (let k = 0; k < SONG_BARS * 16; k++) assert.ok(stepNotes(k, { intensity: 3, danger: true }).length <= 14);
});
