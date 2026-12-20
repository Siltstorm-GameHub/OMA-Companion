import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  PREF_CATEGORIES, PREF_KEY, applyPrefsChange, berlinHour, categoryOn, channelOn, deliverOn, inQuietHours, prefsView,
} from "./notification-prefs";
import { plainNotificationText, stripDiscordMarkdown } from "./notification-text";

// 2026-12-20 ist Winterzeit: UTC+1
const at = (berlinH: number) => new Date(Date.UTC(2026, 11, 20, (berlinH + 23) % 24));

describe("Kategorien", () => {
  test("jeder Typ zeigt auf eine angezeigte Kategorie", () => {
    const shown = new Set(PREF_CATEGORIES.map(c => c.key));
    for (const [type, cat] of Object.entries(PREF_KEY)) assert.ok(shown.has(cat), type);
  });
  test("Schlüssel eindeutig", () => {
    const keys = PREF_CATEGORIES.map(c => c.key);
    assert.equal(new Set(keys).size, keys.length);
  });
});

describe("Kanäle", () => {
  test("Standard: alles an", () => {
    for (const ch of ["app", "push", "dm"] as const) assert.equal(channelOn({}, "myEvent", ch), true);
  });
  test("alte Einstellung „Kategorie aus“ gilt für alle Kanäle", () => {
    const p = { myEvent: false };
    assert.equal(channelOn(p, "myEvent", "app"), false);
    assert.equal(channelOn(p, "myEvent", "push"), false);
    assert.equal(channelOn(p, "myEvent", "dm"), false);
    assert.equal(categoryOn(p, "myEvent"), false);
  });
  test("nur Push aus, App bleibt", () => {
    const p = { myEvent_push: false };
    assert.equal(channelOn(p, "myEvent", "app"), true);
    assert.equal(channelOn(p, "myEvent", "push"), false);
  });
  test("DM-Hauptschalter schlägt Kategorie", () => {
    assert.equal(channelOn({ discordDm: false, team_dm: true }, "team", "dm"), false);
  });
  test("Ankündigungen aus, eigene Events weiter an", () => {
    assert.equal(categoryOn({ event: false }, PREF_KEY.event_start), false);
    assert.equal(categoryOn({ event: false }, PREF_KEY.event_personal), true);
  });
});

describe("Ruhezeit", () => {
  test("Berliner Stunde", () => {
    assert.equal(berlinHour(at(23)), 23);
    assert.equal(berlinHour(at(7)), 7);
  });
  test("über Mitternacht", () => {
    const p = { quietHours: true, quietFrom: 22, quietTo: 8 };
    assert.equal(inQuietHours(p, at(23)), true);
    assert.equal(inQuietHours(p, at(3)), true);
    assert.equal(inQuietHours(p, at(8)), false);
    assert.equal(inQuietHours(p, at(12)), false);
  });
  test("aus = nie still", () => {
    assert.equal(inQuietHours({ quietFrom: 22, quietTo: 8 }, at(23)), false);
  });
  test("App kommt auch nachts an, Push und DM nicht", () => {
    const p = { quietHours: true, quietFrom: 22, quietTo: 8 };
    assert.equal(deliverOn(p, "event_personal", "app", at(2)), true);
    assert.equal(deliverOn(p, "event_personal", "push", at(2)), false);
    assert.equal(deliverOn(p, "event_personal", "dm", at(2)), false);
    assert.equal(deliverOn(p, "event_personal", "push", at(10)), true);
  });
});

describe("Änderungen speichern", () => {
  test("Kanal umschalten löst alte „Kategorie aus“ auf", () => {
    const next = applyPrefsChange({ myEvent: false }, { category: "myEvent", channel: "app", on: true })!;
    assert.equal(channelOn(next, "myEvent", "app"), true);
    assert.equal(channelOn(next, "myEvent", "push"), false);
    assert.equal(channelOn(next, "myEvent", "dm"), false);
  });
  test("ungültige Werte abgelehnt", () => {
    assert.equal(applyPrefsChange({}, { category: "gibtsnicht", channel: "app", on: true }), null);
    assert.equal(applyPrefsChange({}, { category: "team", channel: "fax", on: true }), null);
    assert.equal(applyPrefsChange({}, { quiet: { from: 25 } }), null);
    assert.equal(applyPrefsChange({}, null), null);
  });
  test("Ruhezeit setzen", () => {
    const next = applyPrefsChange({}, { quiet: { on: true, from: 23, to: 7 } })!;
    assert.deepEqual(prefsView(next).quiet, { on: true, from: 23, to: 7 });
  });
  test("Anzeige behält DM-Auswahl bei abgeschaltetem Hauptschalter", () => {
    const v = prefsView({ discordDm: false });
    assert.equal(v.discordDm, false);
    assert.equal(v.categories.team.dm, true);
  });
});

describe("Texte für App und Push", () => {
  test("Discord-Markdown wird entfernt", () => {
    assert.equal(stripDiscordMarkdown("Nur noch **weniger als 2 Stunden** bis __Start__"), "Nur noch weniger als 2 Stunden bis Start");
  });
  test("doppeltes Emoji am Textanfang fällt weg", () => {
    const r = plainNotificationText("⏰ Bald: Cup", "⏰ Nur noch **2 Stunden**!");
    assert.deepEqual(r, { title: "⏰ Bald: Cup", body: "Nur noch 2 Stunden!" });
  });
  test("anderes Emoji bleibt", () => {
    assert.equal(plainNotificationText("🏆 Sieg", "🎉 Glückwunsch").body, "🎉 Glückwunsch");
  });
});
