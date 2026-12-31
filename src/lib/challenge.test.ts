import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { isAfterChallengeEnd, isChallenge, lateJoinOpen, reportDeadline, reportDeadlinePassed, type ReportWindowInput } from "./challenge";
import { reportGraceLabel, sanitizeReportGrace } from "./report-grace";
import { defaultSchedule, sanitizeSchedule, serializeSchedule } from "./series-schedule";

const d = (s: string) => new Date(s);
const end = d("2026-11-08T23:00:00Z");
const running = d("2026-11-05T12:00:00Z");
const dayAfter = d("2026-11-09T23:00:00Z");
const single: ReportWindowInput = {
  startAt: d("2026-11-02T00:00:00Z"), endAt: end, format: "coop_stats", game: null, teamMode: false,
  completionData: null, reportGraceHours: null, series: null,
};
const round = (seriesGrace: number | null, own: number | null = null): ReportWindowInput => ({
  ...single, reportGraceHours: own,
  series: { scheduleMode: "runden", fixedGame: null, scheduleJson: serializeSchedule({ ...defaultSchedule("runden", d("2026-11-01T23:00:00Z")), reportGraceHours: seriesGrace }) },
});
const done = JSON.stringify({ gamePhaseComplete: true });

describe("Challenge: Einstieg und Meldefrist", () => {
  test("einzelne Challenge und Runde folgen denselben Regeln: offen bis zum Abschluss", () => {
    for (const ev of [single, round(null)]) {
      assert.equal(isChallenge(ev), true);
      assert.equal(reportDeadline(ev)?.getTime(), end.getTime() + 120 * 3600_000, "spätestens 5 Tage nach dem Ende");
      assert.equal(lateJoinOpen(ev, d("2026-11-13T22:59:00Z")), true);
      assert.equal(lateJoinOpen(ev, d("2026-11-13T23:00:00Z")), false);
      assert.equal(lateJoinOpen(ev, running), true);
      assert.equal(isAfterChallengeEnd(ev, running), false);
      assert.equal(lateJoinOpen(ev, dayAfter), true);
      assert.equal(isAfterChallengeEnd(ev, dayAfter), true);
      assert.equal(lateJoinOpen({ ...ev, completionData: done }, dayAfter), false);
      assert.equal(isAfterChallengeEnd({ ...ev, completionData: done }, dayAfter), false);
    }
  });

  test("Frist: offen bis genau zum Zeitpunkt, danach zu", () => {
    const ev = { ...single, reportGraceHours: 24 };
    assert.equal(reportDeadline(ev)?.toISOString(), dayAfter.toISOString());
    assert.equal(lateJoinOpen(ev, d("2026-11-09T22:59:00Z")), true);
    assert.equal(lateJoinOpen(ev, dayAfter), false);
    assert.equal(reportDeadlinePassed(ev, dayAfter), true);
    assert.equal(isAfterChallengeEnd(ev, dayAfter), true, "noch nicht abgeschlossen");
    assert.equal(lateJoinOpen({ ...single, reportGraceHours: 0 }, end), false);
  });

  test("Runde: Frist der Reihe, eigene Angabe geht vor", () => {
    const hours = (ev: ReportWindowInput) => { const x = reportDeadline(ev); return x && (x.getTime() - end.getTime()) / 3600_000; };
    assert.equal(hours(round(48)), 48);
    assert.equal(hours(round(48, 6)), 6);
    assert.equal(hours(round(48, 0)), 0);
    assert.equal(hours(round(48, -1)), 120);
  });

  test("andere Zeitraum-Events: Einstieg nur bis zum Ende, Frist wirkt nicht", () => {
    const ev = { ...single, format: "single_elimination", reportGraceHours: 48 };
    assert.equal(isChallenge(ev), false);
    assert.equal(lateJoinOpen(ev, running), true);
    assert.equal(lateJoinOpen(ev, dayAfter), false);
    assert.equal(reportDeadline(ev), null);
    assert.equal(isAfterChallengeEnd(ev, dayAfter), false);
  });

  test("Eingaben prüfen und beschriften", () => {
    assert.deepEqual([0, 24, 120, -1].map(sanitizeReportGrace), [0, 24, 120, -1]);
    assert.deepEqual([121, -2, 1.5, "24", null, undefined].map(sanitizeReportGrace), [null, null, null, null, null, null]);
    assert.deepEqual([null, -1, 0, 1, 6, 24, 48].map(reportGraceLabel),
      ["Bis zum Abschluss, höchstens 5 Tage", "Bis zum Abschluss, höchstens 5 Tage", "Nur bis zum Ende", "1 Stunde nach dem Ende", "6 Stunden nach dem Ende", "1 Tag nach dem Ende", "2 Tage nach dem Ende"]);
    // Alte Planungen ohne das Feld und Reihen mit festen Terminen: keine Frist
    const old: Record<string, unknown> = { ...defaultSchedule("runden") };
    delete old.reportGraceHours;
    assert.equal(sanitizeSchedule(old)?.reportGraceHours, null);
    assert.equal(sanitizeSchedule({ ...defaultSchedule("termine"), reportGraceHours: 24 })?.reportGraceHours, null);
  });
});
