import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import { testDb } from "@/lib/omageddon/test-db";
import { OmageddonEngine } from "@/lib/omageddon/engine";
import { EMPTY_PROGRESS, isDone, isScenarioOpen, parseProgress, UNLOCKS, visibleScenarios } from "@/lib/omageddon/unlocks";
import { checkDraft, goalStatus, metricEnemy, MONTH_METRICS, monthMetric, monthTarget, runAmount, SPECIAL_METRICS, UNLOCKABLES, type GoalDraft } from "./rules";

const NOW = new Date("2027-01-10T12:00:00Z"), later = (d: number) => new Date(NOW.getTime() + d * 86_400_000);
// Erst die Datenbank im Speicher, dann der Service: Er holt sie sich beim Laden
const db = testDb();
let api: typeof import("./service");
before(async () => { api = await import("./service"); });
beforeEach(() => { for (const t of [db.gameGoal, db.gameGoalReward, db.omageddonTally, db.user]) t.rows.length = 0; });

const draft = (over: Partial<GoalDraft> = {}): GoalDraft => ({ title: "ALLY neu starten", text: "", metric: "kind:helfi", target: 3, unlocks: ["app:ally"], startAt: later(-1), endAt: null, ...over });
const run = (defeated: OmageddonEngine["defeated"], kills = 100): OmageddonEngine => {
  const g = new OmageddonEngine(1, "needles", { hero: "oma", unlocked: [], danger: 1, scenario: "kaffeefahrt" });
  return Object.assign(g, { defeated, kills, coinsTotal: 50, flawlessWaves: 2, wave: 6 });
};
const play = async (user: string, g: OmageddonEngine, at = NOW) => { await api.recordRun(db as never, user, g, at); return api.goalsAfterRun(g, at); };
const notes: { ids: string[]; title: string; body?: string | null }[] = [];
const notify = (async (ids: string[], _t: string, m: { title: string; body?: string | null }) => { notes.push({ ids, title: m.title, body: m.body }); }) as never;
beforeEach(() => { notes.length = 0; });
const addUser = (id: string, over = {}) => db.user.create({ data: { id, points: 0, ...over } });

test("Was ein Lauf beiträgt: Endgegner mit zwei Gestalten zählen einmal", () => {
  const g = run({ boss: 2, helfi: 1, sellout: 1, mixer: 1, bug: 90 });
  assert.deepEqual(["kind:helfi", "kind:rabatto", "kind:mixer", "kind:bug", "bosses", "kills", "waves", "coins", "flawless", "quatsch"].map((m) => runAmount(m, g)), [3, 1, 1, 90, 5, 100, 5, 50, 2, 0]);
  g.phase = "won";
  assert.equal(runAmount("waves", g), 6);
  assert.ok(SPECIAL_METRICS.every((m) => !m.key.startsWith("kind:") || metricEnemy(m.key)));
});

test("Monatsziele wechseln reihum und wachsen mit den Vormonaten", () => {
  for (const game of ["blocks", "omageddon"] as const) {
    const n = MONTH_METRICS[game].length, seen = Array.from({ length: n }, (_, i) => monthMetric(game, `2027-0${i + 1}`).key);
    assert.equal(new Set(seen).size, n);
  }
  const m = monthMetric("omageddon", "2027-01");
  assert.equal(monthTarget(m, [0, 0, 0]), m.min);
  assert.equal(monthTarget(m, [100_000, 0, 0]), 110_000);
});

test("Prüfung der Eingaben und Status", () => {
  assert.equal(checkDraft(draft()), null);
  for (const bad of [{ title: " " }, { metric: "kind:boss" }, { target: 0 }, { target: 1.5 }, { unlocks: [] }, { unlocks: ["quatsch"] }, { endAt: later(-2) }]) assert.ok(checkDraft(draft(bad)), JSON.stringify(bad));
  assert.equal(new Set(UNLOCKABLES.map((u) => u.key)).size, UNLOCKABLES.length);
  const g = { published: true, startAt: later(-1), endAt: null as Date | null, reachedAt: null as Date | null };
  assert.deepEqual([g, { ...g, published: false }, { ...g, startAt: later(1) }, { ...g, endAt: NOW }, { ...g, endAt: NOW, reachedAt: NOW }].map((x) => goalStatus(x, NOW)), ["läuft", "entwurf", "bald", "beendet", "geschafft"]);
});

