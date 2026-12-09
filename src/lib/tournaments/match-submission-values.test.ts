import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanDecimal, cleanStats, statDecimalsFor } from "./matchSubmissions";

test("cleanDecimal: bis zu 2 Nachkommastellen, Komma oder Punkt", () => {
  assert.equal(cleanDecimal("12,75", 2), 12.75);
  assert.equal(cleanDecimal("12.5", 2), 12.5);
  assert.equal(cleanDecimal(3, 2), 3);
  assert.equal(cleanDecimal(0.1 + 0.2, 2), 0.3); // Gleitkomma-Rauschen wird geglättet
  assert.equal(cleanDecimal("", 2), null);
  assert.throws(() => cleanDecimal("1,234", 2), /Höchstens 2 Nachkommastellen/);
  assert.throws(() => cleanDecimal(-1, 2));
  assert.throws(() => cleanDecimal("abc", 2));
});

test("cleanStats: ganze Zahlen außer bei Durchschnittswerten", () => {
  assert.deepEqual(cleanStats({ Zeit: "12,75", Leer: "" }, statDecimalsFor("avg_stats")), { Zeit: 12.75 });
  assert.throws(() => cleanStats({ Tore: 1.5 }, statDecimalsFor("ffa")));
  assert.deepEqual(cleanStats({ Tore: 3 }), { Tore: 3 });
  assert.equal(statDecimalsFor("coop_stats"), 0);
});
