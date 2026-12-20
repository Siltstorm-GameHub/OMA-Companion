import { test } from "node:test";
import assert from "node:assert/strict";
import { COMMUNITY_CHAT_MAX, DEFAULT_COMMUNITY_CHAT, overlayChatChannels, pickCommunityChats, sanitizeCommunityChat } from "./communityChat";

const live = (userId: string, name: string, viewers: number) => ({ userId, name, twitchLogin: name.toUpperCase(), viewers });

test("Community-Chats: Einstellung wird bereinigt, Teil-Updates behalten den Rest", () => {
  assert.deepEqual(sanitizeCommunityChat("kaputt"), DEFAULT_COMMUNITY_CHAT);
  assert.deepEqual(sanitizeCommunityChat({ mode: "quatsch", picked: ["a", "a", 3, ""] }), { mode: "off", picked: ["a"] });
  const picked = sanitizeCommunityChat({ mode: "picked", picked: ["u2"] });
  assert.deepEqual(sanitizeCommunityChat({ mode: "live" }, picked), { mode: "live", picked: ["u2"] });
});

test("Community-Chats: aus, alle Live-Kanäle oder nur ausgewählte — nie der eigene", () => {
  const all = [live("me", "ich", 50), live("u1", "berta", 5), live("u2", "anton", 20)];
  assert.deepEqual(pickCommunityChats(all, "me", DEFAULT_COMMUNITY_CHAT), []);
  // Alle live: nach Name sortiert (feste Farben), Login klein.
  assert.deepEqual(pickCommunityChats(all, "me", { mode: "live", picked: [] }), [{ login: "anton", name: "anton" }, { login: "berta", name: "berta" }]);
  // Ausgewählte erscheinen nur, wenn sie live sind.
  assert.deepEqual(pickCommunityChats(all, "me", { mode: "picked", picked: ["u1", "offline"] }), [{ login: "berta", name: "berta" }]);
});

test("Community-Chats: höchstens die Kanäle mit den meisten Zuschauern", () => {
  const many = Array.from({ length: COMMUNITY_CHAT_MAX + 3 }, (_, i) => live(`u${i}`, `k${String(i).padStart(2, "0")}`, i));
  const out = pickCommunityChats(many, "me", { mode: "live", picked: [] });
  assert.equal(out.length, COMMUNITY_CHAT_MAX);
  assert.ok(!out.some(c => c.login === "k00"), "wenig Zuschauer fällt heraus");
});

test("Overlay-Chat: eigener bzw. gemeinsamer Chat zuerst, Community ohne Doppelte", () => {
  const base = [{ login: "ich", name: "Ich" }, { login: "partner", name: "Partner" }];
  const community = [{ login: "partner", name: "Partner" }, { login: "anton", name: "anton" }];
  assert.deepEqual(overlayChatChannels(base, community).map(c => c.login), ["ich", "partner", "anton"]);
  assert.deepEqual(overlayChatChannels([], []), []);
});
