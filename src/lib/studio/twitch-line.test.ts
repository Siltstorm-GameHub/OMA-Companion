import { test } from "node:test";
import assert from "node:assert/strict";
import { parseLineSession, parseTwitchId } from "./twitch-line";

test("Sitzungs-Kennung: nur was Twitch vergibt", () => {
  assert.equal(parseLineSession({ session: "AQoQILE98gtqShGmLD7AM6yJThAB" }), "AQoQILE98gtqShGmLD7AM6yJThAB");
  for (const bad of [null, {}, { session: 5 }, { session: "kurz" }, { session: "a b c d e f g h" }, { session: "x".repeat(300) }]) assert.equal(parseLineSession(bad), null);
});

test("Twitch-ID: nur Ziffern", () => {
  assert.equal(parseTwitchId("12345"), "12345");
  for (const bad of [null, "", "12a", "1&id=2"]) assert.equal(parseTwitchId(bad), null);
});
