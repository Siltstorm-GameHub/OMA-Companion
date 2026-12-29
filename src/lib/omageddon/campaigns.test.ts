import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { compileCampaign, storyKey, type Campaign } from "./campaign";
import { GAME_VERSION } from "./data";
import type { StartedRun } from "./service";
import { testDb } from "./test-db";

const db = testDb();
const status = (r: object) => (r as { status?: number }).status;
const player = (userId: string) => db.omageddonPlayer.rows.find((r) => r.userId === userId)!;
const fill = (c: Campaign): Campaign => ({ ...c, story: "Worum es geht.", won: "Ende.", scenes: c.scenes.map((s, i) => (i ? s : { title: "Los", lines: [{ who: "oma", text: "Hallo!" }] })) });
async function publish(title: string): Promise<string> {
  const { createCampaign, getDraft, saveCampaign } = await import("./campaigns");
  const made = await createCampaign("admin", title, "kurz");
  assert.ok("id" in made);
  // Die Test-Datenbank gibt beim Anlegen keine Kennung zurück
  const id = made.id ?? (db.omageddonCampaign.rows.at(-1)!.id as string);
  const d = (await getDraft(id))!;
  assert.ok(!("error" in await saveCampaign(id, fill(d.campaign), d.stamp, true)));
  return id;
}

test("Entwurf: unsichtbar, bis er veröffentlicht ist; alte Fassungen bleiben, wie sie sind", async () => {
  const { createCampaign, deleteCampaign, getDraft, getOpenStory, getStoryVersion, listOpenStories, saveCampaign, withdrawCampaign } = await import("./campaigns");
  assert.equal(status(await createCampaign("admin", " x ", "kurz")), 400);
  await createCampaign("admin", "Erste Fahrt", "kurz");
  const id = db.omageddonCampaign.rows[0].id as string, d = (await getDraft(id))!;
  assert.deepEqual([d.status, d.version, d.changed, d.campaign.title], ["entwurf", 0, true, "Erste Fahrt"]);
  assert.equal(await getOpenStory(id), null);
  assert.equal(status(await saveCampaign(id, d.campaign, d.stamp, true)), 400, "noch nicht fertig");
  assert.equal(status(await saveCampaign(id, d.campaign, "2000-01-01T00:00:00.000Z", false)), 409, "veralteter Stand");
  const one = await saveCampaign(id, fill(d.campaign), d.stamp, true, new Date(1000));
  assert.ok(!("error" in one) && one.version === 1 && one.status === "offen");
  const two = await saveCampaign(id, { ...fill(d.campaign), title: "Zweite Fahrt" }, one.stamp, false, new Date(2000));
  assert.ok(!("error" in two) && two.version === 1);
  assert.deepEqual([(await getOpenStory(id))!.campaign.title, (await getDraft(id))!.changed], ["Erste Fahrt", true], "Mitglieder sehen den Entwurf nicht");
  const three = await saveCampaign(id, { ...fill(d.campaign), title: "Zweite Fahrt" }, two.stamp, true, new Date(3000));
  assert.ok(!("error" in three) && three.version === 2);
  assert.deepEqual([(await listOpenStories()).map((s) => s.campaign.title), (await getStoryVersion(id, 1))!.campaign.title, (await getDraft(id))!.changed], [["Zweite Fahrt"], "Erste Fahrt", false]);
  assert.equal(status(await deleteCampaign(id)), 409, "war schon veröffentlicht");
  assert.ok("ok" in await withdrawCampaign(id));
  assert.deepEqual([await getOpenStory(id), await listOpenStories()], [null, []]);
});

test("Kopieren: gleicher Inhalt als neuer Entwurf, ohne Event; Übersicht zeigt offene Änderungen", async () => {
  const { copyCampaign, getDraft, listCampaigns, saveCampaign, withdrawCampaign } = await import("./campaigns");
  assert.equal(status(await copyCampaign("admin", "gibtsnicht")), 404);
  const id = await publish("V".repeat(50)), d = (await getDraft(id))!;
  assert.equal(d.changed, false);
  const row = async () => (await listCampaigns()).find((r) => r.id === id)!;
  assert.equal((await row()).changed, false);
  assert.ok(!("error" in await saveCampaign(id, { ...d.campaign, villain: "Tante Emma", eventId: "ev1" }, d.stamp, false)));
  assert.equal((await row()).changed, true);
  assert.ok(!("error" in await copyCampaign("admin", id)));
  const copy = (await getDraft(db.omageddonCampaign.rows.at(-1)!.id as string))!;
  assert.deepEqual([copy.status, copy.version, copy.campaign.title, copy.campaign.villain, copy.campaign.eventId, copy.livePrint], ["entwurf", 0, `${"V".repeat(42)} (Kopie)`, "Tante Emma", undefined, null]);
  // Nach dem Zurückziehen geht das Bearbeiten ohne Neuladen weiter
  const back = await withdrawCampaign(id);
  assert.ok("ok" in back && !("error" in await saveCampaign(id, d.campaign, back.stamp, false)));
});

