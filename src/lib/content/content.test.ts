import assert from "node:assert/strict";
import { test } from "node:test";
import { DRAWN_SCENES } from "@/components/content/RetroScenes";
import { PLAIN_KEYS } from "@/components/content/plain";
import { DRAWN } from "@/components/content/SeriesCanvas";
import { easter, OCCASIONS, upcomingOccasions } from "./occasions";
import { pickThemes } from "./pick";
import { findMembers, normalizeHashtags, openChannels, planNotes, postCaptions, postStatus, type PlanPost } from "./plan";
import { OUTRO, SCENES, SERIES, withKeys } from "./series";
import { THEMES } from "./themes";
import { cleanChannels, isContentImage, sanitizeSlides, SLIDES_MAX, type ContentSlide } from "./types";

const now = new Date("2026-12-30T12:00:00Z");
const day = (n: number) => new Date(now.getTime() + n * 86_400_000);
const post = (id: string, over: Partial<PlanPost> = {}): PlanPost => ({ id, series: "kennst", title: id, scheduledAt: null, approvedAt: null, publishedAt: null, blocked: [], ...over });

/** Ein Text, den die Prüfung kürzt oder verwirft, stünde im Beitrag anders als in der Sammlung */
function assertFits(series: (typeof SERIES)[number]["id"], slides: Omit<ContentSlide, "key">[], what: string) {
  const keyed = withKeys(slides);
  const clean = sanitizeSlides(series, keyed);
  assert.equal(clean.length, keyed.length, `${what}: Folie verworfen`);
  keyed.forEach((s, i) => {
    for (const [k, v] of Object.entries(s.f)) assert.equal(clean[i].f[k], v, `${what}: Feld ${s.layout}.${k}`);
    const layout = SERIES.find(x => x.id === series)!.layouts.find(l => l.id === s.layout)!;
    assert.ok((s.rows?.length ?? 0) >= (layout.rows?.min ?? 0), `${what}: zu wenige Einträge`);
    assert.deepEqual(clean[i].rows ?? [], s.rows ?? [], `${what}: Einträge ${s.layout}`);
  });
}

test("jeder Aufbau hat eine Zeichnung und umgekehrt", () => {
  const defined = SERIES.flatMap(s => s.layouts.filter(l => l.id !== OUTRO.id).map(l => `${s.id}:${l.id}`));
  assert.deepEqual([...DRAWN].sort(), defined.sort());
  assert.deepEqual([...PLAIN_KEYS].sort(), defined);
  assert.equal(SERIES.length, 11);
});

test("Startfassungen, Themen und Anlässe passen in die Felder", () => {
  for (const s of SERIES) assertFits(s.id, s.start, `Start ${s.id}`);
  for (const t of THEMES) assertFits(t.series, t.slides, t.id);
  for (const o of OCCASIONS) assertFits(o.series, o.slides, o.id);
  assert.equal(new Set(THEMES.map(t => t.id)).size, THEMES.length);
  assert.equal(new Set(OCCASIONS.map(o => o.id)).size, OCCASIONS.length);
});

test("sanitizeSlides: unbekannte Aufbauten, fremde Bilder und zu viel fallen weg", () => {
  const out = sanitizeSlides("klein", [
    { key: "a", layout: "moment", f: { satz: "x".repeat(500), fremd: "1" }, image: "https://example.com/a.png" },
    { key: "a", layout: "chat", f: {} }, null, { key: "a", layout: "moment", f: {} },
  ]);
  assert.equal(out.length, 2);
  assert.equal(out[0].f.satz.length, 50);
  assert.equal("fremd" in out[0].f, false);
  assert.equal(out[0].image, undefined);
  assert.notEqual(out[0].key, out[1].key);
  assert.equal(sanitizeSlides("klein", Array.from({ length: 30 }, () => ({ layout: "moment", f: {} }))).length, SLIDES_MAX);
});

test("isContentImage lässt nur eigene Bilder und Spieleshops zu", () => {
  for (const ok of ["https://abc.public.blob.vercel-storage.com/story-image/x.webp", "https://cdn.akamai.steamstatic.com/steam/apps/1/header.jpg", "https://cdn1.epicgames.com/a.jpg"]) assert.ok(isContentImage(ok), ok);
  for (const bad of ["http://cdn1.epicgames.com/a.jpg", "https://epicgames.com.evil.de/a.jpg", "https://evilepicgames.com/a.jpg", "https://localhost/a", "https://user@cdn1.epicgames.com/a", "https://cdn1.epicgames.com:8080/a", "/../.env", "/game-covers/../../.env", "data:image/png;base64,AA", null]) assert.equal(isContentImage(bad), false, String(bad));
});

test("Ostern und bewegliche Tage", () => {
  assert.equal(easter(2026).toISOString().slice(0, 10), "2026-04-05");
  assert.equal(easter(2027).toISOString().slice(0, 10), "2027-03-28");
  const on = (id: string, y: number) => OCCASIONS.find(o => o.id === id)!.on(y);
  assert.deepEqual(on("vatertag", 2026), { month: 5, day: 14 });
  assert.deepEqual(on("sommerzeit", 2027), { month: 3, day: 28 });
  assert.deepEqual(on("winterzeit", 2026), { month: 10, day: 25 });
  assert.deepEqual(on("advent", 2026), { month: 11, day: 29 });
  assert.deepEqual(on("advent", 2023), { month: 12, day: 3 });
});

