import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { addHiddenResults, buildHomeTasks, closestQuests, endsIn, HOME_TASKS_MAX, homeTaskCoins, parseHiddenResults, pickWanderpokalTask, type HomeTaskInput } from "./home-tasks";

const base: HomeTaskInput = {
  loggedIn: true, spunToday: true, swipe: null, clipVotingOpen: false, clipVoted: false, recentResults: [], quests: [],
};

describe("Aufgabenleiste der Startseite", () => {
  test("nichts offen → keine Chips, Gäste nie", () => {
    assert.deepEqual(buildHomeTasks(base), []);
    assert.deepEqual(buildHomeTasks({ ...base, loggedIn: false, spunToday: false }), []);
  });

  test("offene Dinge werden zu Kacheln mit Unterzeile", () => {
    const now = new Date("2026-11-16T12:00:00Z").getTime();
    const tasks = buildHomeTasks({
      ...base, now, spunToday: false, spinMaxCoins: 200, clipVotingOpen: true, clipVotingEndsAt: "2026-11-18T12:00:00Z",
      swipe: { open: 40, daily: { done: 6, goal: 15, claimed: false, coins: 10 } },
      recentResults: [{ id: "x", title: "Valorant Clash", href: "/tournament/x" }, { id: "b", title: "B", href: "/b" }],
      quests: [{ title: "Voice 3 Std", current: 2, target: 3, completed: false, reward: 50 }],
    });
    assert.deepEqual(tasks.map(t => [t.key, t.label, t.sub]), [
      ["spin", "Glücksrad drehen", "Täglich gratis · bis 200 Münzen"],
      ["clip", "Clip des Monats wählen", "Voting endet in 2 Tagen"],
      ["swipe", "GameSwipe-Tagesbonus", "Noch 9 Spiele swipen · +10"],
      ["results", "Ergebnisse sind da", "Valorant Clash +1 weitere"],
      ["quest", "Quest fast geschafft", "Voice 3 Std 2/3 · +50"],
    ]);
    assert.equal(homeTaskCoins(tasks), 260);
    assert.ok(Math.abs(tasks[4].progress! - 2 / 3) < 1e-9);
  });

  test("GameSwipe: nur der Tagesbonus, abgestimmt = keine Clip-Kachel", () => {
    const t = buildHomeTasks({ ...base, swipe: { open: 30, daily: { done: 0, goal: 15, claimed: false, coins: 10 } }, clipVotingOpen: true, clipVoted: true });
    assert.deepEqual(t.map(x => [x.label, x.sub]), [["GameSwipe-Tagesbonus", "15 Spiele swipen · +10"]]);
  });

  test("GameSwipe: kein Hinweis, wenn der Bonus geholt ist oder zu wenig Karten übrig sind", () => {
    assert.equal(buildHomeTasks({ ...base, swipe: { open: 30, daily: { done: 15, goal: 15, claimed: true, coins: 10 } } }).length, 0);
    assert.equal(buildHomeTasks({ ...base, swipe: { open: 5, daily: { done: 2, goal: 15, claimed: false, coins: 10 } } }).length, 0);
    assert.equal(buildHomeTasks({ ...base, swipe: { open: 13, daily: { done: 2, goal: 15, claimed: false, coins: 10 } } })[0]?.sub, "Noch 13 Spiele swipen · +10");
  });

  test("Clip des Jahres steht wie die Monatswahl in der Leiste, bis abgestimmt ist", () => {
    const now = new Date("2026-12-09T12:00:00Z").getTime();
    const t = buildHomeTasks({ ...base, now, clipYearVotingOpen: true, clipYearVotingEndsAt: "2026-12-11T12:00:00Z", clipVotingOpen: true });
    assert.deepEqual(t.map(x => [x.key, x.label, x.href]), [
      ["clip-year", "Clip des Jahres wählen", "/clip-des-jahres"],
      ["clip", "Clip des Monats wählen", "/clip-des-monats"],
    ]);
    assert.deepEqual(buildHomeTasks({ ...base, clipYearVotingOpen: true, clipYearVoted: true }), []);
  });

  test("Fristen", () => {
    const now = new Date("2026-11-16T12:00:00Z").getTime();
    assert.equal(endsIn("2026-11-16T17:00:00Z", now), "endet in 5 Std");
    assert.equal(endsIn("2026-11-17T12:00:00Z", now), "endet morgen");
    assert.equal(endsIn("2026-11-16T11:00:00Z", now), "endet jetzt");
  });

  test("Quest erst ab der Hälfte, erledigte nie", () => {
    assert.equal(buildHomeTasks({ ...base, quests: [{ title: "a", current: 1, target: 3, completed: false }] }).length, 0);
    assert.equal(buildHomeTasks({ ...base, quests: [{ title: "a", current: 3, target: 3, completed: true }] }).length, 0);
  });

  test("nächste Quests nach Fortschritt", () => {
    const q = [
      { id: "a", current: 1, target: 10, completed: false },
      { id: "b", current: 3, target: 4, completed: false },
      { id: "c", current: 5, target: 5, completed: true },
      { id: "d", current: 1, target: 2, completed: false },
    ];
    assert.deepEqual(closestQuests(q).map(x => x.id), ["b", "d"]);
  });

  test("Ergebnisse wegklicken: ausgeblendete Events fallen raus, ✕ deckt alle gezeigten ab", () => {
    const recentResults = [
      { id: "a", title: "A", href: "/tournament/a" },
      { id: "b", title: "B", href: "/tournament/b" },
      { id: "c", title: "C", href: "/tournament/c" },
    ];
    const t = buildHomeTasks({ ...base, recentResults, hiddenResultIds: ["a"] });
    assert.deepEqual(t.map(x => [x.sub, x.href, x.dismissIds]), [["B +1 weitere", "/tournament/b", ["b", "c"]]]);
    assert.deepEqual(buildHomeTasks({ ...base, recentResults, hiddenResultIds: ["a", "b", "c"] }), []);
  });

  test("Cookie-Liste der ausgeblendeten Ergebnisse", () => {
    assert.deepEqual(parseHiddenResults(undefined), []);
    assert.deepEqual(parseHiddenResults(encodeURIComponent("a,b, ,c")), ["a", "b", "c"]);
    assert.deepEqual(addHiddenResults(["a", "b"], ["b", "c"]), ["a", "b", "c"]);
    const many = Array.from({ length: 40 }, (_, i) => `e${i}`);
    assert.equal(addHiddenResults(many, ["neu"]).length, 30);
    assert.equal(addHiddenResults(many, ["neu"]).at(-1), "neu");
  });

  test("Community-Events: \"Danke fürs Mitmachen\" mit Belohnung, wegklickbar", () => {
    const communityThanks = [
      { id: "c1", title: "Spieleabend", href: "/tournament/c1", coins: 20, rankPoints: 2 },
      { id: "c2", title: "Quiz", href: "/tournament/c2", coins: 0, rankPoints: 0 },
    ];
    const t = buildHomeTasks({ ...base, communityThanks });
    assert.deepEqual(t.map(x => [x.key, x.label, x.sub, x.dismissIds]), [
      ["thanks", "Danke fürs Mitmachen", "Spieleabend · +20 Münzen · +2 RP +1 weitere", ["c1", "c2"]],
    ]);
    assert.deepEqual(buildHomeTasks({ ...base, communityThanks, hiddenResultIds: ["c1"] }).map(x => x.sub), ["Quiz"]);
    assert.deepEqual(buildHomeTasks({ ...base, communityThanks, hiddenResultIds: ["c1", "c2"] }), []);
  });
test("Community: Event-Vorschlag, Ideen kurz vor dem Ziel, Neu umgesetzt (wegklickbar)", () => {
    const input: HomeTaskInput = {
      ...base,
      proposalOpen: { id: "p1", title: "Mario Kart", interested: 3 },
      ideasNearGoal: { count: 2, href: "/community-board?ansicht=ziel" },
      roadmapNew: { key: "rm-item-r1", title: "Event-Vorschläge", href: "/community-board/roadmap#item-r1" },
    };
    assert.deepEqual(buildHomeTasks(input).map(t => [t.key, t.label, t.sub]), [
      ["proposal", "Sucht Organisator", "Mario Kart · 3 wären dabei"],
      ["idea", "2 Ideen kurz vor dem Ziel", "Deine Unterstützung bringt sie ans Team"],
      ["roadmap", "Neu umgesetzt", "Event-Vorschläge"],
    ]);
    assert.equal(buildHomeTasks({ ...input, hiddenResultIds: ["rm-item-r1"] }).some(t => t.key === "roadmap"), false);
  });

  test("höchstens HOME_TASKS_MAX Kacheln", () => {
    const tasks = buildHomeTasks({
      ...base, spunToday: false, clipVotingOpen: true, swipe: { open: 30, daily: { done: 0, goal: 15, claimed: false, coins: 10 } },
      recentResults: [{ id: "x", title: "X", href: "/x" }],
      quests: [{ title: "Q", current: 9, target: 10, completed: false }],
      proposalOpen: { id: "p", title: "P", interested: 2 },
      ideasNearGoal: { count: 1, href: "/i" }, roadmapNew: { key: "rm", title: "R", href: "/r" },
    });
    assert.equal(tasks.length, HOME_TASKS_MAX);
  });
});

