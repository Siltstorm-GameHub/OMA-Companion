import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { FEATURE_AREAS, FEATURES, NEW_FEATURE_SLUG, featureForPath, isFeatureNew, isFeedbackTarget } from "./catalog";
import { CHANGELOG, CHANGELOG_GENERAL } from "./changelog";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (d: string) => DATE.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`));

describe("Funktionen-Katalog", () => {
  test("Slugs eindeutig und gültig", () => {
    const slugs = FEATURES.map((f) => f.slug);
    assert.equal(new Set(slugs).size, slugs.length);
    for (const s of slugs) assert.match(s, /^[a-z0-9-]+$/, s);
    assert.ok(!slugs.includes(NEW_FEATURE_SLUG));
    assert.ok(!slugs.includes(CHANGELOG_GENERAL));
  });

  test("Pflichtfelder, Bereiche, Pfade und Datum", () => {
    const areas = FEATURE_AREAS.map((a) => a.key) as string[];
    for (const f of FEATURES) {
      assert.ok(areas.includes(f.area), `${f.slug}: Bereich ${f.area}`);
      assert.ok(f.title.trim() && f.summary.trim() && f.body.trim(), `${f.slug}: Texte fehlen`);
      if (f.href) assert.ok(f.href.startsWith("/"), `${f.slug}: href`);
      for (const r of f.routes) assert.ok(r.startsWith("/") && !r.endsWith("/"), `${f.slug}: Pfad ${r}`);
      if (f.since) assert.ok(validDate(f.since), `${f.slug}: since ${f.since}`);
      for (const s of f.steps ?? []) assert.ok(s.trim(), `${f.slug}: leerer Schritt`);
    }
  });

  test("Seiten → Funktion (längster Pfad gewinnt)", () => {
    assert.equal(featureForPath("/profile/overlay/live")?.slug, "obs-overlay");
    assert.equal(featureForPath("/profile/overlay/studio")?.slug, "hub-studio");
    assert.equal(featureForPath("/profile")?.slug, "profil");
    assert.equal(featureForPath("/tournament/abc")?.slug, "turniere");
    assert.equal(featureForPath("/events/verwalten/neu")?.slug, "events-verwalten");
    assert.equal(featureForPath("/impressum"), undefined);
  });

  test("Keine zwei Funktionen mit demselben Pfad", () => {
    const seen = new Map<string, string>();
    for (const f of FEATURES) for (const r of f.routes) {
      assert.ok(!seen.has(r), `${r}: ${seen.get(r)} und ${f.slug}`);
      seen.set(r, f.slug);
    }
  });

  test("Neu: 30 Tage ab since", () => {
    const f = { ...FEATURES[0], since: "2026-12-01" };
    assert.equal(isFeatureNew(f, Date.parse("2026-12-20T12:00:00Z")), true);
    assert.equal(isFeatureNew(f, Date.parse("2027-01-05T12:00:00Z")), false);
    assert.equal(isFeatureNew({ ...f, since: undefined }), false);
  });

  test("Feedback-Ziele", () => {
    assert.equal(isFeedbackTarget("events"), true);
    assert.equal(isFeedbackTarget(NEW_FEATURE_SLUG), true);
    assert.equal(isFeedbackTarget("gibtsnicht"), false);
  });
});

describe("Änderungsprotokoll", () => {
  test("Einträge vollständig und gültig", () => {
    const slugs = new Set(FEATURES.map((f) => f.slug));
    for (const e of CHANGELOG) {
      assert.ok(validDate(e.date), `Datum ${e.date}`);
      assert.ok(e.feature === CHANGELOG_GENERAL || slugs.has(e.feature), `Unbekannte Funktion ${e.feature}`);
      assert.ok(["neu", "update", "fix"].includes(e.kind), `Art ${e.kind}`);
      assert.ok(e.text.trim().length > 0, `${e.date} ${e.feature}: Text fehlt`);
      assert.ok(e.text.length <= 400, `${e.date} ${e.feature}: Text zu lang`);
      for (const n of e.fixes ?? []) assert.ok(Number.isInteger(n) && n > 0, `fixes ${n}`);
    }
  });

  test("Neueste zuerst", () => {
    for (let i = 1; i < CHANGELOG.length; i++) {
      assert.ok(CHANGELOG[i - 1].date >= CHANGELOG[i].date, `${CHANGELOG[i - 1].date} vor ${CHANGELOG[i].date}`);
    }
  });
});
