import { test } from "node:test";
import assert from "node:assert/strict";
import { fitsGenres, fixedPokal, parseGenrePlan, planDayKey, planEntryFor, pokalFromWinner, sanitizeGenrePlan } from "./genre-plan";

test("sanitizeGenrePlan: nur gültige Tage, Genres und Pokale", () => {
  const plan = sanitizeGenrePlan({
    "2027-01-05": { genres: ["shooter", "quatsch", "rpg"], pokal: "nope" },
    "2027-01-12": { genres: [], pokal: "community" },
    "2027-01-19": { genres: [] },
    "kein-tag": { genres: ["shooter"] },
  });
  assert.deepEqual(plan, {
    "2027-01-05": { genres: ["rpg", "shooter"], pokal: null },
    "2027-01-12": { genres: [], pokal: "community" },
  });
  assert.deepEqual(parseGenrePlan("{kaputt"), {});
});

test("planDayKey: Berliner Tag, auch kurz vor Mitternacht UTC", () => {
  assert.equal(planDayKey("2027-01-05T23:30:00Z"), "2027-01-06");
  const plan = { "2027-01-06": { genres: ["racing" as const], pokal: null } };
  assert.deepEqual(planEntryFor(plan, new Date("2027-01-05T23:30:00Z")).genres, ["racing"]);
  assert.deepEqual(planEntryFor(plan, new Date("2027-01-07T18:00:00Z")), { genres: [], pokal: null });
});

test("fixedPokal: ein Genre oder ein Pokal — sonst offen", () => {
  assert.equal(fixedPokal({ genres: ["shooter"], pokal: null }), "shooter");
  assert.equal(fixedPokal({ genres: ["card_game", "board_game"], pokal: null }) !== null, true);
  assert.equal(fixedPokal({ genres: ["shooter", "racing"], pokal: null }), null);
  assert.equal(fixedPokal({ genres: ["shooter", "action_adventure"], pokal: null }), null);
  assert.equal(fixedPokal({ genres: ["rpg"], pokal: null }), null);
  assert.equal(fixedPokal({ genres: ["rpg"], pokal: "community" }), "community");
  assert.equal(fixedPokal({ genres: [], pokal: null }), null);
});

test("fitsGenres und pokalFromWinner", () => {
  const cod = { genres: ["shooter", "action"], playGenresManual: [] };
  assert.equal(fitsGenres(cod, []), true);
  assert.equal(fitsGenres(cod, ["racing"]), false);
  assert.equal(fitsGenres(cod, ["action_adventure"]), true);
  assert.equal(fitsGenres({ genres: ["shooter"], playGenresManual: ["racing"] }, ["shooter"]), false);
  assert.equal(pokalFromWinner(cod, ["shooter", "racing"]), "shooter");
  assert.equal(pokalFromWinner(cod, ["action_adventure", "racing"]), null);
  assert.equal(pokalFromWinner({ genres: ["racing", "sport"] }, []), null);
});
