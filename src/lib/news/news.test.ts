import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { fill, hashSeed, joinNames, pick, trendOf } from "./templates";
import { activeGameNews, buildMonthlySlides, crossedMilestone, featuredUserIds, gameSlides, MAX_GAME_SLIDES, MAX_MIDDLE, type MonthData } from "./monthly-slides";
import { buildWeeklySlides, type WeekData } from "./weekly-slides";
import { newsSlug, parseNewsSlug, type GameNewsItem } from "./types";
import { pickSlide, slideFormat } from "./slide-pick";

const anna = { id: "u1", name: "Anna", image: null };
const ben = { id: "u2", name: "Ben", image: null, hidden: true };

function month(over: Partial<MonthData> = {}): MonthData {
  return {
    year: 2026, month: 11,
    numbers: { events: 12, activeMembers: 18, coins: 4200, rankPoints: 310, newMembers: 0 },
    previous: { events: 8, activeMembers: 15, coins: 3000, rankPoints: 200, newMembers: 1 },
    topGame: { name: "Rocket League", image: null, events: 5 },
    winners: [], trophies: [], ranking: [], clip: null, records: [], newMembers: [], spotlight: null,
    report: null, poll: null, outlook: [], appUpdates: [], appFixes: 0, milestones: [],
    ...over,
  };
}

describe("Textbausteine", () => {
  test("pick ist stabil und hängt vom Seed ab", () => {
    const v = ["a", "b", "c", "d", "e"];
    assert.equal(pick("x", v), pick("x", v));
    const all = new Set(["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"].map(s => pick(s, v)));
    assert.ok(all.size > 1);
    assert.equal(hashSeed("abc"), hashSeed("abc"));
  });
  test("fill ersetzt bekannte Platzhalter", () => {
    assert.equal(fill("{a} und {b}", { a: 1 }), "1 und {b}");
  });
  test("joinNames", () => {
    assert.equal(joinNames(["A"]), "A");
    assert.equal(joinNames(["A", "B"]), "A und B");
    assert.equal(joinNames(["A", "B", "C"]), "A, B und C");
  });
  test("trendOf", () => {
    assert.equal(trendOf(10, null), "none");
    assert.equal(trendOf(15, 10), "record");
    assert.equal(trendOf(11, 10), "up");
    assert.equal(trendOf(10, 10), "same");
    assert.equal(trendOf(5, 10), "down");
    assert.equal(trendOf(3, 0), "record");
  });
  test("Slugs", () => {
    assert.equal(newsSlug(2026, 3), "2026-03");
    assert.deepEqual(parseNewsSlug("2026-03"), { year: 2026, month: 3 });
    assert.equal(parseNewsSlug("2026-13"), null);
    assert.equal(parseNewsSlug("woche"), null);
  });
});

