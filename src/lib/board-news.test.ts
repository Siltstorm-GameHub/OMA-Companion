import { test } from "node:test";
import assert from "node:assert/strict";
import { BOARD_NEWS_MAX_DAYS, boardCountsText, boardNewsSince, boardNewsTask, type BoardNews, type BoardStory } from "./board-news";
import { buildHomeTasks } from "./home-tasks";

const story = (over: Partial<BoardStory>): BoardStory => ({
  id: "x", kind: "report", href: "/community-board/report/x", title: "Titel", authorId: "a", authorName: "Mila",
  authorImage: null, at: "2026-12-19T10:00:00.000Z", reason: null, ...over,
});
const news = (stories: BoardStory[], counts: BoardNews["counts"]): BoardNews => ({ stories, counts });

test("boardNewsSince: letzter Besuch, aber höchstens 7 Tage zurück", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  const floor = now.getTime() - BOARD_NEWS_MAX_DAYS * 86_400_000;
  assert.equal(boardNewsSince(null, now).getTime(), floor);
  assert.equal(boardNewsSince(new Date("2026-01-01"), now).getTime(), floor);
  const recent = new Date("2026-12-19T08:00:00Z");
  assert.equal(boardNewsSince(recent, now).getTime(), recent.getTime());
});

test("boardCountsText: Einzahl, Mehrzahl, Aufzählung", () => {
  assert.equal(boardCountsText({ report: 1, proposal: 0, guide: 0 }), "1 Beitrag");
  assert.equal(boardCountsText({ report: 3, proposal: 1, guide: 0 }), "3 Beiträge und 1 Eventvorschlag");
  assert.equal(boardCountsText({ report: 2, proposal: 2, guide: 1 }), "2 Beiträge, 2 Eventvorschläge und 1 Anleitung");
});

test("boardNewsTask: ohne Neues kein Hinweis", () => {
  assert.equal(boardNewsTask(null), null);
  assert.equal(boardNewsTask(news([], { report: 0, proposal: 0, guide: 0 })), null);
});

test("boardNewsTask: Lieblingsspiel vor eigenem Event vor Zahl", () => {
  const ev = story({ id: "r1", reason: "event", eventTitle: "Winter-Cup" });
  const fav = story({ id: "p1", kind: "proposal", href: "/community-board#proposal-p1", title: "Bauabend", reason: "favorite", game: "Minecraft" });
  const plain = story({ id: "r2" });

  const both = boardNewsTask(news([plain, ev, fav], { report: 2, proposal: 1, guide: 0 }));
  assert.equal(both?.label, "Neuer Eventvorschlag zu Minecraft");
  assert.equal(both?.href, "/community-board#proposal-p1");
  assert.match(both!.sub, /Bauabend · von Mila · \+2 weitere neu/);

  const onlyEvent = boardNewsTask(news([ev], { report: 1, proposal: 0, guide: 0 }));
  assert.equal(onlyEvent?.label, "Neuer Beitrag zu deinem Event");
  assert.equal(onlyEvent?.sub, "Mila über Winter-Cup");

  const count = boardNewsTask(news([plain], { report: 3, proposal: 0, guide: 1 }));
  assert.equal(count?.label, "Neu im Community-Board");
  assert.equal(count?.href, "/community-board");
  assert.equal(count?.sub, "3 Beiträge und 1 Anleitung seit deinem letzten Besuch");
});

test("Heute für dich: Board-Hinweis erscheint als Kachel", () => {
  const tasks = buildHomeTasks({
    loggedIn: true, spunToday: true, swipe: null, clipVotingOpen: false, clipVoted: false, recentResults: [], quests: [],
    boardNews: news([story({})], { report: 1, proposal: 0, guide: 0 }),
  });
  assert.deepEqual(tasks.map(t => t.key), ["board"]);
});
