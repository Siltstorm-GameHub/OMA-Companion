import { test } from "node:test";
import assert from "node:assert/strict";
import { clearNotes, musicRate, scaleNote, volumeGain } from "./audio";

test("Lautstärke: Mitte deutlich leiser als voll, 0 ist still", () => {
  assert.deepEqual([0, 0.5, 1, 2, -1].map(volumeGain), [0, 0.25, 1, 1, 0]);
});

test("Geräusche: alle Töne liegen in f-Moll wie das Lied, auch bei langen Combos", () => {
  const fMinor = new Set([5, 7, 8, 10, 0, 1, 3]);
  for (let step = 0; step <= 14; step++) assert.ok(fMinor.has(scaleNote(step) % 12), `Stufe ${step}`);
  for (const combo of [-1, 0, 3, 20]) {
    const notes = clearNotes({ lines: 4, spin: "none", combo, perfectClear: false });
    assert.equal(notes.length, 4);
    assert.ok(notes.every((n, i) => fMinor.has(n % 12) && (i === 0 || n > notes[i - 1])));
  }
});

test("Mehr Linien und Combos klingen höher, das Lied wird nur wenig schneller", () => {
  const c = { lines: 1, spin: "none" as const, combo: 0, perfectClear: false };
  assert.ok(clearNotes({ ...c, combo: 2 })[0] > clearNotes(c)[0]);
  assert.equal(clearNotes({ ...c, perfectClear: true }).length, 8);
  assert.ok(musicRate(1, false) === 1 && musicRate(99, true) <= 1.1);
});
