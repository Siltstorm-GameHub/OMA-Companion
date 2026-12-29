import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { countText, findBoxes, revealAt } from "./slide-reveal";
import { inPreset, type SharePreset } from "./share-picks";
import type { SharePage, ShareVariant } from "./kinds";

describe("Kästen finden", () => {
  const W = 1080, H = 700;
  const paint = (list: [number, number, number, number][]) => {
    const px = new Uint8ClampedArray(W * H * 4).fill(20);
    for (const [x, y, w, h] of list) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px[(j * W + i) * 4] = 60;
    return px;
  };
  test("Listenzeile, Kachelpaar und einzelne Kachel; Text und Profilbild zählen nicht", () => {
    const boxes = findBoxes(paint([
      [80, 10, 400, 50], // Überschrift
      [90, 70, 130, 90], // Profilbild
      [80, 200, 920, 80], [80, 300, 450, 100], [550, 300, 450, 100], [80, 420, 450, 100],
    ]), paint([]), W, H);
    assert.deepEqual(boxes.map(b => [b.x, b.y, b.w, b.h]), [[80, 200, 920, 80], [80, 300, 458, 100], [540, 300, 460, 100], [80, 420, 458, 100]]);
  });
});

test("Einblenden: nacheinander, nach gut der halben Folie ist alles da", () => {
  assert.equal(revealAt(0, 0, 6, 3.5).show, 0);
  const mid = [0, 1, 2].map(i => revealAt(0.6, i, 6, 3.5).show);
  assert.ok(mid[0] > mid[1] && mid[1] > mid[2]);
  for (const s of [2.5, 3.5, 5]) assert.equal(revealAt(s * 0.75, 7, 8, s).show, 1);
});

test("Zahlen hochzählen", () => {
  assert.deepEqual([countText("132", 0.5), countText("149,5", 1), countText("1.200", 0.5), countText("50 %", 0.5)], ["66", "149,5", "600", "25 %"]);
  assert.deepEqual(["3:0", "1.", "Anna", "12.5"].map(v => countText(v, 0.5)), [null, null, null, null]);
});

test("Vorlagen", () => {
  const page = (p: string | null, on = true): SharePage => ({ label: p ?? "", params: p ? { p } : {}, on });
  const all = [page(null), page("verlauf"), page("zahlen"), page("bestwerte"), page("ich", false)];
  const pick = (preset: Exclude<SharePreset, "eigen">, list: SharePage[], v: ShareVariant, race: boolean) => list.filter(p => inPreset(preset, p, list, v, race)).map(p => p.params.p ?? "haupt");
  assert.deepEqual(pick("kurz", all, "bilder", true), ["haupt", "bestwerte"]);
  assert.deepEqual(pick("kurz", all, "reel", true), ["verlauf", "bestwerte"]);
  assert.deepEqual(pick("alles", all, "reel", true), ["verlauf", "zahlen", "bestwerte", "ich"]);
  assert.equal(pick("alles", all, "bilder", true).length, 5);
  const mine = [page("verlauf"), page("momente"), page("ich")];
  assert.deepEqual(pick("kurz", mine, "mein", true), ["verlauf", "momente"]);
  assert.deepEqual(pick("kurz", mine.slice(1), "mein", false), ["momente", "ich"]);
  // Laufende Reihe: Es bleibt immer mindestens eine Folie
  assert.deepEqual(pick("kurz", [page(null), page("zahlen", false), page("bestwerte", false)], "bilder", false), ["haupt"]);
});
