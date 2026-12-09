import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { boardShareClipboard, boardShareText } from "./board-share-text";

const author = { username: "Max", name: null };
const now = new Date("2026-12-09T12:00:00Z");

describe("boardShareText", () => {
  test("Idee: Kategorie, Autor, Titel, Auszug, Bewertungen und Frist", () => {
    const { title, text } = boardShareText({
      kind: "idea", title: "Retro-Abend", description: "Jeden **Freitag** alte Klassiker zocken.", category: "feature",
      author, voteCount: 3, avgStars: 4.333, votingEndsAt: "2026-12-12T18:00:00Z", lifecycle: "OPEN",
    }, now);
    assert.equal(title, "Retro-Abend");
    const lines = text.split("\n");
    assert.equal(lines[0], "💡 Community-Feature von Max: „Retro-Abend“");
    assert.equal(lines[1], "Jeden Freitag alte Klassiker zocken.");
    assert.match(lines[2], /^⭐ 4,3 aus 3 Bewertungen · Bewertung läuft bis Sa\.?, 12\.12\.$/);
  });

  test("Idee: abgelaufene Frist und Status", () => {
    const { text } = boardShareText({
      kind: "idea", title: "X", author, voteCount: 1, avgStars: 5, votingEndsAt: "2026-12-01T00:00:00Z", lifecycle: "PLANNED",
    }, now);
    assert.ok(text.includes("⭐ 5,0 aus 1 Bewertung"));
    assert.ok(!text.includes("läuft bis"));
    assert.ok(text.includes("Status: Wird umgesetzt"));
  });

  test("Event-Vorschlag: Spiel, Wunschzeit, Interessierte", () => {
    const { text } = boardShareText({
      kind: "proposal", title: "Mario Kart Nacht", description: "32er-Bracket", game: "Mario Kart 8",
      preferredTime: "Freitag 22 Uhr", interested: 4, proposalStatus: "OPEN", author,
    }, now);
    assert.ok(text.startsWith("🎮 Event-Vorschlag von Max: „Mario Kart Nacht“"));
    assert.ok(text.includes("🕹️ Mario Kart 8 · 🕒 Freitag 22 Uhr"));
    assert.ok(text.includes("🙋 4 wären dabei"));
  });

  test("Beitrag: Event und Daumen, Discord-Emojis entfernt, Auszug gekürzt", () => {
    const { text } = boardShareText({
      kind: "report", title: "Turnierbericht", excerpt: `GG <:pog:123456> ${"sehr lang ".repeat(40)}`, upvotes: 7,
      event: { title: "Winter-Cup" }, author: { username: null, name: "Anna" },
    }, now);
    assert.ok(text.startsWith("📝 Beitrag von Anna: „Turnierbericht“"));
    assert.ok(!text.includes("<:pog:"));
    assert.ok(text.split("\n")[1].length <= 161);
    assert.ok(text.includes("🏆 Winter-Cup · 👍 7"));
  });

  test("Zwischenablage hängt den Link an", () => {
    const out = boardShareClipboard({ kind: "guide", title: "Server beitreten", author }, "https://oma.example/x", now);
    assert.equal(out, "📘 Anleitung von Max: „Server beitreten“\n\n👉 https://oma.example/x");
  });
});
