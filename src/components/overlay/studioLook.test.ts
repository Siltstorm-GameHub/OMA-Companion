import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeStudioLook, studioLookCatalog, studioLookImage, studioLookKey, withStudioLook } from "./studioLook";
import { DEFAULT_THEME, type OverlayTheme } from "./theme";

const own: OverlayTheme = { ...DEFAULT_THEME, preset: "neon", accent: "#112233" };
const base = { mode: "profile", theme: own, ownTheme: own, pauseBackground: "auto" };
const event = (source: "own" | "event" | "colors", original = false) => ({
  ...base, mode: "event", themeSource: source, event: { look: { original } },
  theme: { ...DEFAULT_THEME, preset: "leaderboard" as const, accent: "#ff0000", accent2: "#00ff00" },
});
const setup = sanitizeStudioLook({ preset: "arena", background: "racing" });
const scene = sanitizeStudioLook({ preset: "arena", background: "racing", own: true });

test("Studio-Look: nur bekannte Stile und Hintergründe, keine Original-Designs", () => {
  assert.equal(sanitizeStudioLook(null), null);
  assert.equal(sanitizeStudioLook({ preset: "xmas", background: "../x" }), null);
  assert.deepEqual(sanitizeStudioLook({ background: "cozy", own: true }), { preset: null, background: "cozy", own: false });
  assert.equal(studioLookKey(null), "|");
  assert.equal(studioLookKey(setup), "arena|racing");
});

test("Studio-Look: ersetzt Stil und Hintergrund, eigene Farben bleiben nur beim eigenen Stil", () => {
  const r = withStudioLook(base, setup);
  assert.deepEqual(r.theme, { ...DEFAULT_THEME, preset: "arena" });
  assert.equal(r.pauseBackground, "racing");
  assert.equal(withStudioLook(base, sanitizeStudioLook({ preset: "neon" })).theme.accent, "#112233");
  assert.equal(withStudioLook(base, null), base);
});

test("Studio-Look: OMA Originals behalten ihren Look, andere Events gehen vor dem Setup, aber nicht vor der Szene", () => {
  const original = event("event", true);
  assert.equal(withStudioLook(original, scene), original);
  assert.equal(withStudioLook(event("event"), setup).theme.preset, "leaderboard");
  assert.equal(withStudioLook(event("event"), setup).pauseBackground, "racing");
  assert.equal(withStudioLook(event("event"), scene).theme.preset, "arena");
  const colors = withStudioLook(event("colors"), setup).theme;
  assert.deepEqual([colors.preset, colors.accent], ["arena", "#ff0000"]);
});

test("Studio-Look: Auswahl für die App mit vollständigen Bildadressen", () => {
  const c = studioLookCatalog("https://example.org");
  assert.equal(c.styles.length, 8);
  assert.ok(c.backgrounds.every(b => !b.image || b.image.startsWith("https://example.org/overlay/pause/")));
  assert.equal(studioLookImage(sanitizeStudioLook({ preset: "retro" }), "glass", "auto"), "/overlay/pause/pixel.jpg");
  assert.equal(studioLookImage(null, "glass", "dark"), null);
});
