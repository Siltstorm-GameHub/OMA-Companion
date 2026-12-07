import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { formatChipLabel, groupWallpaperMotifs, motifKeyFromFileName, studioFormat } from "./hub-downloads";

describe("motifKeyFromFileName", () => {
  test("erkennt die Formate eines Motivs am Namen", () => {
    for (const n of ["OMA-ring-a-4k.png", "OMA-ring-a-ultrawide.png", "OMA-ring-a-phone.png"]) {
      assert.equal(motifKeyFromFileName(n), "OMA-ring-a");
    }
    assert.equal(motifKeyFromFileName("Sunset_Handy.jpg"), "Sunset");
    assert.equal(motifKeyFromFileName("logo 3440x1440.png"), "logo");
  });
  test("lässt Namen ohne Format-Zusatz unverändert", () => {
    assert.equal(motifKeyFromFileName("OMA-dots.png"), "OMA-dots");
    assert.equal(motifKeyFromFileName("phone.png"), "phone");
  });
});

describe("formatChipLabel", () => {
  test("Kurznamen je Format", () => {
    assert.equal(formatChipLabel(3840, 2160), "4K");
    assert.equal(formatChipLabel(2560, 1440), "QHD");
    assert.equal(formatChipLabel(1920, 1080), "Full HD");
    assert.equal(formatChipLabel(5120, 2160), "Ultrawide");
    assert.equal(formatChipLabel(1290, 2796), "Handy");
    assert.equal(formatChipLabel(null, null), "Bild");
  });
});

describe("groupWallpaperMotifs", () => {
  const item = (id: string, w: number, h: number, variantOfId: string | null = null) => ({ id, imageWidth: w, imageHeight: h, variantOfId });

  test("bündelt Formate unter ihr Motiv: Desktop → Ultrawide → Handy", () => {
    const groups = groupWallpaperMotifs([
      item("phone", 1290, 2796, "main"),
      item("main", 3840, 2160),
      item("uw", 5120, 2160, "main"),
      item("other", 3840, 2160),
    ]);
    assert.deepEqual(groups.map((g) => [g.main.id, g.formats.map((f) => f.id)]), [
      ["main", ["main", "uw", "phone"]],
      ["other", ["other"]],
    ]);
  });

  test("Formate ohne sichtbares Motiv fallen weg", () => {
    assert.deepEqual(groupWallpaperMotifs([item("x", 1290, 2796, "versteckt")]), []);
  });

  test("Studio nimmt das Desktop-Format, auch wenn der Haupteintrag ein Handybild ist", () => {
    const [g] = groupWallpaperMotifs([item("main", 1290, 2796), item("desk", 3840, 2160, "main")]);
    assert.equal(g.formats[0].id, "desk");
    assert.equal(studioFormat(g.formats).id, "desk");
  });
});

test("Stream-Deck-Plugins gehen als octet-stream hoch und bekommen ein SD-Abzeichen", async () => {
  const { uploadContentType, fileTypeBadge } = await import("./hub-downloads");
  assert.equal(uploadContentType({ name: "oma.streamdeckPlugin", type: "" }), "application/octet-stream");
  assert.equal(uploadContentType({ name: "oma.streamdeckplugin", type: "application/x-elgato" }), "application/octet-stream");
  assert.equal(uploadContentType({ name: "tool.exe", type: "application/x-weird" }), "application/octet-stream");
  assert.equal(uploadContentType({ name: "bild.png", type: "image/png" }), "image/png");
  assert.equal(fileTypeBadge("oma.streamDeckPlugin").ext, "SD");
});
