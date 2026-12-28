import { test } from "node:test";
import assert from "node:assert/strict";
import { testDb } from "./test-db";

const db = testDb();
const sent: string[] = [];

test("Monatsabschluss: Platz 1–10 und Teilnahme genau einmal, Dezember und laufender Monat nicht", async () => {
  const { finalizeDueOmageddonSeasons } = await import("./ranking");
  for (const season of ["2026-12", "2027-01", "2027-02", "all"]) {
    // Platz 1 und 2 gleichauf: u0 war früher da
    for (let i = 0; i < 12; i++) db.omageddonBest.rows.push({ userId: `u${i}`, season, score: i < 2 ? 5000 : 5000 - i, wave: 9, hero: "oma", reachedAt: new Date(1000 + i) });
  }
  const notify = (async (_ids: string[], _topic: string, m: { body?: string }) => { sent.push(m.body ?? ""); }) as unknown as Parameters<typeof finalizeDueOmageddonSeasons>[1];
  const now = new Date("2027-02-01T06:50:00Z");
  assert.deepEqual(await finalizeDueOmageddonSeasons(new Date("2027-01-31T06:50:00Z"), notify), []);
  assert.deepEqual(await finalizeDueOmageddonSeasons(now, notify), ["2027-01"]);
  assert.deepEqual(await finalizeDueOmageddonSeasons(now, notify), []);
  const got = (id: string) => { const u = db.user.rows.find((r) => r.id === id)!; return [u.points, u.rankPoints]; };
  assert.deepEqual(["u0", "u1", "u2", "u3", "u9", "u10"].map(got), [[170, 10], [120, 9], [70, 8], [20, 7], [20, 1], [20, 0]]);
  assert.equal(sent.length, 10);
  assert.ok(sent[0].includes("150 Münzen und 10 Rang-Punkte") && sent[3].includes("Belohnung: 7 Rang-Punkte."));
});
