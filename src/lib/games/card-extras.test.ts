import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_SCREENSHOTS, formatTimeToBeat, parseIgdbScreenshots, parseSteamRelease, parseSteamReviews, parseSteamScreenshots, parseTimeToBeat,
} from "./card-extras-parse";

describe("GameSwipe-Karten: Zusatzinfos", () => {
  test("Steam-Screenshots: höchstens drei, nur https", () => {
    const raw = Array.from({ length: 5 }, (_, i) => ({
      id: i, path_thumbnail: `https://cdn.steam/ss_${i}.600x338.jpg`, path_full: `https://cdn.steam/ss_${i}.1920x1080.jpg`,
    }));
    const out = parseSteamScreenshots(raw);
    assert.equal(out.length, MAX_SCREENSHOTS);
    assert.deepEqual(out[0], { thumb: "https://cdn.steam/ss_0.600x338.jpg", full: "https://cdn.steam/ss_0.1920x1080.jpg" });
    assert.deepEqual(parseSteamScreenshots([{ path_thumbnail: "http://x", path_full: "javascript:alert(1)" }]), []);
    assert.deepEqual(parseSteamScreenshots([{ path_full: "https://cdn/x.jpg" }]), [{ thumb: "https://cdn/x.jpg", full: "https://cdn/x.jpg" }]);
    assert.deepEqual(parseSteamScreenshots(undefined), []);
  });

  test("IGDB-Screenshots: Bild-IDs werden geprüft", () => {
    const out = parseIgdbScreenshots([{ image_id: "sc6abc" }, { image_id: "../evil" }, {}]);
    assert.deepEqual(out, [{
      thumb: "https://images.igdb.com/igdb/image/upload/t_screenshot_med/sc6abc.jpg",
      full: "https://images.igdb.com/igdb/image/upload/t_screenshot_big/sc6abc.jpg",
    }]);
    assert.deepEqual(parseIgdbScreenshots(null), []);
  });

  test("Erscheinungsdatum: nur solange das Spiel noch nicht erschienen ist", () => {
    const soon = (date: unknown) => parseSteamRelease({ coming_soon: true, date });
    assert.equal(soon("14. Feb. 2027"), "Erscheint am 14. Feb. 2027");
    assert.equal(soon("Februar 2027"), "Erscheint im Februar 2027");
    assert.equal(soon("Q1 2027"), "Erscheint Q1 2027");
    assert.equal(soon("2027"), "Erscheint 2027");
    assert.equal(soon("Demnächst verfügbar"), "Erscheint demnächst");
    assert.equal(soon(undefined), "Erscheint demnächst");
    assert.equal(parseSteamRelease({ coming_soon: false, date: "14. Feb. 2020" }), null);
    assert.equal(parseSteamRelease(null), null);
  });

  test("Steam-Bewertung: deutsche Stufe, Anteil positiv, Mindestanzahl", () => {
    const r = parseSteamReviews({ success: 1, query_summary: { review_score: 8, total_positive: 870, total_negative: 130, total_reviews: 1000 } });
    assert.deepEqual(r, { score: 8, label: "Sehr positiv", positivePercent: 87, total: 1000 });
    // ohne total_reviews: aus positiv + negativ
    assert.equal(parseSteamReviews({ query_summary: { review_score: 5, total_positive: 6, total_negative: 6 } })?.total, 12);
    // zu wenige Reviews / keine Stufe
    assert.equal(parseSteamReviews({ query_summary: { review_score: 0, total_positive: 3, total_reviews: 3 } }), null);
    assert.equal(parseSteamReviews({ query_summary: { review_score: 9, total_positive: 5, total_reviews: 5 } }), null);
    assert.equal(parseSteamReviews({}), null);
    assert.equal(parseSteamReviews(null), null);
  });

  test("Spieldauer: Sekunden → Stunden, Anzeige bevorzugt normal", () => {
    const t = parseTimeToBeat([{ hastily: 4 * 3600, normally: 6.4 * 3600, completely: 1200 }]);
    assert.deepEqual(t, { hastily: 4, normally: 6, completely: 1 });
    assert.equal(formatTimeToBeat(t), "~6 Std. durchgespielt");
    assert.equal(formatTimeToBeat({ hastily: 3, normally: null, completely: null }), "~3 Std. (zügig)");
    assert.equal(parseTimeToBeat([]), null);
    assert.equal(parseTimeToBeat([{ normally: 0 }]), null);
    assert.equal(formatTimeToBeat(null), null);
  });
});

describe("Steam-Bewertung aus dem Vorrat", () => {
  test("gespeicherte Werte ergeben dieselbe Anzeige, Nullzeile = keine Bewertung", async () => {
    const { toReviews } = await import("./steam-reviews");
    assert.deepEqual(toReviews({ score: 4, positivePercent: 38, total: 12345 }),
      { score: 4, label: "Größtenteils negativ", positivePercent: 38, total: 12345 });
    assert.equal(toReviews({ score: 0, positivePercent: 0, total: 0 }), null);
  });
});
