import { test } from "node:test";
import assert from "node:assert/strict";
import { STUDIO_GAME_MAX_ALIASES, parseStudioGameSuggestion } from "./games";

test("Spiel-Vorschlag: Name nötig, Steam-ID nur als positive Zahl", () => {
  assert.equal(parseStudioGameSuggestion({}).ok, false);
  assert.equal(parseStudioGameSuggestion({ name: " x " }).ok, false);
  const r = parseStudioGameSuggestion({ name: "  Grand   Theft Auto VI ", steamAppId: "271590" });
  assert.deepEqual(r, { ok: true, value: { name: "Grand Theft Auto VI", steamAppId: 271590, aliases: [] } });
  const bad = parseStudioGameSuggestion({ name: "Spiel", steamAppId: -3 });
  assert.equal(bad.ok && bad.value.steamAppId, null);
  const frac = parseStudioGameSuggestion({ name: "Spiel", steamAppId: 1.5 });
  assert.equal(frac.ok && frac.value.steamAppId, null);
});

test("Spiel-Vorschlag: Schreibweisen ohne Dubletten und begrenzt", () => {
  const r = parseStudioGameSuggestion({
    name: "Grand Theft Auto VI",
    aliases: ["GTA 6", "gta 6", "Grand Theft Auto VI", "", 42, ...Array.from({ length: 20 }, (_, i) => `Alias ${i}`)],
  });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.value.aliases[0], "GTA 6");
  assert.equal(r.value.aliases.filter((a) => a.toLowerCase() === "gta 6").length, 1);
  assert.ok(!r.value.aliases.includes("Grand Theft Auto VI"));
  assert.equal(r.value.aliases.length, STUDIO_GAME_MAX_ALIASES);
});
