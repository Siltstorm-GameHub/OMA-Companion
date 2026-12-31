import { test } from "node:test";
import assert from "node:assert/strict";
import { clipStatus } from "./overlay-clip-rules";

const rules = {
  blocked: new Set(["weg"]), labelledChannels: new Set(["derb", "derb_frei"]),
  matureGames: new Set(["g18"]), directChannels: new Set(["frei", "derb_frei"]),
};
const clip = (id: string, channelLogin: string, gameId: string | null = "g0") => ({ id, channelLogin, gameId });

test("Clip-Loop: normale Clips laufen über den Twitch-Player", () => {
  assert.deepEqual(clipStatus(clip("a", "zu"), rules), { restriction: null, direct: false });
  assert.deepEqual(clipStatus(clip("a", "frei", null), rules), { restriction: null, direct: false });
});

test("Clip-Loop: Alters-Hinweis – mit Freigabe direkt abspielen, sonst auslassen", () => {
  assert.deepEqual(clipStatus(clip("a", "frei", "g18"), rules), { restriction: null, direct: true });
  assert.deepEqual(clipStatus(clip("a", "zu", "g18"), rules), { restriction: "game", direct: false });
  assert.deepEqual(clipStatus(clip("a", "derb_frei"), rules), { restriction: null, direct: true });
  assert.deepEqual(clipStatus(clip("a", "derb"), rules), { restriction: "channel", direct: false });
});

test("Clip-Loop: ausgeschlossene Clips laufen auch mit Freigabe nicht", () => {
  assert.deepEqual(clipStatus(clip("weg", "frei", "g18"), rules), { restriction: "blocked", direct: false });
});
