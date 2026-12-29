import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import type { NewsPerson } from "@/lib/news/types";
import { isGuestAllowedPath } from "@/lib/guest-access";
import { applyEdits, buildCaptions, buildWirSlides, buildYearSlides, type WirData, type YearData } from "./story-slides";
import { countLines, fitText } from "./fit-text";
import { LOOK_FONTS, LOOK_TEXT_FONT } from "./looks";
import { parseEdits, parseStorySlug, sanitizeEdits, storyImages, storySlugs, STORY_TEXT_MAX, STORY_WIDE } from "./types";

const wir: WirData = { events: 12, players: 18, gameCount: 5, games: [{ name: "Rocket League", events: 4, image: null }] };
const year: YearData = {
  year: 2026, countedSince: null, coverImage: null, events: 80, players: 31, gameCount: 14, voiceHours: 900, games: wir.games,
  topMonth: { name: "Oktober", events: 12 }, biggest: [{ title: "Cup", image: "/x.jpg", date: "3. Mai", players: 16 }],
  winners: [], clips: [], faces: [],
};
const keys = (s: { key: string }[]) => s.map(x => x.key);

test("Slugs: nur bekannte Stories", () => {
  assert.deepEqual(parseStorySlug("wir"), { type: "wir" });
  assert.deepEqual(parseStorySlug("jahr-2026"), { type: "year", year: 2026 });
  for (const bad of ["jahr-2025", "jahr-26", "", "../wir"]) assert.equal(parseStorySlug(bad), null);
  assert.deepEqual(storySlugs(2027), ["wir", "jahr-2027", "jahr-2026"]);
});

test("Gäste sehen /wir und Stories, aber keine anderen Unterseiten", () => {
  for (const ok of ["/wir", "/wir/wir", "/wir/jahr-2026"]) assert.equal(isGuestAllowedPath(ok), true, ok);
  for (const no of ["/wir/geheim", "/wir/wir/x", "/admin/stories"]) assert.equal(isGuestAllowedPath(no), false, no);
});

test("Texte passen ungekürzt auf die Folie", () => {
  for (const s of [...buildWirSlides(wir), ...buildYearSlides({ ...year, countedSince: "November" })]) {
    assert.ok((s.text ?? "").length <= STORY_TEXT_MAX, `${s.key}: Text zu lang`);
    assert.ok(s.kicker.length <= 44, `${s.key}: Kopfzeile zu lang`);
    for (const i of s.items ?? []) {
      assert.ok(i.title.length <= 40, `${s.key}: „${i.title}“ zu lang`);
      assert.ok((i.subtitle ?? "").length <= 56, `${s.key}: „${i.subtitle}“ zu lang`);
    }
  }
});

test("Leere Bereiche fallen weg, Anfang und Ende bleiben", () => {
  const empty = buildYearSlides({ ...year, events: 0, players: 0, games: [], topMonth: null, biggest: [] });
  assert.deepEqual(keys(empty), ["cover", "outro"]);
  assert.ok(!keys(buildWirSlides({ events: 0, players: 0, gameCount: 0, games: [] })).includes("zahlen"));
});

test("Anpassungen: Text, Zahl, Ausblenden; Cover lässt sich nicht ausblenden", () => {
  const out = applyEdits(buildYearSlides(year), { zahlen: { title: "Neu", stats: { Events: 120 } }, monat: { hidden: true }, cover: { hidden: true } }, new Map());
  const numbers = out.find(s => s.key === "zahlen")!;
  assert.equal(numbers.title, "Neu");
  assert.deepEqual(numbers.stats!.slice(0, 2).map(s => s.value), [120, 31]);
  assert.ok(!keys(out).includes("monat"));
  assert.equal(out[0].key, "cover");
});

test("Ausgewählte Mitglieder erscheinen nur mit Zustimmung", () => {
  const anna: NewsPerson = { id: "anna1", name: "Anna", image: null };
  const edits = { anfang: { people: ["anna1", "ben22"] } };
  const at = (m: Map<string, NewsPerson>) => applyEdits(buildWirSlides(wir), edits, m).find(s => s.key === "anfang")!.people;
  assert.deepEqual(at(new Map([["anna1", anna]])), [anna]);
  assert.equal(at(new Map()), undefined); // Zustimmung zurückgezogen
});

