import { test } from "node:test";
import assert from "node:assert/strict";
import { SCENARIO_IDS, SCENARIOS } from "./data";
import { loadSeen, saveSeen, sceneRoom, STORY, type SceneAt } from "./story";

test("Jede Kampagne erzählt an jedem neuen Ort, vor den Endgegnern und nach dem Sieg", () => {
  for (const id of SCENARIO_IDS) {
    const { waves } = SCENARIOS[id];
    const want: SceneAt[] = waves.flatMap((w, i) => (i === 0 || w.boss || w.room !== waves[i - 1].room ? [i + 1] : []));
    assert.deepEqual(STORY[id].map((s) => s.at), [...want, "sieg"], id);
    for (const s of STORY[id]) {
      assert.ok(s.title && s.lines.length >= 2 && s.lines.length <= (s.at === "sieg" ? 8 : 6) && sceneRoom(id, s.at));
      // Hilde, Rosi, Gerda und Mia kommen in den Kapiteln nicht vor
      for (const l of s.lines) assert.ok(!["hilde", "rosi", "gerda", "mia"].includes(l.who), l.text);
      for (const l of s.lines) for (const text of [l.text, l.shadow ?? ""]) assert.ok(text.length <= 150, `zu lang für eine Sprechblase: ${text}`);
      // Wie ALLY nach dem Neustart aussieht, verrät erst das Community-Ziel
      for (const l of s.lines) assert.ok(!/Hoodie/.test(l.shadow ?? l.text), l.text);
    }
  }
});

test("Gesehene Szenen: je Mitglied gemerkt, Unsinn fällt weg", () => {
  const m = new Map<string, string>(), store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  saveSeen(store, "a", ["haus/1"]);
  assert.deepEqual([loadSeen(store, "a"), loadSeen(store, "b")], [["haus/1"], []]);
  for (const raw of ["{", "5", "null", '[1,"haus/1"]']) { m.set("omageddon-geschichte-a", raw); assert.ok(loadSeen(store, "a").every((x) => typeof x === "string")); }
});
