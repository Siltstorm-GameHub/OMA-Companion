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
