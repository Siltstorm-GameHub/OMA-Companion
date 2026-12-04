import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { buildStorySlides } from "./year-story";
import type { YearReview } from "./year-review";

const empty: YearReview = {
  year: 2026, coinsEarned: 0, coinsSpent: 0, rankPointsEarned: 0, rankPointsStart: 0, rankPointsEnd: 0,
  eventsAttended: 0, eventWins: 0, topGames: [], tournamentsPlayed: 0, tournamentWins: 0, voiceHoursEstimate: 0,
  messagesEstimate: 0, wanderpokale: [], lul: null, predictions: null, donationsTotal: 0, biggestWin: null, busiestMonth: null,
};

describe("buildStorySlides", () => {
  test("ohne Aktivität nur Intro und Danke", () => {
    assert.deepEqual(buildStorySlides(empty, "Sebi").map(s => s.key), ["intro", "outro"]);
  });
  test("volles Jahr in fester Reihenfolge", () => {
    const keys = buildStorySlides({
      ...empty, eventsAttended: 42, eventWins: 7, tournamentsPlayed: 18, tournamentWins: 3, rankPointsEarned: 1240,
      rankPointsStart: 1600, rankPointsEnd: 2840, topGames: ["Mario Kart", "Smash"], wanderpokale: [{ trophy: "racing", startedAt: "", defenses: 2 }],
      voiceHoursEstimate: 200, coinsEarned: 5000, predictions: { total: 10, correct: 6 }, busiestMonth: { month: 11, count: 9 },
    }, "Sebi").map(s => s.key);
    assert.deepEqual(keys, ["intro", "events", "wins", "rank", "games", "wanderpokale", "voice", "coins", "extras", "outro"]);
  });
  test("Texte: aktivster Monat und Verteidigungen", () => {
    const slides = buildStorySlides({ ...empty, eventsAttended: 3, busiestMonth: { month: 3, count: 2 },
      wanderpokale: [{ trophy: "racing", startedAt: "", defenses: 1 }, { trophy: "sport", startedAt: "", defenses: 2 }] }, "Sebi");
    assert.ok(slides.find(s => s.key === "events")!.lines.includes("Am meisten los war im März: 2 Events."));
    assert.equal(slides.find(s => s.key === "wanderpokale")!.lines[0], "Und 3× erfolgreich verteidigt.");
  });
});
