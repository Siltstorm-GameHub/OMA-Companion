import assert from "node:assert/strict";
import { test } from "node:test";
import { berlinDay, DEFAULT_AUTOPILOT, GROUPS, parseAutopilot, cleanStockEdit, pauseEnd, planAutopilot, resolveStock, STOCK, stockHash, type AutoPost, type Planned } from "./autopilot";
import { openPlaceholders } from "./plan";
import { sanitizeSlides } from "./types";
import { withKeys } from "./series";

const now = new Date("2027-01-10T12:00:00Z"); // Sonntag
const settings = { ...DEFAULT_AUTOPILOT, on: true, byId: "a", games: false };
const plan = (over: Partial<Parameters<typeof planAutopilot>[0]> = {}) => planAutopilot({ now, settings, posts: [], approved: STOCK, used: new Set(), free: () => null, ...over });
const asPosts = (list: Planned[]): AutoPost[] => list.map((c, i) => ({ id: `p${i}`, series: c.series, sourceKey: c.sourceKey, scheduledAt: c.at, publishedAt: null, auto: true, previewedAt: null }));
const own = (day: string, over: Partial<AutoPost> = {}): AutoPost => ({ id: "eigen", series: "komm", sourceKey: null, scheduledAt: new Date(`${day}T11:00:00Z`), publishedAt: null, auto: false, previewedAt: null, ...over });
const days = (list: Planned[]) => list.map(c => berlinDay(c.at)).sort();

test("Vorrat: eindeutig, ohne Platzhalter, passt in die Felder, reicht fast ein Jahr", () => {
  assert.equal(new Set(STOCK.map(i => i.key)).size, STOCK.length);
  for (const i of STOCK) { const s = withKeys(i.slides); assert.equal(sanitizeSlides(i.series, s).length, s.length, i.key); assert.equal(openPlaceholders(s), false, i.key); assert.ok(i.caption, i.key); }
  assert.ok(STOCK.filter(i => !i.occasion).length >= 140);
});

test("zwei Wochen Mo, Mi, Fr mit genug Vorlauf, jede Gruppe an ihrem Tag, nichts doppelt", () => {
  const { create, remove } = plan();
  assert.deepEqual(days(create), ["2027-01-11", "2027-01-13", "2027-01-15", "2027-01-18", "2027-01-20", "2027-01-22"]);
  assert.deepEqual(remove, []);
  assert.equal(create[0].at.toISOString().slice(11, 16), "17:00"); // 18 Uhr Berlin
  for (const c of create) assert.ok(GROUPS[{ 1: 0, 3: 1, 5: 2 }[c.at.getUTCDay()]!].includes(c.series));
  assert.equal(new Set(create.map(c => c.sourceKey)).size, create.length);
  // Ein zweiter Lauf ändert nichts mehr
  const again = plan({ posts: asPosts(create) });
  assert.deepEqual([again.create, again.remove], [[], []]);
});

test("Sommerzeit: 18 Uhr bleibt 18 Uhr", () => {
  const { create } = plan({ now: new Date("2027-03-22T12:00:00Z") });
  assert.ok(create.some(c => c.at.toISOString() === "2027-03-29T16:00:00.000Z"));
  assert.ok(create.some(c => c.at.toISOString() === "2027-03-26T17:00:00.000Z"));
});

test("eigener Beitrag geht vor, das Thema kommt später wieder", () => {
  const auto = asPosts(plan().create), wed = auto.find(p => berlinDay(p.scheduledAt!) === "2027-01-13")!;
  const r = plan({ posts: [...auto, own("2027-01-13")] });
  assert.deepEqual(r.remove, [wed.id]);
  assert.ok(!days(r.create).includes("2027-01-13"));
  // Ist die Vorschau schon raus, bleibt er
  wed.previewedAt = now;
  assert.deepEqual(plan({ posts: [...auto, own("2027-01-13")] }).remove, []);
  assert.ok(!days(plan({ posts: [own("2027-01-15")] }).create).includes("2027-01-15"));
});

test("Anlass kommt an seinem Tag und verdrängt nur Automatisches", () => {
  const at = new Date("2027-03-01T12:00:00Z"); // Mario-Tag ist ein Mittwoch
  const auto = asPosts(plan({ now: at, approved: STOCK.filter(i => !i.occasion) }).create);
  const wed = auto.find(p => berlinDay(p.scheduledAt!) === "2027-03-10")!;
  const r = plan({ now: at, posts: auto });
  assert.deepEqual(r.remove, [wed.id]);
  assert.deepEqual(r.create.map(c => c.sourceKey), ["anlass:mario:2027"]);
  assert.deepEqual(plan({ now: at, posts: [own("2027-03-10")] }).create.filter(c => c.sourceKey.startsWith("anlass")), []);
});

