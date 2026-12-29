import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { seasonTrophies, sortTrophies, tournamentTrophies, wanderTrophies, type SeasonInput, type TournamentWinInput } from "./trophy-shelf";

const win = (o: Partial<TournamentWinInput>): TournamentWinInput => ({
  eventId: "e", title: "Cup", startAt: "2026-12-01T18:00:00.000Z", category: "competitive", genre: "racing", seriesId: null, place: 1, total: 8, ...o,
});
const season = (o: Partial<SeasonInput>): SeasonInput => ({
  id: "s", name: "Liga", category: "competitive", genre: "card_game", seasonNumber: 2, archivedAt: new Date("2026-12-10T00:00:00Z"),
  seriesCompletionData: JSON.stringify({ overallWinnerIds: ["u"], finalRankingGroups: [["u"], ["a", "b"]] }), ...o,
});

describe("tournamentTrophies", () => {
  test("nur eigenständige Turniere und Specials mit Platz 1", () => {
    const list = tournamentTrophies([
      win({ eventId: "ok" }), win({ eventId: "special", category: "special", genre: null }),
      win({ eventId: "zweiter", place: 2 }), win({ eventId: "termin", seriesId: "s" }),
      win({ eventId: "abend", category: "fun" }), win({ eventId: "training", category: "training" }),
    ]);
    assert.deepEqual(list.map(t => [t.id, t.motif]), [["event:ok", "racing"], ["event:special", null]]);
  });
});

describe("seasonTrophies", () => {
  test("Gesamtsieg mit Spielart, Saison und Teilnehmerzahl", () => {
    const [t] = seasonTrophies([season({})], "u");
    assert.deepEqual([t.motif, t.seasonNumber, t.total], ["strategy", 2, 3]);
  });
  test("kein Sieg, Spieleabend-Reihe oder kaputte Daten: keine Trophäe", () => {
    assert.equal(seasonTrophies([season({})], "a").length, 0);
    assert.equal(seasonTrophies([season({ category: "fun" }), season({ seriesCompletionData: "kaputt" })], "u").length, 0);
  });
});

test("sortTrophies: Saisonsiege zuerst, dann neueste", () => {
  const list = sortTrophies([
    ...tournamentTrophies([win({ eventId: "alt", startAt: "2026-01-01" }), win({ eventId: "neu", startAt: "2026-12-20" })]),
    ...seasonTrophies([season({})], "u"),
  ]);
  assert.deepEqual(list.map(t => t.id), ["series:s", "event:neu", "event:alt"]);
});

test("wanderTrophies: Amtszeiten zusammengefasst, gehaltene zuerst", () => {
  const d = (n: number) => new Date(Date.UTC(2026, 11, n));
  const day = 86_400_000;
  const list = wanderTrophies({
    userId: "u", now: d(20),
    reigns: [
      { trophy: "racing", startedAt: d(1), endedAt: d(3), defenses: 1 },
      { trophy: "racing", startedAt: d(5), endedAt: d(6), defenses: 0 },
      { trophy: "arcade", startedAt: d(15), endedAt: null, defenses: 2 },
    ],
    holders: { "trophy:racing": [{ userId: "x", name: "X" }], "trophy:arcade": [{ userId: "u", name: "U" }, { userId: "p", name: "P" }] },
    wins: new Map([["racing", 3], ["arcade", 3]]), ranks: new Map([["racing", 1]]), next: new Map(),
  });
  assert.deepEqual(list.map(t => [t.key, t.current, t.heldMs / day, t.reigns, t.defenses, t.others.map(o => o.name).join()]), [
    ["arcade", true, 5, 1, 2, "P"],
    ["racing", false, 3, 2, 1, "X"],
  ]);
});
