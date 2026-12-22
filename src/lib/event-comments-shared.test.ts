import { test } from "node:test";
import assert from "node:assert/strict";
import {
  COMMENT_LOCK_AFTER_END_MS, NOTIFY_BUNDLE_MS, commentLockAt, normalizeCommentInput, parseCommentSegments,
  isPollClosed, parsePollInput, plainCommentText, sanitizeLateMin, shouldNotifyBundled, statusMessage, togglePollChoice,
} from "./event-comments-shared";

const MENTION = "[@Scarz](user:abcdefghij123)";

test("plainCommentText ersetzt Erwähnungs-Tokens durch @Name", () => {
  assert.equal(plainCommentText(`Hi ${MENTION}, bis gleich`), "Hi @Scarz, bis gleich");
});

test("parseCommentSegments trennt Text, Erwähnungen und Links", () => {
  const segs = parseCommentSegments(`Lobby: https://example.com/x. ${MENTION} kommst du?`);
  assert.deepEqual(segs, [
    { type: "text", text: "Lobby: " },
    { type: "link", href: "https://example.com/x" },
    { type: "text", text: ". " },
    { type: "mention", name: "Scarz", userId: "abcdefghij123" },
    { type: "text", text: " kommst du?" },
  ]);
});

test("normalizeCommentInput kürzt Leerzeilen und trimmt", () => {
  assert.equal(normalizeCommentInput("  a\r\n\r\n\r\n\r\nb  "), "a\n\nb");
});

test("sanitizeLateMin: Standard 15, Obergrenze 240", () => {
  assert.equal(sanitizeLateMin(undefined), 15);
  assert.equal(sanitizeLateMin("30"), 30);
  assert.equal(sanitizeLateMin(9999), 240);
});

test("statusMessage", () => {
  assert.match(statusMessage("late", 5), /5 Minuten/);
  assert.match(statusMessage("absent"), /Kann doch nicht/);
});

test("commentLockAt: nur beendete Events, 48 h nach Ende", () => {
  const end = new Date("2026-01-01T20:00:00Z");
  assert.equal(commentLockAt({ status: "open", endedAt: end }), null);
  assert.equal(commentLockAt({ status: "finished", endedAt: end })!.getTime(), end.getTime() + COMMENT_LOCK_AFTER_END_MS);
});

test("shouldNotifyBundled: höchstens alle 30 min, nicht bei aktivem Leser", () => {
  const now = new Date("2026-01-01T20:00:00Z");
  const ago = (ms: number) => new Date(now.getTime() - ms);
  assert.equal(shouldNotifyBundled(null, now), true);
  assert.equal(shouldNotifyBundled({ lastReadAt: ago(30_000), lastNotifiedAt: null }, now), false);
  assert.equal(shouldNotifyBundled({ lastReadAt: ago(3_600_000), lastNotifiedAt: ago(10 * 60_000) }, now), false);
  assert.equal(shouldNotifyBundled({ lastReadAt: ago(3_600_000), lastNotifiedAt: ago(NOTIFY_BUNDLE_MS) }, now), true);
});

test("eventCommentsUrl / eventIdFromCommentsUrl", async () => {
  const { eventCommentsUrl, eventIdFromCommentsUrl } = await import("./event-comments-shared");
  assert.equal(eventIdFromCommentsUrl(eventCommentsUrl("abc123")), "abc123");
  assert.equal(eventIdFromCommentsUrl("/tournament/abc123"), null);
  assert.equal(eventIdFromCommentsUrl(null), null);
});

test("threadPhase und statusMessagesAllowed unterscheiden Live und Abstimmung", async () => {
  const { threadPhase, statusMessagesAllowed } = await import("./event-comments-shared");
  const now = new Date("2026-01-01T20:00:00Z");
  const past = new Date("2026-01-01T19:00:00Z");
  const future = new Date("2026-01-02T19:00:00Z");
  assert.equal(threadPhase({ status: "open", startAt: future }, now), "upcoming");
  assert.equal(threadPhase({ status: "open", startAt: past }, now), "live");
  assert.equal(threadPhase({ status: "active", startAt: future }, now), "live");
  assert.equal(threadPhase({ status: "umfrage", startAt: past }, now), "voting");
  assert.equal(threadPhase({ status: "finished", startAt: past }, now), "finished");
  assert.equal(statusMessagesAllowed("active"), true);
  assert.equal(statusMessagesAllowed("umfrage"), false);
  assert.equal(statusMessagesAllowed("finished"), false);
});

test("buildAttendanceSummary: letzter Status zählt, Check-in ohne Status = bereit", async () => {
  const { buildAttendanceSummary } = await import("./event-comments-shared");
  const s = buildAttendanceSummary([
    { name: "Zora", checkedIn: false, status: null },
    { name: "Anna", checkedIn: true, status: null },
    { name: "Ben", checkedIn: true, status: { status: "absent", lateMin: null } },
    { name: "Cem", checkedIn: false, status: { status: "late", lateMin: 15 } },
  ]);
  assert.deepEqual(s, { ready: ["Anna"], late: [{ name: "Cem", lateMin: 15 }], absent: ["Ben"], none: ["Zora"] });
});

test("parsePollInput bereinigt Frage und Antworten, leere Felder zählen nicht", () => {
  assert.deepEqual(parsePollInput({ question: "  Welche   Map? ", options: ["A", " ", " B "] }), {
    poll: { question: "Welche Map?", options: ["A", "B"], multiple: false, endsAt: null },
  });
});

test("parsePollInput weist ungültige Umfragen ab", () => {
  const now = new Date("2026-12-22T12:00:00Z");
  const bad = (raw: unknown) => assert.ok("error" in parsePollInput(raw, now), JSON.stringify(raw));
  bad(null);
  bad({ question: "", options: ["A", "B"] });
  bad({ question: "x".repeat(201), options: ["A", "B"] });
  bad({ question: "Q", options: ["A"] });
  bad({ question: "Q", options: ["A", "a"] });
  bad({ question: "Q", options: ["1", "2", "3", "4", "5", "6", "7"] });
  bad({ question: "Q", options: ["A", "x".repeat(81)] });
  bad({ question: "Q", options: ["A", "B"], endsAt: "quatsch" });
  bad({ question: "Q", options: ["A", "B"], endsAt: "2026-12-22T11:59:00Z" });
  assert.ok("poll" in parsePollInput({ question: "Q", options: ["A", "B"], endsAt: "2026-12-22T13:00:00Z" }, now));
});

test("isPollClosed: von Hand beendet oder Ende erreicht", () => {
  const now = new Date("2026-12-22T12:00:00Z");
  assert.equal(isPollClosed({ closedAt: null, endsAt: null }, now), false);
  assert.equal(isPollClosed({ closedAt: null, endsAt: new Date("2026-12-22T12:01:00Z") }, now), false);
  assert.equal(isPollClosed({ closedAt: null, endsAt: now }, now), true);
  assert.equal(isPollClosed({ closedAt: now, endsAt: null }, now), true);
});

test("togglePollChoice: wechseln, zurücknehmen, mehrere", () => {
  assert.deepEqual(togglePollChoice(["a"], "b", false), ["b"]);
  assert.deepEqual(togglePollChoice(["a"], "a", false), []);
  assert.deepEqual(togglePollChoice(["a"], "b", true), ["a", "b"]);
  assert.deepEqual(togglePollChoice(["a", "b"], "a", true), ["b"]);
});