describe("Monatsausgabe", () => {
  test("ohne Highlights: Cover, Zahlen, Schluss", () => {
    const s = buildMonthlySlides(month(), [], { audience: "member" });
    assert.deepEqual(s.map(x => x.key), ["cover", "numbers", "outro"]);
    assert.match(s[1].title, /./);
  });

  test("Folien nur mit Inhalt, sortiert nach Nachrichtenwert", () => {
    const s = buildMonthlySlides(month({
      winners: [{ eventId: "e1", title: "Cup", game: "RL", image: null, participants: 8, winners: [anna] }],
      ranking: [anna],
      clip: { status: "voting", votingEndsAt: "2026-12-08T00:00:00Z", nominations: 5, top: [{ title: "Wow", image: null }], winner: null },
      poll: { question: "Was spielen wir?", total: 2, options: [] },
    }), [], { audience: "member" });
    const keys = s.map(x => x.key);
    assert.deepEqual(keys, ["cover", "numbers", "winners", "clip", "ranking", "outro"].sort((a, b) => keys.indexOf(a) - keys.indexOf(b)));
    assert.ok(keys.indexOf("winners") < keys.indexOf("ranking"));
    assert.ok(!keys.includes("poll"), "Umfrage mit weniger als 3 Stimmen fällt weg");
    assert.equal(s.find(x => x.key === "clip")?.cta?.label, "Jetzt abstimmen");
  });

  test("Clip: nach der Auswertung wird die Folie zur Gewinnerfolie", () => {
    const s = buildMonthlySlides(month({
      clip: { status: "finished", votingEndsAt: "2026-12-08T00:00:00Z", nominations: 5, top: [], winner: { title: "Wow", image: null, url: "x", credit: "kanal" } },
    }), [], { audience: "member" });
    const clip = s.find(x => x.key === "clip");
    assert.equal(clip?.cta?.label, "Clip ansehen");
    assert.match(clip?.text ?? "", /Wow/);
  });

  test("öffentliche Fassung: ohne Dein Monat, abgeschaltete Personen anonym", () => {
    const data = month({ ranking: [anna, ben] });
    const personal = { name: "Anna", events: 3, wins: 1, coins: 100, rankPoints: 20, rank: 1, quests: 2 };
    const member = buildMonthlySlides(data, [], { audience: "member", personal });
    const pub = buildMonthlySlides(data, [], { audience: "public", personal });
    assert.ok(member.some(x => x.key === "personal"));
    assert.ok(!pub.some(x => x.key === "personal"));
    const people = pub.find(x => x.key === "ranking")!.people!;
    assert.deepEqual(people.map(p => p.name), ["Anna", "Mitglied"]);
    assert.equal(people[1].id, "");
    assert.equal(pub.at(-1)?.cta?.label, "Mitglied werden");
  });

  test("Admins können Folien ausblenden", () => {
    const s = buildMonthlySlides(month({ ranking: [anna] }), [], { audience: "member", hiddenKeys: ["ranking"] });
    assert.ok(!s.some(x => x.key === "ranking"));
  });

  test("Mittelteil ist gedeckelt, Games stehen hinten", () => {
    const many = Array.from({ length: 6 }, (_, i) => ({ trophy: `t${i}`, title: "P", color: "#fff", holders: [anna], kind: "new" as const, defenses: 0 }));
    const games: GameNewsItem[] = [
      { kind: "free", name: "A", title: "A", image: null, url: null, source: "Epic", community: false },
      { kind: "update", name: "B", title: "Patch", image: null, url: null, source: "Steam", community: true },
    ];
    const s = buildMonthlySlides(month({
      trophies: many, ranking: [anna], newMembers: [anna], records: [{ label: "x", value: "1" }],
      winners: [{ eventId: "e1", title: "Cup", game: null, image: null, participants: 8, winners: [anna] }],
      report: { id: "r", title: "T", excerpt: "E", image: null, author: anna },
      outlook: [{ id: "e2", title: "Next", startAt: "2026-12-10T18:00:00Z", game: null, image: null }],
    }), games, { audience: "member" });
    const middle = s.slice(2, s.findIndex(x => x.key === "outlook"));
    assert.ok(middle.length <= MAX_MIDDLE);
    const firstGame = middle.findIndex(x => x.kind === "game");
    assert.ok(firstGame === -1 || middle.slice(firstGame).every(x => x.kind === "game"));
    assert.equal(s.at(-1)?.key, "outro");
  });

  test("Jahresrückblick-Hinweis im Januar", () => {
    const s = buildMonthlySlides(month({ month: 12 }), [], { audience: "member", yearReview: 2026 });
    assert.match(s.at(-1)?.cta?.href ?? "", /rueckblick/);
  });

  test("featuredUserIds ohne persönliche Folien", () => {
    const s = buildMonthlySlides(month({ ranking: [anna] }), [], { audience: "member" });
    assert.ok(featuredUserIds(s).has("u1"));
    assert.ok(!featuredUserIds(s).has("u2"));
  });

  test("gameSlides höchstens drei", () => {
    const g = (kind: GameNewsItem["kind"]): GameNewsItem => ({ kind, name: kind, title: kind, image: null, url: null, source: "Steam", community: false });
    const s = gameSlides([g("free"), g("update"), g("trend"), g("sale"), g("upcoming")], "x");
    assert.ok(s.length <= MAX_GAME_SLIDES);
    assert.deepEqual(s.map(x => x.key), ["game-free", "game-updates", "game-more"]);
  });
});

