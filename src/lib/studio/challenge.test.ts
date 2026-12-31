import test from "node:test";
import assert from "node:assert/strict";
import { matchReportable, studioChallenge } from "./challenge";

const day = 24 * 3600_000;
const now = new Date("2026-06-15T12:00:00Z");
const at = (d: number) => new Date(now.getTime() + d * day);
const ev = (over = {}) => ({
  startAt: at(-3), endAt: at(4), format: "ffa", game: "CS2", teamMode: false, series: null,
  completionData: null, reportGraceHours: 24, ...over,
});

test("einzelne Challenge und Runde einer Challenge-Reihe werden erkannt", () => {
  const c = studioChallenge(ev(), now);
  assert.deepEqual(c, { challenge: true, reportUntil: at(5).toISOString(), reportOpen: true });
  const runde = ev({ format: null, series: { scheduleMode: "runden", fixedGame: null, scheduleJson: null } });
  assert.equal(studioChallenge(runde, now).challenge, true);
});

test("Turnierabend und Team-Event sind keine Challenge", () => {
  assert.deepEqual(studioChallenge(ev({ startAt: at(-0.1), endAt: at(0.1) }), now), { challenge: false, reportUntil: null, reportOpen: null });
  assert.equal(studioChallenge(ev({ teamMode: true }), now).challenge, false);
});

test("Challenge bleibt nach der ersten Meldung für alle anderen offen", () => {
  assert.equal(matchReportable({ playedAt: at(-1), event: ev() }, now), true);
  assert.equal(matchReportable({ playedAt: null, event: ev({ startAt: at(-9), endAt: at(-3) }) }, now), false, "Meldefrist vorbei");
  assert.equal(matchReportable({ playedAt: at(-1), event: ev({ completionData: JSON.stringify({ gamePhaseComplete: true }) }) }, now), false);
});

test("normales Match: nach dem Ergebnis nicht mehr in der Liste", () => {
  const abend = ev({ startAt: at(-0.1), endAt: at(0.1) });
  assert.equal(matchReportable({ playedAt: null, event: abend }, now), true);
  assert.equal(matchReportable({ playedAt: now, event: abend }, now), false);
});
