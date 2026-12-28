import { test } from "node:test";
import assert from "node:assert/strict";
import { codex } from "./codex";
import { HEROES } from "./data";
import { cleanHeroTexts, defaultHeroText, HERO_TEXT_LIMITS, heroText, parseHeroTexts, USER_HEROES } from "./hero-texts";
import { testDb } from "./test-db";
import { EMPTY_PROGRESS } from "./unlocks";

const db = testDb();

test("Nur User-Figuren, gekürzt, ohne Leeres und ohne Unverändertes", () => {
  assert.deepEqual(USER_HEROES, ["erle", "siltstorm", "kleinholz"]);
  for (const id of USER_HEROES) for (const [k, v] of Object.entries(defaultHeroText(id))) assert.ok(v.length <= HERO_TEXT_LIMITS[k as "text"], `${id} ${k}: Text im Spiel passt ins Feld`);
  for (const raw of [null, 3, "x", [], { erle: null }, { erle: 5 }]) assert.deepEqual(cleanHeroTexts(raw), {});
  assert.deepEqual(cleanHeroTexts({ oma: { text: "Neu" }, erle: { text: HEROES.erle.text, lore: "  A\n B ", note: " ", name: "X", stats: {} }, siltstorm: { text: "y".repeat(500) } }), { erle: { lore: "A B" }, siltstorm: { text: "y".repeat(HERO_TEXT_LIMITS.text) } });
  assert.deepEqual(parseHeroTexts("{"), {});
  assert.deepEqual(heroText("erle", { erle: { lore: "A" } }), { ...defaultHeroText("erle"), lore: "A" });
});

test("Kodex zeigt den angepassten Text", () => {
  const erle = (texts = {}) => codex({ ...EMPTY_PROGRESS, runs: 1 }, "geheim", texts).find((e) => e.key === "figuren/erle")!;
  assert.deepEqual([erle({ erle: { lore: "Neu", note: "Ha" } }).text, erle({ erle: { lore: "Neu", note: "Ha" } }).note, erle().text], ["Neu", "Ha", defaultHeroText("erle").lore]);
});

test("Speichern: je Figur, zurück auf den ursprünglichen Text, ALLY bleibt geheim", async () => {
  const { getHeroTexts, saveHeroText } = await import("./hero-texts-store");
  assert.deepEqual(await getHeroTexts(), {});
  await saveHeroText("erle", { ...defaultHeroText("erle"), text: "Neu" });
  await saveHeroText("kleinholz", { ...defaultHeroText("kleinholz"), note: "Gleich." });
  assert.deepEqual(await getHeroTexts(), { erle: { text: "Neu" }, kleinholz: { note: "Gleich." } });
  assert.ok("error" in await saveHeroText("oma", { text: "Neu" }));
  assert.ok("error" in await saveHeroText("erle", { text: "Freund von ALLY" }));
  await saveHeroText("erle", defaultHeroText("erle"));
  assert.deepEqual(await getHeroTexts(), { kleinholz: { note: "Gleich." } });
  assert.equal(db.botConfig.rows.length, 1);
});