test("Special-Ziel: sammelt Beiträge, schaltet einmal frei, meldet Start und Erfolg je einmal", async () => {
  await addUser("a"); await addUser("b"); await addUser("weg", { leftServerAt: NOW });
  assert.equal(await api.saveSpecialGoal(draft(), true, null, NOW), null);
  const id = db.gameGoal.rows[0].id as string;
  assert.deepEqual([await api.announceSpecialGoals(NOW, notify), await api.announceSpecialGoals(NOW, notify)], [1, 0]);
  assert.deepEqual(notes[0].ids, ["a", "b"]);

  assert.deepEqual((await play("a", run({ boss: 2 }))).map((x) => [x.added, x.total, x.reached]), [[2, 2, false]]);
  assert.deepEqual(await play("b", run({ bug: 5 })), [], "ohne Beitrag keine Anzeige");
  assert.deepEqual(await api.getCommunityUnlocks(), []);
  const [view] = api.specialViews(await api.loadSpecials(NOW), "a", NOW);
  assert.deepEqual([view.total, view.mine, view.percent, view.contributors, view.status], [2, 2, 66, 1, "läuft"]);

  assert.equal((await play("b", run({ boss: 1 })))[0].reached, true);
  assert.deepEqual(await api.getCommunityUnlocks(), ["app:ally"]);
  assert.deepEqual(await play("a", run({ boss: 1 })), [], "danach zählt nichts mehr");
  assert.deepEqual([await api.announceSpecialGoals(NOW, notify), await api.announceSpecialGoals(NOW, notify)], [1, 0]);
  assert.match(notes[1].body!, /noch nicht in der App/);

  assert.ok(await api.deleteSpecialGoal(id), "geschaffte Ziele bleiben");
  assert.equal(await api.saveSpecialGoal(draft({ title: "Neuer Titel", target: 999, unlocks: ["app:blocky"] }), true, id, NOW), null);
  assert.deepEqual([db.gameGoal.rows[0].title, db.gameGoal.rows[0].target, await api.getCommunityUnlocks()], ["Neuer Titel", 3, ["app:ally"]]);
  assert.deepEqual([(await api.loadSpecials(later(6))).length, (await api.loadSpecials(later(8))).length], [1, 0]);
});

test("Special-Ziel: ALLYs Name bleibt verborgen, bis das Ziel Kapitel 2 öffnet", async () => {
  await addUser("a");
  await api.saveSpecialGoal(draft({ title: "Wer ist ALLY?", unlocks: ["scenario:haus"] }), true, null, NOW);
  const views = async () => api.specialViews(await api.loadSpecials(NOW), null, NOW, await api.getCommunityUnlocks());
  await api.announceSpecialGoals(NOW, notify);
  const [before] = await views();
  assert.ok(!/ALLY/.test(JSON.stringify([before.title, before.text, before.unit, before.labels, notes[0]])), JSON.stringify(before));
  assert.deepEqual(before.labels, ["Kampagne „The Rise of ???“"]);
  assert.deepEqual((await play("a", run({ boss: 3 })))[0].unlocks, ["Kampagne „The Rise of ALLY“"]);
  await api.announceSpecialGoals(NOW, notify);
  const [after] = await views();
  assert.equal(after.title, "Wer ist ALLY?");
  assert.match(notes[1].body!, /The Rise of ALLY/);
});

