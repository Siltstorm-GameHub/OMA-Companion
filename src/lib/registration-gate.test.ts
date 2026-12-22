import { test } from "node:test";
import assert from "node:assert/strict";
import { effectiveGate, gateAvailable, gateToJson, isRegistrationProofExpired, isRegistrationProofUrl, missingLabel, missingParts, parseGate } from "./registration-gate";

const base = { category: "competitive", type: "tournament", game: "FC 26" };
const ON = JSON.stringify({ approval: true });

test("nur Turniere und Specials mit Siegern", () => {
  assert.equal(gateAvailable(base), true);
  assert.equal(gateAvailable({ ...base, category: "special" }), true);
  assert.equal(gateAvailable({ ...base, category: "special", type: "community" }), false);
  assert.equal(gateAvailable({ ...base, category: "fun" }), false);
  assert.equal(gateAvailable({ ...base, category: "training" }), false);
  assert.equal(gateAvailable({ ...base, game: "OMA Blocks" }), false);
  assert.equal(gateAvailable({ ...base, teamMode: true }), false);
  assert.equal(gateAvailable({ ...base, squadId: "s1" }), false); // Team-gebunden = Training
  assert.equal(gateAvailable({ ...base, series: { category: "fun" } }), false); // Reihe bestimmt den Typ
});

test("Nachweis setzt Bestätigung voraus", () => {
  assert.equal(parseGate({ proof: true })?.approval, true);
  assert.equal(parseGate("kaputt"), null);
  assert.equal(parseGate({ approval: false, askName: true })?.askName, false);
});

test("Termin erbt von der Reihe, kann abweichen", () => {
  const series = { category: "competitive", registrationGateJson: ON };
  assert.equal(effectiveGate({ ...base, series })?.approval, true);
  assert.equal(effectiveGate({ ...base, series, registrationGateJson: JSON.stringify({ approval: false }) }), null);
  assert.equal(effectiveGate({ ...base, series, registrationGateJson: JSON.stringify({ proof: true, scope: "term" }) })?.scope, "term");
  assert.equal(effectiveGate({ ...base, registrationGateJson: ON, category: "fun" }), null);
  assert.equal(effectiveGate(base), null);
});

test("Speichern: ausdrückliches Aus nur in Reihen", () => {
  assert.equal(gateToJson({ approval: false }, { keepOff: false }), null);
  assert.equal(gateToJson({ approval: false }, { keepOff: true }), '{"approval":false}');
  assert.equal(gateToJson(null, { keepOff: true }), null);
});

test("Fehlende Angaben", () => {
  const gate = parseGate({ proof: true, askRank: true })!;
  const parts = missingParts(gate, { screenshotUrls: [], ingameName: null, rank: null });
  assert.deepEqual(parts, ["proof", "rank"]);
  assert.equal(missingLabel(parts), "ein Screenshot und dein Rang");
  assert.deepEqual(missingParts(gate, { screenshotUrls: ["x"], ingameName: null, rank: "Gold" }), []);
});

test("Screenshots: eigener Speicher und Löschfrist", () => {
  assert.equal(isRegistrationProofUrl("https://abc.public.blob.vercel-storage.com/registration-proof/x.webp"), true);
  assert.equal(isRegistrationProofUrl("https://abc.public.blob.vercel-storage.com/match-proof/x.webp"), false);
  assert.equal(isRegistrationProofUrl("https://evil.example/registration-proof/x.webp"), false);
  const now = Date.parse("2026-12-22T12:00:00Z");
  const d = (s: string) => new Date(s);
  assert.equal(isRegistrationProofExpired({ status: "finished", startAt: d("2026-12-10T12:00:00Z"), endAt: null }, now), true);
  assert.equal(isRegistrationProofExpired({ status: "active", startAt: d("2026-12-01T12:00:00Z"), endAt: d("2026-12-31T12:00:00Z") }, now), false);
  assert.equal(isRegistrationProofExpired({ status: "cancelled", startAt: d("2026-12-30T12:00:00Z"), endAt: null }, now), true);
});
