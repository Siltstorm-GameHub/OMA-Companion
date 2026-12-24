import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  NO_OVERRIDES, hasDefaultColors, withDefaultColors, asSelf, asTeam, asWin, frameOf, teamArea, teamCellH, teamGrid, TEAM_CELL_W, withoutOverrides, WALLPAPER_FORMATS, gradientStops, quickMove, resolveDim, resolveFrame, resolveLayout, resolveShape, safeArea,
  snapMove, unionBox, withBackground, withLayout, withOverride, type LayoutKey, type WallpaperDesign,
} from "./design";
import { MAX_LIGHTS, blob, arcGlow, evalField, evalLight, segGlow } from "./lights";
import { MOTIFS, motifField, standardField } from "./motifs";
import { SPECIALS, type SpecialKey } from "./specials";
import { buildZip, crc32 } from "./zip";

const base: WallpaperDesign = {
  background: { kind: "motif", key: "ring-a" }, colors: { a: "#2dd4bf", b: "#e0475a" }, layout: "motif",
  showPhoto: true, showName: true, showLogo: true, name: "Test", subtitle: "", shape: null, frame: null, aura: false,
  font: "modern", textStyle: "plain", textColor: "#ffffff", uppercase: false, zoom: 1, offsetX: 0, offsetY: 0, dim: null,
  infos: { rank: false, title: false, team: false, trophies: false }, team: null, win: null, overrides: NO_OVERRIDES,
};
const ALL_MOTIFS = [...MOTIFS.map((m) => m.key), ...(Object.keys(SPECIALS) as SpecialKey[])];
const LAYOUT_KEYS: LayoutKey[] = ["motif", "center", "side", "signature", "split", "mosaic"];

describe("Anordnung", () => {
  test("Bild, Name und Logo liegen in jedem Motiv, jeder Anordnung und jedem Format im Bild", () => {
    for (const f of WALLPAPER_FORMATS) for (const key of ALL_MOTIFS) for (const layout of LAYOUT_KEYS)
      for (const [showPhoto, showName] of [[true, true], [true, false], [false, true]]) {
        const l = resolveLayout({ ...base, background: { kind: "motif", key }, layout, showPhoto, showName }, f.w, f.h);
        const where = `${f.key}/${key}/${layout}/${showPhoto}/${showName}`;
        for (const p of [l.photo, l.logo]) {
          assert.ok(p.x - p.size / 2 >= -1 && p.x + p.size / 2 <= f.w + 1, `${where}: waagerecht`);
          assert.ok(p.y - p.size / 2 >= -1 && p.y + p.size / 2 <= f.h + 1, `${where}: senkrecht`);
        }
        const left = l.text.align === "center" ? l.text.x - l.text.maxW / 2 : l.text.x;
        assert.ok(l.text.maxW > 100 && left >= -1 && left + l.text.maxW <= f.w + 1, `${where}: Name`);
        assert.ok(l.text.y > 0 && l.text.y + l.text.size < f.h, `${where}: Name senkrecht`);
      }
  });
  test("Verschieben und Skalieren gilt nur für das eigene Format und dessen Ableger", () => {
    const d = withOverride(base, "wide", "photo", { x: 0.25, scale: 2 });
    const before = resolveLayout(base, 1920, 1080), after = resolveLayout(d, 1920, 1080);
    assert.equal(after.photo.x, 480);
    assert.equal(after.photo.y, before.photo.y);
    assert.equal(after.photo.size, before.photo.size * 2);
    assert.deepEqual(resolveLayout(d, 1179, 2556), resolveLayout(base, 1179, 2556));
    // Ultrawide übernimmt es, bis es selbst angepasst oder zurückgesetzt wird
    assert.equal(resolveLayout(d, 3440, 1440).photo.x, 860);
    assert.equal(resolveLayout(withOverride(d, "uw", "photo", { x: 0.5 }), 3440, 1440).photo.x, 1720);
    assert.equal(resolveLayout(withOverride(d, "uw", "photo", { x: 0.5 }), 1920, 1080).photo.x, 480);
    assert.deepEqual(resolveLayout(withoutOverrides(d, "uw"), 3440, 1440), resolveLayout(base, 3440, 1440));
  });
  test("Hintergrundwechsel zieht die Anordnung mit, eine bewusst gewählte bleibt", () => {
    const scene = { kind: "scene", key: "x", hasLettering: true } as const;
    assert.equal(withBackground(base, scene).layout, "signature");
    assert.equal(withBackground(base, { kind: "standard" }).layout, "center");
    assert.equal(withBackground(withBackground(base, scene), { kind: "motif", key: "dots" }).layout, "motif");
    assert.equal(withBackground(withLayout(base, "signature"), { kind: "motif", key: "dots" }).layout, "signature");
    assert.equal(withBackground(withLayout(base, "split"), scene).layout, "split");
  });
  test("Vorgaben passen zum Motiv, eigene Wahl gewinnt", () => {
    const hex: WallpaperDesign = { ...base, background: { kind: "motif", key: "hexagon" } };
    assert.equal(resolveShape(hex), "hex");
    assert.equal(resolveFrame(hex), "none");
    assert.equal(resolveShape({ ...hex, shape: "circle" }), "circle");
    assert.equal(resolveFrame({ ...hex, frame: "neon" }), "neon");
    assert.equal(resolveDim(base), 0);
    assert.equal(resolveDim({ ...base, dim: 0.3 }), 0.3);
  });
});

