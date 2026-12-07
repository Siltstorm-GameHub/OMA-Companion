import { test } from "node:test";
import assert from "node:assert/strict";
import {
  STUDIO_CLIP_MAX_BYTES, STUDIO_CLIP_MAX_SECONDS, isDirectVideoUrl, isOwnStudioBlob, parseStudioClipInput,
  parseYouTubeId, studioClipNominations, studioClipPath,
} from "./clips";

const U = "user_abc123";
const blob = (p: string) => `https://abc123.public.blob.vercel-storage.com/${p}`;

test("Pfad: fester Ordner je Mitglied, keine fremden Zeichen", () => {
  assert.equal(studioClipPath(U, "video", "Zufall_1234"), `studio-clip/${U}/Zufall_1234.mp4`);
  assert.equal(studioClipPath(U, "thumb", "Zufall_1234"), `studio-clip/${U}/Zufall_1234.jpg`);
  assert.throws(() => studioClipPath("../x", "video", "Zufall_1234"));
  assert.throws(() => studioClipPath(U, "video", "a/b"));
});

test("Nur eigene Dateien im Studio-Ordner werden angenommen", () => {
  assert.equal(isOwnStudioBlob(blob(`studio-clip/${U}/abcdefgh.mp4`), U, "video"), true);
  assert.equal(isOwnStudioBlob(blob(`studio-clip/${U}/abcdefgh.jpg`), U, "thumb"), true);
  assert.equal(isOwnStudioBlob(blob(`studio-clip/other_user/abcdefgh.mp4`), U, "video"), false, "fremdes Mitglied");
  assert.equal(isOwnStudioBlob(blob(`studio-clip/${U}/abcdefgh.jpg`), U, "video"), false, "falscher Typ");
  assert.equal(isOwnStudioBlob(blob(`hub-downloads/${U}/abcdefgh.mp4`), U, "video"), false, "anderer Ordner");
  assert.equal(isOwnStudioBlob(blob(`studio-clip/${U}/x/abcdefgh.mp4`), U, "video"), false, "Unterordner");
  assert.equal(isOwnStudioBlob(blob(`studio-clip/${U}/%2e%2e/abcdefgh.mp4`), U, "video"), false, "Pfad-Tricks");
  assert.equal(isOwnStudioBlob(`https://evil.example.com/studio-clip/${U}/abcdefgh.mp4`, U, "video"), false, "fremder Server");
  assert.equal(isOwnStudioBlob(`http://abc.public.blob.vercel-storage.com/studio-clip/${U}/abcdefgh.mp4`, U, "video"), false, "kein https");
  assert.equal(isOwnStudioBlob(42, U, "video"), false);
});

test("Eingaben der App werden geprüft und bereinigt", () => {
  const ok = parseStudioClipInput({
    videoUrl: blob(`studio-clip/${U}/abcdefgh.mp4`), thumbnailUrl: blob(`studio-clip/${U}/abcdefgh.jpg`),
    title: "  Mega <b>Clutch</b>\n ", game: "Rocket League", durationSec: 29.6, sizeBytes: 12_000_000,
  }, U);
  assert.ok(ok.ok);
  if (ok.ok) {
    assert.equal(ok.value.title, "Mega b Clutch /b");
    assert.equal(ok.value.durationSec, 30);
    assert.equal(ok.value.forContest, true);
    assert.equal(ok.value.game, "Rocket League");
  }
  const base = { videoUrl: blob(`studio-clip/${U}/abcdefgh.mp4`), title: "Clip", durationSec: 20, sizeBytes: 1000 };
  assert.equal(parseStudioClipInput({ ...base, durationSec: STUDIO_CLIP_MAX_SECONDS + 1 }, U).ok, false);
  assert.equal(parseStudioClipInput({ ...base, sizeBytes: STUDIO_CLIP_MAX_BYTES + 1 }, U).ok, false);
  assert.equal(parseStudioClipInput({ ...base, title: " " }, U).ok, false);
  assert.equal(parseStudioClipInput({ ...base, thumbnailUrl: "https://evil.example.com/x.jpg" }, U).ok, false);
  assert.equal(parseStudioClipInput({ ...base, forContest: false }, U).ok && (parseStudioClipInput({ ...base, forContest: false }, U) as { value: { forContest: boolean } }).value.forContest, false);
  assert.equal(parseStudioClipInput(null, U).ok, false);
});

test("Nominierungen und Abspielen", () => {
  assert.deepEqual(studioClipNominations([{ videoUrl: "v", thumbnailUrl: null, title: "T", userId: U }]), [
    { clipUrl: "v", thumbnailUrl: null, clipTitle: "T", submittedByUserId: U },
  ]);
  assert.equal(isDirectVideoUrl(blob(`studio-clip/${U}/abcdefgh.mp4`)), true);
  assert.equal(isDirectVideoUrl("https://clips.twitch.tv/SomeSlug"), false);
  assert.equal(isDirectVideoUrl(null), false);
});

test("YouTube-Links: alle üblichen Formen, sonst nichts", () => {
  const id = "dQw4w9WgXcQ";
  for (const u of [
    `https://www.youtube.com/watch?v=${id}`, `https://youtube.com/watch?v=${id}&t=12s`, `https://m.youtube.com/watch?v=${id}`,
    `https://youtu.be/${id}`, `https://youtu.be/${id}?si=abc`, `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube.com/embed/${id}`, `https://www.youtube-nocookie.com/embed/${id}`, `https://www.youtube.com/live/${id}`,
  ]) assert.equal(parseYouTubeId(u), id, u);
  for (const u of [
    "https://www.youtube.com/watch?v=kurz", "https://evil.example.com/watch?v=dQw4w9WgXcQ", "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
    "https://www.youtube.com/@kanal", "javascript:alert(1)", "https://clips.twitch.tv/SomeSlug", 42, null,
  ]) assert.equal(parseYouTubeId(u), null, String(u));
});

test("Clip als YouTube-Link einreichen", () => {
  const r = parseStudioClipInput({ youtubeUrl: "https://youtu.be/dQw4w9WgXcQ?si=x", title: "Ace", game: "Apex Legends" }, U);
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.value.videoUrl, "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "einheitliche Adresse (doppelt einreichen fällt auf)");
    assert.equal(r.value.thumbnailUrl, "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg");
    assert.equal(r.value.durationSec, 0);
    assert.equal(r.value.sizeBytes, 0);
    assert.equal(isDirectVideoUrl(r.value.videoUrl), false);
  }
  assert.equal(parseStudioClipInput({ youtubeUrl: "https://youtu.be/dQw4w9WgXcQ", title: "Ace", durationSec: 45 }, U).ok, true);
  assert.equal(parseStudioClipInput({ youtubeUrl: "https://youtu.be/dQw4w9WgXcQ", title: "Ace", durationSec: STUDIO_CLIP_MAX_SECONDS + 1 }, U).ok, false);
  assert.equal(parseStudioClipInput({ youtubeUrl: "https://example.com/x", title: "Ace" }, U).ok, false);
  assert.equal(parseStudioClipInput({ youtubeUrl: "https://youtu.be/dQw4w9WgXcQ", title: "" }, U).ok, false);
});
