import { test } from "node:test";
import assert from "node:assert/strict";
import { newCampaign, type Campaign } from "@/lib/omageddon/campaign";
import type { Draft } from "@/lib/omageddon/campaigns";
import { DraftStore, openDraft, type Answer, type SaveFn } from "./draft";

const draft = (id = "a", stamp = "1"): Draft => ({ id, status: "entwurf", version: 0, stamp, campaign: newCampaign("Fahrt"), changed: true, livePrint: null });
function server(answer?: (n: number) => Answer | undefined) {
  const calls: { title: string; stamp: string; publish: boolean }[] = [], waiting: (() => void)[] = [];
  let open = 0, most = 0;
  const save: SaveFn = async (_, c: Campaign, stamp, publish) => {
    calls.push({ title: c.title, stamp, publish });
    const n = calls.length;
    most = Math.max(most, ++open);
    await new Promise<void>((r) => waiting.push(r));
    open--;
    return answer?.(n) ?? { ok: true, data: { stamp: `${n + 1}`, version: publish ? 1 : 0, status: publish ? "offen" : "entwurf" } };
  };
  return { save, calls, next: async () => { waiting.shift()?.(); await new Promise((r) => setImmediate(r)); }, most: () => most };
}

test("Speichern: nie zwei Anfragen zugleich, Weiterschreiben geht nicht verloren", async () => {
  const s = server(), d = new DraftStore("a", draft(), s.save);
  d.change({ title: "Eins" }, "t");
  const done = d.flush();
  d.change({ title: "Zwei" }, "t");
  await s.next();
  assert.equal(d.get().dirty, true);
  await s.next();
  assert.equal(await done, true);
  assert.deepEqual([s.calls, s.most(), d.get().dirty, d.get().stand.stamp], [[{ title: "Eins", stamp: "1", publish: false }, { title: "Zwei", stamp: "2", publish: false }], 1, false, "3"]);
  assert.equal(await d.flush(), true);
  assert.equal(s.calls.length, 2, "nichts zu tun");
});

test("Rückgängig: Tippen im selben Feld ist ein Schritt, Löschen ein eigener", () => {
  let t = 10_000;
  const d = new DraftStore("a", draft(), server().save, () => t);
  for (const title of ["F", "Fa", "Fah"]) { t += 100; d.change({ title }, "t"); }
  t += 5000;
  d.change({ title: "Fahrt ins Blaue" }, "t");
  d.change({ villain: "Tante Emma" });
  assert.equal(d.get().undos, 3);
  const seen = [0, 1, 2].map(() => { d.undo(); return [d.get().campaign.title, d.get().campaign.villain]; });
  assert.deepEqual(seen, [["Fahrt ins Blaue", "RABATTO"], ["Fah", "RABATTO"], ["Fahrt", "RABATTO"]]);
  d.undo();
  assert.deepEqual([d.get().undos, d.get().campaign.title], [0, "Fahrt"]);
  void d.flush();
});

test("Fehler: Entwurf bleibt erhalten; hat jemand anderes gespeichert, wird nichts überschrieben", async () => {
  const s = server((n) => (n === 1 ? { ok: false, error: "Keine Verbindung", stale: false } : n === 3 ? { ok: false, error: "Geändert", stale: true } : undefined)), d = new DraftStore("a", draft(), s.save);
  d.change({ title: "Eins" });
  let p = d.flush(); await s.next();
  assert.deepEqual([await p, d.get().dirty, d.get().error?.stale, d.get().campaign.title], [false, true, false, "Eins"]);
  p = d.flush(); await s.next();
  assert.deepEqual([await p, d.get().error], [true, null]);
  d.change({ title: "Zwei" });
  p = d.flush(); await s.next();
  assert.deepEqual([await p, d.get().error?.stale], [false, true]);
  d.change({ title: "Drei" });
  assert.deepEqual([await d.flush(), await d.publish(), s.calls.length], [false, false, 3]);
});

test("Wieder öffnen: der neuere Stand gewinnt, Ungespeichertes bleibt", async () => {
  const s = server(), one = openDraft(draft("x", "5"), s.save);
  assert.equal(openDraft(draft("x", "4"), s.save), one, "alte Seite über die Zurück-Taste");
  assert.notEqual(openDraft(draft("x", "6"), s.save), one, "jemand anderes war schneller");
  const two = openDraft(draft("x", "6"), s.save);
  two.change({ title: "Neu" });
  assert.equal(openDraft(draft("x", "7"), s.save), two);
  const p = two.publish(); await s.next();
  assert.deepEqual([await p, two.get().stand.status, two.get().livePrint !== null, two.get().dirty], [true, "offen", true, false]);
});