describe("Team, Sieg und Saison", () => {
  test("jedes Format gehört zu einer eigenen Familie, Full HD, WQHD, 4K und Pausenbild zur selben", () => {
    assert.deepEqual(WALLPAPER_FORMATS.map((f) => frameOf(f.w, f.h)), ["wide", "wide", "wide", "uw", "phone", "tablet", "wide", "twitch", "discord"]);
  });
  test("Teams von 1 bis 24 Mitgliedern passen in jedes Format", () => {
    for (const f of WALLPAPER_FORMATS) for (let n = 1; n <= 24; n++) for (const names of [true, false]) {
      const u = Math.min(f.w, f.h) / 1000, W = f.w / u, H = f.h / u, a = teamArea(W, H), g = teamGrid(n, a.maxW, a.maxH, names);
      assert.ok(g.cols * g.rows >= n && g.size >= 60, `${f.key}/${n}: ${g.size}`);
      assert.ok(g.cols * g.size * TEAM_CELL_W <= W, `${f.key}/${n} breit`);
      const half = (g.rows * g.size * teamCellH(names)) / 2;
      assert.ok(a.y - half >= 0 && a.y + half <= H, `${f.key}/${n} hoch`);
    }
  });
  test("Wechsel zwischen Ich, Team und Sieg räumt hinter sich auf", () => {
    const team = asTeam(base, { id: "t", name: "Oldies", size: 5 });
    assert.equal(team.name, "Oldies");
    const win = asWin(team, { id: "e", label: "Sieg", title: "Cup", detail: "Platz 1", trophy: null }, "Test");
    assert.equal(win.team, null);
    assert.equal(win.subtitle, "Cup");
    assert.deepEqual(win.background, { kind: "motif", key: "victory" });
    const self = asSelf(win, "Test");
    assert.equal(self.win, null);
    assert.deepEqual(self.background, { kind: "motif", key: "ring-a" });
    assert.deepEqual(self.colors, base.colors);
  });
  test("Saison-Motive bringen ihre Farben mit, eigene bleiben danach erhalten", () => {
    const xmas = withBackground(base, { kind: "motif", key: "christmas" });
    assert.deepEqual(xmas.colors, SPECIALS.christmas.colors);
    assert.deepEqual(withBackground(xmas, { kind: "motif", key: "dots" }).colors, base.colors);
    const own = { a: "#111111", b: "#222222" };
    assert.deepEqual(withBackground({ ...xmas, colors: own }, { kind: "motif", key: "dots" }).colors, own);
  });
  test("Standardfarben: OMA-Farben oder die des Saison-Motivs, die Schrift in Farbe 1 zieht mit", () => {
    const own = { ...base, colors: { a: "#111111", b: "#222222" }, textColor: "#111111" };
    assert.equal(hasDefaultColors(base), true);
    assert.equal(hasDefaultColors(own), false);
    assert.deepEqual(withDefaultColors(own).colors, base.colors);
    assert.equal(withDefaultColors(own).textColor, base.colors.a);
    assert.equal(withDefaultColors({ ...own, textColor: "#ffffff" }).textColor, "#ffffff");
    const xmas = { ...own, background: { kind: "motif", key: "christmas" } as const };
    assert.deepEqual(withDefaultColors(xmas).colors, SPECIALS.christmas.colors);
  });
  test("ZIP: Prüfsumme, Einträge und Ende stimmen", async () => {
    assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
    const data = new TextEncoder().encode("hallo");
    const v = new DataView(await buildZip([{ name: "a.png", data }, { name: "bü.png", data }]).arrayBuffer());
    const end = v.byteLength - 22;
    assert.equal(v.getUint32(end, true), 0x06054b50);
    assert.equal(v.getUint16(end + 10, true), 2);
    assert.equal(v.getUint32(v.getUint32(end + 16, true), true), 0x02014b50);
    assert.equal(v.getUint32(end + 12, true) + v.getUint32(end + 16, true), end);
  });
});

