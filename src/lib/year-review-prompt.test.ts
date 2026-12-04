import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { isFirstYearReviewVisit, isYearReviewAnnouncementWindow, pendingYearReview } from "./year-review-prompt";

const jan = new Date("2027-01-10T12:00:00Z");

describe("pendingYearReview", () => {
  test("im Januar für das Vorjahr, solange nicht geöffnet", () => {
    assert.equal(pendingYearReview(new Date("2025-05-01Z"), null, jan), 2026);
    assert.equal(pendingYearReview(new Date("2025-05-01Z"), 2025, jan), 2026);
  });
  test("nach dem Öffnen nicht mehr", () => {
    assert.equal(pendingYearReview(new Date("2025-05-01Z"), 2026, jan), null);
  });
  test("nicht außerhalb des Januars", () => {
    assert.equal(pendingYearReview(new Date("2025-05-01Z"), null, new Date("2027-02-01T12:00:00Z")), null);
  });
  test("nicht für Leute, die erst im laufenden Jahr dazugekommen sind", () => {
    assert.equal(pendingYearReview(new Date("2027-01-02Z"), null, jan), null);
  });
  test("Silvesternacht zählt nach Berliner Zeit schon als Januar", () => {
    assert.equal(pendingYearReview(new Date("2025-05-01Z"), null, new Date("2026-12-31T23:30:00Z")), 2026);
  });
});

describe("isFirstYearReviewVisit / isYearReviewAnnouncementWindow", () => {
  test("erster Besuch je Jahr", () => {
    assert.equal(isFirstYearReviewVisit(2026, null), true);
    assert.equal(isFirstYearReviewVisit(2026, 2026), false);
    assert.equal(isFirstYearReviewVisit(2025, 2026), false);
  });
  test("Meldung nur in der ersten Januarwoche", () => {
    assert.deepEqual(isYearReviewAnnouncementWindow(new Date("2027-01-03T09:00:00Z")), { year: 2026 });
    assert.equal(isYearReviewAnnouncementWindow(new Date("2027-01-09T09:00:00Z")), null);
  });
});
