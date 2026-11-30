import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { cleanDeviceName, formatCode, newPairingCode, newSecret, normalizeCode, sameHash, sha256, TOKEN_PREFIX } from "./auth";

describe("OMA Hub Studio Kopplung", () => {
  test("Codes: 8 Zeichen ohne Verwechsler, Eingabe tolerant", () => {
    for (let i = 0; i < 200; i++) {
      const c = newPairingCode();
      assert.match(c, /^[A-HJ-NP-Z2-9]{8}$/);
      assert.equal(normalizeCode(formatCode(c).toLowerCase()), c);
    }
    assert.equal(normalizeCode(" abcd-efgh "), "ABCDEFGH");
    assert.equal(normalizeCode("ABCD-EFG0"), null); // 0 gibt es nicht
    assert.equal(normalizeCode("ABC"), null);
    assert.equal(normalizeCode(42), null);
  });

  test("Schlüssel und Hash", () => {
    const t = newSecret(TOKEN_PREFIX);
    assert.ok(t.startsWith("omast_") && t.length > 40);
    assert.ok(sameHash(sha256(t), sha256(t)));
    assert.ok(!sameHash(sha256(t), sha256(`${t}x`)));
  });

  test("Gerätename wird gesäubert", () => {
    assert.equal(cleanDeviceName("  PC <script>\n "), "PC script");
    assert.equal(cleanDeviceName(""), "OMA Hub Studio");
    assert.equal(cleanDeviceName("x".repeat(100)).length, 60);
  });
});