test("Anlässe reichen über den Jahreswechsel", () => {
  const list = upcomingOccasions({ year: 2026, month: 12, day: 30 }, 10);
  assert.deepEqual(list.map(x => [x.key, x.inDays]), [["anlass:silvester:2026", 1], ["anlass:neujahr:2027", 2]]);
});

test("Themen: je Serie eins, lange nicht genutzte Serien zuerst, Erledigtes fehlt", () => {
  const first = pickThemes(new Set(), new Map([["kennst", 5]]));
  assert.equal(new Set(first.map(t => t.series)).size, first.length);
  assert.equal(first.at(-1)!.series, "kennst");
  assert.ok(!pickThemes(new Set([`thema:${first[0].id}`]), new Map()).some(t => t.id === first[0].id));
});

test("Status", () => {
  assert.equal(postStatus({ approvedAt: null, scheduledAt: now, publishedAt: null }), "entwurf");
  assert.equal(postStatus({ approvedAt: now, scheduledAt: null, publishedAt: null }), "frei");
  assert.equal(postStatus({ approvedAt: now, scheduledAt: now, publishedAt: null }), "geplant");
  assert.equal(postStatus({ approvedAt: now, scheduledAt: now, publishedAt: now }), "gepostet");
});

test("Hinweise: Lücken, Wiederholung, Freigabe, verpasst, Einwilligung", () => {
  const text = (posts: PlanPost[]) => planNotes(posts, now).map(n => n.text).join("\n");
  assert.match(text([]), /nichts geplant/);
  const dense = [2, 5, 8, 11].map((d, i) => post(`p${i}`, { series: ["kennst", "weisst", "stapel", "gratis"][i], scheduledAt: day(d), approvedAt: now }));
  assert.equal(text(dense), "");
  assert.match(text([post("a", { scheduledAt: day(8), approvedAt: now })]), /Vom .* bis .* ist nichts geplant/);
  assert.match(text([...dense, post("zwei", { scheduledAt: day(4), approvedAt: now })]), /zweimal in einer Woche/);
  assert.match(text([...dense, post("bald", { series: "komm", scheduledAt: day(1) })]), /noch nicht freigegeben/);
  assert.match(text([...dense, post("alt", { scheduledAt: day(-1), approvedAt: now })]), /schon raus/);
  assert.match(text([...dense, post("ohne", { series: "komm", blocked: ["Test"] })]), /ohne Einwilligung/);
  assert.match(text([...dense, post("raus", { series: "komm", publishedAt: day(-20), blocked: ["Test"] })]), /Lösche den Beitrag/);
});

test("Hinweis, wenn zu viel über die Community selbst läuft", () => {
  const posts = [1, 4, 7, 10, 13].map((d, i) => post(`p${i}`, { series: ["klein", "sowars", "komm", "kennst", "stapel"][i], scheduledAt: day(d), approvedAt: now }));
  assert.match(planNotes(posts, now).map(n => n.text).join(), /euch selbst/);
});

test("Hashtags und Begleittexte", () => {
  assert.equal(normalizeHashtags("gaming, #Zocken  #gaming #über-40"), "#gaming #Zocken #über40");
  const c = postCaptions({ title: "Titel", caption: "Text", hashtags: "a" }, "oma-app.de/wir");
  assert.equal(c.find(x => x.key === "instagram")!.text, "Text\n\n#a");
  assert.match(c.find(x => x.key === "youtube")!.text, /https:\/\/oma-app\.de\/wir/);
});

test("Namen werden als ganze Wörter gefunden", () => {
  const members = [{ id: "1", names: ["Klein", "kl"] }, { id: "2", names: ["Örtel"] }];
  assert.deepEqual(findMembers("Den KLEIN machen, mit örtel.", members), ["1", "2"]);
  assert.deepEqual(findMembers("Kleinigkeit, kl, Vörtel", members), []);
});

test("Kanäle: was noch fehlt, alte Beiträge gelten als erledigt", () => {
  const at = new Date();
  assert.deepEqual(openChannels({ channels: [], doneOn: ["instagram"], publishedAt: at }), ["tiktok", "youtube"]);
  assert.deepEqual(openChannels({ channels: ["instagram"], doneOn: ["instagram"], publishedAt: at }), []);
  assert.deepEqual(openChannels({ channels: [], doneOn: [], publishedAt: at }), []);
  assert.deepEqual(cleanChannels(["youtube", "quatsch", "instagram", "youtube"]), ["instagram", "youtube"]);
});

test("jede Zeichnung ist wählbar und jede Auswahl gezeichnet", () => assert.deepEqual(SCENES.map(s => s.value).sort(), [...DRAWN_SCENES].sort()));
