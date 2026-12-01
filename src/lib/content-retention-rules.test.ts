import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { isDeletableBlobUrl, isEventCommentExpired, isEventMediaExpired, isSeriesCoverExpired } from "./content-retention-rules";

const D = 24 * 60 * 60 * 1000;
const t = (day: number) => new Date(Date.UTC(2026, 10, 1) + day * D); // Tag 0 = 1. November
const ev = (over: Partial<{ status: string; startAt: Date; endAt: Date | null; completedAt: Date | null }> = {}) =>
  ({ status: "open", startAt: t(0), endAt: null, completedAt: null, ...over });

describe("Event-Kommentare", () => {
  test("7 Tage nach Abschluss", () => {
    const e = ev({ completedAt: t(1) });
    assert.equal(isEventCommentExpired(e, t(7.5).getTime()), false);
    assert.equal(isEventCommentExpired(e, t(8.5).getTime()), true);
  });
  test("abgesagt: 7 Tage nach dem Termin", () => {
    assert.equal(isEventCommentExpired(ev({ status: "cancelled" }), t(8).getTime()), true);
  });
  test("nie abgeschlossen: erst nach 60 Tagen", () => {
    assert.equal(isEventCommentExpired(ev(), t(30).getTime()), false);
    assert.equal(isEventCommentExpired(ev(), t(61).getTime()), true);
  });
});

describe("Event-Titelbilder und Clips", () => {
  test("60 Tage nach Event-Ende bzw. Abschluss", () => {
    const e = ev({ endAt: t(2), completedAt: t(5) });
    assert.equal(isEventMediaExpired(e, false, t(64).getTime()), false);
    assert.equal(isEventMediaExpired(e, false, t(66).getTime()), true);
  });
  test("aktive Reihe: nie", () => {
    assert.equal(isEventMediaExpired(ev(), true, t(400).getTime()), false);
  });
  test("Reihen-Titelbild erst 60 Tage nach dem Archivieren", () => {
    assert.equal(isSeriesCoverExpired({ status: "active", archivedAt: null }, t(400).getTime()), false);
    assert.equal(isSeriesCoverExpired({ status: "archived", archivedAt: t(0) }, t(59).getTime()), false);
    assert.equal(isSeriesCoverExpired({ status: "archived", archivedAt: t(0) }, t(61).getTime()), true);
  });
});

describe("Blob-Dateien", () => {
  const host = "https://abc.public.blob.vercel-storage.com";
  test("Downloads werden nie gelöscht", () => {
    assert.equal(isDeletableBlobUrl(`${host}/hub-downloads/x.png`), false);
  });
  test("nur eigene Blob-Dateien im passenden Ordner", () => {
    assert.equal(isDeletableBlobUrl(`${host}/event-cover/x.png`, "event-cover/"), true);
    assert.equal(isDeletableBlobUrl(`${host}/community-job-asset/x.png`, "event-cover/"), false);
    assert.equal(isDeletableBlobUrl("/event-covers/preset.jpg", "event-cover/"), false);
    assert.equal(isDeletableBlobUrl("https://clips.twitch.tv/abc"), false);
  });
});
