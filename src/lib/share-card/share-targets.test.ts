import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { cardLayout, parseShareFormat, SHARE_FORMATS, SHARE_TARGETS } from "./kinds";
import { limitTags, SHARE_TARGET_INFO, targetFormats, targetText, targetTitle, TITLE_MAX } from "./share-targets";

const input = { caption: "Liga: Entschieden!\n\n1. Anna\n2. Ben\n\n• MVP: Ben", link: "https://x.test/1", tags: "#a #b #c #d #e #spiel" };

describe("Text je Ziel", () => {
  const text = (t: (typeof SHARE_TARGETS)[number]) => targetText(t, input);
  test("Instagram und TikTok: höchstens fünf Hashtags, das Spiel bleibt; TikTok ohne Link", () => {
    assert.equal(text("instagram"), `${input.caption}\n\n${input.link}\n\n#a #b #c #d #spiel`);
    assert.equal(text("tiktok"), `${input.caption}\n\n#a #b #c #d #spiel`);
  });
  test("WhatsApp kurz mit Link, Discord ohne Hashtags", () => {
    assert.equal(text("whatsapp"), `Liga: Entschieden!\n\n1. Anna\n2. Ben\n\n${input.link}`);
    assert.equal(text("discord"), `${input.caption}\n\n${input.link}`);
  });
  test("Shorts: Überschrift wandert in den Titel", () => {
    assert.equal(targetTitle("shorts", input.caption), "Liga: Entschieden!");
    assert.ok(!text("shorts").includes("Entschieden"));
    assert.equal(targetTitle("shorts", "x".repeat(200))!.length, TITLE_MAX);
    assert.equal(targetTitle("discord", input.caption), null);
  });
  test("Ohne Vorschlag bleibt das Feld weg; wenige Hashtags bleiben unverändert", () => {
    for (const t of SHARE_TARGETS) assert.equal(targetText(t, { ...input, caption: "" }), "");
    assert.equal(limitTags("#a #b"), "#a #b");
  });
});

test("Jedes Ziel hat ein Videoformat; nur Shorts kennen keine Bilder", () => {
  for (const t of SHARE_TARGETS) assert.ok(targetFormats(t, "reel").length > 0 && targetFormats(t, "mein").length > 0);
  assert.deepEqual(SHARE_TARGETS.filter(t => SHARE_TARGET_INFO[t].images.length === 0), ["shorts"]);
});

test("Short: Inhalt liegt im freien Bereich", () => {
  const { scale, x, y, format } = cardLayout("short"), inner = SHARE_FORMATS[format], f = SHARE_FORMATS.short;
  assert.equal(Math.round(x + 80 * scale), 60);
  assert.ok(x + 1000 * scale <= f.width - 130);
  assert.ok(y + inner.safeTop * scale >= 210);
  assert.ok(y + (inner.height - inner.safeBottom) * scale <= f.height - f.safeBottom);
  assert.deepEqual(cardLayout("story"), { format: "story", scale: 1, x: 0, y: 0 });
  assert.deepEqual(["post", "short", "story", "quatsch", null].map(parseShareFormat), ["post", "short", "story", "story", "story"]);
});
