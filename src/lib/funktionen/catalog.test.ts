import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { FEATURE_AREAS, FEATURES, NEW_FEATURE_SLUG, featureForPath, isFeatureNew, isFeedbackTarget } from "./catalog";
import { CHANGELOG, CHANGELOG_GENERAL } from "./changelog";
import { bodySections } from "./sections";
import { MAX_HIGHLIGHTS, groupByWeek, weekLabel, weekStart } from "./weeks";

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

  test("Bilder liegen unter public", () => {
    const images = [...FEATURE_AREAS.map((a) => a.image), ...FEATURES.flatMap((f) => f.image ?? []), ...CHANGELOG.flatMap((e) => e.image ?? [])];
    for (const i of new Set(images)) assert.ok(i.startsWith("/") && existsSync(`public${i}`), `Bild fehlt: ${i}`);
  });

  test("Vorstellung in Abschnitte zerlegen", () => {
    assert.deepEqual(bodySections("Einleitung.\n\n**Eins:** a\n\nmehr\n\n**Zwei**\n- b\n\n**Fett** mitten im Satz"), [
      { title: null, text: "Einleitung." }, { title: "Eins", text: "a\n\nmehr" }, { title: "Zwei", text: "- b\n\n**Fett** mitten im Satz" },
    ]);
    for (const f of FEATURES) {
      const titles = bodySections(f.body).map((s) => s.title);
      assert.equal(new Set(titles).size, titles.length, `${f.slug}: doppelte Überschrift`);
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
      assert.ok(e.title.trim().length > 0, `${e.date} ${e.feature}: Kurztitel fehlt`);
      assert.ok(e.title.length <= 60, `${e.date} ${e.feature}: Kurztitel zu lang`);
      assert.ok(e.text.trim().length > 0, `${e.date} ${e.feature}: Text fehlt`);
      assert.ok(e.text.length <= 400, `${e.date} ${e.feature}: Text zu lang`);
      for (const n of e.fixes ?? []) assert.ok(Number.isInteger(n) && n > 0, `fixes ${n}`);
    }
  });

  test("Höchstens drei Highlights je Woche", () => {
    const perWeek = new Map<string, number>();
    for (const e of CHANGELOG) if (e.highlight) perWeek.set(weekStart(e.date), (perWeek.get(weekStart(e.date)) ?? 0) + 1);
    for (const [w, n] of perWeek) assert.ok(n <= MAX_HIGHLIGHTS, `Woche ab ${w}: ${n} Highlights`);
  });

  test("Wochen: nichts geht verloren, Fehler gesammelt", () => {
    const weeks = groupByWeek(CHANGELOG);
    const count = weeks.reduce((n, w) => n + w.highlights.length + w.fixes.length + w.features.reduce((m, f) => m + f.entries.length, 0), 0);
    assert.equal(count, CHANGELOG.length);
    assert.equal(weekStart("2026-12-27"), "2026-12-21");
    assert.equal(weekStart("2026-12-28"), "2026-12-28");
    assert.equal(weekLabel("2026-12-28", "2026-12-30"), "Diese Woche");
    assert.equal(weekLabel("2026-12-21", "2026-12-30"), "Letzte Woche");
    assert.equal(weekLabel("2026-12-14", "2026-12-30"), "14. bis 20. Dezember");
    assert.equal(weekLabel("2026-12-28", "2027-01-20"), "28. Dezember bis 3. Januar");
  });

  test("Neueste zuerst", () => {
    for (let i = 1; i < CHANGELOG.length; i++) {
      assert.ok(CHANGELOG[i - 1].date >= CHANGELOG[i].date, `${CHANGELOG[i - 1].date} vor ${CHANGELOG[i].date}`);
    }
  });
});
