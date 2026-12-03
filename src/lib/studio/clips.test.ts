import { test } from "node:test";
import assert from "node:assert/strict";
import {
  STUDIO_CLIP_MAX_BYTES, STUDIO_CLIP_MAX_SECONDS, isDirectVideoUrl, isOwnStudioBlob, parseStudioClipInput,
  studioClipNominations, studioClipPath,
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