test("Eingaben werden geprüft und gekürzt", () => {
  const e = sanitizeEdits({ cover: { title: "  Hallo \n Welt ", text: "x".repeat(500), hidden: "ja" }, "Böse!": { title: "x" }, zahlen: { stats: { Events: -1, Mitspieler: 4.6 } }, leer: {} });
  assert.equal(e.cover.title, "Hallo Welt");
  assert.equal(e.cover.text!.length, STORY_TEXT_MAX);
  assert.equal(e.cover.hidden, undefined);
  assert.deepEqual(e.zahlen.stats, { Mitspieler: 5 });
  assert.deepEqual(Object.keys(e).sort(), ["cover", "zahlen"]);
  assert.deepEqual(parseEdits("{kaputt"), {});
});

test("Begleittexte nutzen die angepassten Folien", () => {
  const c = buildCaptions(applyEdits(buildYearSlides(year), { cover: { title: "Was für ein Jahr!" }, zahlen: { stats: { Events: 120 } } }, new Map()));
  assert.match(c.instagram, /^Was für ein Jahr!/);
  assert.match(c.instagram, /• 120 Events/);
  assert.equal(c.youtubeTitle, "Was für ein Jahr | Old Masters Allies");
  assert.match(c.youtubeText, /oma-app\.de\/wir/);
});

test("Look: gilt für die ganze Story, einzelne Folien dürfen abweichen", () => {
  const out = applyEdits(buildWirSlides(wir), { [STORY_WIDE]: { look: "plakat" }, spiele: { look: "arcade" }, outro: { look: "klassisch" } }, new Map());
  const look = (k: string) => out.find(s => s.key === k)!.look;
  assert.deepEqual([look("cover"), look("spiele"), look("outro")], ["plakat", "arcade", undefined]);
  assert.ok(applyEdits(buildWirSlides(wir), {}, new Map()).every(s => !s.look));
});

const IMG = "https://abc123.public.blob.vercel-storage.com/story-image/123e4567-e89b-42d3-a456-426614174000.webp";

test("Eigenes Bild: nur auf Folien ohne Zahlen, Liste oder Personen", () => {
  const out = applyEdits(buildWirSlides(wir), { cover: { image: IMG }, zahlen: { image: IMG } }, new Map());
  assert.equal(out.find(s => s.key === "cover")!.image, IMG);
  assert.notEqual(out.find(s => s.key === "zahlen")!.image, IMG);
  // Fotoalbum braucht ein Bild und nimmt sonst eins mit Logo
  assert.match(applyEdits(buildWirSlides(wir), { [STORY_WIDE]: { look: "fotoalbum" } }, new Map())[0].image!, /^\/event-covers\/logo-/);
});

test("Look und Bild werden geprüft: nur bekannte Looks, nur Bilder aus unserem Speicher", () => {
  const e = sanitizeEdits({ story: { look: "comic" }, cover: { look: "neon", image: "https://example.com/x.webp" }, outro: { image: IMG } });
  assert.deepEqual(e, { story: { look: "comic" }, outro: { image: IMG } });
  assert.deepEqual(storyImages(e), [IMG]);
});

test("Alle Schriften der Looks liegen bereit", () => {
  for (const font of [...Object.values(LOOK_FONTS), LOOK_TEXT_FONT]) assert.ok(existsSync(`public/fonts/stories/${font.file}`), font.file);
});

test("Schriftgröße: passt in Breite und Zeilen, auch bei langen Wörtern", () => {
  const o = { width: 900, max: 200, lines: 2, em: 0.5 };
  assert.equal(fitText("Kurz", o), 200);
  const long = "Eine ganz schön lange Überschrift für diese Folie";
  assert.ok(countLines(long, 900, fitText(long, o), 0.5) <= 2);
  assert.ok(fitText("Donaudampfschifffahrtsgesellschaft", o) * 0.5 * 34 <= 900);
});
