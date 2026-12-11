import { test } from "node:test";
import assert from "node:assert/strict";
import { isRoadmapNewsKind, newsMonthKey, roadmapNewsKindLabel } from "./roadmap-news-shared";

test("Arten der Roadmap-Neuigkeiten", () => {
  assert.equal(isRoadmapNewsKind("fix"), true);
  assert.equal(isRoadmapNewsKind("feature"), false);
  assert.equal(roadmapNewsKindLabel("fix"), "Bugfix");
  assert.equal(roadmapNewsKindLabel("unbekannt"), "Info");
});

test("Monatsüberschrift nach Berliner Zeit", () => {
  assert.equal(newsMonthKey("2026-12-10T12:00:00Z"), "Dezember 2026");
  // 31.12. 23:30 UTC ist in Berlin schon Januar
  assert.equal(newsMonthKey("2026-12-31T23:30:00Z"), "Januar 2027");
});
