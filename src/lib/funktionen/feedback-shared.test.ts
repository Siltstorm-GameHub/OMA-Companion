import { test } from "node:test";
import assert from "node:assert/strict";
import {
  deviceFromUserAgent, feedbackWords, FEEDBACK_KINDS, FEEDBACK_STATUSES, isFeedbackClosed, isFeedbackStatus, resolvedStatusFor, similarityScore,
} from "./feedback-shared";

test("Gerät aus dem User-Agent", () => {
  assert.equal(deviceFromUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit Version/17.0 Mobile Safari/604.1"), "Safari auf iOS (Handy)");
  assert.equal(deviceFromUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0"), "Edge auf Windows");
  assert.equal(deviceFromUserAgent(""), "Browser auf Unbekannt");
});

test("Jede Art hat Status, der erste ist offen", () => {
  for (const k of FEEDBACK_KINDS) assert.equal(FEEDBACK_STATUSES[k.key][0].key, "open");
  assert.equal(isFeedbackStatus("problem", "fixed"), true);
  assert.equal(isFeedbackStatus("problem", "done"), false);
  assert.equal(isFeedbackClosed("wish", "declined"), true);
  assert.equal(isFeedbackClosed("wish", "planned"), false);
});

test("Erledigt-Status aus dem Änderungsprotokoll", () => {
  assert.equal(resolvedStatusFor("problem"), "fixed");
  assert.equal(resolvedStatusFor("wish"), "done");
  assert.equal(resolvedStatusFor("question"), "answered");
  assert.equal(resolvedStatusFor("praise"), null);
  for (const k of ["problem", "wish", "question"] as const) assert.ok(isFeedbackClosed(k, resolvedStatusFor(k)!));
});

test("Ähnliche Meldungen über gemeinsame Wörter", () => {
  const a = feedbackWords("Overlay zeigt die Münzen nicht mehr an");
  const b = feedbackWords("Im Overlay fehlen seit gestern die Münzen");
  const c = feedbackWords("Turnierbaum lädt nicht");
  assert.ok(similarityScore(a, b) >= 0.34);
  assert.ok(similarityScore(a, c) < 0.34);
  assert.equal(similarityScore(new Set(), b), 0);
});
