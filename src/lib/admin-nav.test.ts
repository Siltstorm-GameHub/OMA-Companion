import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { ADMIN_NAV, EMPTY_COUNTS, activeAdminChild, activeAdminItem, itemCount, searchAdminNav, visibleAdminNav } from "./admin-nav";

const keys = (role: string) => visibleAdminNav(role).flatMap((g) => g.items.map((i) => i.key));
const items = Object.fromEntries(ADMIN_NAV.flatMap((g) => g.items).map((i) => [i.key, i]));

describe("Admin-Menü", () => {
  test("Mitglieder sehen den Admin-Bereich nicht (Event-Verwaltung liegt unter /events/verwalten)", () => {
    assert.deepEqual(keys("user"), []);
  });

  test("Moderatoren sehen Feedback, aber keine Admin-Einstellungen", () => {
    const k = keys("moderator");
    assert.ok(k.includes("feedback"));
    assert.ok(!k.includes("users"));
    assert.ok(!k.includes("shop"));
  });

  test("Admins sehen alles, jeder Punkt genau einmal; Einstellungen stehen unten", () => {
    const all = ADMIN_NAV.flatMap((g) => g.items.map((i) => i.key));
    assert.deepEqual(keys("admin"), all);
    assert.equal(new Set(all).size, all.length);
    assert.equal(ADMIN_NAV[ADMIN_NAV.length - 1].key, "settings");
    // Events werden nur unter Events → "Verwalten" verwaltet
    assert.ok(!ADMIN_NAV.some((g) => g.items.some((i) => i.href.startsWith("/events"))));
  });

  test("Aktiver Punkt: längster passender Pfad, Übersicht nur exakt", () => {
    const g = visibleAdminNav("admin");
    assert.equal(activeAdminItem(g, "/admin")?.key, "overview");
    assert.equal(activeAdminItem(g, "/admin/omageddon/ziele")?.key, "omageddon");
    assert.equal(activeAdminItem(g, "/admin/partners")?.key, "partners");
    assert.equal(activeAdminItem(g, "/admin/sharks"), null);
  });

  test("Unterseiten eines Punkts", () => {
    assert.equal(activeAdminChild(items.omageddon, "/admin/omageddon")?.label, "Feedback");
    assert.equal(activeAdminChild(items.omageddon, "/admin/omageddon/neustart")?.label, "Neustart");
    assert.equal(activeAdminChild(items.squads, "/admin/squads"), null);
  });

  test("Zähler je Punkt, Übersicht summiert", () => {
    const counts = { ...EMPTY_COUNTS, serverApplications: 2, gameSuggestions: 3 };
    assert.equal(itemCount(items.servers, counts), 2);
    assert.equal(itemCount(items.games, counts), 3);
    assert.equal(itemCount(items.overview, counts), 5);
    assert.equal(itemCount(items.squads, counts), 0);
  });

  test("Schnellsuche über Namen und Suchbegriffe, Umlaute egal", () => {
    const g = visibleAdminNav("admin");
    assert.deepEqual(searchAdminNav(g, "glucksrad").map((i) => i.key), ["shop"]);
    assert.deepEqual(searchAdminNav(g, "minigames"), []); // Seite „OMA Blocks“ entfernt, Werte fest
    assert.ok(searchAdminNav(g, "umfrage").some((i) => i.key === "messages"));
    assert.ok(searchAdminNav(g, "twitch").some((i) => i.key === "partners"));
    assert.deepEqual(searchAdminNav(g, "  "), []);
  });
});
