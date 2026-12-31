import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { isOwnTimeEvent, ownTimeText } from "./own-time";

const startAt = new Date("2026-11-01T18:00:00Z");
const week = new Date("2026-11-08T18:00:00Z");
const base = { startAt, endAt: week as Date | null, format: "coop_stats" as string | null, game: null as string | null, teamMode: false };
const challenge = { scheduleMode: "runden", fixedGame: null };

describe("Challenge erkennen", () => {
  test("Wertungsformate über mehr als 24 Stunden", () => {
    for (const format of ["ffa", "coop_stats", "avg_stats"]) assert.equal(isOwnTimeEvent({ ...base, format }), true);
    assert.equal(isOwnTimeEvent({ ...base, endAt: null }), false);
    assert.equal(isOwnTimeEvent({ ...base, endAt: new Date("2026-11-01T22:00:00Z") }), false);
  });

  test("nicht bei festen Gegnern, Teams, OMA Blocks oder ohne Format", () => {
    for (const format of ["single_elimination", "round_robin", "liga", "group_knockout"]) {
      assert.equal(isOwnTimeEvent({ ...base, format }), false);
      assert.equal(isOwnTimeEvent({ ...base, format, series: challenge }), false);
    }
    assert.equal(isOwnTimeEvent({ ...base, teamMode: true }), false);
    assert.equal(isOwnTimeEvent({ ...base, game: "OMA Blocks" }), false);
    assert.equal(isOwnTimeEvent({ ...base, format: null }), false);
  });

  test("Challenge-Runde auch ohne Format, dann ohne Hinweis aufs Melden", () => {
    assert.equal(isOwnTimeEvent({ ...base, format: null, series: challenge }), true);
    assert.doesNotMatch(ownTimeText({ endAt: week, format: null, deadline: null }), /Screenshot/);
  });

  test("Hinweis nennt das Ende und getrennt davon die Meldefrist", () => {
    const text = (deadline: Date | null) => ownTimeText({ endAt: week, format: "ffa", deadline });
    assert.match(text(null), /bis .*8\. Nov.*19:00 Uhr\..*auch danach noch, bis die Challenge abgeschlossen wird/);
    assert.match(text(new Date("2026-11-10T18:00:00Z")), /8\. Nov.*Ergebnis kannst du bis .*10\. Nov.*19:00 Uhr/);
    assert.match(text(week), /Bis dahin meldest du auch dein Ergebnis/);
  });
});
