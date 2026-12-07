import { test } from "node:test";
import assert from "node:assert/strict";
import { gameKeysMatch, gameNameKey } from "./slug";

const same = (a: string, b: string) => gameKeysMatch(gameNameKey(a), gameNameKey(b));

test("gängige andere Namen desselben Spiels", () => {
  assert.equal(same("Rainbow Six Siege", "Tom Clancy's Rainbow Six Siege"), true);
  assert.equal(same("Rainbow Six Siege", "Tom Clancy's Rainbow Six® Siege X"), true);
  assert.equal(same("Tom Clancy’s The Division 2", "The Division 2"), true);
  assert.equal(same("Civilization VI", "Sid Meier's Civilization VI"), true);
});

test("verschiedene Spiele bleiben verschieden", () => {
  assert.equal(same("Battlefield", "Battlefield 2042"), false);
  assert.equal(same("FIFA 23", "FIFA 24"), false);
  assert.equal(same("Call of Duty", "Call of Duty: Black Ops 6"), false);
  assert.equal(same("Rocket League", "Rocket League Sideswipe"), false);
  assert.equal(same("Dota", "Dota 2"), false);
});
