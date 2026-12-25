import { test } from "node:test";
import assert from "node:assert/strict";
import { fitProofSize, isHeifHeader } from "./proof-image";

const header = (s: string) => new Uint8Array([0, 0, 0, 24, ...Buffer.from(s, "latin1")]);

test("erkennt HEIF am Dateikopf", () => {
  assert.equal(isHeifHeader(header("ftypheic")), true);
  assert.equal(isHeifHeader(header("ftypmif1")), true);
});

test("andere Formate und zu kurze Dateien sind kein HEIF", () => {
  assert.equal(isHeifHeader(header("ftypisom")), false); // MP4
  assert.equal(isHeifHeader(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1])), false);
  assert.equal(isHeifHeader(new Uint8Array()), false);
});

test("verkleinert auf 1920 px und vergrößert nie", () => {
  assert.deepEqual(fitProofSize(4032, 3024), { width: 1920, height: 1440 });
  assert.deepEqual(fitProofSize(3024, 4032), { width: 1440, height: 1920 });
  assert.deepEqual(fitProofSize(800, 600), { width: 800, height: 600 });
});
