import { test } from "node:test";
import assert from "node:assert/strict";
import { playBot } from "./bot";
import { campaignPrint, campaignProblems, campaignScenes, cleanCampaign, compileCampaign, findProblems, isSpot, kindsFor, LIMITS, maxKinds, newCampaign, parseRunKey, readCampaign, runKey, SCENE_SLOTS, scenesDone, usedSlots, type Campaign } from "./campaign";
import { GAME_VERSION } from "./data";
import { replay } from "./engine";

const ready = (part: Partial<Campaign> = {}): Campaign => {
  const c = { ...newCampaign("Testfahrt"), story: "Worum es geht.", won: "Ende.", ...part };
  c.scenes = c.scenes.map((s, i) => (i === 0 ? { title: "Los", lines: [{ who: "oma", text: "Hallo!" }] } : s));
  return cleanCampaign(c);
};

test("Eingaben: Unsinn fällt weg, zu Langes wird gekürzt, Gegner nur in passenden Wellen", () => {
  for (const raw of [null, 5, "x", [], {}, { waves: 3, scenes: [null, { lines: [7] }], bosses: "rabatto", rooms: [{}] }]) {
    const c = cleanCampaign(raw);
    assert.deepEqual([c.waves.length, c.scenes.length, c.rooms.length, c.bosses], [10, SCENE_SLOTS.length, 4, ["barista", "rabatto"]]);
    assert.ok(compileCampaign(c).waves.length === 5);
  }
  const c = cleanCampaign({
    title: "x".repeat(999), villain: "A\nB\u0000", length: "riesig", bosses: ["rabatto", "helfi"], rooms: ["mond", "garten"],
    waves: Array.from({ length: 50 }, () => ({ kinds: ["washer", "rabatto", "sock", "quatsch", "blanket", "blanket", "glitch", "gift", "toaster", "snail"], crowd: "irre", line: "y".repeat(999) })),
    eventId: "a b;", scenes: [{ title: "t", lines: Array.from({ length: 50 }, () => ({ who: "ally", text: "z".repeat(999), picture: "neustart", mood: "böse", shadow: "x" })) }],
  });
  assert.deepEqual([c.title.length, c.villain, c.length, c.bosses, c.rooms.slice(0, 2), c.waves.length], [LIMITS.title, "A B", "kurz", ["barista", "rabatto"], ["reisebus", "garten"], 10]);
  c.waves.forEach((w, i) => assert.ok(w.kinds.length <= maxKinds(i + 1) && w.kinds.every((k) => kindsFor(i + 1).includes(k)) && w.crowd === "normal"));
  assert.deepEqual(c.waves[0].kinds, ["blanket"]);
  assert.ok(!("eventId" in c));
  assert.equal(c.scenes[0].lines.length, LIMITS.lines);
  assert.deepEqual(c.scenes[0].lines[0], { who: "erzaehler", text: "z".repeat(LIMITS.text) });
  assert.deepEqual(cleanCampaign(c), c, "zweimal lesen ändert nichts");
  assert.deepEqual(readCampaign(JSON.stringify(c)), c);
  assert.deepEqual(readCampaign("{"), newCampaign());
  assert.ok(JSON.stringify(c).length < LIMITS.json);
});

test("Größte erlaubte Kampagne passt durch die Anfrage", () => {
  const w = "€".repeat(LIMITS.text);
  const c = cleanCampaign({ ...newCampaign(w), story: w + w, won: w + w, scenes: SCENE_SLOTS.map(() => ({ title: w, lines: Array.from({ length: 8 }, () => ({ who: "kleinholz", text: w, mood: "level" })) })), waves: newCampaign().waves.map((x) => ({ ...x, line: w, by: w })) });
  assert.ok(JSON.stringify({ campaign: c }).length < LIMITS.json);
});

test("Veröffentlichen: sagt, was fehlt, und verrät ALLY nicht", () => {
  assert.deepEqual(campaignProblems(ready(), true), []);
  assert.equal(campaignProblems(newCampaign(), true).length, 4);
  const spoiler = ready({ won: "ALLY winkt den Allies zu." });
  assert.deepEqual([campaignProblems(spoiler, true).length, campaignProblems(spoiler, false).length], [1, 0]);
  assert.equal(campaignProblems(ready({ won: "Alle Old Masters Allies feiern." }), true).length, 0);
});