test("Lauf in einer Geschichte: eigene Stufen und Bestwert, sonst zählt nichts", async () => {
  const { startRun, finishRun, getPlayer } = await import("./service");
  const { saveCampaign, getDraft, withdrawCampaign } = await import("./campaigns");
  const story = await publish("Testlauf");
  const want = (danger = 1, id = story) => ({ hero: "oma", weapon: "needles", danger, mode: "workshop" as const, scenario: "kaffeefahrt" as const, story: id });
  assert.equal(status(await startRun("neu", want(), GAME_VERSION)), 403, "erst nach dem ersten Sieg in Kapitel 1");
  await db.omageddonPlayer.create({ data: { userId: "a", progressJson: '{"wonIn":{"kaffeefahrt":1}}' } });
  assert.equal(status(await startRun("a", want(1, "gibtsnicht"), GAME_VERSION)), 404);
  assert.equal(status(await startRun("a", want(2), GAME_VERSION)), 403);
  const before = (await getPlayer("a")).progress;
  const s = await startRun("a", want(), GAME_VERSION) as StartedRun;
  assert.ok(s.story && s.story.version === 1);
  let r!: ReturnType<typeof playBot>;
  for (let seed = 1; seed < 40; seed++) {
    r = playBot(seed, s.weapon, 14, { hero: s.hero, unlocked: s.unlocked, danger: 1, guest: s.guest, custom: compileCampaign(s.story.campaign) });
    if (r.game.win) { player("a").runSeed = seed; break; }
  }
  assert.ok(r.game.win);
  player("a").runStartedAt = new Date(Date.now() - 7 * 86_400_000);
  // Inzwischen geändert und zurückgezogen: Der angefangene Lauf zählt trotzdem
  const d = (await getDraft(story))!;
  assert.ok(!("error" in await saveCampaign(story, { ...d.campaign, length: "lang" }, d.stamp, true)));
  await withdrawCampaign(story);
  const end = await finishRun("a", s.runId, r.inputs, r.game.frame, GAME_VERSION);
  assert.ok(!("error" in end));
  assert.deepEqual([end.story, end.best, end.newBest, end.newDanger, end.fresh, end.codex, end.goals, end.newModes, end.week, end.endless], [story, r.game.score, true, 2, [], [], [], false, null, null]);
  const after = await getPlayer("a");
  assert.deepEqual({ ...after.progress, stories: {} }, before, "keine Freischaltung, kein Zähler");
  assert.deepEqual([after.progress.stories, after.bests[storyKey(story)], after.bests.haus], [{ [story]: 1 }, r.game.score, 0]);
  assert.deepEqual([db.omageddonBest.rows.length, db.omageddonTally.rows.length, db.pointTransaction.rows.length], [0, 0, 0]);
  const again = await finishRun("a", s.runId, r.inputs, r.game.frame, GAME_VERSION);
  assert.ok(!("error" in again) && !again.newBest && again.best === r.game.score);
  assert.equal(status(await startRun("a", want(), GAME_VERSION)), 404, "zurückgezogen");
});

test("Event verknüpfen: nur sichtbare und gespielte, ohne Verknüpfung keine Abfrage", async () => {
  const { createCampaign, getDraft, getOpenStory, saveCampaign } = await import("./campaigns");
  const { getStoryEvents, listPlayedEvents } = await import("./story-events");
  const startAt = new Date("2026-12-01T19:00:00Z");
  for (const e of [{ id: "ev1", title: "Finale" }, { id: "ev2", title: "Geheim", hidden: true }, { id: "ev3", title: "Reihe geheim", series: { hidden: true } }, { id: "ev4", title: "Kommt noch", status: "open" }]) await db.event.create({ data: { startAt, ...e } });
  assert.deepEqual((await listPlayedEvents()).map((e) => e.id), ["ev1"]);
  assert.deepEqual(await getStoryEvents(["ev1", "ev2", "ev3", "ev4", "weg", undefined]), { ev1: { id: "ev1", title: "Finale", startAt } });
  assert.deepEqual(await getStoryEvents([undefined]), {});
  await createCampaign("admin", "Vom Event", "kurz");
  const id = db.omageddonCampaign.rows.at(-1)!.id as string, d = (await getDraft(id))!;
  assert.ok(!("eventId" in d.campaign));
  for (const eventId of ["ev2", "ev3", "ev4", "weg"]) assert.equal(status(await saveCampaign(id, { ...fill(d.campaign), eventId }, d.stamp, true)), 400, eventId);
  assert.ok(!("error" in await saveCampaign(id, { ...fill(d.campaign), eventId: "ev1" }, d.stamp, true)));
  assert.equal((await getOpenStory(id))!.campaign.eventId, "ev1");
  assert.equal((await getDraft(id))!.changed, false);
});

test("Statistik: gespielt, geschafft und wo ohne Sieg meist Schluss war", async () => {
  const { getStoryStats, storyStatsShort } = await import("./story-stats");
  const play = async (userId: string, bestWave: number, stories: Record<string, number> = {}) => {
    await db.omageddonScenario.create({ data: { userId, scenario: storyKey("st"), bestScore: 1, bestWave } });
    await db.omageddonPlayer.create({ data: { userId, progressJson: JSON.stringify({ stories }) } });
  };
  await play("s1", 5, { st: 3 }); await play("s2", 5, { st: 1 }); await play("s3", 2); await play("s4", 4, { andere: 2 }); await play("s5", 4);
  await db.omageddonScenario.create({ data: { userId: "s1", scenario: "kaffeefahrt", bestScore: 1, bestWave: 9 } });
  const s = await getStoryStats();
  assert.deepEqual(s.st, { players: 5, winners: 2, topDanger: 3, stuckAt: 4 });
  assert.ok(!("kaffeefahrt" in s));
  assert.equal(storyStatsShort(s.st), "5 gespielt, 2 geschafft. Sonst war meist in Welle 4 Schluss");
  assert.equal(storyStatsShort({ players: 1, winners: 1, topDanger: 2, stuckAt: null }), "1 gespielt, 1 geschafft");
  assert.equal(storyStatsShort(undefined), "Noch hat sie niemand gespielt");
});