test("Special-Ziel: Entwurf, Zukunft und Ende zählen nicht; Ändern, Beenden, Löschen", async () => {
  await api.saveSpecialGoal(draft({ title: "Entwurf" }), false, null, NOW);
  await api.saveSpecialGoal(draft({ title: "Bald", startAt: later(2) }), true, null, NOW);
  await api.saveSpecialGoal(draft({ title: "Vorbei", startAt: later(-3), endAt: later(-1) }), true, null, NOW);
  assert.deepEqual(await play("a", run({ boss: 3 })), []);
  assert.equal(await api.announceSpecialGoals(NOW, notify), 0);
  assert.deepEqual(api.specialViews(await api.loadSpecials(NOW), null, NOW).map((x) => x.title), ["Bald", "Vorbei"]);

  const id = db.gameGoal.rows[0].id as string;
  await api.saveSpecialGoal(draft({ target: 10 }), true, id, NOW);
  await play("a", run({ boss: 4 }));
  assert.match((await api.saveSpecialGoal(draft({ metric: "kills" }), true, id, NOW))!, /schon Beiträge/);
  assert.equal(await api.endSpecialGoal(id, NOW), null);
  assert.ok(await api.endSpecialGoal(id, NOW));
  await api.saveSpecialGoal(draft({ target: 4, endAt: later(3) }), true, id, NOW);
  assert.deepEqual(await api.getCommunityUnlocks(), ["app:ally"], "kleinere Zielhöhe schließt es ab");

  const other = db.gameGoal.rows[1].id as string;
  db.omageddonTally.rows.push({ scope: other, metric: "kind:helfi", userId: "a", amount: 1 });
  assert.equal(await api.deleteSpecialGoal(other), null);
  assert.equal(db.omageddonTally.rows.filter((r) => r.scope === other).length, 0);
});

test("Freischaltungen gelten für alle und landen nicht im gespeicherten Fortschritt", () => {
  const u = UNLOCKS.find((x) => x.kind === "hero")!, p = parseProgress(null, [u.id, "scenario:haus"]);
  assert.ok(isDone(u, p) && !isDone(u, EMPTY_PROGRESS));
  assert.deepEqual([visibleScenarios(false), visibleScenarios(false, p)], [["kaffeefahrt"], ["kaffeefahrt", "haus"]]);
  assert.deepEqual([isScenarioOpen("haus", p, false), isScenarioOpen("haus", { ...p, wonIn: { kaffeefahrt: 1 } }, false)], [false, true], "danach gilt die Reihenfolge der Kapitel");
  assert.deepEqual(parseProgress('{"community":["app:ally"],"runs":2}').community, []);
});

test("Monatsziel: zahlt jede Stufe genau einmal, auch an Nachzügler, nur an Mitwirkende", async () => {
  for (const id of ["a", "b", "c"]) await addUser(id);
  await addUser("geloescht", { deletedAt: NOW });
  assert.deepEqual(await api.settleMonthGoals(new Date("2026-12-28T12:00:00Z"), notify), [], "vor Januar 2027 nichts");
  const metric = monthMetric("omageddon", "2027-01").key, min = monthMetric("omageddon", "2027-01").min;
  const add = (userId: string, amount: number) => db.omageddonTally.rows.push({ scope: "2027-01", metric, userId, amount });
  add("a", min * 0.5); add("geloescht", 1);
  const coins = () => Object.fromEntries(db.user.rows.map((u) => [u.id, u.points]));
  await api.settleMonthGoals(NOW, notify); await api.settleMonthGoals(NOW, notify);
  assert.deepEqual(coins(), { a: 25, b: 0, c: 0, geloescht: 0 });
  add("b", min);
  await api.settleMonthGoals(NOW, notify); await api.settleMonthGoals(NOW, notify);
  assert.deepEqual(coins(), { a: 100, b: 100, c: 0, geloescht: 0 });
  assert.deepEqual(notes.map((n) => n.ids.length), [1, 2]);
  assert.equal(db.gameGoal.rows.filter((g) => g.kind === "month").length, 2, "je Spiel ein Ziel");
});