describe("Verschieben", () => {
  const box = { x: 100, y: 100, w: 200, h: 100 };
  test("rastet an der Mitte ein, sonst folgt es dem Zeiger", () => {
    const s = snapMove(box, 757, 30, 1920, 1080, 8);
    assert.equal(s.dx, 760);
    assert.equal(s.gx, 960);
    assert.equal(s.dy, 30);
    assert.equal(s.gy, null);
  });
  test("die Mitte des Elements bleibt im Bild", () => {
    const s = snapMove(box, -5000, 5000, 1920, 1080, 8);
    assert.equal(box.x + box.w / 2 + s.dx, 0);
    assert.equal(box.y + box.h / 2 + s.dy, 1080);
  });
  test("feste Plätze halten die sicheren Ränder ein", () => {
    const safe = safeArea(1920, 1080), m = quickMove(box, 2, 2, 1920, 1080);
    assert.ok(Math.abs(box.x + m.dx + box.w - (safe.x + safe.w)) < 1e-6);
    assert.ok(Math.abs(box.y + m.dy + box.h - (safe.y + safe.h)) < 1e-6);
    assert.equal(quickMove(box, 1, 1, 1920, 1080).dx, 760);
  });
  test("gemeinsamer Umriss", () => {
    assert.deepEqual(unionBox([box, undefined, { x: 50, y: 150, w: 100, h: 100 }]), { x: 50, y: 100, w: 250, h: 150 });
    assert.equal(unionBox([undefined]), null);
  });
});

describe("Licht", () => {
  test("jedes Motiv kommt mit den Lichtern des Shaders aus und bleibt im gültigen Bereich", () => {
    const colors = { a: "#ffffff", b: "#ffffff" };
    for (const [w, h] of [[1920, 1080], [1179, 2556]]) {
      for (const f of [...ALL_MOTIFS.map((k) => motifField(k, w, h, colors)), standardField(w, h, colors)]) {
        assert.ok(f.lights.length <= MAX_LIGHTS);
        for (let i = 0; i < 50; i++) for (const v of evalField(f, w, h, (w * i) / 49, (h * ((i * 7) % 50)) / 49)) assert.ok(v >= 0 && v <= 1);
      }
    }
  });
  test("Lichtquellen sind auf ihrer Linie am hellsten", () => {
    assert.equal(evalLight(blob(10, 10, 5, 5, "#fff", 0.5), 10, 10), 0.5);
    const seg = segGlow(0, 0, 100, 0, 10, "#fff", 0.4);
    assert.equal(evalLight(seg, 50, 0), 0.4);
    assert.ok(evalLight(seg, 50, 20) < 0.1);
    const arc = arcGlow(0, 0, 100, 90, 270, 10, "#fff", 0.6);
    assert.ok(Math.abs(evalLight(arc, -100, 0) - 0.6) < 1e-9);
    assert.ok(evalLight(arc, 100, 0) < 0.01);
  });
  test("Farben aus Shop-Verläufen", () => {
    assert.deepEqual(gradientStops("linear-gradient(90deg, #fb923c, #f43f5e, #a855f7)"), ["#fb923c", "#f43f5e", "#a855f7"]);
  });
});