describe("Aufgabe: Event-Abstimmung", () => {
  const now = new Date("2026-11-16T12:00:00Z").getTime();
  test("eine offene Abstimmung → Kachel mit Event und Frist, direkt nach dem Glücksrad", () => {
    const tasks = buildHomeTasks({ ...base, now, spunToday: false,
      pollsOpen: [{ id: "e1", title: "OMA Cup", href: "/tournament/e1#abstimmung", endsAt: new Date(now + 3 * 3_600_000) }] });
    assert.deepEqual(tasks.map(t => t.key), ["spin", "vote"]);
    assert.equal(tasks[1].label, "Abstimmen");
    assert.equal(tasks[1].sub, "OMA Cup · endet in 3 Std");
    assert.equal(tasks[1].href, "/tournament/e1#abstimmung");
  });
  test("mehrere: die zuerst endende führt", () => {
    const [t] = buildHomeTasks({ ...base, now, pollsOpen: [
      { id: "a", title: "Später", href: "/a", endsAt: new Date(now + 30 * 3_600_000) },
      { id: "b", title: "Früher", href: "/b", endsAt: new Date(now + 2 * 3_600_000) },
    ] });
    assert.equal(t.label, "2 Abstimmungen offen");
    assert.equal(t.href, "/b");
    assert.equal(t.sub, "Früher · endet in 2 Std +1 weitere");
  });
});