describe("OMA Rewind: neue Folien", () => {
  test("Neu in der App nennt die Ideengeber und behobene Fehler", () => {
    const s = buildMonthlySlides(month({
      appUpdates: [{ title: "Teams", ideaBy: [anna] }, { title: "Dunkelmodus" }], appFixes: 3,
    }), [], { audience: "member" });
    const app = s.find(x => x.key === "app");
    assert.ok(app);
    assert.match(app!.text ?? "", /Anna/);
    assert.match(app!.text ?? "", /3 Fehler behoben/);
    assert.equal(app!.items?.[0].subtitle, "Idee von Anna");
  });

  test("Ideengeber mit abgeschalteten Bildkarten sind öffentlich anonym", () => {
    const s = buildMonthlySlides(month({ appUpdates: [{ title: "Teams", ideaBy: [ben] }] }), [], { audience: "public" });
    const app = s.find(x => x.key === "app")!;
    assert.doesNotMatch(JSON.stringify(app), /Ben/);
  });

  test("großer Meilenstein wird zur Schlagzeile", () => {
    const s = buildMonthlySlides(month({
      milestones: [{ title: "Das 100. Event!", subtitle: "x", big: true }, { title: "1 Jahr dabei", people: [anna, ben] }],
    }), [], { audience: "public" });
    const m = s.find(x => x.key === "milestones")!;
    assert.equal(m.title, "Das 100. Event!");
    assert.equal(m.items?.length, 1);
    assert.equal(m.items?.[0].subtitle, "Anna und Mitglied");
  });

  test("Gesichter der Aktivsten auf Cover, Zahlen und Schluss — öffentlich ohne Opt-out", () => {
    const c = (id: string, hidden = false) => ({ id, name: id, image: null, hidden });
    const active = [c("a"), c("b"), c("c", true), c("d")];
    const pub = buildMonthlySlides(month({ active }), [], { audience: "public" });
    for (const key of ["cover", "numbers", "outro"]) {
      const f = pub.find(x => x.key === key)!.faces!;
      assert.deepEqual(f.map(p => p.id), ["a", "b", "d"]);
    }
    const few = buildMonthlySlides(month({ active: active.slice(0, 2) }), [], { audience: "member" });
    assert.equal(few[0].faces, undefined);
    assert.ok(!featuredUserIds(pub).has("a"));
  });

  test("Pokal-Folie mit Pokalbild, Meilenstein mit Event-Cover", () => {
    const s = buildMonthlySlides(month({
      trophies: [{ trophy: "racing", title: "Rennlegende", color: "#ef4444", icon: "https://x/racing.png", holders: [anna], kind: "new", defenses: 0 }],
      milestones: [{ title: "Das 100. Event!", big: true, image: "https://x/cover.jpg" }],
    }), [], { audience: "member" });
    assert.equal(s.find(x => x.key === "trophy-racing")!.image, "https://x/racing.png");
    assert.equal(s.find(x => x.key === "milestones")!.image, "https://x/cover.jpg");
  });

  test("crossedMilestone", () => {
    assert.equal(crossedMilestone(95, 103), 100);
    assert.equal(crossedMilestone(100, 120), null);
    assert.equal(crossedMilestone(40, 110), 100);
    assert.equal(crossedMilestone(1450, 1510), 1500);
  });

  test("Cover trägt die Ausgabennummer, Schluss den Abschiedssatz", () => {
    const s = buildMonthlySlides(month(), [], { audience: "public", issueNumber: 3 });
    assert.match(s[0].kicker, /^REWIND #3 · NOVEMBER 2026$/);
    assert.match(s.at(-1)!.text ?? "", /Bis zum nächsten Rewind/);
  });

  test("Games: Interesse aus GameSwipe als Badge, eure Spiele zuerst", () => {
    const g = (name: string, over: Partial<GameNewsItem> = {}): GameNewsItem => ({ kind: "trend", name, title: name, image: null, url: null, source: "Steam", community: false, ...over });
    const [slide] = gameSlides([g("A"), g("B", { interest: 3 }), g("C", { community: true })], "x");
    assert.deepEqual(slide.items?.map(i => i.title), ["C", "B", "A"]);
    assert.equal(slide.items?.[1].badge, "3 von euch wollen es");
  });

  test("abgelaufene Gratis-Spiele fallen weg", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    const g = (freeUntil: string | null): GameNewsItem => ({ kind: "free", name: "X", title: "X", image: null, url: null, source: "Epic", community: false, freeUntil });
    assert.equal(activeGameNews([g("2026-12-05T00:00:00Z"), g("2026-12-20T00:00:00Z"), g(null)], now).length, 2);
  });
});

