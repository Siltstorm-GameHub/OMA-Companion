import { test } from "node:test";
import assert from "node:assert/strict";
import { studioBackgrounds } from "./backgrounds";

const O = "https://www.oma-app.de";

test("Hintergrundbilder: je Motiv ein Querformat, über den Bildoptimierer", () => {
  const r = studioBackgrounds({
    origin: O,
    wallpapers: [
      { id: "a", title: "Ring", fileUrl: "https://blob.example/ring-4k.png", imageWidth: 3840, imageHeight: 2160, variantOfId: null },
      { id: "a2", title: "Ring", fileUrl: "https://blob.example/ring-phone.png", imageWidth: 1170, imageHeight: 2532, variantOfId: "a" },
      { id: "p", title: "Nur Handy", fileUrl: "https://blob.example/p.png", imageWidth: 1170, imageHeight: 2532, variantOfId: null },
    ],
    series: [],
    events: [],
  });
  assert.equal(r.wallpapers.length, 1);
  assert.equal(r.wallpapers[0].id, "wall:a");
  assert.ok(r.wallpapers[0].image.startsWith(`${O}/_next/image?url=`));
  assert.ok(r.wallpapers[0].image.includes("w=1920"));
  assert.ok(r.wallpapers[0].thumb.includes("w=640"));
});

test("Event-Cover: Vorlagen zuerst, eigene Bilder ohne Doppelte, nur https", () => {
  const r = studioBackgrounds({
    origin: O,
    wallpapers: [],
    series: [{ id: "s1", title: "Liga", coverImageUrl: "https://blob.example/liga.jpg" }, { id: "s2", title: "Vorlage", coverImageUrl: "/event-covers/turnier.svg" }],
    events: [{ id: "e1", title: "Abend", coverImageUrl: "https://blob.example/liga.jpg" }, { id: "e2", title: "Kaputt", coverImageUrl: "javascript:alert(1)" }],
  });
  assert.equal(r.covers[0].id, "preset:logo-esports");
  const svg = r.covers.find((c) => c.id === "preset:turnier");
  assert.equal(svg?.image, `${O}/event-covers/turnier.svg`);
  const own = r.covers.filter((c) => !c.id.startsWith("preset:"));
  assert.deepEqual(own.map((c) => c.id), ["series:s1"]);
});
