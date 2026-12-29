import { test } from "node:test";
import assert from "node:assert/strict";
import { hasStreamKeyScope, streamKeyFromTwitch } from "./stream-key";

test("Schlüssel wird durchgereicht", () => {
  assert.deepEqual(streamKeyFromTwitch(200, { data: [{ stream_key: "live_1_abc" }] }, "kanal"), { key: "live_1_abc", login: "kanal" });
});

test("Zugriff weg → neu anmelden, Konto nicht freigeschaltet und leere Antwort → Meldung", () => {
  assert.deepEqual(streamKeyFromTwitch(401, null, "k"), { need: "login" });
  const locked = streamKeyFromTwitch(403, {}, "k");
  assert.ok("error" in locked && locked.status === 422 && /Zwei-Faktor/.test(locked.error));
  for (const [status, body] of [[200, { data: [] }], [200, null], [500, {}]] as const) {
    const r = streamKeyFromTwitch(status, body, "k");
    assert.ok("error" in r && r.status === 502);
  }
});

test("Recht wird genau erkannt", () => {
  assert.equal(hasStreamKeyScope("bits:read channel:read:stream_key"), true);
  assert.equal(hasStreamKeyScope("bits:read channel:read:subscriptions"), false);
});
