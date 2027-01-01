import { test } from "node:test";
import assert from "node:assert/strict";
import { snapAxis } from "./PositionCanvas";
import { rescaled } from "./layout";
import { sanitizeWebOverlay } from "./webOverlay";

const at = (raw: number, max = 1460) => snapAxis(raw, [], max, 460).pos;

test("Kacheln rasten am Randabstand ein und lassen sich bis ganz an den Rand ziehen", () => {
  assert.deepEqual([at(-300), at(0), at(14)], [0, 0, 0]);
  assert.deepEqual([at(20), at(28), at(50)], [28, 28, 28]);
  assert.equal(at(70), 80); // Raster
  assert.deepEqual([at(1410), at(1440)], [1432, 1432]);
  assert.deepEqual([at(1450), at(1460), at(3000)], [1460, 1460, 1460]);
  assert.equal(snapAxis(3000, [], 1460, 460).line, 1920);
});

test("Fast bildfüllende Elemente bleiben im Bild", () => {
  for (const raw of [-50, 0, 6, 15, 40]) for (const max of [0, 10, 30]) assert.ok(at(raw, max) >= 0 && at(raw, max) <= max, `${raw}/${max}`);
});

test("Plätze genau in der Ecke bleiben beim Speichern erhalten", () => {
  const w = sanitizeWebOverlay({ profile: { brand: { x: 0, y: 0 }, lastFollower: { x: 76.04, y: 91.67 } }, event: { brand: { x: 0, y: 91.67 }, lastFollower: { x: 0, y: 0 } } })!;
  assert.deepEqual(w.profile, { brand: { x: 0, y: 0 }, lastFollower: { x: 76.04, y: 91.67 } });
});

test("Größe ändern: die Kachel bleibt an ihrer Ecke und im Bild", () => {
  const size = { width: 460, height: 90 };
  assert.deepEqual(rescaled({ x: 0, y: 0 }, 1.3, size), { x: 0, y: 0, scale: 1.3 });
  const corner = { x: 76.04, y: 91.67 };
  const big = rescaled(corner, 1.3, size);
  assert.ok(Math.abs(big.x + (460 * 1.3) / 19.2 - 100) < 0.02 && Math.abs(big.y + (90 * 1.3) / 10.8 - 100) < 0.02);
  const back = rescaled(big, 1, size);
  assert.ok(Math.abs(back.x - corner.x) < 0.02 && Math.abs(back.y - corner.y) < 0.02);
  // mit Randabstand bleibt der Abstand
  assert.ok(Math.abs(rescaled({ x: 74.6, y: 2.6 }, 1.3, size).x + (460 * 1.3) / 19.2 - (74.6 + 460 / 19.2)) < 0.02);
});
