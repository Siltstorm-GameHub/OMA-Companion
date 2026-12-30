import assert from "node:assert/strict";
import { test } from "node:test";
import type { DiscoverItem } from "@/lib/games/deck-plan";
import { freeGames } from "./suggestions";
import { sanitizeSlides } from "./types";

const now = new Date("2026-12-30T12:00:00Z");
const game = (name: string, over: Partial<DiscoverItem> = {}) => ({ name, source: "free", store: "epic", freeUntil: "2027-01-07T16:00:00Z", modes: [], coverUrl: "https://cdn1.epicgames.com/x.jpg", ...over }) as unknown as DiscoverItem;

test("Gratis-Spiele: kürzeste Frist zuerst, höchstens zwei, Abgelaufenes fehlt", () => {
  const [s] = freeGames([game("Lang", { freeUntil: "2027-01-20T16:00:00Z" }), game("Vorbei", { freeUntil: "2026-12-30T13:00:00Z" }), game("Kurz", { modes: ["coop"] }), game("Egal", { freeUntil: "2027-02-20T16:00:00Z" }), game("Kein Gratisspiel", { source: "trend" as never })], now);
  const rows = s.slides[1].rows!;
  assert.deepEqual(rows.map(r => r.titel), ["Kurz", "Lang"]);
  assert.equal(rows[0].wo, "Epic Games · bis Do., 7.1., 17:00 Uhr");
  assert.equal(rows[0].fuer, "Für: einen Abend zusammen");
  assert.equal(s.slides[0].f.satz, "Zwei Spiele,\nbis Donnerstag");
  assert.deepEqual(sanitizeSlides("gratis", s.slides), s.slides);
  assert.deepEqual(freeGames([], now), []);
});
