import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { isNotHeld } from "./event-completion";

describe("Abschluss: Fand nicht statt", () => {
  test("nur mit notHeld: true im Abschluss", () => {
    assert.equal(isNotHeld(JSON.stringify({ notHeld: true, gamePhaseComplete: true })), true);
    assert.equal(isNotHeld(JSON.stringify({ gamePhaseComplete: true })), false);
    assert.equal(isNotHeld(null), false);
    assert.equal(isNotHeld("kaputt"), false);
  });
});
