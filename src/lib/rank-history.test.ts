import { test } from "node:test";
import assert from "node:assert/strict";
import { rankSourceOf, summarizeRankHistory } from "./rank-history";

test("Rang-Punkte-Herkunft", () => {
  assert.equal(rankSourceOf("[Rang-Punkte] Platzierung: Cup #3"), "events");
  assert.equal(rankSourceOf("[Rang-Punkte] OMA Blocks: Platz 2 im November 2026"), "blocks");
  assert.equal(rankSourceOf("[Korrektur] Neuberechnung neues Belohnungssystem (Rang-Punkte)"), "recalc");
  assert.equal(rankSourceOf("[Rang-Punkte] Reihentabelle Teilnahme: Liga #2"), "series");
  assert.equal(rankSourceOf("[Rang-Punkte] Übernahme aus fortgeführten Reihen (Neustart v1.0)"), "legacy");
  assert.equal(rankSourceOf("[Korrektur] Neuberechnung Übernahme vor Reset 1.0 (Rang-Punkte)"), "legacy");
  const h = summarizeRankHistory([
    { id: "1", amount: 10, reason: "[Rang-Punkte] Platzierung: A", createdAt: "2026-12-10" },
    { id: "2", amount: 3, reason: "[Rang-Punkte] Umfrage-Sieger: A", createdAt: "2026-12-09" },
    { id: "3", amount: -40, reason: "[Korrektur] Neuberechnung neues Belohnungssystem (Rang-Punkte)", createdAt: "2026-12-08" },
  ], 2);
  assert.deepEqual(h.totals.map(t => [t.source, t.amount]), [["events", 13], ["recalc", -40]]);
  assert.equal(h.recent.length, 2);
  assert.equal(h.recent[0].label, "Platzierung: A");
});
