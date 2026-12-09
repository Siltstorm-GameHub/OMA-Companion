import { test } from "node:test";
import assert from "node:assert/strict";
import { dominionTriggerOptions, hitsDominionTrigger, DOMINION_EVENT_WIN, type DominionEventFacts } from "./dominion-triggers";

const facts = (over: Partial<DominionEventFacts> = {}): DominionEventFacts => ({
  playerIds: new Set(["a", "b"]),
  spectatorAttendedIds: new Set(["s"]),
  eventWinnerIds: new Set(["a"]),
  userStats: { b: { Tore: 2 } },
  winnerTargetKeys: ["Siege"],
  pollWinners: new Map([["MVP", ["b"]]]),
  ...over,
});

test("Eventsieg zählt nur für die Sieger des Termins", () => {
  assert.equal(hitsDominionTrigger(DOMINION_EVENT_WIN, "a", facts()), true);
  assert.equal(hitsDominionTrigger(DOMINION_EVENT_WIN, "b", facts()), false);
  // ohne Sieger-Stat in der Reihe
  assert.equal(hitsDominionTrigger(DOMINION_EVENT_WIN, "a", facts({ winnerTargetKeys: [] })), true);
});

test("übrige Auslöser", () => {
  const f = facts();
  assert.equal(hitsDominionTrigger("Teilnahmen", "b", f), true);
  assert.equal(hitsDominionTrigger("Teilnahmen", "s", f), false);
  assert.equal(hitsDominionTrigger("Zuschauer-Teilnahmen", "s", f), true);
  assert.equal(hitsDominionTrigger("MVP", "b", f), true);
  assert.equal(hitsDominionTrigger("MVP", "a", f), false);
  assert.equal(hitsDominionTrigger("Tore", "b", f), true);
  assert.equal(hitsDominionTrigger("Siege", "a", f), true); // Sieger-Stat
  assert.equal(hitsDominionTrigger("Siege", "b", f), false);
});

test("dominionTriggerOptions: Eventsieg zuerst, ohne Doppelte und Leere", () => {
  const keys = dominionTriggerOptions({ statFields: ["Tore", "Teilnahmen", " "], pollLabels: ["MVP", "Tore"], spectators: false }).map(o => o.key);
  assert.deepEqual(keys, ["Eventsieg", "Teilnahmen", "Tore", "MVP"]);
  assert.ok(dominionTriggerOptions({ statFields: [], pollLabels: [], spectators: true }).some(o => o.key === "Zuschauer-Teilnahmen"));
});