describe("Wanderpokal-Hinweis", () => {
  const NOW = Date.UTC(2026, 11, 4, 12);
  const at = (days: number) => new Date(NOW + days * 864e5).toISOString();
  const shelf = [
    { key: "racing", holderIds: ["me"] },
    { key: "sport", holderIds: ["other"] },
    { key: "shooter", holderIds: [] },
  ];
  const ev = (id: string, days: number) => ({ id, title: `Event ${id}`, startAt: at(days) });

  test("eigener Pokal bald auf dem Spiel → Titelverteidigung, auch wenn eine Chance früher kommt", () => {
    const t = pickWanderpokalTask("me", shelf, { racing: ev("r", 3), sport: ev("s", 1) }, NOW);
    assert.deepEqual(t && { kind: t.kind, trophy: t.trophy }, { kind: "defend", trophy: "racing" });
  });
  test("sonst die früheste Chance auf einen fremden oder freien Pokal", () => {
    const t = pickWanderpokalTask("me", shelf, { shooter: ev("x", 2), sport: ev("s", 5), racing: ev("r", 20) }, NOW);
    assert.deepEqual(t && { kind: t.kind, trophy: t.trophy, eventId: t.eventId }, { kind: "chance", trophy: "shooter", eventId: "x" });
  });
  test("nichts in den nächsten 7 Tagen → kein Hinweis", () => {
    assert.equal(pickWanderpokalTask("me", shelf, { racing: ev("r", 8), sport: ev("s", 9) }, NOW), null);
  });
  test("Kachel: Verteidigung weit vorn, Chance hinter der Quest", () => {
    const withQuest: HomeTaskInput = { ...base, quests: [{ title: "Q", current: 4, target: 5, completed: false }] };
    const defend = buildHomeTasks({ ...withQuest, wanderpokal: { kind: "defend", trophyTitle: "Rennlegende", eventTitle: "Cup", href: "/tournament/r", startsIn: "morgen" } });
    assert.deepEqual(defend.map(t => t.key), ["wanderpokal", "quest"]);
    assert.equal(defend[0].sub, "Rennlegende · Cup morgen");
    const chance = buildHomeTasks({ ...withQuest, wanderpokal: { kind: "chance", trophyTitle: "Sportass", eventTitle: "Cup", href: "/tournament/s", startsIn: null } });
    assert.deepEqual(chance.map(t => t.key), ["quest", "wanderpokal"]);
    const chanceWithId = buildHomeTasks({ ...withQuest, wanderpokal: { kind: "chance", trophyTitle: "Sportass", eventTitle: "Cup", href: "/tournament/s", startsIn: null, eventId: "s" } });
    assert.deepEqual(chanceWithId.find(t => t.key === "wanderpokal")?.dismissIds, ["wp-s"]);
    const dismissed = buildHomeTasks({ ...withQuest, hiddenResultIds: ["wp-s"], wanderpokal: { kind: "chance", trophyTitle: "Sportass", eventTitle: "Cup", href: "/tournament/s", startsIn: null, eventId: "s" } });
    assert.deepEqual(dismissed.map(t => t.key), ["quest"]);
    const defendTask = buildHomeTasks({ ...withQuest, wanderpokal: { kind: "defend", trophyTitle: "Rennlegende", eventTitle: "Cup", href: "/tournament/r", startsIn: "morgen", eventId: "r" } });
    assert.deepEqual(defendTask.find(t => t.key === "wanderpokal")?.dismissIds, ["wpd-r"]);
    // Weggeklickte Chance blendet die Titelverteidigung nicht aus
    const defendAfterChance = buildHomeTasks({ ...withQuest, hiddenResultIds: ["wp-r"], wanderpokal: { kind: "defend", trophyTitle: "Rennlegende", eventTitle: "Cup", href: "/tournament/r", startsIn: "morgen", eventId: "r" } });
    assert.deepEqual(defendAfterChance.map(t => t.key), ["wanderpokal", "quest"]);
    const defendDismissed = buildHomeTasks({ ...withQuest, hiddenResultIds: ["wpd-r"], wanderpokal: { kind: "defend", trophyTitle: "Rennlegende", eventTitle: "Cup", href: "/tournament/r", startsIn: "morgen", eventId: "r" } });
    assert.deepEqual(defendDismissed.map(t => t.key), ["quest"]);
  });
});

describe("Jahresrückblick-Hinweis", () => {
  test("erscheint mit Jahr und Link, vor dem Wanderpokal", () => {
    const tasks = buildHomeTasks({ ...base, yearReview: 2026,
      wanderpokal: { kind: "defend", trophyTitle: "Rennlegende", eventTitle: "Cup", href: "#", startsIn: "morgen" } });
    const keys = tasks.map(t => t.key);
    assert.ok(keys.indexOf("year_review") < keys.indexOf("wanderpokal"));
    const t = tasks.find(x => x.key === "year_review")!;
    assert.equal(t.label, "Dein Jahr 2026 bei OMA ist da");
    assert.equal(t.href, "/profile/rueckblick/story?year=2026");
  });
  test("ohne Jahr kein Hinweis", () => {
    assert.ok(!buildHomeTasks({ ...base, yearReview: null }).some(t => t.key === "year_review"));
  });
});