describe("Dein Replay", () => {
  const week = (over: Partial<WeekData> = {}): WeekData => ({
    weekKey: "2026-12-07", label: "7.–13. Dez.", name: "Anna", events: 2, wins: 0, coins: 120, rankPoints: 5, posts: 0, quests: 1,
    rank: 4, rankBefore: 4, highlight: null, upcoming: [], week: 50, bests: [], games: [], todos: [], ...over,
  });

  test("ohne Aktivität keine Story", () => {
    assert.equal(buildWeeklySlides(week({ events: 0, coins: 0, rankPoints: 0, quests: 0 })), null);
  });

  test("Grundaufbau", () => {
    const s = buildWeeklySlides(week())!;
    assert.deepEqual(s.map(x => x.key), ["week-cover", "week-stats", "week-next"]);
    assert.ok(s[1].stats!.every(x => x.value > 0));
  });

  test("Siege und Aufstieg bekommen eine eigene Folie", () => {
    const s = buildWeeklySlides(week({ wins: 1, rank: 2, rankBefore: 5 }))!;
    const rank = s.find(x => x.key === "week-rank");
    assert.ok(rank);
    assert.match(rank!.text ?? "", /3 Plätze nach oben/);
  });

  test("Highlight und nächste Events", () => {
    const s = buildWeeklySlides(week({
      highlight: { kicker: "K", title: "T", text: "X", image: null, href: "/x" },
      upcoming: [{ id: "e1", title: "Cup", startAt: "2026-12-16T18:00:00Z", game: null, image: null }],
    }))!;
    assert.deepEqual(s.map(x => x.key), ["week-cover", "week-stats", "week-highlight", "week-next"]);
    assert.equal(s.at(-1)?.kind, "outlook");
  });

  test("Siege zeigen die gewonnenen Events mit Cover", () => {
    const s = buildWeeklySlides(week({ wins: 1, wonEvents: [{ id: "e1", title: "Cup", game: "RL", image: "x.jpg" }] }))!;
    const r = s.find(x => x.key === "week-rank")!;
    assert.equal(r.items?.[0].badge, "1. Platz");
    assert.equal(r.image, "x.jpg");
  });

  test("Aufstieg ohne Sieg zeigt die Rangliste rund um dich", () => {
    const me = { id: "u1", name: "Anna", image: null, place: 2, me: true };
    const s = buildWeeklySlides(week({ rank: 2, rankBefore: 4, me, rankWindow: [{ id: "u3", name: "Max", image: null, place: 1 }, me] }))!;
    const r = s.find(x => x.key === "week-rank")!;
    assert.equal(r.kind, "ranking");
    assert.equal(r.people?.length, 2);
    assert.equal(s[0].people?.[0].id, "u1");
  });

  test("Marke Replay mit Kalenderwoche und Abschiedssatz", () => {
    const s = buildWeeklySlides(week())!;
    assert.match(s[0].kicker, /^REPLAY · KW 50 · /);
    assert.ok(s.every(x => x.series === "replay"));
    assert.match(s.at(-1)!.text ?? "", /nächstes Replay/);
  });

  test("Bestwerte, Games und Offenes in fester Reihenfolge", () => {
    const s = buildWeeklySlides(week({
      bests: [{ title: "Blocks-Rekord: 9.000 Punkte" }],
      games: [{ title: "Hades II", subtitle: "−40 % auf Steam" }],
      todos: [{ title: "2 Quests offen", href: "/quests" }],
      highlight: { kicker: "K", title: "T", text: "X", image: null, href: "/x" },
    }))!;
    assert.deepEqual(s.map(x => x.key), ["week-cover", "week-stats", "week-best", "week-highlight", "week-games", "week-todo", "week-next"]);
    assert.equal(s.find(x => x.key === "week-best")!.title, "Blocks-Rekord: 9.000 Punkte");
    assert.equal(s.find(x => x.key === "week-todo")!.cta?.href, "/quests");
  });
});

describe("Folienbild: Auswahl", () => {
  const slides = ["cover", "numbers", "personal", "outro"].map(key => ({ key, kind: "cover" as const, kicker: "", title: key, accent: "#fff", score: 1 }));
  const u = (q: string) => new URL("http://x/slide?" + q);
  test("per Schlüssel, Nummer und mit fremder Position", () => {
    assert.equal(pickSlide(slides, u("k=personal"))!.slide.key, "personal");
    assert.equal(pickSlide(slides, u("i=1"))!.slide.key, "numbers");
    assert.equal(pickSlide(slides, u("i=99"))!.slide.key, "outro");
    assert.deepEqual(pickSlide(slides, u("k=outro&pos=8&of=9")), { slide: slides[3], index: 8, total: 9 });
    assert.equal(pickSlide(slides, u("k=outro&pos=9&of=9"))!.index, 3);
    assert.equal(pickSlide(slides, u("k=gibtsnicht")), null);
    assert.equal(slideFormat(u("format=landscape")), "landscape");
    assert.equal(slideFormat(u("")), "portrait");
  });
});
