import assert from "node:assert/strict";
import { test } from "node:test";
import { DRUM_IDS, midiHz, synth, type MelodicId } from "./synth";

const RATE = 32000;

/** Stärke einer Frequenz im Klang */
function power(x: Float32Array, hz: number): number {
  const from = Math.round(RATE * 0.05), n = Math.min(x.length - from, Math.round(RATE * 0.5));
  let re = 0, im = 0;
  for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), a = (2 * Math.PI * hz * i) / RATE; re += x[from + i] * w * Math.cos(a); im += x[from + i] * w * Math.sin(a); }
  return re * re + im * im;
}

test("jedes Instrument trifft seinen Ton", () => {
  const range: Record<MelodicId, number[]> = { bass: [33, 45], sub: [33, 45], guitar: [52, 66, 81], egit: [45, 62, 77], epiano: [57, 72, 84], piano: [48, 66, 81], marimba: [60, 72, 84], bell: [72, 86], pluck: [62, 76, 88], pad: [57, 67], strings: [60, 72] };
  for (const [id, notes] of Object.entries(range) as [MelodicId, number[]][]) for (const note of notes) {
    const x = synth(id, note, RATE, 0, 1);
    let best = 0, top = -1;
    for (let cents = -60; cents <= 60; cents += 2) { const p = power(x, midiHz(note) * 2 ** (cents / 1200)); if (p > top) { top = p; best = cents; } }
    // Flächen bestehen aus absichtlich verstimmten Stimmen, die sich überlagern
    assert.ok(Math.abs(best) <= (id === "pad" || id === "strings" ? 16 : 10), `${id} ${note} liegt ${best} Cent daneben`);
  }
});

test("alle Klänge bleiben im Rahmen und enden still", () => {
  const all = [...DRUM_IDS.map((id) => synth(id, 60, RATE)), ...(["bass", "guitar", "egit", "pluck", "epiano"] as const).map((id) => synth(id, 60, RATE, 1, 1.6))];
  for (const x of all) {
    for (const v of x) assert.ok(Number.isFinite(v) && Math.abs(v) <= 1);
    assert.ok(Math.abs(x[x.length - 1]) < 0.01);
  }
});
