// Musik: Noten passen zusammen, und die Musik folgt dem Spiel

import { test } from "node:test";
import assert from "node:assert/strict";
import { ROOMS, SCENARIO_IDS, SCENARIOS, type EnemyKind, type RoomId } from "@/lib/omageddon/data";
import { OmageddonEngine } from "@/lib/omageddon/engine";
import { isDrum, RATE, render, rootFor, SAMPLES } from "./instruments";
import { barNotes, chordAt, ROOM_MUSIC, sceneOf, SONGS, timeOf, type SongId } from "./songs";

const IDS = Object.keys(SONGS) as SongId[];

test("Jeder Takt ist voll, hat einen Akkord, und lange Töne passen meistens dazu", () => {
  for (const id of IDS) {
    const s = SONGS[id];
    assert.equal(s.chords.length, s.tune.length, id);
    let strong = 0, fits = 0;
    s.tune.forEach((bar, b) => {
      assert.equal(bar.length, s.beats, `${id}, Takt ${b + 1}`);
      bar.forEach((n, at) => {
        if (typeof n !== "number" || (at % 4 && bar[at + 1] !== "-")) return;
        strong++;
        const tones = chordAt(s, b, at);
        // Im Jazz klingen auch None und Tredezime zum Akkord
        if (tones.includes(n % 12) || (s.style === "cafe" && [2, 9].includes((n - tones[0] + 120) % 12))) fits++;
      });
    });
    assert.ok(fits / strong > 0.9, `${id}: ${fits} von ${strong}`);
  }
});

test("Alle Töne sind spielbar, mehr Stufen heißt mehr Töne", () => {
  const known = new Set(SAMPLES.map((s) => s.id + s.root));
  for (const id of IDS) for (const key of [-3, 0, 2]) for (const part of [1, 2, 3]) {
    const counts = [1, 2, 3, 4].map((level) => {
      let n = 0;
      for (let bar = 0; bar < SONGS[id].tune.length; bar++) for (const x of barNotes(SONGS[id], bar, { level, odd: 1, key, part })) {
        n++;
        assert.ok(x.at >= 0 && x.at < SONGS[id].beats && x.len > 0 && x.vol > 0 && x.vol < 1.2, `${id} ${x.inst}`);
        const root = rootFor(x.inst, x.note);
        assert.ok(known.has(x.inst + root));
        assert.ok(isDrum(x.inst) || Math.abs(x.note - root) <= 9, `${id}: ${x.inst} ${x.note} zu weit weg`);
      }
      return n;
    });
    if (SONGS[id].style !== "none" && id !== "tisch") assert.ok(counts[3] > counts[0], id);
  }
});

test("Swing bleibt im Takt und läuft nie rückwärts", () => {
  for (const id of IDS) {
    const s = SONGS[id];
    let last = -1;
    for (let at = 0; at <= s.beats; at += 0.5) { const t = timeOf(s, at, 1); assert.ok(t > last); last = t; }
    assert.ok(Math.abs(last - s.beats * s.step) < 1e-9);
  }
});

test("Klänge sind sauber: nicht übersteuert, kein Knacken am Ende", () => {
  for (const s of SAMPLES) {
    const { data } = render(s);
    let peak = 0;
    for (const v of data) { assert.ok(Number.isFinite(v)); peak = Math.max(peak, Math.abs(v)); }
    assert.ok(peak > 0.1 && peak < 1 && data.length < RATE * 3.1, s.id);
    assert.ok(Math.abs(data[data.length - 1]) < 0.001, s.id);
    // Jede Tonhöhe ist gleich zu Beginn gut zu hören, auch ganz oben
    let loud = 0;
    for (let i = 0; i < RATE * 0.35; i++) loud += (data[i] ?? 0) ** 2;
    assert.ok(isDrum(s.id) || Math.sqrt(loud / (RATE * 0.35)) > 0.09, `${s.id} ${s.root} zu leise`);
  }
});

test("Die Musik folgt Raum, Zeit, Leben und Endgegner", () => {
  assert.deepEqual(Object.keys(ROOM_MUSIC).sort(), Object.keys(ROOMS).sort());
  const g = new OmageddonEngine(3, "needles");
  assert.deepEqual([sceneOf(g, false).song, sceneOf(g, false).level, sceneOf(g, true).soft], ["haus", 1, true]);
  g.waveTicks = 500;
  g.hp = 1;
  assert.deepEqual([sceneOf(g, false).level, sceneOf(g, false).low], [4, true]);
  // Countdown erst ab 5 Sekunden und nur in der Welle
  assert.equal(sceneOf(g, false).close, false);
  g.waveTicks = 300;
  assert.equal(sceneOf(g, false).close, true);
  g.phase = "shop";
  assert.deepEqual([sceneOf(g, false).song, sceneOf(g, false).low, sceneOf(g, false).close], ["tisch", false, false]);
  g.phase = "lost";
  assert.equal(sceneOf(g, false).song, "ende");
  for (const scenario of SCENARIO_IDS) {
    const { waves } = SCENARIOS[scenario], run = new OmageddonEngine(3, "needles", { hero: "oma", unlocked: [], scenario });
    waves.forEach((w, i) => {
      Object.assign(run, { wave: i + 1, phase: "wave", waveTicks: 3000, waveLength: 3000 });
      const want = w.boss ? (i < 9 ? "boss" : scenario === "haus" ? "helfi" : "rabatto") : ROOM_MUSIC[w.room as RoomId].song;
      assert.equal(sceneOf(run, false).song, want);
    });
    const parts = (kinds: [EnemyKind, number][]) => kinds.map(([kind, mode]) => { (run as unknown as { boss: unknown }).boss = { kind, mode, hp: 5, maxHp: 9 }; return sceneOf(run, false).part; });
    assert.deepEqual(parts(scenario === "haus" ? [["helfi", 0], ["helfi", 1], ["boss", 0]] : [["rabatto", 0], ["rabatto", 1], ["sellout", 0]]), [1, 2, 3]);
  }
});