test("Was fehlt, führt an die richtige Stelle", () => {
  const c = ready({ won: "" });
  c.scenes[1] = { title: "", lines: [{ who: "oma", text: "Da!" }, { who: "oma", text: "" }] };
  assert.deepEqual(findProblems(c, true).map((p) => [p.spot, p.field]), [["s4", "scene-title"], ["s4", "line-1"], ["ssieg", "won"]]);
  const at = (part: Partial<Campaign>) => findProblems(ready(part), true).map((p) => p.spot);
  assert.deepEqual([at({ won: "ALLY!" }), at({ villain: "ALLY" })], [["ssieg"], ["daten"]]);
  assert.deepEqual(at({ waves: newCampaign().waves.map((w, i) => ({ ...w, line: i === 2 ? "ALLY kommt" : "" })) }), ["w3"]);
  assert.deepEqual(at({ waves: newCampaign().waves.map((w, i) => ({ ...w, line: i === 8 ? "ALLY kommt" : "" })) }), ["daten"], "kurze Kampagne: Welle 9 ist nicht zu sehen");
  for (const c2 of [newCampaign(), c]) for (const p of findProblems(c2, true)) assert.ok(isSpot(p.spot, c2.length));
  assert.deepEqual(["w5", "w6", "s6", "r1", "r2", "ssieg", "x", null].map((v) => isSpot(v, "kurz")), [true, false, false, true, false, true, false, false]);
});

test("Fingerabdruck und Zähler", () => {
  const c = ready();
  assert.equal(campaignPrint(c), campaignPrint(readCampaign(JSON.stringify(c))));
  assert.equal(campaignPrint({ ...c, title: `${c.title} ` }), campaignPrint(c), "Leerzeichen am Rand zählen nicht");
  assert.notEqual(campaignPrint({ ...c, title: "Anders" }), campaignPrint(c));
  assert.deepEqual([scenesDone(c), scenesDone({ ...c, length: "lang" })], [[1, 4], [1, 7]]);
});

test("Kurz und lang: Wellen, Szenen und Endgegner an festen Plätzen", () => {
  for (const [length, n, bosses] of [["kurz", 5, ["mixer"]], ["lang", 10, ["mixer", "rabatto"]]] as const) {
    const c = ready({ length, bosses: ["mixer", "rabatto"] }), s = compileCampaign(c);
    assert.equal(s.waves.length, n);
    assert.deepEqual(s.waves.flatMap((w) => w.boss ?? []), bosses);
    assert.equal(usedSlots(length).length, length === "kurz" ? 4 : 7);
    assert.deepEqual(campaignScenes(c).map((x) => x.at), [1], "leere Szenen fallen weg");
  }
});

test("Kennung im Lauf: hin und zurück, sonst nichts", () => {
  assert.deepEqual(parseRunKey(runKey("cm4abc", 12)), { id: "cm4abc", version: 12 });
  for (const x of ["haus", "endlos", "w:", "w:a", "w:a@", "w:a@b", "w:a b@1", "x w:a@1"]) assert.equal(parseRunKey(x), null, x);
});

test("Server spielt Workshop-Läufe gleich nach. Geändert? Dann GAME_VERSION erhöhen und den Fingerabdruck anpassen", () => {
  const voll = newCampaign().waves.map((w, i) => ({ ...w, kinds: kindsFor(i + 1).slice(-maxKinds(i + 1)), crowd: "voll" as const }));
  const cases = [ready(), ready({ bosses: ["mixer", "rabatto"], rooms: ["garten", "keller", "kueche", "wohnzimmer"] }), ready({ length: "lang", waves: voll })];
  const print = cases.map((c, i) => {
    const setup = { hero: "oma" as const, unlocked: [], danger: 1 + i * 2, custom: compileCampaign(c) };
    const { game, inputs } = playBot(50 + i, "needles", 14, setup);
    const again = replay(50 + i, "needles", inputs, game.frame, { ...setup, custom: compileCampaign(readCampaign(JSON.stringify(c))) });
    assert.deepEqual([again.score, again.frame, again.win], [game.score, game.frame, game.win]);
    return `${game.score}/${game.frame}`;
  }).join(" ");
  assert.deepEqual({ version: GAME_VERSION, print }, { version: 18, print: "8815/12648 13296/10992 123175/27422" });
});

test("Probespielen ab einer Welle: Testspieler hört am Küchentisch davor auf", () => {
  const setup = { hero: "oma" as const, unlocked: [], custom: compileCampaign(ready()) };
  const { game, inputs } = playBot(3, "needles", 10, setup, 4);
  assert.deepEqual([game.phase, game.wave], ["shop", 3]);
  assert.equal(replay(3, "needles", inputs, game.frame, setup).phase, "shop");
});