test("Gratis-Spiele: nächster Platz, höchstens einmal je Woche, nur solange sie laufen", () => {
  const free = (at: Date) => (at < new Date("2027-01-14T16:00:00Z") ? { sourceKey: "gratis:1", series: "gratis" as const, title: "Gratis", slides: [], caption: "", hashtags: "" } : null);
  const auto = asPosts(plan().create), on = { ...settings, games: true };
  const r = plan({ posts: auto, settings: on, free });
  assert.equal(r.create.filter(c => c.series === "gratis").length, 1);
  assert.equal(berlinDay(r.create.find(c => c.series === "gratis")!.at), "2027-01-11");
  assert.equal(r.remove.length, 1);
  assert.equal(plan({ settings: on, free, posts: [own("2027-01-09", { series: "gratis", publishedAt: new Date("2027-01-09T17:00:00Z") })] }).create.filter(c => c.series === "gratis").length, 0);
  assert.equal(plan({ settings: { ...on, games: false }, free }).create.filter(c => c.series === "gratis").length, 0);
});

test("nur Freigegebenes, Verworfenes fehlt, leerer Vorrat plant nichts", () => {
  assert.deepEqual(plan({ approved: [] }).create, []);
  const two = STOCK.filter(i => i.series === "kennst" && !i.occasion).slice(0, 2);
  assert.deepEqual(plan({ approved: two, used: new Set([two[0].key]) }).create.map(c => c.sourceKey), [two[1].key]);
  assert.equal(plan({ approved: two }).create.length, 2); // auch an Tagen anderer Gruppen
});

test("Freigabe gilt nur für die gesehene Fassung", () => {
  const [a, b, c] = STOCK;
  const states = new Map(resolveStock([{ key: a.key, hash: stockHash(a), ok: true }, { key: b.key, hash: "alt", ok: true }, { key: c.key, hash: stockHash(c), ok: false }]).map(e => [e.item.key, e.state]));
  assert.deepEqual([a, b, c, STOCK[3]].map(i => states.get(i.key)), ["frei", "neu", "gestrichen", "neu"]);
  assert.equal(new Set(STOCK.map(stockHash)).size, STOCK.length);
});

test("Einstellungen: Unsinn fällt auf die Voreinstellung zurück", () => {
  assert.deepEqual(parseAutopilot("kaputt"), DEFAULT_AUTOPILOT);
  assert.deepEqual(parseAutopilot(JSON.stringify({ on: true, days: [5, 9, 1, 1], time: "25:00" })), { ...DEFAULT_AUTOPILOT, on: true, days: [1, 5] });
});

test("Begleittexte und Hashtags wechseln sich ab", () => {
  for (const series of new Set(STOCK.map(i => i.series))) {
    const list = STOCK.filter(i => i.series === series && !i.occasion);
    if (list.length < 3) continue;
    assert.ok(new Set(list.map(i => i.caption)).size >= 3, series);
    assert.ok(new Set(list.map(i => i.hashtags)).size >= 3, series);
    const top = Math.max(...[...new Set(list.map(i => i.caption))].map(c => list.filter(i => i.caption === c).length));
    assert.ok(top <= Math.ceil(list.length / 3), `${series}: ein Text kommt ${top}-mal vor`);
  }
});

test("Pause: nichts vor dem Ende, schon Geplantes fällt weg, danach geht es weiter", () => {
  const pausedUntil = "2027-01-17T23:00:00.000Z", paused = { ...settings, pausedUntil }; // 18.01. in Berlin
  const auto = asPosts(plan().create);
  const r = plan({ settings: paused, posts: auto });
  assert.deepEqual(r.remove.map(id => berlinDay(auto.find(p => p.id === id)!.scheduledAt!)).sort(), ["2027-01-11", "2027-01-13", "2027-01-15"]);
  assert.deepEqual(days(plan({ settings: paused }).create), ["2027-01-18", "2027-01-20", "2027-01-22"]);
  assert.ok(pauseEnd(paused, now));
  assert.equal(pauseEnd(paused, new Date("2027-01-18T00:00:00Z")), null);
});

test("eigene Fassung: gilt statt der im Code, braucht den gleichen Aufbau", () => {
  const a = STOCK.find(i => i.slides[0].rows)!, slides = a.slides.map((s, i) => (i ? s : { ...s, rows: s.rows!.map((r, j) => (j ? r : { ...r, text: "Neu geschrieben" })) }));
  const edit = cleanStockEdit(a, { title: " Neu ", slides: withKeys(slides).slice(0, slides.length), caption: "Hallo", hashtags: "zocken" })!;
  assert.equal(edit.title, "Neu");
  assert.equal(edit.hashtags, "#zocken");
  const e = resolveStock([{ key: a.key, hash: stockHash(edit), ok: true, editJson: JSON.stringify(edit) }]).find(x => x.item.key === a.key)!;
  assert.deepEqual([e.state, e.edited, e.item.title, e.item.slides[0].rows![0].text], ["frei", true, "Neu", "Neu geschrieben"]);
  assert.equal(cleanStockEdit(a, { ...edit, slides: [] }), null);
  assert.equal(cleanStockEdit(a, { ...edit, title: "" }), null);
  assert.equal(resolveStock([{ key: a.key, hash: "x", ok: true, editJson: "kaputt" }]).find(x => x.item.key === a.key)!.edited, false);
});
