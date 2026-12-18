import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { buildStudioFeed, pickLatestSetup, pickVisionFiles, setupVersion, type SetupCandidate } from "./studio-feed";

const dl = (over: Partial<SetupCandidate>): SetupCandidate => ({
  id: "x", title: "OMA Hub Studio", description: null, version: null, fileName: "OMA-Hub-Studio-Setup-0.10.0.exe",
  fileSize: 100, sha256: null, createdAt: new Date("2026-11-01"), ...over,
});

describe("OMA Hub Studio Feed", () => {
  test("Version aus Feld oder Dateiname", () => {
    assert.equal(setupVersion(dl({ version: "v1.2.3" })), "1.2.3");
    assert.equal(setupVersion(dl({ version: null })), "0.10.0");
    assert.equal(setupVersion(dl({ version: "neu", fileName: "setup.exe" })), null);
  });

  test("nimmt die höchste Version und ignoriert andere Setups", () => {
    const latest = pickLatestSetup([
      dl({ id: "a", version: "0.9.1" }),
      dl({ id: "b", version: "0.10.0" }),
      dl({ id: "c", title: "Anderes Tool", fileName: "Tool-Setup-9.9.9.exe", version: "9.9.9" }),
      dl({ id: "d", fileName: "OMA-Hub-Studio-1.0.0.zip", version: "1.0.0" }),
    ]);
    assert.equal(latest?.id, "b");
    assert.equal(latest?.parsedVersion, "0.10.0");
    assert.equal(pickLatestSetup([dl({ title: "Wallpaper", fileName: "bild.exe", version: "1.0.0" })]), null);
  });

  test("Feed im Format der App", () => {
    const setup = pickLatestSetup([dl({ id: "b", version: "0.10.0", sha256: "A".repeat(64), description: "Neu: Hintergrund" })]);
    const feed = buildStudioFeed({
      origin: "https://oma-app.de",
      setup,
      games: [{ slug: "rocket-league", name: "Rocket League", aliases: ["RL", " "], steamAppId: 252950, coverUrl: "https://cdn/x.jpg", inCount: 7, wishCount: 2 }],
      now: new Date("2026-11-29T10:00:00Z"),
    });
    assert.equal(feed.app?.latestVersion, "0.10.0");
    assert.equal(feed.app?.downloadUrl, "https://oma-app.de/api/hub/downloads/b");
    assert.equal(feed.app?.sha256, "a".repeat(64));
    assert.deepEqual(feed.omaGames[0], { slug: "rocket-league", name: "Rocket League", aliases: ["RL"], steamAppId: 252950, image: "https://cdn/x.jpg", inCount: 7, wishCount: 2 });
    assert.equal(buildStudioFeed({ origin: "https://oma-app.de", setup: null, games: [] }).app, null);
  });

  test("Bild-Modell: nur passende Dateien, je Name die neueste", () => {
    const files = pickVisionFiles([
      { id: "m1", fileName: "Qwen3VL-2B-Instruct-Q4_K_M.gguf", fileSize: 10, createdAt: new Date("2026-12-01") },
      { id: "m2", fileName: "Qwen3VL-2B-Instruct-Q4_K_M.gguf", fileSize: 11, createdAt: new Date("2026-12-10") },
      { id: "p", fileName: "mmproj-Qwen3VL-2B-Instruct-Q8_0.gguf", fileSize: 5, createdAt: new Date("2026-12-10") },
      { id: "r", fileName: "llama-b13465-bin-win-vulkan-x64.zip", fileSize: 3, createdAt: new Date("2026-12-10") },
      { id: "x", fileName: "llama-tool.exe", fileSize: 3, createdAt: new Date("2026-12-10") },
    ]);
    assert.deepEqual(files.map((f) => f.id), ["r", "p", "m2"]);
    const feed = buildStudioFeed({ origin: "https://oma-app.de", setup: null, games: [], vision: files });
    assert.deepEqual(feed.vision?.files[2], { name: "Qwen3VL-2B-Instruct-Q4_K_M.gguf", url: "https://oma-app.de/api/hub/downloads/m2", size: 11 });
    assert.equal(buildStudioFeed({ origin: "https://oma-app.de", setup: null, games: [] }).vision, null);
  });
});
