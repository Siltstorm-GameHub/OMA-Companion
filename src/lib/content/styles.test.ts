import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanStockEdit, resolveStock, STOCK, stockHash } from "./autopilot";
import { SERIES, withKeys } from "./series";
import { applyLooks, cleanLook, NATIVE_STYLE, ORIGINAL_LOOK, ownLook, paletteOf, parseLooks, STYLES, withLook, type Look } from "./styles";
import { sanitizeSlides } from "./types";

const comic: Look = { look: "comic", tone: "lila" };

/** Kontrast nach WCAG */
function contrast(a: string, b: string) {
  const lum = (h: string) => { const [r, g, bl] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test("jede Serie hat eine Stilrichtung, jede Stilrichtung vier Farben mit lesbarer Schrift", () => {
  for (const s of SERIES) assert.ok(STYLES.some(x => x.id === NATIVE_STYLE[s.id]), s.id);
  for (const s of STYLES) {
    assert.equal(new Set(s.tones.map(t => t.id)).size, 4, s.id);
    for (const t of s.tones) {
      const p = paletteOf({ look: s.id, tone: t.id });
      // Die Tafel schreibt nur auf die Tafelfläche, Arcade nutzt pInk nur für die Sterne
      const pairs: [string, string][] = [[p.a, p.aInk], ...(s.id === "tafel" ? [] : [[p.bg, p.ink] as [string, string]]), ...(s.id === "arcade" ? [] : [[p.paper, p.pInk] as [string, string]])];
      for (const [a, b] of pairs) assert.ok(contrast(a, b) >= 4, `${s.id}/${t.id}: ${a} auf ${b} = ${contrast(a, b).toFixed(2)}`);
    }
  }
});

test("OMA Originals: das Design gibt es und es geht der Voreinstellung der Serie vor", () => {
  assert.deepEqual(cleanLook(ORIGINAL_LOOK), ORIGINAL_LOOK);
  const slides = withKeys(withLook(SERIES.find(s => s.id === "komm")!.start, ORIGINAL_LOOK));
  assert.deepEqual(ownLook(applyLooks("komm", slides, { komm: comic })), ORIGINAL_LOOK);
});

test("cleanLook: Unbekanntes fällt weg, eine unbekannte Farbe wird zur ersten", () => {
  assert.equal(cleanLook({ look: "gibtsnicht" }), null);
  assert.equal(cleanLook(null), null);
  assert.deepEqual(cleanLook({ look: "comic", tone: "x" }), { look: "comic", tone: "tuerkis" });
  assert.deepEqual(parseLooks(JSON.stringify({ kennst: comic, fremd: comic, haus: { look: "x" } })), { kennst: comic });
  assert.deepEqual(parseLooks("kaputt"), {});
  assert.deepEqual(parseLooks(JSON.stringify({ original: comic })), { original: comic });
});

test("das Design steht nach der Prüfung auf jeder Folie und geht auf das Schlussbild über", () => {
  const start = SERIES.find(s => s.id === "erklaert")!.start;
  const keyed = withKeys(withLook(start, comic));
  assert.equal(keyed.length, 3);
  assert.ok(keyed.every(s => s.look === "comic" && s.tone === "lila"));
  const mixed = sanitizeSlides("erklaert", [{ ...start[0], look: "comic", tone: "lila" }, start[1]]);
  assert.ok(mixed.every(s => s.look === "comic"));
  assert.ok(sanitizeSlides("erklaert", start).every(s => !("look" in s)));
});

test("Voreinstellung der Serie gilt nur ohne eigenes Design und braucht keine neue Freigabe", () => {
  const item = STOCK.find(i => i.series === "kennst")!, looks = { kennst: comic };
  const row = { key: item.key, hash: stockHash(item), ok: true };
  const plain = resolveStock([row], looks).find(e => e.item.key === item.key)!;
  assert.equal(plain.state, "frei");
  assert.equal(plain.own, null);
  assert.deepEqual(ownLook(plain.item.slides), comic);

  const mine: Look = { look: "arcade", tone: "eis" };
  const edit = cleanStockEdit(item, { ...item, slides: withKeys(withLook(item.slides, mine), false) })!;
  const own = resolveStock([{ ...row, hash: stockHash(edit), editJson: JSON.stringify(edit) }], looks).find(e => e.item.key === item.key)!;
  assert.equal(own.state, "frei");
  assert.deepEqual(own.own, mine);
  assert.deepEqual(ownLook(own.item.slides), mine);
  // Andere Serien bleiben unberührt
  assert.equal(ownLook(applyLooks("haus", item.slides, looks)), null);
});
